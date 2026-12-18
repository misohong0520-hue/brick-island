import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import test, { type TestContext } from "node:test";
import { createApp } from "../src/app.js";
import { serverConfig } from "../src/config.js";
import { openDatabase } from "../src/database.js";

const baseURL = "http://127.0.0.1:3171";
const secret = randomBytes(48).toString("hex");
const keys = {
  clientKey: "test_ck_" + randomBytes(16).toString("hex"),
  secretKey: "test_sk_" + randomBytes(16).toString("hex"),
};
const encoded = Buffer.from(keys.secretKey + ":").toString("base64");
const paymentKey = "toss_mock_" + randomBytes(16).toString("hex");
const product = { productId: "aurora" };
const localFetch = globalThis.fetch;
type Player = Record<string, string>;

function approved(orderId: string, changes = {}) {
  return Response.json({
    orderId, paymentKey, status: "DONE", totalAmount: 1000, currency: "KRW",
    approvedAt: new Date().toISOString(), ...changes,
  });
}

async function start(t: TestContext, toss: typeof keys | null = keys) {
  // Only the test client uses the loopback listener. All server fetches stay in memory.
  const calls: Request[] = [];
  const replies: (Response | Error)[] = [];
  let unexpected = 0;
  t.after(() => {
    assert.equal(replies.length, 0, "Unused provider replies");
    assert.equal(unexpected, 0, "Unexpected provider request");
  });
  t.mock.method(globalThis, "fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(new Request(input, init));
    const reply = replies.shift();
    if (!reply) {
      unexpected++;
      throw new Error("Unexpected provider request");
    }
    if (reply instanceof Error) throw reply;
    return reply;
  });
  const db = await openDatabase("memory://");
  const server = createApp(db.prisma, { baseURL, secret, toss: toss ?? undefined }).listen(0, "127.0.0.1");
  t.after(async () => {
    const closed = once(server, "close");
    server.close();
    await closed;
    await db.close();
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api`;
  const headers = { Origin: baseURL, "Content-Type": "application/json" };
  const password = randomBytes(16).toString("hex");
  async function login(name: string, action = "sign-up"): Promise<Player> {
    const res = await localFetch(url + "/auth/" + action + "/email", {
      method: "POST", headers, redirect: "manual",
      body: JSON.stringify({ name, email: name + "@example.com", password }),
    });
    assert.equal(res.status, 200);
    const session = res.headers.getSetCookie().find((c) => c.startsWith("brick-island.session_token="));
    assert(session);
    return { Cookie: session.split(";")[0], "X-Player-Id": (await res.json()).user.id };
  }
  async function api(player: Player, path = "/shop", body?: unknown, expected: number | number[] = 200) {
    const method = body === undefined ? "GET" : path === "/shop/outfit" || path === "/checkpoint" ? "PUT" : "POST";
    const res = await localFetch(url + path, {
      method, headers: { ...headers, ...player }, body: JSON.stringify(body), redirect: "manual",
    });
    const text = await res.text();
    for (const privateValue of [secret, keys.secretKey, encoded, paymentKey]) assert(!text.includes(privateValue));
    assert([expected].flat().includes(res.status), `${method} ${path} returned ${res.status}: ${text}`);
    const data = JSON.parse(text);
    if (!res.ok) assert.equal(typeof data.error, "string");
    return data;
  }
  const owner = await login("owner");
  async function order() {
    const data = await api(owner, "/shop/orders", product, 201);
    assert.match(data.orderId, /^[a-zA-Z0-9_=-]{10,64}$/);
    assert.equal(data.clientKey, keys.clientKey);
    assert.equal(data.orderName, "오로라 탐험복");
    assert.equal(data.amount, 1000);
    assert.match(data.customerKey, /^[a-zA-Z0-9_=.@-]{22,255}$/);
    assert(!data.customerKey.includes("owner@example.com"));
    return { orderId: data.orderId, amount: data.amount, paymentKey };
  }
  return { api, login, owner, order, calls, replies };
}

test("payments require a complete test key pair", async (t) => {
  const config = async (clientKey?: string, secretKey?: string) =>
    (await serverConfig({ BRICK_DATA_DIR: "memory://", TOSS_CLIENT_KEY: clientKey, TOSS_SECRET_KEY: secretKey })).auth.toss;
  assert.deepEqual(await config(keys.clientKey, keys.secretKey), keys);
  assert.equal(await config(), undefined);
  assert.equal(await config(keys.clientKey), undefined);
  assert.equal(await config("live_ck_mock", keys.secretKey), undefined);
  assert.equal(await config(keys.clientKey, "live_sk_mock"), undefined);
  assert.equal(await config("live_ck_mock", "live_sk_mock"), undefined);
  const { api, owner, calls } = await start(t, null);
  assert.equal((await api(owner)).enabled, false);
  await api(owner, "/shop/orders", product, 503);
  assert.equal(calls.length, 0);
});

test("shop enforces session, origin, player identity, order ownership and server price", async (t) => {
  const { api, login, owner, order, calls } = await start(t);
  const other = await login("other");
  await api({}, "/shop", undefined, 401);
  await api({}, "/shop/orders", product, 401);
  await api({ Cookie: owner.Cookie }, "/shop/orders", product, 403);
  await api({ ...owner, Cookie: other.Cookie }, "/shop/orders", product, 403);
  await api({ ...owner, Origin: "https://example.invalid" }, "/shop/orders", product, 403);
  await api(owner, "/shop/orders", { productId: "unknown" }, 400);
  await api(owner, "/shop/orders", { ...product, amount: 1 }, 400);
  await api(owner, "/shop/orders", { ...product, price: 1 }, 400);
  await api(owner, "/shop/outfit", { equipped: true }, 403);
  const payment = await order();
  await api(owner, "/shop/confirm", { ...payment, amount: 1 }, 400);
  await api(owner, "/shop/confirm", { ...payment, amount: "1000" }, 400);
  await api(other, "/shop/confirm", payment, 404);
  for (const path of ["/shop/cancel", "/shop/retry"]) await api(other, path, { orderId: payment.orderId }, 404);
  assert.deepEqual(await api(other), {
    enabled: true, product: { id: "aurora", name: "오로라 탐험복", amount: 1000 },
    owned: false, equipped: false, orders: [],
  });
  assert.equal((await api(owner)).orders[0].status, "PENDING");
  assert.equal(calls.length, 0);
});

test("one purchase survives login, checkpoint saves and repeated confirmation without re-equipping", async (t) => {
  const { api, login, owner, order, calls, replies } = await start(t);
  const save = { x: 0, z: 0, yaw: 0, visited: [] };
  const writer = { ...owner, "X-Save-Revision": "0" };
  await api(writer, "/checkpoint", { ...save, owned: true, equipped: true }, 400);
  const payment = await order();
  replies.push(approved(payment.orderId));
  const confirm = () => api(owner, "/shop/confirm", payment, [200, 409]);
  const results = await Promise.all([confirm(), confirm()]);
  assert.deepEqual(results.find((r) => r.owned), { owned: true, equipped: true });
  const [request] = calls;
  assert.equal(request.method, "POST");
  assert.equal(request.url, "https://api.tosspayments.com/v1/payments/confirm");
  assert.equal(request.headers.get("authorization"), "Basic " + encoded);
  assert.deepEqual(await request.json(), payment);
  assert.equal((await api(owner, "/checkpoint")).revision, 0);
  assert.deepEqual(await api(owner, "/shop/outfit", { equipped: false }), { equipped: false });
  await api(writer, "/checkpoint", save);
  const again = await login("owner", "sign-in");
  assert.deepEqual(await api(again, "/shop/confirm", payment), { owned: true, equipped: false });
  await api(again, "/shop/confirm", { ...payment, paymentKey: "changed" }, 409);
  await api(again, "/shop/orders", product, 409);
  await api(again, "/shop/cancel", { orderId: payment.orderId }, 409);
  const shop = await api(again);
  assert.equal(shop.owned, true);
  assert.equal(shop.equipped, false);
  assert.equal(shop.orders.length, 1);
  assert.equal(shop.orders[0].orderId, payment.orderId);
  assert.equal(shop.orders[0].amount, 1000);
  assert.equal(shop.orders[0].status, "DONE");
  assert(Number.isFinite(Date.parse(shop.orders[0].createdAt)));
  assert(Number.isFinite(Date.parse(shop.orders[0].approvedAt)));
  await api(again, "/shop/outfit", { equipped: true });
  assert.equal((await api(owner)).equipped, true);
  assert.equal((await api(owner, "/checkpoint")).revision, 1);
  const other = await login("other");
  const otherOrder = await api(other, "/shop/orders", product, 201);
  await api(other, "/shop/confirm", { ...payment, orderId: otherOrder.orderId }, 409);
  assert.equal((await api(other)).owned, false);
  assert.equal(calls.length, 1);
});

test("concurrent orders reserve one item and canceled or declined orders never grant it", async (t) => {
  const { api, owner, order, calls, replies } = await start(t);
  const create = () => api(owner, "/shop/orders", product, [201, 409]);
  const results = await Promise.all([create(), create()]);
  assert.equal(results.filter((r) => r.orderId).length, 1);
  const { orderId } = results.find((r) => r.orderId);
  assert.deepEqual(await api(owner, "/shop/cancel", { orderId }), { canceled: true });
  await api(owner, "/shop/confirm", { orderId, paymentKey, amount: 1000 }, 409);
  assert.equal(calls.length, 0);
  const payment = await order();
  replies.push(Response.json({ code: "REJECT_CARD_PAYMENT", message: keys.secretKey }, { status: 400 }));
  await api(owner, "/shop/confirm", payment, 400);
  const shop = await api(owner);
  assert.deepEqual(shop.orders.map((o: { status: string }) => o.status), ["FAILED", "CANCELED"]);
  assert.equal(shop.owned, false);
  const latest = [payment.orderId];
  for (let i = 0; i < 9; i++) {
    const next = await order();
    latest.unshift(next.orderId);
    await api(owner, "/shop/cancel", { orderId: next.orderId });
  }
  assert.deepEqual((await api(owner)).orders.map((o: { orderId: string }) => o.orderId), latest);
  assert.equal(calls.length, 1);
});

test("a timeout preserves the same payment and idempotency key until retry succeeds", async (t) => {
  const { api, owner, order, calls, replies } = await start(t);
  const payment = await order();
  const { orderId } = payment;
  replies.push(new DOMException("Timed out", "TimeoutError"), approved(orderId));
  await api(owner, "/shop/confirm", payment, 502);
  const shop = await api(owner);
  assert.equal(shop.owned, false);
  assert.equal(shop.orders[0].status, "CONFIRMING");
  await api(owner, "/shop/cancel", { orderId }, 409);
  await api(owner, "/shop/orders", product, 409);
  await api(owner, "/shop/confirm", { ...payment, paymentKey: "changed" }, 409);
  assert.equal((await api(owner, "/shop/retry", { orderId })).owned, true);
  assert.equal(calls.length, 2);
  const key = calls[0].headers.get("idempotency-key");
  assert(key && key.length <= 300);
  for (const request of calls) {
    assert.equal(request.headers.get("idempotency-key"), key);
    assert.deepEqual(await request.json(), payment);
  }
});

test("unverified provider responses cannot grant ownership, including payment lookups", async (t) => {
  const { api, owner, order, calls, replies } = await start(t);
  const payment = await order();
  const { orderId } = payment;
  replies.push(approved(orderId, { totalAmount: 1 }));
  await api(owner, "/shop/confirm", payment, 502);
  for (const change of [{ orderId: "another" }, { paymentKey: "another" }, { status: "READY" }, { currency: "USD" }]) {
    replies.push(approved(orderId, change), approved(orderId, change));
    await api(owner, "/shop/retry", { orderId }, 502);
    assert.equal((await api(owner)).owned, false);
  }
  const duplicate = () => Response.json({ code: "ALREADY_PROCESSED_PAYMENT" }, { status: 400 });
  replies.push(duplicate(), approved("another"), duplicate(), approved(orderId));
  await api(owner, "/shop/retry", { orderId }, 502);
  assert.equal((await api(owner)).owned, false);
  assert.equal((await api(owner, "/shop/retry", { orderId })).owned, true);
  const lookup = calls.at(-1)!;
  assert.equal(lookup.method, "GET");
  assert.equal(lookup.url, "https://api.tosspayments.com/v1/payments/orders/" + orderId);
  assert.equal(lookup.headers.get("authorization"), "Basic " + encoded);
});

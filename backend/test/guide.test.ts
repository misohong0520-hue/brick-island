import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import test, { type TestContext } from "node:test";
import { createApp } from "../src/app.js";
import { expandDraft, parseBlueprint, type GenerateBlueprint } from "../src/blueprint.js";
import { openDatabase } from "../src/database.js";

const baseURL = "http://127.0.0.1:3171";
const localFetch = globalThis.fetch;
const state = {
  goal: "next", zone: "home", health: 100, hunger: 85, level: 1,
  options: ["discover", "tree", "chest", "rock"],
};
const result = { advice: "명소를 찾으며 필요한 재료를 모아 보세요.", picks: ["discover", "rock", "tree"] };
const request = {
  prompt: "야자수 옆에 황금 램프로 밝힌 카페",
  inventory: { wood: 2, stone: 4, leaf: 1, gold: 0 },
  stock: { stone: 0, plank: 0, window: 0, roof: 0, lamp: 1, cabin: 0 },
};
const stone = { x: 0, z: 0, level: 0, turn: 0, kind: "stone" };
const draft = {
  title: "야자수 카페", site: "palm",
  stacks: [
    { x: 0, z: 0, turn: 1, layers: ["stone", "window", "roof"] },
    { x: 1, z: 0, turn: 0, layers: ["plank", "lamp"] },
  ],
};
const design = {
  title: "야자수 카페", site: "palm",
  parts: [
    { ...stone, turn: 1 }, { ...stone, turn: 1, z: 1 }, { ...stone, x: 1, kind: "plank" },
    { ...stone, turn: 1, level: 1, kind: "window" }, { ...stone, x: 1, level: 1, kind: "lamp" },
    { ...stone, turn: 1, level: 2, kind: "roof" },
  ],
};
type Guide = NonNullable<Parameters<typeof createApp>[1]["guide"]>;
type Player = Record<string, string>;

async function start(t: TestContext, guide?: Guide, blueprint?: GenerateBlueprint) {
  // Only the test client talks to the loopback listener. Never contact a model or use cloud credentials.
  const outbound = t.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected network call"); });
  const db = await openDatabase("memory://");
  const secret = randomBytes(48).toString("hex");
  const server = createApp(db.prisma, { baseURL, secret, guide, blueprint }).listen(0, "127.0.0.1");
  t.after(async () => {
    const closed = once(server, "close");
    server.close();
    await closed;
    await db.close();
    assert.equal(outbound.mock.callCount(), 0);
  });
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}/api`;
  const headers = { Origin: baseURL, "Content-Type": "application/json" };
  async function signup(name: string): Promise<Player> {
    const res = await localFetch(url + "/auth/sign-up/email", {
      method: "POST", headers, redirect: "manual",
      body: JSON.stringify({ name, email: name + "@example.com", password: randomBytes(16).toString("hex") }),
    });
    assert.equal(res.status, 200);
    const session = res.headers.getSetCookie().find((c) => c.startsWith("brick-island.session_token="));
    assert(session);
    return { Cookie: session.split(";")[0], "X-Player-Id": (await res.json()).user.id };
  }
  async function ask(player: Player, expected = 200, body: unknown = state, path = "/guide") {
    const res = await localFetch(url + path, {
      method: "POST", headers: { ...headers, ...player }, body: JSON.stringify(body), redirect: "manual",
    });
    assert.equal(res.status, expected);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    const data = await res.json();
    if (!res.ok) assert.equal(typeof data.error, "string");
    return data;
  }
  const plan = (player: Player, expected = 200, body: unknown = request) =>
    ask(player, expected, body, "/guide/blueprint");
  return { ask, plan, signup, owner: await signup("explorer") };
}

test("guide requires the original signed-in player and a trusted browser origin", async (t) => {
  const guide = t.mock.fn(async () => result);
  const { ask, signup, owner } = await start(t, guide);
  const other = await signup("other");
  await ask({}, 401);
  await ask({ Cookie: owner.Cookie }, 403);
  await ask({ ...owner, Cookie: other.Cookie }, 403);
  await ask({ ...owner, Origin: "https://example.invalid" }, 403);
  assert.equal(guide.mock.callCount(), 0);
});

test("guide rejects free text, invalid game values and unknown or repeated options before generation", async (t) => {
  const guide = t.mock.fn(async () => result);
  const { ask, owner } = await start(t, guide);
  for (const invalid of [
    { prompt: "Write arbitrary content" }, { goal: "shop" }, { zone: "unknown" },
    { health: 0 }, { health: 101 }, { hunger: -1 }, { hunger: 101 }, { hunger: "10" },
    { level: 0 }, { level: 1.5 }, { level: 21 },
    { options: ["tree", "rock"] }, { options: [...state.options, "map", "bag"] },
    { options: ["tree", "tree", "rock"] }, { options: ["tree", "rock", "buy"] },
    { supplies: { blade: "true" } },
    { supplies: { wood: 1, stone: 2, leaf: 2, gold: 1, gems: 0, food: 0,
      blade: false, armor: false, boat: false, nickname: "do not transmit" } },
  ]) await ask(owner, 400, { ...state, ...invalid });
  assert.equal(guide.mock.callCount(), 0);
  assert.deepEqual(await ask(owner, 200, { ...state, health: 1, hunger: 0, level: 20 }), result);
});

test("guide only sends game facts, caches identical requests and limits new generations per player", async (t) => {
  const calls: unknown[] = [];
  const { ask, owner, signup } = await start(t, async (input) => {
    calls.push(input);
    return result;
  });
  assert.deepEqual(await ask(owner), result);
  assert.deepEqual(await ask(owner), result);
  assert.deepEqual(calls, [state]);
  for (const goal of ["build", "battle", "voyage"]) {
    assert.deepEqual(await ask(owner, 200, { ...state, goal }), result);
  }
  await ask(owner, 429, { ...state, health: 10 });
  assert.equal(calls.length, 4);
  const other = await signup("other");
  assert.deepEqual(await ask(other), result);
  assert.equal(calls.length, 5);
});

test("guide reports disabled mode when a provider is not configured", async (t) => {
  const { ask, plan, owner } = await start(t);
  assert.deepEqual(await ask(owner, 503), { error: "guide_disabled" });
  assert.deepEqual(await plan(owner, 503), { error: "guide_disabled" });
});

test("parallel guide requests share one generation, but inventory changes invalidate the result", async (t) => {
  const generate = t.mock.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return result;
  });
  const { ask, owner } = await start(t, generate);
  const supplies = { wood: 0, stone: 0, leaf: 0, gold: 0, gems: 0, food: 2, blade: false, armor: false, boat: false };
  const responses = await Promise.all(Array.from({ length: 6 }, () => ask(owner, 200, { ...state, supplies })));
  for (const response of responses) assert.deepEqual(response, result);
  assert.equal(generate.mock.callCount(), 1);
  await ask(owner, 200, { ...state, supplies: { ...supplies, wood: 1 } });
  assert.equal(generate.mock.callCount(), 2);
});

test("guide hides provider errors and accepts only three distinct, offered actions before caching", async (t) => {
  let calls = 0;
  const { ask, owner } = await start(t, async () => {
    switch (++calls) {
      case 1: throw new Error("Private provider diagnostics");
      case 2: return { ...result, picks: ["tree", "rock", "tree"] };
      case 3: return { ...result, picks: ["tree", "rock", "boat"] };
      default: return result;
    }
  });
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(await ask(owner, 503), { error: "guide_unavailable" });
  }
  assert.deepEqual(await ask(owner), result);
  assert.equal(calls, 4);
});

test("guide rejects empty and oversized advice and incomplete action lists", async (t) => {
  const responses = [
    { ...result, advice: "   " },
    { ...result, advice: "가".repeat(91) },
    { ...result, picks: ["tree", "rock"] },
    { ...result, picks: state.options },
  ];
  const { ask, owner } = await start(t, async () => responses.shift()!);
  for (let i = 0; i < 4; i++) {
    assert.deepEqual(await ask(owner, 503), { error: "guide_unavailable" });
  }
  assert.equal(responses.length, 0);
});

test("designer requires an authenticated owner, trusted origin and only bounded design inputs", async (t) => {
  const generate = t.mock.fn(async () => design);
  const { owner, plan } = await start(t, undefined, generate);
  await plan({}, 401);
  await plan({ Cookie: owner.Cookie }, 403);
  await plan({ ...owner, "X-Player-Id": "wrong" }, 403);
  await plan({ ...owner, Origin: "https://example.invalid" }, 403);
  await plan(owner, 413, { ...request, prompt: "가".repeat(1024) });
  for (const invalid of [
    { prompt: "" }, { prompt: "  " }, { prompt: "가".repeat(161) }, { prompt: "등\u0000대" },
    { prompt: 1 }, { email: "not-sent@example.com" }, { inventory: { ...request.inventory, gold: -1 } },
    { stock: { ...request.stock, lamp: 1.5 } }, { stock: { ...request.stock, cabin: 10000 } },
    { stock: { ...request.stock, command: "install" } }, { inventory: { wood: 1 } },
  ]) await plan(owner, 400, { ...request, ...invalid });
  assert.equal(generate.mock.callCount(), 0);
  assert.deepEqual(await plan(owner, 200, { ...request, prompt: "가".repeat(160) }), design);
});

test("designer compiles stacks once per owner and shares the generation budget with suggestions", async (t) => {
  const calls: unknown[] = [];
  const { owner, ask, plan, signup } = await start(t, async () => result, async (input) => {
    calls.push(input);
    await new Promise((resolve) => setTimeout(resolve, 65));
    return expandDraft(draft);
  });
  const duplicates = await Promise.all([plan(owner), plan(owner, 200, { ...request, prompt: " " + request.prompt })]);
  assert.deepEqual(duplicates, [design, design]);
  assert.deepEqual(calls, [request]);
  await ask(owner);
  await plan(owner, 200, { ...request, prompt: "바닷가 등대" });
  await plan(owner, 200, { ...request, stock: { ...request.stock, plank: 1 } });
  assert.deepEqual(await ask(owner, 429, { ...state, level: 2 }), { error: "guide_limit" });
  assert.deepEqual(await plan(owner, 429, { ...request, prompt: "전망대" }), { error: "guide_limit" });
  assert.deepEqual(await plan(owner), design);
  assert.equal(calls.length, 3);
  await plan(await signup("builder"));
  assert.equal(calls.length, 4);
});

test("failed or malformed provider designs are redacted and never cached", async (t) => {
  const { owner, plan } = await start(t, undefined, async () => {
    switch (++count) {
      case 1: throw Error("private diagnostics");
      case 2: return { ...design, title: "안내 https://example.com" };
      case 3: return { ...design, parts: [stone, stone] };
      default: return design;
    }
  });
  let count = 0;
  for (let i = 0; i < 3; i++) assert.deepEqual(await plan(owner, 503), { error: "guide_unavailable" });
  assert.deepEqual(await plan(owner), design);
});

test("designer rejects unsupported, overlapping, out-of-bounds or executable output", () => {
  for (const invalid of [
    { site: "other" }, { title: "가".repeat(25) }, { title: "1" }, { command: "install" },
    { parts: [] }, { parts: [{ ...stone, kind: "tree" }] }, { parts: [{ ...stone, x: -1 }] },
    { parts: [{ ...stone, turn: 4 }] }, { parts: [{ ...stone, level: 1 }] },
    { parts: [{ ...stone, kind: "roof", x: 5 }] }, { parts: [{ ...stone, kind: "window", z: 5, turn: 3 }] },
    { parts: [stone, { ...stone, level: 1, kind: "window" }] },
    { parts: [{ ...stone, kind: "plank" }, { ...stone, x: 1 }] },
    { parts: [{ ...stone, kind: "roof" }, { ...stone, level: 1 }] },
    { parts: [{ ...stone, kind: "lamp" }, { ...stone, level: 1 }] },
    { parts: [{ ...stone, kind: "cabin" }, { ...stone, kind: "cabin", z: 3 }] },
    { parts: Array.from({ length: 33 }, (_, i) => ({ ...stone, x: i % 6, z: Math.floor(i / 6) })) },
  ]) assert.throws(() => parseBlueprint({ ...design, ...invalid }));
  assert.throws(() => expandDraft({ ...draft, stacks: [{ ...draft.stacks[0], layers: ["grant"] }] }));
  assert.throws(() => expandDraft({ ...draft, stacks: [{ ...draft.stacks[0], layers: Array(7).fill("stone") }] }));
  assert.deepEqual(parseBlueprint({ ...design, parts: [stone] }).parts, [stone]);
});

test("rotating a cabin keeps both doorway approach tiles clear", () => {
  for (const [turn, x, z] of [[0, 2, 4], [1, 0, 2], [2, 2, 0], [3, 4, 2]]) {
    const cabin = { ...stone, x: 1, z: 1, kind: "cabin", turn };
    assert.doesNotThrow(() => parseBlueprint({ ...design, parts: [stone, cabin] }));
    for (const i of [0, 1]) {
      const blocked = { ...stone, x: x + (turn % 2 ? 0 : i), z: z + (turn % 2 ? i : 0) };
      assert.throws(() => parseBlueprint({ ...design, parts: [blocked, cabin] }));
    }
  }
});

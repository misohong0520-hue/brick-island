import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { once } from "node:events";
import test, { type TestContext } from "node:test";
import { createApp } from "../src/app.js";
import { serverConfig } from "../src/config.js";
import { openDatabase } from "../src/database.js";

const baseURL = "http://127.0.0.1:3171";
const secret = randomBytes(48).toString("hex");
const providers = {
  google: { clientId: "island.apps.googleusercontent.com", clientSecret: randomBytes(24).toString("hex") },
  kakao: { clientId: "island-rest-key", clientSecret: randomBytes(24).toString("hex") },
};
type Provider = keyof typeof providers;
const endpoints = {
  google: "https://accounts.google.com/o/oauth2/v2/auth",
  kakao: "https://kauth.kakao.com/oauth/authorize",
};

// The test client may contact only our ephemeral listener. Provider traffic stays in memory.
const localFetch = globalThis.fetch;
function mockProviders(t: TestContext, kakao: { id?: number; email?: "verified" | "unverified" | "absent" } = {}) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const claims = encode({
    iss: "https://accounts.google.com", aud: providers.google.clientId, iat: now, exp: now + 600,
    sub: "10001", name: "구름", email: "cloud@example.com", email_verified: true,
  });
  const message = encode({ alg: "RS256", kid: "test" }) + "." + claims;
  const idToken = message + "." + sign("sha256", Buffer.from(message), privateKey).toString("base64url");
  const exchange = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    switch (request.url) {
      case "https://oauth2.googleapis.com/token":
      case "https://kauth.kakao.com/oauth/token": {
        const key = request.url.includes("googleapis.com") ? "google" : "kakao";
        const params = new URLSearchParams(await request.text());
        assert.equal(request.method, "POST");
        assert.equal(params.get("client_id"), providers[key].clientId);
        assert.equal(params.get("client_secret"), providers[key].clientSecret);
        assert.equal(params.get("redirect_uri"), baseURL + "/api/auth/callback/" + key);
        assert.equal(params.get("code"), key + "-code");
        assert(params.get("code_verifier"));
        return Response.json({
          access_token: key + "-access", refresh_token: key + "-refresh", token_type: "Bearer", expires_in: 3600,
          ...(key === "google" ? { id_token: idToken } : {}),
        });
      }
      case "https://www.googleapis.com/oauth2/v3/certs":
        return Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256" }] });
      case "https://kapi.kakao.com/v2/user/me":
        assert.equal(request.headers.get("authorization"), "Bearer kakao-access");
        return Response.json({
          id: kakao.id ?? 10001,
          kakao_account: {
            ...(kakao.email === "absent" ? {} : {
              email: "wave@example.com", is_email_valid: true, is_email_verified: kakao.email !== "unverified",
            }),
            profile: { nickname: "파도" },
          },
        });
      default:
        throw new Error("Unexpected OAuth request to " + new URL(request.url).origin);
    }
  };
  t.mock.method(globalThis, "fetch", exchange);
  return kakao;
}

async function start(t: TestContext, socialProviders?: Partial<typeof providers>) {
  const db = await openDatabase("memory://");
  const server = createApp(db.prisma, { baseURL, secret, socialProviders }).listen(0, "127.0.0.1");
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
  const request = (path: string, init?: RequestInit) =>
    localFetch(url + path, { ...init, redirect: "manual" });
  const begin = (provider: Provider, origin = baseURL, callbackURL = "/", session?: string) =>
    request(session === undefined ? "/auth/sign-in/social" : "/auth/link-social", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin, Cookie: session ?? "" },
      body: JSON.stringify({ provider, callbackURL, errorCallbackURL: "/?social=error", disableRedirect: true }),
    });
  async function flow(provider: Provider, session?: string) {
    const response = await begin(provider, baseURL, "/", session);
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.redirect, false);
    assert(!JSON.stringify(data).includes(providers[provider].clientSecret));
    const authorize = new URL(data.url);
    assert.equal(authorize.origin + authorize.pathname, endpoints[provider]);
    const params = authorize.searchParams;
    assert.equal(params.get("client_id"), providers[provider].clientId);
    assert.equal(params.get("redirect_uri"), baseURL + "/api/auth/callback/" + provider);
    if (provider === "kakao") {
      assert.deepEqual(params.get("scope")?.split(" "), ["profile_nickname"]);
    }
    assert.equal(params.get("code_challenge_method"), "S256");
    assert(params.get("code_challenge"));
    const state = params.get("state");
    assert(state);
    const cookie = response.headers.getSetCookie().find((entry) => entry.startsWith("brick-island.state="));
    assert(cookie && /HttpOnly/i.test(cookie));
    return (query: Record<string, string>, includeCookie = true) =>
      request("/auth/callback/" + provider + "?" + new URLSearchParams({ state, ...query }), {
        headers: includeCookie ? { Cookie: [cookie.split(";")[0], session].filter(Boolean).join("; ") } : {},
      });
  }
  async function login(provider: Provider) {
    const callback = await flow(provider);
    const result = await callback({ code: provider + "-code" });
    assert.equal(result.status, 302);
    assert.equal(new URL(result.headers.get("location")!, baseURL).href, baseURL + "/");
    const cookie = result.headers.getSetCookie().find((entry) => entry.startsWith("brick-island.session_token="));
    assert(cookie && /HttpOnly/i.test(cookie));
    const headers = { Cookie: cookie.split(";")[0] };
    const { user } = await (await request("/auth/get-session", { headers })).json();
    const saved = await (await request("/checkpoint", { headers })).json();
    assert.equal(saved.userId, user.id);
    return { headers, user, saved };
  }
  async function saveAtDock(player: Awaited<ReturnType<typeof login>>) {
    const saved = await request("/checkpoint", {
      method: "PUT",
      headers: {
        ...player.headers, "Content-Type": "application/json", Origin: baseURL,
        "X-Player-Id": player.user.id, "X-Save-Revision": "0",
      },
      body: JSON.stringify({ x: 2, z: 5, yaw: 0, visited: ["dock"] }),
    });
    assert.equal(saved.status, 200);
    return saved.json();
  }
  return { request, begin, flow, login, saveAtDock, prisma: db.prisma };
}

test("only complete provider credentials enable social login", async () => {
  const env = {
    BRICK_DATA_DIR: "memory://",
    GOOGLE_CLIENT_ID: providers.google.clientId, GOOGLE_CLIENT_SECRET: " ",
    KAKAO_CLIENT_SECRET: providers.kakao.clientSecret,
  };
  assert.deepEqual((await serverConfig(env)).auth.socialProviders, {});
  const kakao = { ...env, KAKAO_CLIENT_ID: " " + providers.kakao.clientId + " " };
  assert.deepEqual((await serverConfig(kakao)).auth.socialProviders, { kakao: providers.kakao });
  const both = { ...kakao, GOOGLE_CLIENT_SECRET: providers.google.clientSecret };
  assert.deepEqual((await serverConfig(both)).auth.socialProviders, providers);
});

test("social providers are disabled without credentials", async (t) => {
  mockProviders(t);
  const api = await start(t);
  const status = await api.request("/auth/providers");
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { google: false, kakao: false });
  for (const provider of ["google", "kakao"] as const) {
    const response = await api.begin(provider);
    assert.equal(response.status, 404);
    assert(!response.headers.has("location"));
  }
});

test("one configured provider allows only trusted requests and return URLs", async (t) => {
  mockProviders(t);
  const api = await start(t, { google: providers.google });
  assert.deepEqual(await (await api.request("/auth/providers")).json(), { google: true, kakao: false });
  assert.equal((await api.begin("google", "https://example.invalid")).status, 403);
  const alternate = await api.begin("google", "http://localhost:3171");
  assert.equal(alternate.status, 403);
  assert.equal((await alternate.json()).code, "OAUTH_ORIGIN_MISMATCH");
  const foreign = await api.begin("google", baseURL, "https://example.invalid/");
  assert(foreign.status >= 400 && foreign.status < 500);
  const extra = await api.request("/auth/sign-in/social", {
    method: "POST", headers: { Origin: baseURL, "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "google", scopes: ["profile"] }),
  });
  assert.equal(extra.status, 400);
  assert.equal((await api.begin("google")).status, 200);
  assert.equal((await api.begin("kakao")).status, 404);
});

test("cancelled consent and a lost OAuth state cookie never create a player", async (t) => {
  mockProviders(t);
  const api = await start(t, providers);
  const cancel = await api.flow("kakao");
  const response = await cancel({ error: "access_denied" });
  const target = new URL(response.headers.get("location")!, baseURL);
  assert.equal(target.origin + target.pathname, baseURL + "/");
  assert.equal(target.searchParams.get("social"), "error");
  assert.equal(target.searchParams.get("error"), "access_denied");
  const callback = await api.flow("google");
  const rejected = await callback({ code: "google-code" }, false);
  assert.equal(rejected.status, 302);
  assert(new URL(rejected.headers.get("location")!, baseURL).searchParams.has("error"));
  assert.equal(await api.prisma.user.count(), 0);
  assert.equal(await api.prisma.session.count(), 0);
});

test("Google and Kakao logins isolate saves and recover the original player's island", async (t) => {
  const profile = mockProviders(t);
  const api = await start(t, providers);
  assert.deepEqual(await (await api.request("/auth/providers")).json(), { google: true, kakao: true });
  const google = await api.login("google");
  assert.equal(google.user.email, "cloud@example.com");
  await api.saveAtDock(google);
  const kakao = await api.login("kakao");
  assert.equal(kakao.user.email, "wave@example.com");
  assert.equal(kakao.user.emailVerified, true);
  assert.notEqual(kakao.user.id, google.user.id);
  assert.equal(kakao.saved.checkpoint, null);
  const next = await api.login("google");
  assert.equal(next.user.id, google.user.id);
  assert.deepEqual(next.saved.checkpoint.visited, ["dock"]);
  // Players who previously shared their email may return with just a nickname.
  profile.email = "absent";
  const returning = await api.login("kakao");
  assert.equal(returning.user.id, kakao.user.id);
  assert.equal(returning.user.email, "wave@example.com");
  assert.equal(returning.user.emailVerified, true);
  assert.equal(await api.prisma.user.count(), 2);
  const accounts = await api.prisma.account.findMany();
  assert.equal(accounts.length, 2);
  for (const account of accounts) {
    assert.equal(account.accessToken, null);
    assert.equal(account.refreshToken, null);
    assert.equal(account.idToken, null);
  }
});

test("Kakao without email keeps a private, unverified address and the same island on return", async (t) => {
  mockProviders(t, { email: "absent" });
  const api = await start(t, providers);
  const first = await api.login("kakao");
  assert.equal(first.user.name, "파도");
  assert.match(first.user.email, /^[^@\s]+@kakao\.brick-island\.invalid$/);
  assert.notEqual(first.user.email, "10001@kakao.brick-island.invalid");
  assert.equal(first.user.emailVerified, false);
  const saved = await api.saveAtDock(first);
  const next = await api.login("kakao");
  assert.equal(next.user.id, first.user.id);
  assert.equal(next.user.email, first.user.email);
  assert.equal(next.user.emailVerified, false);
  assert.deepEqual(next.saved, saved);

  const password = randomBytes(16).toString("hex");
  for (const [path, body] of [
    ["/auth/sign-in/email", { email: first.user.email, password }],
    ["/auth/sign-up/email", { name: "파도", email: "new@KAKAO.brick-island.invalid", password }],
  ] as const) {
    const response = await api.request(path, {
      method: "POST", headers: { Origin: baseURL, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 400);
  }
  assert.equal(await api.prisma.user.count(), 1);
  assert.equal(await api.prisma.account.count(), 1);
});

for (const [description, profile] of [
  ["an unverified email", { email: "unverified" }],
  ["no email and an invalid ID", { email: "absent", id: 0 }],
] as const) {
  test(`a Kakao profile with ${description} cannot create a player or link to one`, async (t) => {
    mockProviders(t, profile);
    const api = await start(t, providers);
    const callback = await api.flow("kakao");
    const result = await callback({ code: "kakao-code" });
    assert.equal(result.status, 302);
    assert(new URL(result.headers.get("location")!, baseURL).searchParams.has("error"));
    assert.equal(await api.prisma.user.count(), 0);
    assert.equal(await api.prisma.session.count(), 0);
    const google = await api.login("google");
    const link = await api.flow("kakao", google.headers.Cookie);
    const rejected = await link({ code: "kakao-code" });
    assert.equal(rejected.status, 302);
    assert(new URL(rejected.headers.get("location")!, baseURL).searchParams.has("error"));
    assert.equal(await api.prisma.account.count({ where: { providerId: "kakao" } }), 0);
  });
}

test("explicitly linking Kakao without email preserves the Google player's verified email and save", async (t) => {
  mockProviders(t, { email: "absent" });
  const api = await start(t, providers);
  const google = await api.login("google");
  const saved = await api.saveAtDock(google);
  const link = await api.flow("kakao", google.headers.Cookie);
  const result = await link({ code: "kakao-code" });
  assert.equal(result.status, 302);
  assert.equal(new URL(result.headers.get("location")!, baseURL).href, baseURL + "/");
  const kakao = await api.login("kakao");
  assert.equal(kakao.user.id, google.user.id);
  assert.equal(kakao.user.email, "cloud@example.com");
  assert.equal(kakao.user.emailVerified, true);
  assert.deepEqual(kakao.saved, saved);
  const linked = await api.request("/auth/linked", { headers: kakao.headers });
  assert.deepEqual(await linked.json(), { google: true, kakao: true });
  assert.equal(await api.prisma.user.count(), 1);
});

test("a Kakao account without email cannot be linked to a different player", async (t) => {
  mockProviders(t, { email: "absent" });
  const api = await start(t, providers);
  const original = await api.login("kakao");
  const google = await api.login("google");
  assert.notEqual(google.user.id, original.user.id);
  const link = await api.flow("kakao", google.headers.Cookie);
  const result = await link({ code: "kakao-code" });
  assert.equal(result.status, 302);
  assert(new URL(result.headers.get("location")!, baseURL).searchParams.has("error"));
  const linked = await api.request("/auth/linked", { headers: google.headers });
  assert.deepEqual(await linked.json(), { google: true, kakao: false });
  assert.equal((await api.login("kakao")).user.id, original.user.id);
});

test("signing out while Kakao consent is pending cancels the link", async (t) => {
  mockProviders(t, { email: "absent" });
  const api = await start(t, providers);
  const google = await api.login("google");
  const link = await api.flow("kakao", google.headers.Cookie);
  const signedOut = await api.request("/auth/sign-out", {
    method: "POST", headers: { ...google.headers, Origin: baseURL, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(signedOut.status, 200);
  const result = await link({ code: "kakao-code" });
  assert.equal(result.status, 302);
  assert(new URL(result.headers.get("location")!, baseURL).searchParams.has("error"));
  assert.equal(await api.prisma.account.count({ where: { providerId: "kakao" } }), 0);
  assert.equal(await api.prisma.session.count(), 0);
});

test("an existing player must explicitly link a verified social account with matching email", async (t) => {
  mockProviders(t);
  const api = await start(t, providers);
  assert.equal((await api.request("/auth/linked")).status, 401);
  assert.equal((await api.begin("google", baseURL, "/", "")).status, 401);
  const emailAccount = await api.request("/auth/sign-up/email", {
    method: "POST", headers: { Origin: baseURL, "Content-Type": "application/json" },
    body: JSON.stringify({ name: "하늘", email: "cloud@example.com", password: randomBytes(16).toString("hex") }),
  });
  assert.equal(emailAccount.status, 200);
  const { user } = await emailAccount.json();
  const cookie = emailAccount.headers.getSetCookie().find((value) => value.startsWith("brick-island.session_token="));
  assert(cookie);
  const session = cookie.split(";")[0];
  const linked = async () => (await api.request("/auth/linked", { headers: { Cookie: session } })).json();
  const implicit = await api.flow("google");
  const rejected = await implicit({ code: "google-code" });
  assert(new URL(rejected.headers.get("location")!, baseURL).searchParams.has("error"));
  assert.deepEqual(await linked(), { google: false, kakao: false });
  const differentEmail = await api.flow("kakao", session);
  const mismatch = await differentEmail({ code: "kakao-code" });
  assert(new URL(mismatch.headers.get("location")!, baseURL).searchParams.has("error"));
  assert.deepEqual(await linked(), { google: false, kakao: false });
  const link = await api.flow("google", session);
  const success = await link({ code: "google-code" });
  assert.equal(new URL(success.headers.get("location")!, baseURL).href, baseURL + "/");
  assert.deepEqual(await linked(), { google: true, kakao: false });
  assert.equal((await api.login("google")).user.id, user.id);
  assert.equal(await api.prisma.user.count(), 1);
});

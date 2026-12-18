import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { pathToFileURL } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../src/app.js";
import { serverConfig } from "../src/config.js";
import { openDatabase } from "../src/database.js";

const baseURL = "http://127.0.0.1:3171";
const config = { baseURL, secret: randomBytes(48).toString("hex") };
const player = { name: "브릭", email: "brick@example.com", password: randomBytes(16).toString("hex") };
type Account = { cookie: string; userId: string };

async function start(directory: string, resume?: Account) {
  const database = await openDatabase(directory);
  const server = createApp(database.prisma, config).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api`;
  const auth = (path: string, body?: unknown, cookie = "", origin = baseURL) =>
    fetch(base + "/auth/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { Origin: origin, Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  async function sign(path: string, profile: unknown, origin = baseURL) {
    const response = await auth(path, profile, "", origin);
    assert.equal(response.status, 200);
    const { user } = await response.json();
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith("brick-island.session_token="));
    assert(cookie && /HttpOnly/i.test(cookie));
    assert(user.id);
    return { userId: user.id, cookie: cookie.split(";")[0] };
  }
  async function close() {
    server.close();
    await once(server, "close");
    await database.close();
  }
  const main = resume ?? await sign("sign-up/email", player).catch(async (error) => {
    await close();
    throw error;
  });
  const readRaw = (account: Account = main) =>
    fetch(base + "/checkpoint", { headers: { Cookie: account.cookie } });
  const put = (body: unknown, revision: number | string, account: Account = main, origin = baseURL) =>
    fetch(base + "/checkpoint", {
      method: "PUT",
      headers: {
        Origin: origin, Cookie: account.cookie, "Content-Type": "application/json",
        "X-Player-Id": account.userId, "X-Save-Revision": String(revision),
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  let revision = 0;
  return {
    main, auth, sign, readRaw, put, close, prisma: database.prisma,
    health: () => fetch(base + "/health"),
    async legacy() {
      const { slot, userId, revision, savedAt, ...checkpoint } =
        await database.prisma.checkpoint.findUniqueOrThrow({ where: { slot: "local" } });
      assert.deepEqual({ slot, userId, revision, savedAt }, { slot: "local", userId: null, revision: 0, savedAt: null });
      return { checkpoint };
    },
    async read() {
      const response = await readRaw();
      assert.equal(response.status, 200);
      const data = await response.json();
      assert.equal(data.userId, main.userId);
      revision = data.revision;
      return { checkpoint: data.checkpoint };
    },
    async write(body: unknown) {
      const response = await put(body, revision);
      if (response.ok) revision++;
      return response;
    },
  };
}

async function testDirectory(t: TestContext) {
  const directory = await mkdtemp(join(import.meta.dirname, ".test-save-"));
  t.after(() => {
    assert.equal(dirname(directory), import.meta.dirname);
    return rm(directory, { recursive: true });
  });
  return directory;
}

const location = { x: -3.25, z: 40, yaw: -0.1, visited: ["lighthouse", "camp", "dock"] };
const initial = {
  inventory: { wood: 0, stone: 0, leaf: 0, gold: 0 },
  depleted: {},
  selected: 0,
};
const emptyBuilds = {
  stock: { stone: 0, plank: 0, window: 0, roof: 0, lamp: 0, cabin: 0 },
  builds: [],
};
const resources = {
  ...location,
  inventory: { wood: 12, stone: 9999, leaf: 0, gold: 1 },
  depleted: { "tree-01": 1800000000000, "rock-2": 1800000000099, "cache-99": 1800000010000 },
  selected: 5,
};
const piece = { kind: "stone", x: 1, z: 3, level: 0, turn: 3 };
const construction = {
  stock: { stone: 9999, plank: 12, window: 1, roof: 4, lamp: 2, cabin: 0 },
  builds: [piece, { ...piece, kind: "lamp", level: 1 }, { kind: "cabin", x: 2, z: 7, level: 0, turn: 0 }],
};
const freshAdventure = {
  elapsed: 0, health: 100, hunger: 100, food: 2, gems: 0, blade: false, armor: false,
  xp: 0, kills: 0, opened: [], claimed: [], respawns: [0, 0, 0],
};
const adventure = {
  elapsed: 130, health: 1, hunger: 0, food: 9999, gems: 7, blade: true, armor: true,
  xp: 2147483647, kills: 35, opened: ["dock", "camp", "lighthouse"],
  claimed: ["discover", "treasure", "forge", "hunt", "home"], respawns: [0, 145, 2147483647],
};
const freshVoyage = {
  car: false, boat: false, discovered: false, cleared: false, relics: 0,
  bladeRank: 0, armorRank: 0, veins: [0, 0, 0], bossReady: 0,
};
const voyage = {
  car: true, boat: true, discovered: true, cleared: true, relics: 9999,
  bladeRank: 3, armorRank: 2, veins: [0, 135, 2147483647], bossReady: 2147483647,
};
const save = { ...resources, ...construction, adventure, voyage, x: -85.75, z: 62.5 };
const initialProgress = { ...initial, ...emptyBuilds, adventure: freshAdventure, voyage: freshVoyage };

test("development secrets survive restarts, production requires a secret and HTTPS origin", async (t) => {
  const root = pathToFileURL(await testDirectory(t) + "/");
  const production = { NODE_ENV: "production", BETTER_AUTH_URL: "https://game.example.com" };
  await assert.rejects(serverConfig(production, root), /BETTER_AUTH_SECRET/);
  await assert.rejects(serverConfig({ ...production, BETTER_AUTH_SECRET: " " }, root), /BETTER_AUTH_SECRET/);
  await assert.rejects(serverConfig({ ...production, BETTER_AUTH_SECRET: "short" }, root), /32 characters/);
  const env = { ...production, BETTER_AUTH_SECRET: config.secret };
  await assert.rejects(serverConfig({ ...env, BETTER_AUTH_URL: baseURL }, root), /HTTPS/);
  await assert.rejects(serverConfig({ ...env, BETTER_AUTH_URL: "" }, root), /BETTER_AUTH_URL/);
  const prod = await serverConfig(env, root);
  assert.equal(prod.auth.baseURL, env.BETTER_AUTH_URL);
  assert(prod.auth.secret === env.BETTER_AUTH_SECRET);
  const isolated = await serverConfig({ BRICK_DATA_DIR: "memory://", PORT: "4200" }, root);
  assert.equal(isolated.port, 4200);
  assert.equal(isolated.directory, "memory://");
  await assert.rejects(readFile(new URL(".auth-secret", root)), { code: "ENOENT" });
  const first = await serverConfig({}, root);
  assert(first.auth.secret.length >= 32);
  assert(first.auth.secret === (await serverConfig({}, root)).auth.secret);
});

test("Better Auth sessions isolate players, reject bad credentials and block stale tabs", async () => {
  const api = await start("memory://");
  try {
    const guest = { userId: api.main.userId, cookie: "" };
    const foreign = "https://example.com";
    assert.equal((await api.readRaw(guest)).status, 401);
    assert.equal((await api.put(save, 0, guest)).status, 401);
    assert.equal((await api.auth("sign-up/email", player, "", foreign)).status, 403);
    assert.equal((await api.put(save, 0, api.main, foreign)).status, 403);
    assert.equal((await api.put(save, 0, api.main, "")).status, 403);
    assert.equal((await api.auth("sign-up/email", player)).status, 422);
    const second = { ...player, email: "cabin@example.com" };
    for (const invalid of [
      { name: "   " }, { name: "a".repeat(25) }, { name: 3 }, { name: undefined },
      { password: "short" }, { email: null }, { email: "bad@" },
    ]) {
      assert.equal((await api.auth("sign-up/email", { ...second, ...invalid })).status, 400);
    }
    assert.equal((await api.auth("sign-in/email", { email: player.email, password: "wrong-password" })).status, 401);
    const current = await api.auth("get-session", undefined, api.main.cookie);
    assert.equal((await current.json()).user.id, api.main.userId);
    const empty = { userId: api.main.userId, checkpoint: null, revision: 0, savedAt: null };
    assert.deepEqual(await (await api.readRaw()).json(), empty);
    const first = await api.put(save, 0);
    assert.match(first.headers.get("cache-control") ?? "", /no-store/);
    const snapshot = await first.json();
    const savedAt = new Date(snapshot.savedAt).toISOString();
    assert.deepEqual(snapshot, { userId: api.main.userId, checkpoint: save, revision: 1, savedAt });

    const other = await api.sign("sign-up/email", second, "http://localhost:3171");
    assert.notEqual(other.userId, api.main.userId);
    assert.deepEqual(await (await api.readRaw(other)).json(), { ...empty, userId: other.userId });
    assert.equal((await api.put(save, 0, { ...other, userId: api.main.userId })).status, 403);
    assert.equal((await api.put({ ...save, userId: api.main.userId }, 0, other)).status, 400);
    assert.equal((await api.put(location, 0, other)).status, 200);
    assert.deepEqual((await (await api.readRaw(other)).json()).checkpoint, { ...location, ...initialProgress });
    assert.deepEqual(await (await api.readRaw()).json(), snapshot);

    assert.equal((await api.auth("sign-out", {}, api.main.cookie)).status, 200);
    assert.equal((await api.readRaw()).status, 401);
    assert.equal((await api.put(location, 1)).status, 401);
    const again = await api.sign("sign-in/email", { email: player.email, password: player.password });
    assert.deepEqual(await (await api.readRaw(again)).json(), snapshot);
    await api.prisma.session.updateMany({ where: { userId: other.userId }, data: { expiresAt: new Date(0) } });
    assert.equal((await api.readRaw(other)).status, 401);
    assert.equal((await api.put(save, 1, other)).status, 401);
  } finally {
    await api.close();
  }
});

test("only one concurrent save for each revision commits, including the very first one", async () => {
  const api = await start("memory://");
  try {
    for (const revision of ["", "01", "-1", "1.0", "2147483647"]) {
      assert.equal((await api.put(save, revision)).status, 400);
    }
    assert.equal((await api.put(save, 1)).status, 409);
    for (const revision of [0, 1]) {
      const responses = await Promise.all([api.put(save, revision), api.put({ ...save, x: 65 }, revision)]);
      assert.deepEqual(responses.map((res) => res.status).sort(), [200, 409]);
      const winner = await responses.find((res) => res.ok)!.json();
      assert.equal(winner.revision, revision + 1);
      assert.equal((await api.put(location, revision)).status, 409);
      assert.deepEqual(await (await api.readRaw()).json(), winner);
    }
  } finally {
    await api.close();
  }
});

test("migration keeps a stage 1 save and adds empty inventory and builds", async (t) => {
  const directory = await testDirectory(t);
  const legacy = new PGlite(directory);
  try {
    const migration = new URL("../prisma/migrations/001_checkpoint/migration.sql", import.meta.url);
    await legacy.exec(await readFile(migration, "utf8"));
    await legacy.exec(`INSERT INTO "Checkpoint" ("slot", "x", "z", "yaw", "visited")
      VALUES ('local', -3.25, 40, -0.1, ARRAY['lighthouse','camp','dock'])`);
  } finally {
    await legacy.close();
  }
  const api = await start(directory);
  try {
    assert.deepEqual(await api.legacy(), {
      checkpoint: { ...location, ...initialProgress },
    });
    assert.deepEqual(await api.read(), { checkpoint: null });
    assert.equal((await api.write(save)).status, 200);
    assert.deepEqual(await api.read(), { checkpoint: save });
    assert.deepEqual(await api.legacy(), { checkpoint: { ...location, ...initialProgress } });
  } finally {
    await api.close();
  }
});

for (const stage of [2, 3, 4, 5]) {
  test(`migration preserves the stage ${stage} save without publishing it to new players`, async (t) => {
    const directory = await testDirectory(t);
    const legacy = new PGlite(directory);
    try {
      const migrations = ["001_checkpoint", "002_resources", "003_builds", "004_adventure", "005_voyage"];
      for (const name of migrations.slice(0, stage)) {
        const migration = new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url);
        await legacy.exec(await readFile(migration, "utf8"));
      }
      await legacy.query(`INSERT INTO "Checkpoint"
        ("slot", "x", "z", "yaw", "visited", "inventory", "depleted", "selected")
        VALUES ('local', -3.25, 40, -0.1, ARRAY['lighthouse','camp','dock'], $1, $2, $3)`,
        [JSON.stringify(resources.inventory), JSON.stringify(resources.depleted), resources.selected]);
      if (stage >= 3) {
        await legacy.query('UPDATE "Checkpoint" SET "stock" = $1, "builds" = $2',
          [JSON.stringify(construction.stock), JSON.stringify(construction.builds)]);
      }
      if (stage >= 4) {
        await legacy.query('UPDATE "Checkpoint" SET "adventure" = $1', [JSON.stringify(adventure)]);
      }
      if (stage === 5) {
        await legacy.query('UPDATE "Checkpoint" SET "voyage" = $1', [JSON.stringify(voyage)]);
      }
    } finally {
      await legacy.close();
    }
    const api = await start(directory);
    try {
      assert.deepEqual(await api.read(), { checkpoint: null });
      assert.deepEqual(await api.legacy(), {
        checkpoint: {
          ...resources, ...(stage >= 3 ? construction : emptyBuilds),
          adventure: stage >= 4 ? adventure : freshAdventure, voyage: stage === 5 ? voyage : freshVoyage,
        },
      });
    } finally {
      await api.close();
    }
  });
}

test("voyage and earlier progress survive a PostgreSQL restart and legacy PUTs", async (t) => {
  const directory = await testDirectory(t);
  let api = await start(directory);
  try {
    assert.deepEqual(await (await api.health()).json(), { ok: true });
    assert.deepEqual(await api.read(), { checkpoint: null });
    assert.deepEqual((await (await api.write(location)).json()).checkpoint, { ...location, ...initialProgress });
    await t.test("remote island and dungeon coordinates include both edges of the map", async () => {
      for (const x of [-100, 100]) {
        const edge = { ...save, x, z: -x };
        assert.equal((await api.write(edge)).status, 200);
        assert.deepEqual(await api.read(), { checkpoint: edge });
      }
    });
    const builds = Array.from({ length: 240 }, (_, i) => ({
      kind: "window", x: Math.floor(i / 20) - 12, z: i % 20 - 10, level: 5, turn: i % 4,
    }));
    await t.test("the full 240-piece list fits with cooldowns, the 241st is rejected", async () => {
      const depleted = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`tree-${i}`, 1800000000000]));
      const full = { ...save, builds, depleted };
      assert.equal((await api.write(full)).status, 200);
      assert.equal((await api.write({ ...full, builds: [...builds, piece] })).status, 400);
      assert.deepEqual(await api.read(), { checkpoint: full });
    });
    const result = await api.write(save);
    assert.equal(result.status, 200);
    assert.deepEqual((await result.json()).checkpoint, save);
    await t.test("voyage requires adventure and validates every field before writing any changes", async () => {
      assert.equal((await api.write({ ...save, adventure: undefined })).status, 400);
      for (const fields of [
        ...Object.keys(voyage).map((key) => ({ [key]: undefined })),
        { car: 1 }, { boat: "yes" }, { discovered: 0 }, { cleared: null },
        { relics: -1 }, { relics: 0.1 }, { relics: 10000 },
        { bladeRank: -1 }, { bladeRank: 0.5 }, { bladeRank: 4 },
        { armorRank: -1 }, { armorRank: 0.5 }, { armorRank: 4 },
        { veins: [0, 1] }, { veins: [0, 1, 2, 3] }, { veins: [0, 0, -1] },
        { veins: [0, 0.5, 0] }, { veins: [2147483648, 0, 0] },
        { bossReady: -1 }, { bossReady: 0.5 }, { bossReady: 2147483648 }, { extra: 1 },
      ]) {
        const payload = { ...save, x: 1, voyage: { ...voyage, ...fields } };
        assert.equal((await api.write(payload)).status, 400, Object.keys(fields).join());
      }
      assert.deepEqual(await api.read(), { checkpoint: save });
    });
    await t.test("adventure updates require all fields and reject invalid counters and duplicate rewards", async () => {
      assert.equal((await api.write({ ...resources, adventure })).status, 400);
      for (const fields of [
        { health: 0 }, { health: 101 }, { health: 42.5 }, { hunger: -1 }, { hunger: 101 },
        { food: -1 }, { gems: 10000 }, { blade: 1 }, { armor: "false" },
        { xp: 2147483648 }, { kills: -1 }, { elapsed: 1.5 },
        { opened: ["camp", "camp"] }, { opened: ["harbor"] },
        { claimed: ["hunt", "hunt"] }, { claimed: ["rare"] },
        { respawns: [0, 1] }, { respawns: [0, 1, 2, 3] }, { respawns: [0, -1, 0] },
        { respawns: [0, 2147483648, 0] }, { respawns: [0, 0.5, 0] },
        { respawns: undefined }, { extra: 1 },
      ]) {
        const payload = { ...save, x: 1, adventure: { ...adventure, ...fields } };
        assert.equal((await api.write(payload)).status, 400, JSON.stringify(fields));
      }
      assert.deepEqual(await api.read(), { checkpoint: save });
    });
    await t.test("invalid updates leave the last save intact", async () => {
      for (const payload of [
        "{",
        {},
        { ...save, x: -100.01 },
        { ...save, x: 100.01 },
        { ...save, z: -100.01 },
        { ...save, z: 100.01 },
        { ...save, z: "3" },
        { ...save, yaw: 1001 },
        { ...save, visited: ["cave"] },
        { ...save, visited: ["dock", "dock"] },
        { ...save, slot: "another" },
        { ...location, selected: 0 },
        { ...save, selected: 6 },
        { ...save, selected: -1 },
        { ...save, selected: 1.5 },
        { ...save, inventory: { ...save.inventory, wood: -1 } },
        { ...save, inventory: { ...save.inventory, gold: 10000 } },
        { ...save, inventory: { ...save.inventory, stone: 1.25 } },
        { ...save, inventory: { ...save.inventory, sand: 1 } },
        { ...save, inventory: { wood: 1 } },
        { ...save, depleted: [] },
        { ...save, depleted: { ["__proto__"]: 1 } },
        { ...save, depleted: { "tree-100": 1 } },
        { ...save, depleted: { "ore-1": 1 } },
        { ...save, depleted: { "cache-0": 0 } },
        { ...save, depleted: { "rock-1": -1 } },
        { ...save, depleted: { "rock-1": 0.25 } },
        { ...save, depleted: { "tree-12": "1800000000000" } },
        { ...resources, stock: save.stock },
        { ...resources, builds: save.builds },
        { ...location, ...construction },
        { ...save, stock: { stone: 0 } },
        { ...save, stock: { ...save.stock, floor: 0 } },
        { ...save, stock: { ...save.stock, roof: -1 } },
        { ...save, stock: { ...save.stock, cabin: 0.5 } },
        { ...save, stock: { ...save.stock, plank: 10000 } },
        { ...save, builds: [piece, { ...piece, turn: 2, kind: "plank" }] },
        ...[
          { x: -22 }, { z: 22 }, { x: 1.5 }, { level: -1 }, { level: 6 }, { level: 0.1 },
          { turn: 4 }, { turn: -1 }, { turn: 0.5 }, { kind: "house" }, { extra: 1 },
        ].map((fields) => ({ ...save, builds: [{ ...piece, ...fields }] })),
      ]) {
        assert.equal((await api.write(payload)).status, 400, JSON.stringify(payload));
      }
      assert.equal((await api.write({ text: "a".repeat(32769) })).status, 413);
      assert.deepEqual(await api.read(), { checkpoint: save });
    });
  } finally {
    await api.close();
  }
  api = await start(directory, api.main);
  try {
    assert.deepEqual(await api.read(), { checkpoint: save });
    const reset = { x: 0, z: 0, yaw: 0, visited: [] };
    const legacyUpdate = await api.write(reset);
    assert.deepEqual((await legacyUpdate.json()).checkpoint, { ...save, ...reset });
    assert.deepEqual(await api.read(), { checkpoint: { ...save, ...reset } });
    assert.equal((await api.write({ ...reset, ...initial })).status, 200);
    assert.deepEqual(await api.read(), { checkpoint: { ...reset, ...initial, ...construction, adventure, voyage } });
    const stage3 = { ...reset, ...initial, ...emptyBuilds };
    assert.equal((await api.write(stage3)).status, 200);
    assert.deepEqual(await api.read(), { checkpoint: { ...stage3, adventure, voyage } });
    const stage4 = { ...stage3, adventure: freshAdventure };
    assert.equal((await api.write(stage4)).status, 200);
    assert.deepEqual(await api.read(), { checkpoint: { ...stage4, voyage } });
    const newGame = { ...reset, ...initialProgress };
    assert.equal((await api.write(newGame)).status, 200);
    assert.deepEqual(await api.read(), { checkpoint: newGame });
  } finally {
    await api.close();
  }
});

import express, { type ErrorRequestHandler } from "express";
import { fromNodeHeaders, toNodeHandler } from "better-auth/node";
import { z } from "zod";
import { allowedOrigins, createAuth, type AuthConfig } from "./auth.js";
import { Prisma, type PrismaClient } from "./generated/prisma/client.js";
import { shopRouter } from "./shop.js";
import { guideRouter, type GenerateGuide } from "./guide.js";
import { build, inventory, quantity, stock } from "./building.js";
import type { GenerateBlueprint } from "./blueprint.js";
import type { TossKeys } from "./toss.js";

const position = z.number().min(-100).max(100);
const landmarks = z.array(z.enum(["dock", "lighthouse", "camp"]))
  .max(3)
  .refine((places) => new Set(places).size === places.length);
const location = z.strictObject({
  x: position,
  z: position,
  yaw: z.number().min(-1000).max(1000),
  visited: landmarks,
});

const resourceId = /^(tree|rock|cache)-[0-9]{1,2}$/;
// Check the original keys before z.record drops special keys such as __proto__.
const regrowth = z.unknown()
  .refine((value) => value !== null && typeof value === "object" &&
    Object.keys(value).every((id) => resourceId.test(id)))
  .pipe(z.record(z.string(), z.int().positive()));
const resources = location.extend({
  inventory,
  depleted: regrowth,
  selected: z.int().min(0).max(5),
});

const counter = z.int32().min(0);
const adventure = z.strictObject({
  elapsed: counter,
  health: z.int().min(1).max(100),
  hunger: z.int().min(0).max(100),
  food: quantity,
  gems: quantity,
  blade: z.boolean(),
  armor: z.boolean(),
  xp: counter,
  kills: counter,
  opened: landmarks,
  claimed: z.array(z.enum(["discover", "treasure", "forge", "hunt", "home"]))
    .max(5)
    .refine((quests) => new Set(quests).size === quests.length),
  respawns: z.array(counter).length(3),
});
const construction = resources.extend({
  stock,
  builds: z.array(build).max(240).refine((pieces) => {
    const anchors = pieces.map(({ x, z, level }) => `${x},${z},${level}`);
    return new Set(anchors).size === anchors.length;
  }),
});
const rank = z.int().min(0).max(3);
const voyage = z.strictObject({
  car: z.boolean(),
  boat: z.boolean(),
  discovered: z.boolean(),
  cleared: z.boolean(),
  relics: quantity,
  bladeRank: rank,
  armorRank: rank,
  veins: z.array(counter).length(3),
  bossReady: counter,
});
// Stage 4 omits voyage. New clients must supply both adventure and voyage together.
const progress = construction.extend({ adventure, voyage: voyage.optional() });
// Preserve partial payloads from older game versions without erasing later progress.
const checkpoint = z.union([progress, construction, resources, location]);

const select = {
  x: true, z: true, yaw: true, visited: true,
  inventory: true, depleted: true, selected: true,
  stock: true, builds: true, adventure: true, voyage: true,
  revision: true, savedAt: true,
} as const;

type SavedGame = Prisma.CheckpointGetPayload<{ select: typeof select }>;

function snapshot(userId: string, value: SavedGame | null) {
  if (!value) return { checkpoint: null, userId, revision: 0, savedAt: null };
  const { revision, savedAt, ...checkpoint } = value;
  return { checkpoint, userId, revision, savedAt };
}

export function createApp(prisma: PrismaClient, config: AuthConfig & {
  toss?: TossKeys; guide?: GenerateGuide; blueprint?: GenerateBlueprint;
}) {
  const auth = createAuth(prisma, config);
  const origins = allowedOrigins(config.baseURL);
  const app = express();
  app.disable("x-powered-by");
  app.disable("etag");
  app.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    const origin = req.get("Origin");
    if ((origin || req.method === "PUT" || req.method === "POST") && !origins.includes(origin ?? "")) {
      res.status(403).json({ error: "untrusted_origin" });
      return;
    }
    next();
  });

  // Better Auth reads the original request stream. Keep a narrow route allowlist.
  const handler = toNodeHandler(auth);
  app.get("/api/auth/providers", (_req, res) => {
    res.json({ google: !!config.socialProviders?.google, kakao: !!config.socialProviders?.kakao });
  });
  app.get("/api/auth/get-session", handler);
  app.get(["/api/auth/callback/google", "/api/auth/callback/kakao"], handler);
  app.post(["/api/auth/sign-up/email", "/api/auth/sign-in/email", "/api/auth/sign-out",
    "/api/auth/sign-in/social"], handler);

  app.get("/api/health", async (_req, res) => {
    await prisma.checkpoint.count();
    res.json({ ok: true });
  });

  app.use(["/api/checkpoint", "/api/auth/linked", "/api/auth/link-social", "/api/shop", "/api/guide"], async (req, res, next) => {
    const session = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      query: { disableRefresh: true },
    });
    if (!session) {
      res.status(401).json({ error: "authentication_required" });
      return;
    }
    if (req.get("X-Player-Id") && req.get("X-Player-Id") !== session.user.id) {
      res.status(403).json({ error: "player_changed" });
      return;
    }
    res.locals.userId = session.user.id;
    next();
  });

  app.use("/api/shop", shopRouter(prisma, config.toss));
  app.use("/api/guide", guideRouter(config.guide, config.blueprint));
  app.post("/api/auth/link-social", handler);
  app.get("/api/auth/linked", async (_req, res) => {
    const accounts = await prisma.account.findMany({
      where: { userId: res.locals.userId }, select: { providerId: true },
    });
    const linked = new Set(accounts.map((a) => a.providerId));
    res.json({ google: linked.has("google"), kakao: linked.has("kakao") });
  });

  app.get("/api/checkpoint", async (_req, res) => {
    const userId: string = res.locals.userId;
    const value = await prisma.checkpoint.findUnique({ where: { userId }, select });
    res.json(snapshot(userId, value));
  });

  app.put("/api/checkpoint", express.json({ limit: "32kb" }), async (req, res) => {
    const userId: string = res.locals.userId;
    // A stale tab may inherit a newer login cookie. Never pick the owner from a header.
    if (req.get("X-Player-Id") !== userId) {
      res.status(403).json({ error: "player_changed" });
      return;
    }
    const expected = req.get("X-Save-Revision") ?? "";
    const revision = Number(expected);
    if (!/^(0|[1-9]\d{0,9})$/.test(expected) || revision >= 2147483647) {
      res.status(400).json({ error: "invalid_revision" });
      return;
    }
    const parsed = checkpoint.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "invalid_checkpoint" });
      return;
    }
    // The unique owner and conditional update serialize initial and subsequent saves.
    const data = { ...parsed.data, revision: revision + 1, savedAt: new Date() };
    try {
      const value = revision === 0
        ? await prisma.checkpoint.create({ data: { slot: "player:" + userId, userId, ...data }, select })
        : await prisma.checkpoint.update({ where: { userId, revision }, data, select });
      res.json(snapshot(userId, value));
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === (revision === 0 ? "P2002" : "P2025")) {
        res.status(409).json({ error: "revision_conflict" });
        return;
      }
      throw error;
    }
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    if (error.status >= 400 && error.status < 500) {
      res.status(error.status).json({ error: "invalid_request" });
      return;
    }
    console.error("Brick Island API unavailable");
    res.status(503).json({ error: "database_unavailable" });
  };
  app.use(onError);
  return app;
}

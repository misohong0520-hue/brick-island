import { createHash } from "node:crypto";
import express from "express";
import { z } from "zod";
import { blueprintInput, parseBlueprint, type GenerateBlueprint } from "./blueprint.js";
import { quantity } from "./building.js";

// The game calculates eligibility. Only this closed vocabulary can reach the model.
export const activities = {
  eat: "야자열매 먹기", reward: "일지에서 달성한 퀘스트 보상 받기",
  discover: "새 명소 찾기", chest: "남아 있는 보물상자 열기",
  tree: "도끼로 야자수에서 목재와 야자잎 채집", rock: "곡괭이로 바위에서 돌 채집",
  gold: "황금 블록 채집", cabin: "바닷가 오두막 설치", build: "건축 부품 배치와 정리",
  blade: "강철 검 제작", armor: "수정 갑옷 제작", crab: "브릭 게 사냥",
  upgrade: "장비 강화", boat: "브릭 보트 조립", sail: "수정섬으로 항해",
  park: "버기에서 내리기", land: "보트에서 상륙", mine: "수정 광맥 채굴",
  cave: "수정 동굴 입장", boss: "수정 수호자와 전투", exit: "동굴 나가기",
  return: "본섬으로 돌아가기", map: "지도 살펴보기", bag: "보유 재료 확인",
} as const;

const option = z.enum(Object.keys(activities) as (keyof typeof activities)[]);
const unique = (ids: string[]) => new Set(ids).size === ids.length;
const inputSchema = z.strictObject({
  goal: z.enum(["next", "build", "battle", "voyage"]),
  zone: z.enum(["home", "island", "sea", "cave"]),
  health: z.int().min(1).max(100),
  hunger: z.int().min(0).max(100),
  level: z.int().min(1).max(20),
  options: z.array(option).min(3).max(5).refine(unique),
  supplies: z.strictObject({
    wood: quantity, stone: quantity, leaf: quantity, gold: quantity, gems: quantity, food: quantity,
    blade: z.boolean(), armor: z.boolean(), boat: z.boolean(),
  }).optional(),
});
const resultSchema = z.strictObject({
  advice: z.string().trim().min(1).max(90).regex(/[가-힣]/).refine((s) => !/[<>\p{Cc}]|https?:|www\./iu.test(s)),
  picks: z.array(option).length(3).refine(unique),
});
export type GuideInput = z.infer<typeof inputSchema>;
export type GenerateGuide = (input: GuideInput) => Promise<unknown>;

// Both endpoints share the same quota. Keep prompts out of the cache keys.
export function guideRouter(guide?: GenerateGuide, blueprint?: GenerateBlueprint) {
  const router = express.Router();
  const cache = new Map<string, { until: number; result: Promise<unknown> }>();
  const calls: { player: string; time: number }[] = [];

  function route<T>(
    path: string,
    schema: z.ZodType<T>,
    generate: ((input: T) => Promise<unknown>) | undefined,
    validate: (output: unknown, input: T) => unknown,
  ) {
    router.post(path, express.json({ limit: "2kb" }), async (req, res) => {
      const parsed = schema.safeParse(req.body);
      const player: string = res.locals.userId;
      if (req.get("X-Player-Id") !== player) return res.status(403).json({ error: "player_changed" });
      if (!parsed.success) return res.status(400).json({ error: "invalid_request" });
      if (!generate) return res.status(503).json({ error: "guide_disabled" });
      const input = parsed.data;
      const key = createHash("sha256").update(JSON.stringify([path, player, input])).digest("hex");
      await serve(res, player, key, async () => validate(await generate(input), input));
    });
  }

  async function serve(res: express.Response, player: string, key: string, generate: () => Promise<unknown>) {
    const now = Date.now();
    while (calls.length && calls[0].time <= now - 86_400_000) calls.shift();
    for (const [key, item] of cache) if (item.until <= now) cache.delete(key);
    let entry = cache.get(key);
    if (!entry) {
      const recent = calls.filter((c) => c.player === player && c.time > now - 60_000);
      const retryAt = calls.length >= 100 ? calls[0].time + 86_400_000
        : recent.length >= 4 ? recent[0].time + 60_000 : 0;
      if (retryAt) {
        res.set("Retry-After", String(Math.ceil((retryAt - now) / 1000)));
        return res.status(429).json({ error: "guide_limit" });
      }
      calls.push({ player, time: now });
      entry = { result: generate(), until: now + 300_000 };
      cache.set(key, entry);
    }
    try {
      res.json(await entry.result);
    } catch {
      if (cache.get(key) === entry) cache.delete(key);
      res.status(503).json({ error: "guide_unavailable" });
    }
  }

  route("/", inputSchema, guide, (data, input) => {
    const choice = resultSchema.parse(data);
    if (!choice.picks.every((id) => input.options.includes(id))) throw Error("Invalid selection");
    return choice;
  });
  route("/blueprint", blueprintInput, blueprint, parseBlueprint);
  return router;
}

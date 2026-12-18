import { z } from "zod";
import { build, inventory, stock } from "./building.js";

export const blueprintInput = z.strictObject({
  prompt: z.string().trim().min(1).max(160)
    .transform((s) => s.replace(/[\t\r\n]/g, " "))
    .refine((s) => !/[\p{Cc}\p{Cf}]/u.test(s)),
  inventory, stock,
});
export type GenerateBlueprint = (input: z.infer<typeof blueprintInput>) => Promise<unknown>;

const site = z.enum(["nearby", "palm", "coast"]);
const cell = z.int().min(0).max(5);
const part = build.extend({ x: cell, z: cell });
const blueprint = z.strictObject({
  title: z.string().trim().min(1).max(24).regex(/^[가-힣0-9 ]+$/).regex(/[가-힣]/),
  site,
  parts: z.array(part).min(1).max(32),
});

// Gemini composes stacks in a local plan, never world coordinates or game commands.
// Use a restricted JSON schema for generation and independently check the resulting parts.
const draft = z.strictObject({
  title: z.string(), site,
  stacks: z.array(z.strictObject({
    x: cell, z: cell, turn: build.shape.turn,
    layers: z.array(build.shape.kind).min(1).max(6),
  })).min(1).max(16),
});
export const draftSchema = z.toJSONSchema(draft, { target: "openapi-3.0" });

export function expandDraft(data: unknown) {
  const { title, site, stacks } = draft.parse(data);
  const parts: z.infer<typeof part>[] = [];
  for (const { x, z, turn, layers } of stacks) {
    // A stone foundation under a two-cell wall needs two full, separately priced bricks.
    let wide = false;
    for (let level = layers.length - 1; level >= 0; level--) {
      const kind = layers[level];
      parts.push({ x, z, turn, level, kind });
      if (kind === "stone" && wide) {
        parts.push({ x: x + 1 - turn % 2, z: z + turn % 2, turn, level, kind });
      }
      if (kind === "plank" || kind === "window" || kind === "roof") wide = true;
    }
  }
  return { title, site, parts };
}

// Each occupied cell records the next supported level, or -1 when sealed.
// The client separately checks terrain, approach paths, ownership and supplies at commit time.
export function parseBlueprint(data: unknown) {
  const plan = blueprint.parse(data);
  const height = new Int8Array(36);
  const cabin = plan.parts.find((b) => b.kind === "cabin");
  if (cabin) {
    if (cabin.level || plan.parts.filter((b) => b.kind === "cabin").length > 1) throw Error("Invalid cabin");
    // Preserve the two tiles at the rotated entrance even if another stack was listed first.
    for (const i of [1, 2]) {
      const x = cabin.x + [i, -1, i, 3][cabin.turn];
      const z = cabin.z + [3, i, -1, i][cabin.turn];
      if (x >= 0 && x < 6 && z >= 0 && z < 6) height[z * 6 + x] = -1;
    }
  }
  plan.parts.sort((a, b) => a.level - b.level);
  for (const { x, z, turn, kind, level } of plan.parts) {
    const w = kind === "cabin" ? 4 : kind === "stone" || kind === "lamp" ? 1 : 2;
    const d = kind === "cabin" ? 3 : 1;
    const right = x + (turn % 2 ? d : w);
    const end = z + (turn % 2 ? w : d);
    if (right > 6 || end > 6) throw Error("Part outside blueprint");
    const supports = kind === "stone" || kind === "plank" || kind === "window";
    for (let row = z; row < end; row++) {
      for (let col = x; col < right; col++) {
        const index = row * 6 + col;
        if (height[index] !== level) throw Error("Invalid support or overlap");
        height[index] = supports ? level + 1 : -1;
      }
    }
  }
  return plan;
}

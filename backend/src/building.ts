import { z } from "zod";

// Saved pieces and AI drafts use the same materials, recipes and quarter turns.
export const quantity = z.int().min(0).max(9999);
export const inventory = z.strictObject({ wood: quantity, stone: quantity, leaf: quantity, gold: quantity });
export const stock = z.strictObject({
  stone: quantity, plank: quantity, window: quantity, roof: quantity, lamp: quantity, cabin: quantity,
});
const cell = z.int().min(-21).max(21);
export const build = z.strictObject({
  kind: stock.keyof(),
  x: cell,
  z: cell,
  level: z.int().min(0).max(5),
  turn: z.int().min(0).max(3),
});

import { createHash, randomUUID } from "node:crypto";
import express, { type RequestHandler } from "express";
import { z } from "zod";
import { Prisma, type PrismaClient } from "./generated/prisma/client.js";
import { confirmPayment, testTossKeys, type TossKeys } from "./toss.js";

const product = { id: "aurora", name: "오로라 탐험복", amount: 1000 } as const;
const newOrder = z.strictObject({ productId: z.literal(product.id) });
const orderRef = z.strictObject({ orderId: z.string().regex(/^[a-zA-Z0-9_=-]{6,64}$/) });
const confirmation = orderRef.extend({
  amount: z.literal(product.amount),
  paymentKey: z.string().min(1).max(200).regex(/^[^\s\p{Cc}\p{Cs}]+$/u),
});
const outfit = z.strictObject({ equipped: z.boolean() });

export function shopRouter(prisma: PrismaClient, config?: TossKeys) {
  const router = express.Router();
  const keys = testTossKeys(config);
  const keyScope = keys && createHash("sha256").update(keys.secretKey).digest("hex");
  const orders = prisma.shopOrder;
  const owner = (userId: string) => ({ userId, productId: product.id });

  router.get("/", async (_req, res) => {
    const recent = await orders.findMany({
      where: owner(res.locals.userId),
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { orderId: true, status: true, amount: true, createdAt: true, approvedAt: true, equipped: true },
    });
    // DONE permanently prevents later orders for this product, including after a save reset.
    const purchase = recent.find((order) => order.status === "DONE");
    res.json({
      enabled: !!keys, product, owned: !!purchase, equipped: purchase?.equipped ?? false,
      orders: recent.map(({ equipped, ...order }) => order),
    });
  });

  router.use((req, res, next) => {
    if (req.get("X-Player-Id") !== res.locals.userId) return res.status(403).json({ error: "player_changed" });
    next();
  }, express.json({ limit: "4kb" }));

  router.put("/outfit", async (req, res) => {
    const parsed = outfit.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_request" });
    const { count } = await orders.updateMany({
      where: { ...owner(res.locals.userId), status: "DONE" }, data: parsed.data,
    });
    if (!count) return res.status(403).json({ error: "outfit_not_owned" });
    res.json(parsed.data);
  });

  // Only abandon an unclaimed local order. Never issue a cancellation to Toss.
  router.post("/cancel", async (req, res) => {
    const parsed = orderRef.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_request" });
    const where = { ...owner(res.locals.userId), ...parsed.data };
    const { count } = await orders.updateMany({ where: { ...where, status: "PENDING" }, data: { status: "CANCELED" } });
    if (count) return res.json({ canceled: true });
    if (!await orders.count({ where })) return res.status(404).json({ error: "order_not_found" });
    res.status(409).json({ error: "order_conflict" });
  });

  router.post("/orders", async (req, res) => {
    if (!keys) return res.status(503).json({ error: "payments_disabled" });
    if (!newOrder.safeParse(req.body).success) return res.status(400).json({ error: "invalid_request" });
    const userId: string = res.locals.userId;
    const orderId = randomUUID();
    // The partial unique index serializes simultaneous purchases across tabs.
    const { count } = await orders.createMany({
      data: { ...owner(userId), orderId, amount: product.amount }, skipDuplicates: true,
    });
    if (!count) {
      const active = await orders.findFirst({
        where: { ...owner(userId), status: { in: ["PENDING", "CONFIRMING", "DONE"] } },
        select: { status: true },
      });
      const error = active?.status === "DONE" ? "already_owned"
        : active?.status === "CONFIRMING" ? "payment_pending" : "order_pending";
      return res.status(409).json({ error });
    }
    res.status(201).json({
      orderId, orderName: product.name, amount: product.amount, clientKey: keys.clientKey,
      customerKey: createHash("sha256").update("brick-island:toss:" + userId).digest("base64url"),
    });
  });

  // PGlite uses one process. Coalesce simultaneous retries here, keeping the durable
  // claim and Toss idempotency key in the DB so a process restart is safe.
  const inFlight = new Set<string>();
  const confirm = (retry: boolean): RequestHandler => async (req, res) => {
    if (!keys) return res.status(503).json({ error: "payments_disabled" });
    const parsed = retry ? orderRef.safeParse(req.body) : confirmation.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "invalid_request" });
    const { orderId, paymentKey: suppliedKey }: { orderId: string; paymentKey?: string } = parsed.data;
    const where = { ...owner(res.locals.userId), orderId };
    const order = await orders.findUnique({ where });
    if (!order) return res.status(404).json({ error: "order_not_found" });
    const paymentKey = suppliedKey ?? order.paymentKey;
    if (!paymentKey || order.amount !== product.amount || (order.paymentKey && order.paymentKey !== paymentKey)) {
      return res.status(409).json({ error: "order_conflict" });
    }
    if (order.status === "DONE") return res.json({ owned: true, equipped: order.equipped });
    if (inFlight.has(orderId) || (!retry && order.status === "CONFIRMING")) {
      return res.status(409).json({ error: "payment_pending" });
    }
    if (order.status !== (retry ? "CONFIRMING" : "PENDING")) {
      return res.status(409).json({ error: "order_conflict" });
    }
    inFlight.add(orderId);
    try {
      if (!retry) {
        // Commit the immutable payment key before any outbound request.
        const claim = await orders.updateMany({
          where: { ...where, status: "PENDING", paymentKey: null },
          data: { status: "CONFIRMING", paymentKey, keyScope },
        });
        if (!claim.count) return res.status(409).json({ error: "order_conflict" });
      }
      const payment = { orderId, paymentKey, amount: order.amount };
      // Toss guarantees idempotency for 15 days under the same API key. Leave a day of margin.
      const canRetry = order.keyScope === keyScope && Date.now() - order.createdAt.getTime() < 14 * 86_400_000;
      const mode = !retry ? "confirm" : canRetry ? "retry" : "lookup";
      const outcome = await confirmPayment(keys, payment, mode);
      if (outcome.status === "CONFIRMING") return res.status(502).json({ error: "payment_pending" });
      const result = await orders.updateMany({
        where: { ...where, status: "CONFIRMING", paymentKey },
        data: outcome.status === "DONE" ? { ...outcome, equipped: true } : outcome,
      });
      if (!result.count) return res.status(409).json({ error: "order_conflict" });
      if (outcome.status === "FAILED") return res.status(400).json({ error: "payment_failed" });
      res.json({ owned: true, equipped: true });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return res.status(409).json({ error: "order_conflict" });
      }
      throw error;
    } finally {
      inFlight.delete(orderId);
    }
  };
  router.post("/confirm", confirm(false));
  router.post("/retry", confirm(true));
  return router;
}

import { z } from "zod";

const testKeys = z.object({
  clientKey: z.string().trim().regex(/^test_ck_[a-zA-Z0-9_-]+$/),
  secretKey: z.string().trim().regex(/^test_sk_[a-zA-Z0-9_-]+$/),
});
export type TossKeys = z.infer<typeof testKeys>;

export function testTossKeys(keys: unknown) {
  return testKeys.safeParse(keys).data;
}

type Payment = { orderId: string; paymentKey: string; amount: number };
const pending = { status: "CONFIRMING" } as const;
const failed = { status: "FAILED" } as const;
type Outcome = typeof pending | typeof failed | { status: "DONE"; approvedAt: Date };
const paymentsUrl = "https://api.tosspayments.com/v1/payments";

// Leave transport errors, unknown responses and processing conflicts open for reconciliation.
const declined = new Set([
  "REJECT_CARD_PAYMENT", "REJECT_CARD_COMPANY", "REJECT_ACCOUNT_PAYMENT",
  "REJECT_TOSSPAY_INVALID_ACCOUNT", "INVALID_REJECT_CARD", "INVALID_CARD_EXPIRATION",
  "INVALID_STOPPED_CARD", "INVALID_CARD_LOST_OR_STOLEN", "INVALID_CARD_NUMBER",
  "EXCEED_MAX_AUTH_COUNT", "EXCEED_MAX_PAYMENT_AMOUNT", "EXCEED_MAX_DAILY_PAYMENT_COUNT",
  "EXCEED_MAX_ONE_DAY_AMOUNT", "EXCEED_MAX_MONTHLY_PAYMENT_AMOUNT", "EXCEED_MAX_AMOUNT",
]);
const invalidSession = new Set(["INVALID_REQUEST", "NOT_FOUND_PAYMENT", "NOT_FOUND_PAYMENT_SESSION"]);

function verify(body: unknown, payment: Payment): Outcome {
  const parsed = z.object({
    status: z.string(),
    orderId: z.literal(payment.orderId),
    paymentKey: z.literal(payment.paymentKey),
    totalAmount: z.literal(payment.amount),
    currency: z.literal("KRW"),
    approvedAt: z.iso.datetime({ offset: true }).nullish(),
  }).safeParse(body);
  if (!parsed.success) return pending;
  const { status, approvedAt } = parsed.data;
  if (status === "DONE") return { status, approvedAt: approvedAt ? new Date(approvedAt) : new Date() };
  if (["ABORTED", "EXPIRED", "CANCELED"].includes(status)) return failed;
  return pending;
}

export async function confirmPayment(keys: TossKeys, payment: Payment, mode: "confirm" | "retry" | "lookup"): Promise<Outcome> {
  const authorization = "Basic " + Buffer.from(keys.secretKey + ":").toString("base64");
  try {
    if (mode !== "lookup") {
      const response = await fetch(paymentsUrl + "/confirm", {
        method: "POST",
        headers: {
          Authorization: authorization,
          "Content-Type": "application/json",
          "Idempotency-Key": payment.orderId,
        },
        body: JSON.stringify(payment),
        signal: AbortSignal.timeout(60_000),
        redirect: "error",
      });
      const body = await response.json().catch(() => null);
      const result = response.ok ? verify(body, payment) : pending;
      if (result.status !== "CONFIRMING") return result;
      const code = z.object({ code: z.string() }).safeParse(body).data?.code;
      // A missing session after a timeout cannot establish whether the first request succeeded.
      if ([400, 403, 404].includes(response.status) && code &&
          (declined.has(code) || (mode === "confirm" && invalidSession.has(code)))) return failed;
      if (mode === "confirm" && code !== "ALREADY_PROCESSED_PAYMENT" && code !== "ALREADY_COMPLETED_PAYMENT") {
        return pending;
      }
    }
    // A duplicate or a cached error is not proof of payment. Check the same order.
    const lookup = await fetch(paymentsUrl + "/orders/" + payment.orderId, {
      method: "GET",
      headers: { Authorization: authorization },
      signal: AbortSignal.timeout(60_000),
      redirect: "error",
    });
    const body = await lookup.json();
    return lookup.ok ? verify(body, payment) : pending;
  } catch {
    return pending;
  }
}

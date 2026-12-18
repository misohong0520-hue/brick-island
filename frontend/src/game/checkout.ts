import { shopApi, ShopError, type Shop } from './shop'

type Order = {
  orderId: string
  orderName: string
  amount: number
  customerKey: string
  clientKey: string
}
type Attempt = Pick<Order, 'orderId' | 'amount'> & { playerId: string; state: string }
const pendingKey = 'brick-island:checkout:v1'

// Toss Payments v2 redirect flow. The two return URLs work in desktop and mobile browsers.
export async function openCheckout(playerId: string, product: Shop['product']) {
  const order = await shopApi<Order>(playerId, '/orders', { productId: product.id })
  try {
    if (!order.clientKey?.startsWith('test_ck_') || order.amount !== product.amount || !order.orderId)
      throw new ShopError('sdk')
    const attempt: Attempt = {
      playerId,
      orderId: order.orderId,
      amount: order.amount,
      state: crypto.randomUUID(),
    }
    try {
      sessionStorage.setItem(pendingKey, JSON.stringify(attempt))
    } catch {
      throw new ShopError('storage')
    }
    const { loadTossPayments } = await import('@tosspayments/tosspayments-sdk')
    const deadline = AbortSignal.timeout(15000)
    const toss = await Promise.race([
      loadTossPayments(order.clientKey),
      new Promise<never>((_, reject) =>
        deadline.addEventListener('abort', () => reject(new ShopError('sdk')), { once: true }),
      ),
    ])
    const payment = toss.payment({ customerKey: order.customerKey })
    const callback = location.origin + '/payment?state=' + attempt.state
    await payment.requestPayment({
      method: 'CARD',
      amount: { currency: 'KRW', value: order.amount },
      orderId: order.orderId,
      orderName: order.orderName,
      windowTarget: 'self',
      successUrl: callback + '&result=success',
      failUrl: callback + '&result=fail',
    })
  } catch (error) {
    // A failure to open the SDK can only close the local, unconfirmed order.
    await shopApi(playerId, '/cancel', { orderId: order.orderId }).catch(() => {})
    try {
      sessionStorage.removeItem(pendingKey)
    } catch {}
    if (error instanceof ShopError) throw error
    if ((error as { code?: string })?.code === 'PAY_PROCESS_CANCELED') throw new ShopError('canceled')
    throw new ShopError('sdk')
  }
}

type ReturnData =
  | { kind: 'invalid' }
  | { kind: 'fail'; attempt: Attempt; canceled: boolean }
  | { kind: 'success'; attempt: Attempt; paymentKey: string }

export function paymentReturn(): ReturnData {
  const params = new URLSearchParams(location.search)
  // Remove secrets from the address bar before making another request.
  history.replaceState(history.state, '', location.pathname)
  const single = (key: string) => (params.getAll(key).length === 1 ? params.get(key) : null)
  let attempt: Attempt
  try {
    attempt = JSON.parse(sessionStorage.getItem(pendingKey) ?? 'null')
  } catch {
    return { kind: 'invalid' }
  }
  if (
    !attempt?.state ||
    attempt.state !== single('state') ||
    !attempt.playerId ||
    !attempt.orderId ||
    !Number.isSafeInteger(attempt.amount) ||
    attempt.amount <= 0
  )
    return { kind: 'invalid' }
  const orderId = single('orderId')
  // A user cancellation can arrive without orderId. Only the original tab may cancel it.
  if (single('result') === 'fail' && (!params.has('orderId') || orderId === attempt.orderId)) {
    return { kind: 'fail', attempt, canceled: single('code') === 'PAY_PROCESS_CANCELED' }
  }
  const paymentKey = single('paymentKey')
  if (
    single('result') !== 'success' ||
    !paymentKey ||
    paymentKey.length > 200 ||
    orderId !== attempt.orderId ||
    single('amount') !== String(attempt.amount)
  )
    return { kind: 'invalid' }
  return { kind: 'success', attempt, paymentKey }
}

export async function finishCheckout(data: Exclude<ReturnData, { kind: 'invalid' }>, retryClaimed = false) {
  const { orderId, playerId, amount } = data.attempt
  if (data.kind === 'fail') {
    await shopApi(playerId, '/cancel', { orderId })
  } else {
    const confirmed = retryClaimed
      ? await shopApi<{ owned: boolean }>(playerId, '/retry', { orderId })
      : await shopApi<{ owned: boolean }>(playerId, '/confirm', {
          orderId,
          amount,
          paymentKey: data.paymentKey,
        })
    if (confirmed.owned !== true) throw new ShopError('payment_pending')
  }
  try {
    sessionStorage.removeItem(pendingKey)
  } catch {}
}

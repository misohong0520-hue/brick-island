import { create } from 'zustand'
import { useProfile } from './progress'

export type ShopOrder = {
  orderId: string
  status: 'PENDING' | 'CONFIRMING' | 'DONE' | 'FAILED' | 'CANCELED'
  amount: number
  createdAt: string
  approvedAt: string | null
}
export type Shop = {
  enabled: boolean
  product: { id: 'aurora'; name: string; amount: number }
  owned: boolean
  equipped: boolean
  orders: ShopOrder[]
}

export const won = (amount: number) => amount.toLocaleString('ko-KR') + '원'

export class ShopError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

export async function shopApi<T>(playerId: string, path = '', body?: object): Promise<T> {
  const response = await fetch('/api/shop' + path, {
    method: !body ? 'GET' : path === '/outfit' ? 'PUT' : 'POST',
    headers: { 'X-Player-Id': playerId, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(path === '/confirm' || path === '/retry' ? 140000 : 15000),
    redirect: 'error',
    cache: 'no-store',
  })
  if (response.status === 401 || response.status === 403) throw new ShopError('session')
  const data = await response.json()
  if (!response.ok) throw new ShopError(data?.error ?? 'unknown')
  return data
}

// Ownership is separate from game saves. The account API is authoritative after every reload.
type Wardrobe = { playerId: string; equipped: boolean }
const useWardrobe = create<Wardrobe>(() => ({ playerId: '', equipped: false }))
export function useAuroraOutfit() {
  const playerId = useProfile((s) => s.player?.id)
  return useWardrobe((s) => s.playerId === playerId && s.equipped)
}

let requestId = 0
export async function readShop(playerId: string): Promise<Shop> {
  const id = ++requestId
  const shop = await shopApi<Shop>(playerId)
  if (
    shop.product?.id !== 'aurora' ||
    !Array.isArray(shop.orders) ||
    typeof shop.enabled !== 'boolean' ||
    !Number.isSafeInteger(shop.product.amount)
  ) {
    throw new ShopError('unknown')
  }
  if (id === requestId && useProfile.getState().player?.id === playerId) {
    useWardrobe.setState({ playerId, equipped: shop.owned === true && shop.equipped === true })
  }
  return shop
}
export function updateOutfit(playerId: string, equipped: boolean) {
  ++requestId
  useWardrobe.setState({ playerId, equipped })
}

export function shopMessage(error: unknown) {
  const code = error instanceof ShopError ? error.code : ''
  switch (code) {
    case 'session':
      return '로그인 상태가 바뀌었어요. 구매를 시작한 계정으로 다시 로그인해 주세요.'
    case 'payments_disabled':
      return '토스 테스트 결제 설정을 확인해 주세요.'
    case 'already_owned':
      return '이미 이 계정에 지급된 탐험복이에요.'
    case 'order_pending':
      return '대기 중인 주문이 있어요. 주문 내역을 확인해 주세요.'
    case 'payment_pending':
      return '승인 결과를 확인 중이에요. 주문 내역에서 다시 확인해 주세요.'
    case 'payment_failed':
      return '결제 승인이 거절됐어요. 결제 수단과 테스트 키를 확인해 주세요.'
    case 'order_conflict':
    case 'order_not_found':
      return '주문 상태가 바뀌었어요. 주문 내역을 다시 확인해 주세요.'
    case 'save':
      return '섬을 저장하지 못했어요. 저장이 완료된 후 다시 시도하세요.'
    case 'storage':
      return '이 브라우저에서 주문을 보관할 수 없어요. 사이트 저장을 허용해 주세요.'
    case 'sdk':
      return '토스 결제창을 열지 못했어요. 연결과 테스트 키를 확인한 뒤 다시 시도하세요.'
    case 'canceled':
      return '결제를 취소했어요.'
    default:
      return '상점에 연결하지 못했어요. 잠시 후 다시 확인해 주세요.'
  }
}

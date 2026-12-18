import { useEffect, useState } from 'react'
import {
  Check,
  ChevronRight,
  CreditCard,
  LoaderCircle,
  ReceiptText,
  RefreshCw,
  Shirt,
  ShoppingBag,
  X,
} from 'lucide-react'
import { OutfitArt } from './OutfitArt'
import { panel, save } from './play'
import { useProfile } from './progress'
import { openCheckout } from './checkout'
import {
  readShop,
  shopApi,
  ShopError,
  shopMessage,
  updateOutfit,
  won,
  type Shop,
  type ShopOrder,
} from './shop'

const labels = {
  PENDING: '결제 대기',
  CONFIRMING: '승인 확인 중',
  DONE: '지급 완료',
  FAILED: '결제 실패',
  CANCELED: '주문 취소',
}
const dates = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
type Action = 'buy' | 'cancel' | 'retry' | 'outfit' | 'refresh'

export function ShopPanel() {
  const player = useProfile((s) => s.player)
  const [history, setHistory] = useState(() => new URLSearchParams(location.search).get('shop') === 'orders')
  const [preview, setPreview] = useState(true)
  const [shop, setShop] = useState<Shop>()
  const [busy, setBusy] = useState<Action>()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    const url = new URL(location.href)
    if (url.searchParams.has('shop')) {
      url.searchParams.delete('shop')
      window.history.replaceState(window.history.state, '', url)
    }
    if (!player) return
    let open = true
    readShop(player.id)
      .then((data) => {
        if (open) setShop(data)
      })
      .catch((err) => {
        if (open) setError(shopMessage(err))
      })
    return () => {
      open = false
    }
  }, [player])

  const pending = shop?.orders.find((o) => o.status === 'PENDING' || o.status === 'CONFIRMING')
  async function act(action: Action, order?: ShopOrder) {
    if (busy || !player) return
    setBusy(action)
    setNote('')
    setError('')
    try {
      const id = player.id
      if (action === 'buy' && shop?.enabled && !pending && !shop.owned) {
        await save()
        const current = useProfile.getState()
        if (current.phase !== 'ready' || current.player?.id !== id) throw new ShopError('save')
        await openCheckout(id, shop.product)
        return
      }
      if (action === 'outfit' && shop?.owned) {
        const { equipped } = await shopApi<{ equipped: boolean }>(id, '/outfit', { equipped: !shop.equipped })
        updateOutfit(id, equipped)
        setShop({ ...shop, equipped })
        setPreview(equipped)
        setNote(equipped ? '오로라 탐험복을 입었어요.' : '기본 탐험복으로 갈아입었어요.')
        return
      }
      if (order && (action === 'cancel' || action === 'retry')) {
        await shopApi(id, '/' + action, { orderId: order.orderId })
        setNote(action === 'retry' ? '지급을 확인했어요.' : '대기 주문을 취소했어요.')
      }
      setShop(await readShop(id))
    } catch (err) {
      setError(shopMessage(err))
      if (action !== 'refresh') {
        try {
          setShop(await readShop(player.id))
        } catch {}
      }
    } finally {
      setBusy(undefined)
    }
  }
  function tab(next: boolean) {
    setHistory(next)
    setNote('')
    if (shop) setError('')
  }
  return (
    <div className="island-shop" aria-busy={!!busy}>
      <header>
        <h2 id="menu-title">
          <ShoppingBag /> 브릭 상점
        </h2>
        <span className="shop-test">테스트 결제</span>
        <button type="button" aria-label="닫기" disabled={!!busy} onClick={() => panel(null)}>
          <X />
        </button>
      </header>
      <div className="shop-tabs">
        <button aria-pressed={!history} disabled={!!busy} onClick={() => tab(false)}>
          <Shirt /> 탐험복
        </button>
        <button aria-pressed={history} disabled={!!busy} onClick={() => tab(true)}>
          <ReceiptText /> 주문 내역
        </button>
      </div>
      {player && !shop ? (
        <div className="shop-empty">
          {error ? (
            <button disabled={!!busy} onClick={() => void act('refresh')}>
              <RefreshCw /> 상점 다시 열기
            </button>
          ) : (
            <span role="status">상점을 열고 있어요…</span>
          )}
        </div>
      ) : history ? (
        <div className="shop-orders">
          {!player ? (
            <div className="shop-empty">
              <p>로그인하면 내 주문을 볼 수 있어요.</p>
              <button onClick={() => panel('account')}>
                로그인하기 <ChevronRight />
              </button>
            </div>
          ) : !shop?.orders.length ? (
            <div className="shop-empty">
              <ReceiptText size={46} />
              <p>아직 주문한 탐험복이 없어요.</p>
              <button onClick={() => tab(false)}>
                탐험복 둘러보기 <ChevronRight />
              </button>
            </div>
          ) : (
            <>
              <div className="order-top">
                최근 주문 10건 이내
                <button disabled={!!busy} onClick={() => void act('refresh')}>
                  <RefreshCw size={15} /> 새로고침
                </button>
              </div>
              <ul>
                {shop.orders.map((o) => (
                  <li key={o.orderId}>
                    <div className="order-label">
                      <span data-status={o.status}>{labels[o.status]}</span>
                      {shop.product.name}
                      <strong>{won(o.amount)}</strong>
                    </div>
                    <time>{dates.format(new Date(o.approvedAt ?? o.createdAt))}</time>
                    <small>주문번호 {o.orderId}</small>
                    {o.status === 'PENDING' && (
                      <button disabled={!!busy} onClick={() => void act('cancel', o)}>
                        대기 주문 취소
                      </button>
                    )}
                    {o.status === 'CONFIRMING' && (
                      <button disabled={!!busy || !shop.enabled} onClick={() => void act('retry', o)}>
                        승인 결과 다시 확인
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : (
        <div className="shop-showcase">
          <div className="outfit-display">
            <div className="outfit-art">
              <OutfitArt aurora={preview} />
            </div>
            <div className="outfit-switch" aria-label="탐험복 미리보기">
              <button aria-pressed={!preview} onClick={() => setPreview(false)}>
                기본
              </button>
              <button aria-pressed={preview} onClick={() => setPreview(true)}>
                오로라
              </button>
            </div>
          </div>
          <section className="shop-info">
            <div className="shop-kicker">AURORA COLLECTION</div>
            <h3>{shop?.product.name ?? '오로라 탐험복'}</h3>
            <p>민트색 모자와 금빛 나침반 배낭을 갖춰 입고 섬을 탐험하세요.</p>
            <div className="shop-perk">
              <Check />
              계정에 영구 소장 · 능력치 변화 없음
            </div>
            {shop?.owned ? (
              <>
                <div className="shop-price">{shop.equipped ? '착용 중' : '보유 중'}</div>
                <button className="wide" disabled={!!busy} onClick={() => void act('outfit')}>
                  <Shirt />
                  {shop.equipped ? '기본 탐험복 입기' : '오로라 탐험복 입기'}
                </button>
              </>
            ) : (
              <>
                <div className="shop-price">
                  {won(shop?.product.amount ?? 1000)}
                  <small>1회 구매</small>
                </div>
                {!player ? (
                  <button className="wide" onClick={() => panel('account')}>
                    로그인하고 구매하기 <ChevronRight />
                  </button>
                ) : pending ? (
                  <button className="wide" disabled={!!busy} onClick={() => tab(true)}>
                    진행 중인 주문 보기 <ChevronRight />
                  </button>
                ) : (
                  <button
                    className="wide"
                    disabled={!!busy || !shop?.enabled}
                    onClick={() => void act('buy')}
                  >
                    <CreditCard />
                    {shop?.enabled ? '토스로 테스트 결제' : '토스 테스트 키 설정 필요'}
                  </button>
                )}
              </>
            )}
            <small className="shop-hint">
              {player && !shop?.enabled && !shop?.owned
                ? '결제 설정이 완료되면 구매할 수 있어요.'
                : '테스트 결제는 실제로 청구되지 않아요.'}
            </small>
          </section>
        </div>
      )}
      {busy && (
        <div className="shop-alert" role="status">
          <LoaderCircle size={18} className="sync-spin" />
          {busy === 'buy'
            ? '섬을 저장하고 결제창을 여는 중…'
            : busy === 'retry'
              ? '토스에서 승인 결과를 확인하는 중…'
              : '처리 중…'}
        </div>
      )}
      {error && (
        <div className="shop-alert" role="alert">
          {error}
        </div>
      )}
      {note && (
        <div className="shop-alert" role="status">
          {note}
        </div>
      )}
    </div>
  )
}

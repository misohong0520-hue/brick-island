'use client'

import { useEffect, useRef, useState } from 'react'
import { CircleAlert, LoaderCircle, ShoppingBag, CheckCircle2 } from 'lucide-react'
import { finishCheckout, paymentReturn } from '../../game/checkout'
import { ShopError, shopMessage, won } from '../../game/shop'

type Result = { status: 'working' | 'success' | 'error'; title: string; text: string; retry?: boolean }
const working: Result = {
  status: 'working',
  title: '주문 확인 중',
  text: '결과가 나올 때까지 이 창을 열어 두세요.',
}

export default function PaymentPage() {
  const [result, setResult] = useState<Result>(working)
  const data = useRef<ReturnType<typeof paymentReturn> | null>(null)
  const claimed = useRef(false)
  async function processReturn() {
    const info = data.current
    if (!info || info.kind === 'invalid') {
      setResult({
        status: 'error',
        title: '주문 정보가 일치하지 않아요',
        text: '새로운 승인 요청을 보내지 않았어요. 상점에서 주문 내역을 확인하세요.',
      })
      return
    }
    setResult(working)
    try {
      await finishCheckout(info, claimed.current)
      if (info.kind === 'fail') {
        setResult({
          status: 'error',
          title: info.canceled ? '결제를 취소했어요' : '인증을 완료하지 못했어요',
          text: '아이템은 지급되지 않았어요. 상점에서 다시 시작할 수 있어요.',
        })
      } else {
        setResult({
          status: 'success',
          title: '오로라 탐험복을 받았어요!',
          text: won(info.attempt.amount) + ' 테스트 결제가 완료됐어요. 상점에서 언제든 갈아입을 수 있어요.',
        })
      }
    } catch (error) {
      const code = error instanceof ShopError ? error.code : ''
      if (code === 'payment_pending') claimed.current = true
      const retry = ![
        'payment_failed',
        'order_conflict',
        'order_not_found',
        'session',
        'invalid_request',
        'payments_disabled',
      ].includes(code)
      setResult({
        status: 'error',
        title: retry ? '주문 확인이 지연되고 있어요' : '주문을 완료하지 못했어요',
        text: retry ? '새로 결제하지 말고 같은 주문을 다시 확인하세요.' : shopMessage(error),
        retry,
      })
    }
  }
  useEffect(() => {
    if (data.current) return
    data.current = paymentReturn()
    void processReturn()
  }, [])
  const busy = result.status === 'working'
  return (
    <div className="checkout-page">
      <section className="checkout-card" role="status" aria-busy={busy}>
        <span className="shop-kicker">BRICK ISLAND · 테스트 결제</span>
        {busy ? (
          <LoaderCircle className="sync-spin" />
        ) : result.status === 'success' ? (
          <CheckCircle2 color="#078360" />
        ) : (
          <CircleAlert color="#ba5613" />
        )}
        <h2>{result.title}</h2>
        <p>{result.text}</p>
        {result.retry && (
          <button className="wide" onClick={() => void processReturn()}>
            같은 주문 다시 확인
          </button>
        )}
        {!busy && (
          <>
            <a className="wide" href="/?shop=orders">
              <ShoppingBag size={20} /> 주문 내역 보기
            </a>
            <a className="back-to-game" href="/">
              섬으로 돌아가기
            </a>
          </>
        )}
      </section>
    </div>
  )
}

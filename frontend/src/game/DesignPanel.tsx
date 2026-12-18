import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  Blocks,
  Box,
  Check,
  ChevronRight,
  DraftingCompass,
  LoaderCircle,
  LogIn,
  MapPin,
  Minus,
  Plus,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react'
import { inspectBlueprint, parseBlueprint } from './blueprint'
import { kinds, recipes } from './construction'
import { confirmDesign, leaveDesign, openDesign, orbit, rotate } from './editor'
import { items, materials, slots, type Material } from './harvest'
import { ItemIcon } from './ItemIcon'
import { Lumi } from './Lumi'
import { PieceIcon } from './PieceIcon'
import { live, panel, select, useGame, type DesignPlan } from './play'
import { useProfile } from './progress'
import { clamp } from './terrain'

const examples = [
  ['cabin', '야자수 카페', '야자수 옆에 창문과 테라스가 있는 작은 카페를 지어 줘.'],
  ['lamp', '바닷가 등대', '바닷가에 돌을 쌓고 꼭대기에 황금 램프를 올린 등대를 세워 줘.'],
  ['window', '2층 집', '두 층 모두 창문이 있고 빨간 지붕이 있는 아담한 2층 집을 지어 줘.'],
] as const
const siteNames = { nearby: '내 주변', palm: '야자수 근처', coast: '바닷가' }

function failure(res: Response, code?: string) {
  if (res.status === 401 || res.status === 403) return '로그인 상태가 바뀌었어요. 새로고침해 주세요.'
  if (res.status === 429)
    return Number(res.headers.get('Retry-After')) > 60
      ? '오늘은 설계 요청 한도에 도달했어요. 나중에 다시 시도해 주세요.'
      : '잠시 후 다시 요청해 주세요. 1분에 4번까지 설계와 추천을 요청할 수 있어요.'
  if (res.status === 400 || res.status === 413) return '건축 요청을 160자 안에서 다시 작성해 주세요.'
  if (code === 'guide_disabled')
    return '이 서버에서는 AI 설계가 꺼져 있어요. 건축 모드에서 직접 지을 수 있어요.'
  return '설계도를 완성하지 못했어요. 구조를 더 간단하게 설명해 보세요.'
}

export function DesignPanel() {
  const owner = useProfile((s) => s.player?.id)
  const draft = useGame((s) => (s.draft?.owner === owner ? s.draft : null))
  const available = useGame((s) => s.zone === 'home' && !s.ride)
  const [prompt, setPrompt] = useState(draft?.prompt ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])
  function edit(value: string) {
    setPrompt(value)
    setError('')
  }

  async function request() {
    if (!owner) return panel('account')
    const description = prompt.trim()
    if (!description || pending.current || !available) return
    const controller = new AbortController()
    pending.current = controller
    setBusy(true)
    setError('')
    const { inventory, stock } = useGame.getState()
    try {
      const res = await fetch('/api/guide/blueprint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Player-Id': owner },
        body: JSON.stringify({ prompt: description, inventory, stock }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(25000)]),
        cache: 'no-store',
      })
      const data = await res.json()
      if (controller.signal.aborted) return
      if (!res.ok) return setError(failure(res, data?.error))
      const design = parseBlueprint(data)
      if (!design) return setError('부품을 안전하게 쌓을 수 없어요. 다른 구조로 다시 요청해 주세요.')
      openDesign({ owner, prompt: description, design })
    } catch {
      if (!controller.signal.aborted) setError('루미와 연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      pending.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <section className="lumi-panel design-panel">
      <header>
        <button aria-label="가이드로 돌아가기" onClick={() => panel('guide')}>
          <ArrowLeft size={20} />
        </button>
        <h2 id="menu-title">루미의 건축 설계실</h2>
        <button aria-label="닫기" onClick={() => panel(null)}>
          <X />
        </button>
      </header>
      <div className="lumi-banner drawing-board">
        <div className="lumi-bot">
          <Lumi />
        </div>
        <div className="lumi-speech" role="status">
          <strong>{busy ? '설계도를 그리고 있어요' : '어떤 건물을 지어 볼까요?'}</strong>
          <p>
            {busy
              ? '부품을 고르고 섬에 놓을 자리를 찾고 있어요.'
              : '원하는 건물을 설명해 주세요. 섬에서 미리 보고 확정할 때만 재료를 써요.'}
          </p>
        </div>
      </div>
      {draft && available && (
        <button
          className="resume-design"
          aria-label="미리보기 다시 열기"
          disabled={busy}
          onClick={() => openDesign(draft)}
        >
          <Box size={20} />
          <strong>{draft.design.title}</strong>
          <span>미리보기 다시 열기</span>
          <ChevronRight size={17} />
        </button>
      )}
      <div className="design-prompt">
        <label htmlFor="design-text">건축 요청</label>
        <span>{prompt.length} / 160</span>
        <textarea
          id="design-text"
          maxLength={160}
          rows={3}
          value={prompt}
          disabled={busy}
          placeholder="예) 야자수 옆에 창문이 큰 작은 카페를 지어 줘."
          onChange={(e) => edit(e.currentTarget.value)}
        />
      </div>
      <div className="design-examples" role="group" aria-label="예시 요청">
        {examples.map(([kind, name, text]) => (
          <button key={name} disabled={busy} aria-pressed={text === prompt} onClick={() => edit(text)}>
            <PieceIcon kind={kind} />
            {name}
          </button>
        ))}
      </div>
      {error && (
        <div className="design-error" role="alert">
          {error}
        </div>
      )}
      {available ? (
        <>
          <button className="wide lumi-ask" disabled={busy || (!!owner && !prompt.trim())} onClick={request}>
            {busy ? (
              <>
                <LoaderCircle className="sync-spin" />
                설계 중…
              </>
            ) : owner ? (
              <>
                <DraftingCompass />
                설계도 만들기
              </>
            ) : (
              <>
                <LogIn />
                로그인하고 설계하기
              </>
            )}
          </button>
          <div className="lumi-note">설계 요청과 보유 재료·부품 수량을 Google에 보내요.</div>
        </>
      ) : (
        <div className="design-error" role="status">
          본섬에서 탈것을 내리면 설계할 수 있어요.
        </div>
      )}
    </section>
  )
}

function track(item: Material) {
  leaveDesign(null)
  select(slots.indexOf(item))
  panel('map')
}

export function DesignHud({ plan }: { plan: DesignPlan }) {
  const state = useGame()
  const { design } = plan.draft
  const { cost, used, shortfall, reason, next } = inspectBlueprint(
    design,
    plan.cursor,
    plan.turn,
    state,
    live,
  )
  const required = materials.filter((m) => cost[m] > 0)
  const fromStock = kinds.filter((k) => used[k]).map((k) => recipes[k].name + ' ' + used[k])
  const hint =
    state.toast || reason || (!next ? '부족한 재료를 누르면 지도에 표시해요' : '이 자리에 지을 수 있어요')
  return (
    <div className="architect design-view">
      <header>
        <button className="design-back" aria-label="설계로 돌아가기" onClick={() => leaveDesign('designer')}>
          <ArrowLeft size={20} />
          설계실
        </button>
        <div className="design-title">
          <strong>{design.title}</strong>
          <span>
            <Sparkles size={14} />
            미리보기 · 부품 {design.parts.length}개 · {siteNames[design.site]} 우선
          </span>
        </div>
        <button className="design-exit" aria-label="미리보기 닫기" onClick={() => leaveDesign(null)}>
          <X />
        </button>
      </header>
      <div className="zoom-tools">
        <button aria-label="확대" onClick={() => (orbit.zoom = clamp(orbit.zoom - 0.16, 0.65, 1.7))}>
          <Plus />
        </button>
        <button aria-label="축소" onClick={() => (orbit.zoom = clamp(orbit.zoom + 0.16, 0.65, 1.7))}>
          <Minus />
        </button>
      </div>
      <div className="design-controls">
        <div className={'design-hint' + (reason ? ' invalid' : '')} role="status">
          {reason ? <MapPin size={16} /> : next ? <Check size={18} /> : <Blocks size={17} />}
          {hint}
        </div>
        <section aria-label="건축 비용">
          {required.length > 0 && <span className="cost-caption">보유 수량 / 필요한 수량</span>}
          <div className="design-cost">
            {required.map((m) => (
              <button
                key={m}
                disabled={!shortfall[m]}
                className={shortfall[m] ? 'insufficient' : ''}
                onClick={() => track(m)}
                aria-label={
                  items[m].name +
                  ' 보유 ' +
                  state.inventory[m] +
                  '개, 필요 ' +
                  cost[m] +
                  '개' +
                  (shortfall[m] ? ', ' + shortfall[m] + '개 부족, 지도 보기' : '')
                }
              >
                <ItemIcon item={m} />
                <span>
                  {items[m].name}
                  <b>
                    {state.inventory[m]}
                    <small> / {cost[m]}</small>
                  </b>
                </span>
              </button>
            ))}
          </div>
          {fromStock.length > 0 && <div className="stock-line">보관함 사용 · {fromStock.join(' · ')}</div>}
          <div className="design-actions">
            <button aria-label="회전" onClick={rotate}>
              <RotateCw size={19} />
              회전 {plan.turn * 90}°
            </button>
            <button aria-label="건축 확정" className="wide" disabled={!next} onClick={confirmDesign}>
              <Check />
              건축 확정
            </button>
          </div>
        </section>
        <div className="design-instructions">
          땅을 눌러 이동 · 드래그로 시점 회전<span> · WASD 이동 · R 회전</span>
        </div>
      </div>
    </div>
  )
}

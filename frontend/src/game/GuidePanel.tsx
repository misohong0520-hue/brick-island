import { useEffect, useRef, useState } from 'react'
import {
  Compass,
  Hammer,
  Swords,
  Sailboat,
  X,
  Sparkles,
  ChevronRight,
  MapPin,
  LoaderCircle,
  LogIn,
  Flag,
  DraftingCompass,
  Backpack,
  Map as MapIcon,
} from 'lucide-react'
import { AdventureIcon } from './AdventureIcon'
import { ItemIcon } from './ItemIcon'
import { VoyageIcon } from './VoyageIcon'
import { PieceIcon } from './PieceIcon'
import { Lumi } from './Lumi'
import { levelOf } from './adventure'
import { slots } from './harvest'
import { toggleBuild } from './editor'
import { regionTitle } from './Garage'
import { panel, select, useGame } from './play'
import { useProfile } from './progress'
import { guidePlan, type GuideAction, type GuideGoal, type GuideStep } from './guidePlan'

const goals = [
  ['next', '모험', Compass],
  ['build', '건축', Hammer],
  ['battle', '전투', Swords],
  ['voyage', '원정', Sailboat],
] as const

const destination = {
  bag: '가방',
  build: '건축',
  garage: '공방',
  journal: '일지',
  forge: '제작',
  play: '복귀',
  map: '지도',
  wood: '지도',
  leaf: '지도',
  stone: '지도',
  gold: '지도',
}

function follow(action: GuideAction) {
  switch (action) {
    case 'build':
      panel(null)
      return toggleBuild()
    case 'play':
      return panel(null)
    case 'wood':
    case 'stone':
    case 'leaf':
    case 'gold':
      select(slots.indexOf(action))
      return panel('map')
    default:
      return panel(action)
  }
}

function Illustration({ id }: { id: string }) {
  switch (id) {
    case 'tree':
      return <ItemIcon item="axe" />
    case 'rock':
      return <ItemIcon item="pick" />
    case 'gold':
      return <ItemIcon item="gold" />
    case 'eat':
      return <AdventureIcon item="food" />
    case 'reward':
      return <AdventureIcon item="book" />
    case 'armor':
    case 'blade':
    case 'chest':
    case 'crab':
      return <AdventureIcon item={id} />
    case 'build':
      return <PieceIcon kind="lamp" />
    case 'cabin':
      return <PieceIcon kind="cabin" />
    case 'park':
      return <VoyageIcon item="car" />
    case 'boss':
      return <VoyageIcon item="guardian" />
    case 'mine':
    case 'upgrade':
    case 'cave':
      return <VoyageIcon item="relic" />
    case 'sail':
    case 'land':
    case 'boat':
    case 'return':
      return <VoyageIcon item="boat" />
    case 'bag':
      return <Backpack fill="#ffb524" />
    case 'discover':
      return <Flag fill="#ffb524" />
    default:
      return <MapIcon fill="#70dfc3" />
  }
}

export function GuideButton() {
  return (
    <button
      className="tool-link lumi-link"
      aria-label="AI 가이드"
      title="루미의 탐험 가이드 (G)"
      onClick={() => panel('guide')}
    >
      <Lumi />
      <span>AI 가이드</span>
      <kbd>G</kbd>
    </button>
  )
}

type Result =
  | { kind: 'default' | 'busy' }
  | { kind: 'failed'; message: string }
  | { kind: 'ai'; advice: string; steps: GuideStep[] }

function GuideIdeas({ goal, playerId }: { goal: GuideGoal; playerId?: string }) {
  const game = useGame()
  const { adventure: a, zone } = game
  const level = levelOf(a.xp)
  const options = guidePlan(game, goal)
  const [response, setResponse] = useState<Result>({ kind: 'default' })
  const running = useRef<AbortController | null>(null)
  const busy = response.kind === 'busy'
  const ai = response.kind === 'ai'
  const suggestions = ai ? response.steps : options.slice(0, 3)
  useEffect(() => () => running.current?.abort(), [])

  async function ask() {
    if (!playerId) return panel('account')
    if (running.current) return
    const controller = new AbortController()
    running.current = controller
    setResponse({ kind: 'busy' })
    const error = '루미와 연결하지 못했어요. 기본 추천을 먼저 확인해 보세요.'
    try {
      const res = await fetch('/api/guide', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Player-Id': playerId },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(17000)]),
        body: JSON.stringify({
          goal,
          zone,
          level,
          health: a.health,
          hunger: a.hunger,
          options: options.map((step) => step.id),
          supplies: {
            ...game.inventory,
            gems: a.gems,
            food: a.food,
            blade: a.blade,
            armor: a.armor,
            boat: game.voyage.boat,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        const message =
          res.status === 429
            ? Number(res.headers.get('Retry-After')) > 60
              ? '오늘의 AI 요청 한도에 도달했어요. 기본 추천을 이용하세요.'
              : '요청이 많아요. 1분 뒤 다시 시도해 주세요.'
            : res.status === 401 || res.status === 403
              ? '로그인 상태가 바뀌었어요. 새로고침해 주세요.'
              : data?.error === 'guide_disabled'
                ? 'AI 연결을 준비 중이에요. 지금은 기본 추천을 이용하세요.'
                : error
        setResponse({ kind: 'failed', message })
        return
      }
      if (
        !Array.isArray(data?.picks) ||
        data.picks.length !== 3 ||
        new Set(data.picks).size !== 3 ||
        typeof data.advice !== 'string' ||
        !data.advice.trim() ||
        data.advice.length > 90
      )
        throw Error()
      // Only the locally calculated, currently legal actions can appear as buttons.
      const steps = data.picks.map((id: unknown) => {
        const step = options.find((option) => option.id === id)
        if (!step) throw Error()
        return step
      })
      setResponse({ kind: 'ai', steps, advice: data.advice })
    } catch {
      if (!controller.signal.aborted) setResponse({ kind: 'failed', message: error })
    } finally {
      running.current = null
    }
  }
  const message = ai
    ? response.advice
    : busy
      ? '지금 가진 재료와 장비를 살펴보고 있어요.'
      : response.kind === 'failed'
        ? response.message
        : '하고 싶은 일을 골라 보세요. 지금 할 수 있는 활동을 알려 드릴게요!'
  return (
    <>
      <div className="lumi-banner">
        <div className="lumi-bot">
          <Lumi />
        </div>
        <div className="lumi-speech" role="status">
          <div>
            <strong>루미</strong>
            <span>
              <MapPin size={14} /> {regionTitle[zone]} · Lv. {level}
            </span>
          </div>
          <p>{message}</p>
        </div>
      </div>
      <div className="lumi-results">
        <div className="lumi-label">
          <strong>{ai ? '루미의 AI 추천' : '기본 추천'}</strong>
          <span>활동을 눌러 메뉴 열기</span>
        </div>
        {suggestions.map(({ id, title, detail, action }) => (
          <button key={id} className="lumi-choice" onClick={() => follow(action)}>
            <span className="lumi-icon" aria-hidden="true">
              <Illustration id={id} />
            </span>
            <span className="lumi-copy">
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            <span className="lumi-go">
              {destination[action]}
              <ChevronRight size={17} />
            </span>
          </button>
        ))}
      </div>
      {ai ? (
        <button className="lumi-reset" onClick={() => setResponse({ kind: 'default' })}>
          기본 추천 보기
        </button>
      ) : (
        <button className="wide lumi-ask" disabled={busy} onClick={ask}>
          {busy ? (
            <LoaderCircle className="sync-spin" />
          ) : playerId ? (
            <Sparkles size={21} />
          ) : (
            <LogIn size={21} />
          )}
          {busy
            ? '루미가 생각하는 중…'
            : playerId
              ? response.kind === 'failed'
                ? '다시 시도'
                : 'AI 추천 받기'
              : '로그인하고 AI 추천 받기'}
        </button>
      )}
      {!ai && <div className="lumi-note">AI 추천을 요청하면 목표와 게임 상태만 Google에 보내요.</div>}
    </>
  )
}

export function GuidePanel() {
  const [goal, setGoal] = useState<GuideGoal>('next')
  const playerId = useProfile((s) => s.player?.id)
  return (
    <section className="lumi-panel">
      <header>
        <h2 id="menu-title">
          <Sparkles fill="#ffd342" /> AI 탐험 가이드
        </h2>
        <button className="design-link" onClick={() => panel('designer')}>
          <DraftingCompass size={18} />
          AI 건축 설계
        </button>
        <button aria-label="닫기" onClick={() => panel(null)}>
          <X />
        </button>
      </header>
      <div className="lumi-goals" role="group" aria-label="탐험 목표">
        {goals.map(([id, name, Icon]) => (
          <button key={id} aria-pressed={goal === id} onClick={() => setGoal(id)}>
            <Icon size={18} />
            {name}
          </button>
        ))}
      </div>
      <GuideIdeas goal={goal} playerId={playerId} key={goal + ':' + (playerId ?? '')} />
    </section>
  )
}

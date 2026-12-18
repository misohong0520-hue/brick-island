'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowUp,
  Check,
  CloudOff,
  Flag,
  Map as MapIcon,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  ShoppingBag,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { IslandMap, Compass } from './Map'
import { sites, clamp } from './world'
import {
  defaultView,
  input,
  look,
  notify,
  panel,
  release,
  renew,
  reset,
  restore,
  save,
  select,
  toggleSound,
  useGame,
} from './play'
import { Inventory, QuickBar } from './Inventory'
import { editorKey, orbit, pointer, toggleBuild } from './editor'
import { BuildHud } from './BuildHud'
import { AdventureHud, Journal, Vitals } from './Journal'
import { consume, fieldAction } from './survival'
import Scene from './Scene'
import { Garage, VoyageHud, regionTitle, directions } from './Garage'
import { travelNow } from './travel'
import { AccountButton, AccountPanel, SaveGate, SaveStatus } from './Account'
import { ShopPanel } from './ShopPanel'
import { GuideButton, GuidePanel } from './GuidePanel'
import { DesignPanel, DesignHud } from './DesignPanel'
import { readShop } from './shop'
import { socialReturn } from './social'
import { authChange, blocked, reloadIdentity, useProfile, verifySession, wantsLogin } from './progress'

function useControls() {
  useEffect(() => {
    const controller = new AbortController(),
      opts = { signal: controller.signal }
    void restore(opts.signal)
    window.addEventListener(
      'storage',
      (e) => {
        if (e.key === authChange) reloadIdentity()
      },
      opts,
    )
    window.addEventListener(
      'pageshow',
      (e) => {
        if (e.persisted) reloadIdentity()
      },
      opts,
    )
    const auto = setInterval(() => void save(), 3000)
    const respawn = setInterval(renew, 500)
    const leave = () => {
      release()
      void save(true)
    }
    window.addEventListener('pagehide', leave, opts)
    window.addEventListener('blur', leave, opts)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) leave()
        else void verifySession()
      },
      opts,
    )
    const handled = [
      'KeyG',
      'KeyT',
      'KeyV',
      'KeyJ',
      'KeyF',
      'KeyH',
      'KeyB',
      'KeyX',
      'KeyC',
      'Enter',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'ShiftLeft',
      'ShiftRight',
      'KeyM',
      'KeyI',
      'KeyE',
      'Digit1',
      'Digit2',
      'Digit3',
      'Digit4',
      'Digit5',
      'Digit6',
      'Escape',
      'KeyR',
    ]
    window.addEventListener(
      'keydown',
      (e) => {
        if (!handled.includes(e.code) || e.altKey || e.metaKey || e.ctrlKey || !useGame.getState().ready)
          return
        const open = useGame.getState().panel
        if (
          open === 'account' ||
          open === 'shop' ||
          open === 'designer' ||
          blocked(useProfile.getState().phase)
        )
          return
        const plan = useGame.getState().plan
        if (plan) {
          if (
            (e.code === 'Enter' || (plan.kind === 'blueprint' && e.code === 'Space')) &&
            document.activeElement instanceof HTMLButtonElement
          )
            return
          e.preventDefault()
          if (!e.repeat || e.code.startsWith('Arrow') || ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code))
            editorKey(e.code)
          return
        }
        if (e.code === 'Enter') return
        if (open && !['Escape', 'KeyM', 'KeyI', 'KeyJ', 'KeyT', 'KeyG'].includes(e.code)) return
        e.preventDefault()
        if (e.repeat) return
        const { zone, ride } = useGame.getState()
        if (e.code === 'KeyG') return panel(open === 'guide' ? null : 'guide')
        if (e.code === 'KeyT') return panel(open === 'garage' ? null : 'garage')
        if (e.code === 'KeyV' || (e.code === 'KeyE' && useGame.getState().travel === 'ore'))
          return travelNow()
        if ((ride || zone !== 'home') && e.code === 'KeyE') return
        if ((ride || zone === 'cave') && e.code === 'KeyR') return
        if ((ride || zone === 'island') && e.code === 'KeyF') return
        if (e.code === 'KeyB') return toggleBuild()
        if (e.code === 'KeyJ') return panel(open === 'journal' || open === 'forge' ? null : 'journal')
        if (e.code === 'KeyH') {
          consume()
          return
        }
        if (e.code === 'KeyF') fieldAction()
        if (e.code === 'Escape') return panel(open === 'reset' ? 'pause' : open ? null : 'pause')
        if (e.code === 'KeyM') return panel(open === 'map' ? null : 'map')
        if (e.code === 'KeyI') return panel(open === 'bag' ? null : 'bag')
        if (e.code.startsWith('Digit')) return select(Number(e.code.slice(-1)) - 1)
        if (e.code === 'KeyE') {
          if (!useGame.getState().target) notify('채집할 나무나 블록에 가까이 가세요')
          input.strike = true
        }
        if (e.code === 'Space') input.jump = true
        if (e.code === 'KeyR') {
          Object.assign(input, defaultView, { yaw: (Math.PI - input.heading) % (Math.PI * 2) })
        }
        input.keys.add(e.code)
      },
      opts,
    )
    window.addEventListener('keyup', (e) => input.keys.delete(e.code), opts)
    return () => {
      controller.abort()
      clearInterval(auto)
      clearInterval(respawn)
      release()
    }
  }, [])
}

function Touch() {
  const ride = useGame((s) => s.ride)
  const stick = useRef<HTMLSpanElement>(null!)
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const bounds = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - bounds.x - bounds.width / 2,
      dy = e.clientY - bounds.y - bounds.height / 2
    const norm = Math.max(Math.hypot(dx, dy), bounds.width * 0.35)
    input.stickX = dx / norm
    input.stickY = dy / norm
    stick.current.style.transform = 'translate(' + input.stickX * 32 + 'px,' + input.stickY * 32 + 'px)'
  }
  return (
    <div className="touch">
      <div
        className="stick"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          move(e)
        }}
        onPointerMove={move}
        onLostPointerCapture={() => {
          input.stickX = input.stickY = 0
          stick.current.style.transform = ''
        }}
      >
        <span ref={stick} />
      </div>
      <button
        className="circle jump yellow"
        aria-label={ride ? '제동' : '점프'}
        onPointerDown={(e) => {
          input.jump = true
          if (ride) {
            input.keys.add('Space')
            e.currentTarget.setPointerCapture(e.pointerId)
          }
        }}
        onLostPointerCapture={() => input.keys.delete('Space')}
      >
        {ride ? '정지' : <ArrowUp size={30} />}
      </button>
    </div>
  )
}

function Menu() {
  const zone = useGame((s) => s.zone)
  const mode = useGame((s) => s.panel),
    visited = useGame((s) => s.visited)
  const ref = useRef<HTMLDialogElement>(null!)
  useEffect(() => {
    if (mode) ref.current.showModal()
    else ref.current.close()
  }, [mode])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        if (ref.current.querySelector('[aria-busy="true"]')) return
        panel(null)
      }}
      aria-labelledby="menu-title"
    >
      {mode === 'account' ? (
        <AccountPanel />
      ) : mode === 'shop' ? (
        <ShopPanel />
      ) : mode === 'guide' ? (
        <GuidePanel />
      ) : mode === 'designer' ? (
        <DesignPanel />
      ) : mode === 'garage' ? (
        <Garage />
      ) : mode === 'journal' || mode === 'forge' ? (
        <Journal />
      ) : mode === 'bag' ? (
        <Inventory />
      ) : (
        <div className="dialog-body">
          <button className="close" aria-label="닫기" onClick={() => panel(null)}>
            <X />
          </button>
          <h2 id="menu-title">
            {mode === 'done' ? (
              <>
                <Trophy />섬 탐험 완료!
              </>
            ) : mode === 'map' ? (
              <>
                <MapIcon />
                {zone === 'home' ? '섬' : regionTitle[zone]} 지도
              </>
            ) : mode === 'reset' ? (
              '처음부터 시작할까요?'
            ) : (
              <>
                <Pause fill="currentColor" />
                일시 정지
              </>
            )}
          </h2>
          {mode === 'map' && <IslandMap large />}
          {mode === 'reset' ? (
            <>
              <p>위치와 방문 기록, 재료, 건축물, 탈것, 장비 강화와 모험 진행 상황이 모두 초기화돼요.</p>
              <button className="wide" onClick={reset}>
                <RotateCcw />
                처음부터 시작
              </button>
              <button className="wide plain" onClick={() => panel('pause')}>
                취소
              </button>
            </>
          ) : (
            <>
              {mode === 'done' && <p>섬의 명소 세 곳을 모두 찾았어요.</p>}
              {mode === 'map' && zone !== 'home' && <p>{directions[zone]}</p>}
              {((mode === 'map' && zone === 'home') || mode === 'done') && (
                <div className="places">
                  {sites.map((s) => (
                    <span key={s.id}>
                      {visited.includes(s.id) ? <Check color="#009f70" /> : <Flag color="#e47b17" />}
                      {s.name}
                    </span>
                  ))}
                </div>
              )}
              {mode === 'pause' && (
                <>
                  <p className="guide">
                    노란 마름모가 있는 곳까지 가 보세요.
                    <br />
                    보트를 조립하고 북쪽 선착장에서 출발하세요.
                  </p>
                  <p className="desktop">
                    WASD 이동 · Shift 달리기 · Space 점프
                    <br />
                    드래그 회전 · 휠 확대 / 축소 · R 시점 복귀
                    <br />E 채집 · 1~6 퀵슬롯 · I 인벤토리 · B 건축
                    <br />F 공격 및 상자 열기 · J 모험 일지 · H 먹기
                    <br />T 원정 공방 · V 탑승 및 상륙 · G AI 가이드
                  </p>
                  <p className="mobile">
                    왼쪽 스틱 이동 · 오른쪽 화살표 점프
                    <br />
                    화면을 끌어 시점 회전
                    <br />
                    채집 버튼 길게 누르기 · 망치 버튼으로 건축
                    <br />책 버튼으로 퀘스트와 장비 확인
                    <br />
                    보트 버튼으로 탈것 조립과 장비 강화
                  </p>
                  <button className="pause-profile" onClick={() => panel('account')}>
                    <SaveStatus />
                  </button>
                </>
              )}
              <button className="wide" onClick={() => panel(null)}>
                <Play fill="currentColor" />
                {mode === 'map' ? '탐험으로 돌아가기' : '계속 탐험하기'}
              </button>
              {mode === 'pause' && (
                <div className="options">
                  <button onClick={() => panel('map')}>
                    <MapIcon />
                    지도 보기
                  </button>
                  <button onClick={() => panel('reset')}>
                    <RotateCcw />
                    처음부터
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </dialog>
  )
}

function Hud() {
  const { sound, visited, toast, plan, ride, zone } = useGame()
  const phase = useProfile((s) => s.phase)
  const playerId = useProfile((s) => s.player?.id)
  useEffect(() => {
    if (playerId) void readShop(playerId).catch(() => {})
  }, [playerId])
  useEffect(() => {
    if (socialReturn() || (wantsLogin() && !useProfile.getState().player)) panel('account')
    else if (new URLSearchParams(location.search).get('shop') === 'orders') panel('shop')
  }, [])
  const [full, setFull] = useState(false)
  useEffect(() => {
    const onChange = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])
  const toggleScreen = () =>
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  if (plan) return plan.kind === 'blueprint' ? <DesignHud plan={plan} /> : <BuildHud plan={plan} />
  return (
    <>
      <div className="brand">
        <h1 aria-label="Brick Island">
          <span>BRICK</span> ISLAND
        </h1>
        <Vitals />
        {zone === 'home' ? (
          <button className="mission" onClick={() => panel('map')}>
            <span className="star">
              <Star size={26} fill="#ffda39" stroke="#fff2a1" strokeWidth={2.6} />
            </span>
            {visited.length === 3 ? '탐험 완료' : '명소 찾기'}
            <strong>
              {visited.length}
              <small>/</small>3
            </strong>
          </button>
        ) : (
          <button className="mission" onClick={() => panel('map')}>
            <MapIcon size={21} />
            {regionTitle[zone]}
          </button>
        )}
      </div>
      {zone !== 'cave' && <Compass />}
      <nav>
        <button
          className="circle shop-link"
          title="브릭 상점"
          aria-label="브릭 상점"
          onClick={() => panel('shop')}
        >
          <ShoppingBag fill="#fff6bd" />
        </button>
        <AccountButton />
        <button
          className="circle"
          title={sound ? '소리 끄기' : '소리 켜기'}
          aria-label={sound ? '소리 끄기' : '소리 켜기'}
          onClick={toggleSound}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
        {document.fullscreenEnabled && (
          <button
            className="circle screen"
            aria-label={full ? '전체 화면 종료' : '전체 화면'}
            title={full ? '전체 화면 종료' : '전체 화면'}
            onClick={toggleScreen}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        )}
        <button
          className="circle yellow"
          title="일시 정지 (Esc)"
          aria-label="일시 정지"
          onClick={() => panel('pause')}
        >
          <Pause fill="currentColor" />
        </button>
      </nav>
      <IslandMap />
      <AdventureHud />
      <VoyageHud />
      <GuideButton />
      {zone === 'home' && !ride && (
        <div className="move-hint desktop">
          <kbd>WASD</kbd> 이동 <span>·</span> <kbd>Space</kbd> 점프
        </div>
      )}
      <Touch />
      {zone === 'home' && !ride && <QuickBar />}
      {toast && (
        <div role="status" className="toast">
          {toast}
        </div>
      )}
      {(phase === 'offline' || phase === 'volatile') && (
        <button className="offline" onClick={() => panel('account')}>
          <CloudOff size={17} />
          {phase === 'volatile' ? '저장 실패' : '연결 끊김 · 임시 저장'}
        </button>
      )}
      <Menu />
    </>
  )
}

export default function Game() {
  useControls()
  const start = useGame((s) => s.checkpoint),
    ready = useGame((s) => s.ready)
  const drag = useRef<{ id: number; x: number; y: number; moved: number } | null>(null)
  const locked = useProfile((s) => blocked(s.phase))
  if (locked) return <SaveGate />
  return (
    <div className="game">
      <div
        className="view"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (drag.current) return
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          d.moved += Math.hypot(e.clientX - d.x, e.clientY - d.y)
          if (useGame.getState().plan) {
            orbit.yaw += (e.clientX - d.x) * 0.007
            orbit.pitch = clamp(orbit.pitch + (e.clientY - d.y) * 0.006, 0.39, 1.44)
          } else look(e.clientX - d.x, e.clientY - d.y)
          d.x = e.clientX
          d.y = e.clientY
        }}
        onPointerUp={(e) => {
          if (!drag.current || e.pointerId !== drag.current.id || drag.current.moved > 6 || e.button !== 0)
            return
          const box = e.currentTarget.getBoundingClientRect()
          if (useGame.getState().plan) {
            pointer.point = {
              x: (2 * (e.clientX - box.left)) / box.width - 1,
              z: 1 - (2 * (e.clientY - box.top)) / box.height,
            }
            return
          }
          if (useGame.getState().ride || useGame.getState().zone !== 'home') return
          input.tap = {
            x: (2 * (e.clientX - box.left)) / box.width - 1,
            y: 1 - (2 * (e.clientY - box.top)) / box.height,
          }
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === drag.current?.id) drag.current = null
        }}
        onWheel={(e) => {
          if (useGame.getState().plan) orbit.zoom = clamp(orbit.zoom + e.deltaY * 0.0008, 0.68, 1.7)
          else input.distance = clamp(input.distance + e.deltaY * 0.006, 4.4, 12)
        }}
      >
        {start && <Scene />}
      </div>
      {ready && <Hud />}
    </div>
  )
}

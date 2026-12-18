import {
  Check,
  Hammer,
  RotateCw,
  Eraser,
  Plus,
  Minus,
  MapPin,
  Box,
  CloudOff,
  Blocks,
  DraftingCompass,
} from 'lucide-react'
import { kinds, maxBuilds, missing, recipes } from './construction'
import { apply, choose, findMaterial, make, orbit, preview, rotate, toggleBuild } from './editor'
import { items, limit, materials } from './harvest'
import { ItemIcon } from './ItemIcon'
import { PieceIcon } from './PieceIcon'
import { panel, useGame, type Plan } from './play'
import { useProfile } from './progress'
import { clamp } from './terrain'

export function BuildHud({ plan }: { plan: Plan }) {
  const state = useGame()
  const phase = useProfile((s) => s.phase)
  const { kind, turn } = plan,
    { stock, builds, inventory, toast } = state
  const { build, reason } = preview(plan, state)
  const removal = kind === 'remove'
  const recipe = removal ? undefined : recipes[kind]
  const needed = removal ? undefined : missing(kind, inventory)
  const count = removal ? 0 : stock[kind]
  const track = !count && needed
  const title = recipe?.name ?? (build ? recipes[build.kind].name : '철거')
  return (
    <div className="architect">
      <header className="site-title">
        <span>
          <Hammer size={24} fill="#f8ae15" strokeWidth={2.6} />
          건축 모드
        </span>
        <strong>
          {builds.length} <small>/ {maxBuilds}</small>
        </strong>
      </header>
      <button
        className="design-shortcut"
        onClick={() => {
          toggleBuild()
          panel('designer')
        }}
      >
        <DraftingCompass size={20} />
        AI 건축 설계
      </button>
      <div className="build-help">
        <span>클릭 · 위치 선택</span>
        <i />
        드래그 · 시점 회전
        <i />
        <span>WASD · 한 칸 이동</span>
      </div>
      <button className="finish-build" onClick={toggleBuild}>
        <Check strokeWidth={3} />
        완료<kbd>B</kbd>
      </button>
      <div className="zoom-tools">
        <button aria-label="확대" onClick={() => (orbit.zoom = clamp(orbit.zoom - 0.18, 0.68, 1.7))}>
          <Plus />
        </button>
        <button aria-label="축소" onClick={() => (orbit.zoom = clamp(orbit.zoom + 0.18, 0.68, 1.7))}>
          <Minus />
        </button>
      </div>
      {(phase === 'offline' || phase === 'volatile') && (
        <span className="build-offline">
          <CloudOff size={16} />
          {phase === 'volatile' ? '저장 실패' : '임시 저장'}
        </span>
      )}
      <div className="plan-card">
        <div className="plan-name">
          <strong>{title}</strong>
          {!removal && (
            <span>
              <Box size={16} /> 보유 {count}
            </span>
          )}
        </div>
        {recipe ? (
          <>
            <div className="ingredients">
              {materials.map((item) => {
                const cost = recipe.cost[item]
                if (!cost) return null
                return (
                  <button
                    key={item}
                    className={inventory[item] < cost ? 'short' : ''}
                    aria-label={
                      items[item].name + ' ' + inventory[item] + '개 / 필요 ' + cost + '개, 위치 표시'
                    }
                    title={items[item].name + ' 위치 표시'}
                    onClick={() => findMaterial(item)}
                  >
                    <ItemIcon item={item} />
                    <span className={inventory[item] > 9 ? 'large-count' : undefined}>
                      {inventory[item]}
                      <small>/{cost}</small>
                    </span>
                  </button>
                )
              })}
            </div>
            <button className="make-piece" disabled={!!needed || count >= limit} onClick={make}>
              <Hammer size={18} />
              제작 +1<kbd>C</kbd>
            </button>
          </>
        ) : (
          <p>
            설치한 부품을 선택하세요.
            <br />
            철거하면 부품을 돌려받아요.
          </p>
        )}
      </div>
      <div className="builder-toolbar">
        <div className={'build-note ' + (toast ? 'success' : reason ? 'blocked' : '')} role="status">
          {toast ||
            reason ||
            (removal
              ? '선택한 부품을 회수해요'
              : track
                ? '재료를 모으면 설치할 수 있어요'
                : build!.level + 1 + '층 · 설치 가능')}
        </div>
        <div role="group" aria-label="건축 부품" className="blueprints">
          {kinds.map((item, i) => (
            <button
              key={item}
              title={recipes[item].name + ' (' + (i + 1) + ')'}
              aria-label={recipes[item].name}
              aria-pressed={item === kind}
              onClick={() => choose(item)}
            >
              <kbd>{i + 1}</kbd>
              <PieceIcon kind={item} />
              <span>{recipes[item].name}</span>
              {stock[item] > 0 && <b>{stock[item]}</b>}
            </button>
          ))}
          <button
            className="remove-tool"
            aria-label="철거 도구"
            title="철거 도구 (X)"
            onClick={() => choose('remove')}
            aria-pressed={removal}
          >
            <kbd>X</kbd>
            <Eraser strokeWidth={2.4} fill="#ffb6a6" />
            <span>철거</span>
          </button>
        </div>
      </div>
      <div className="build-actions">
        {!removal && (
          <button className="turn-build" aria-label="회전" onClick={rotate}>
            <RotateCw size={20} />
            회전 {turn * 90}°<kbd>R</kbd>
          </button>
        )}
        {track ? (
          <button className="confirm-build find-supply" onClick={() => findMaterial(track)}>
            <MapPin size={21} />
            {items[track].name} 찾기
          </button>
        ) : (
          <button
            className={'confirm-build' + (removal ? ' salvage' : '')}
            onClick={apply}
            disabled={!!reason}
          >
            {removal ? <Eraser /> : <Blocks />}
            {removal ? '철거하기' : count ? '설치하기' : '제작 후 설치'}
            <kbd>Space</kbd>
          </button>
        )}
      </div>
    </div>
  )
}

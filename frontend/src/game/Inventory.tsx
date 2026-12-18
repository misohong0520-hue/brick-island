import { useEffect, useState } from 'react'
import { Backpack, Hand, Hammer, MapPin, X } from 'lucide-react'
import { toggleBuild } from './editor'
import { ItemIcon } from './ItemIcon'
import { AdventureIcon } from './AdventureIcon'
import { items, slots, sources, materials, matched, type Material, type Item } from './harvest'
import { input, panel, select, startGather, useGame, type Impact } from './play'
import { resources } from './world'

function total(item: Item, pack: Record<Material, number>) {
  return item === 'axe' || item === 'pick' ? undefined : pack[item]
}

function GatherButton() {
  const target = useGame((s) => s.target),
    hits = useGame((s) => s.hits)
  const source = target ? sources[target.kind] : null
  return (
    <button
      type="button"
      className={'gather' + (source ? ' active' : '')}
      aria-label={source ? source.name + ' 채집' : '채집'}
      title="E를 꾹 누르거나 채집 대상을 클릭하세요"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        startGather()
      }}
      onLostPointerCapture={() => (input.gatherHeld = false)}
      onClick={(e) => {
        if (e.detail === 0) {
          startGather()
          input.gatherHeld = false
        }
      }}
    >
      <kbd>E</kbd>
      <span className="gather-tool">{source ? <ItemIcon item={source.tool} /> : <Hand />}</span>
      <span className="gather-text">
        <span>
          {source ? source.name : '채집'}
          <small>{source ? '꾹 누르기' : '가까이 가세요'}</small>
        </span>
        {source && (
          <span className="hit-meter" aria-label={hits + ' / ' + source.hits}>
            {Array.from({ length: source.hits }, (_, i) => (
              <i key={i} className={i < hits ? 'hit' : ''} />
            ))}
          </span>
        )}
      </span>
    </button>
  )
}

function Pickup() {
  const impact = useGame((s) => s.impact)
  const [show, setShow] = useState<Impact | null>(null)
  useEffect(() => {
    if (!impact?.received) {
      setShow(null)
      return
    }
    setShow(impact)
    const timer = setTimeout(() => setShow(null), 1750)
    return () => clearTimeout(timer)
  }, [impact])
  return show?.received ? (
    <div className="pickup" aria-live="polite">
      {show.fruit && (
        <span>
          <AdventureIcon item="food" />
          야자열매 <b>+1</b>
        </span>
      )}
      {materials.map((m) =>
        show.received?.[m] ? (
          <span key={m}>
            <ItemIcon item={m} />
            {items[m].name} <b>+{show.received[m]}</b>
          </span>
        ) : null,
      )}
    </div>
  ) : null
}

export function QuickBar() {
  const inventory = useGame((s) => s.inventory),
    selected = useGame((s) => s.selected)
  const depleted = useGame((s) => s.depleted)
  const tracking = selected >= 2
  return (
    <>
      <div className="quickbar" role="group" aria-label="퀵슬롯">
        {tracking && (
          <div className="tracking">
            <MapPin size={16} />
            {items[slots[selected]].name}
            {resources.some((n) => matched(n.kind, selected) && !depleted[n.id])
              ? ' 위치 표시 중'
              : ' 재생 대기 중'}
          </div>
        )}
        {slots.map((item, i) => {
          const count = total(item, inventory)
          const title = items[item].name + (count === undefined ? '' : ' ' + count + '개')
          return (
            <button
              type="button"
              className="slot"
              key={item}
              title={title + ' (' + (i + 1) + ')'}
              aria-label={title}
              aria-pressed={selected === i}
              onClick={() => select(i)}
            >
              <kbd>{i + 1}</kbd>
              <ItemIcon item={item} />
              {count !== undefined && (
                <b key={count} className={count ? 'count pop' : 'count'}>
                  {count}
                </b>
              )}
            </button>
          )
        })}
        <button
          type="button"
          className="bag-button"
          title="인벤토리 (I)"
          aria-label="인벤토리"
          onClick={() => panel('bag')}
        >
          <kbd>I</kbd>
          <Backpack size={34} strokeWidth={2.35} />
        </button>
        <button
          type="button"
          className="build-button"
          aria-label="건축 모드"
          title="건축 모드 (B)"
          onClick={toggleBuild}
        >
          <kbd>B</kbd>
          <Hammer strokeWidth={2.6} />
          <span>건축</span>
        </button>
      </div>
      <GatherButton />
      <Pickup />
    </>
  )
}

export function Inventory() {
  const inventory = useGame((s) => s.inventory),
    selected = useGame((s) => s.selected)
  const [index, setIndex] = useState(selected)
  const chosen = slots[index],
    count = total(chosen, inventory)
  return (
    <div className="bag-panel">
      <button className="close" aria-label="닫기" onClick={() => panel(null)}>
        <X />
      </button>
      <h2 id="menu-title">
        <Backpack />
        인벤토리
      </h2>
      <div className="bag-layout">
        <section>
          <div className="bag-subtitle">
            도구와 재료 <span>재료 {materials.filter((m) => inventory[m] > 0).length} / 4종</span>
          </div>
          <div className="bag-grid">
            {slots.map((item, i) => {
              const qty = total(item, inventory)
              return (
                <button key={item} aria-pressed={i === index} onClick={() => setIndex(i)}>
                  <ItemIcon item={item} />
                  <span>{items[item].name}</span>
                  <b>{qty === undefined ? '도구' : qty + '개'}</b>
                </button>
              )
            })}
          </div>
        </section>
        <div className="bag-detail">
          <div className="hero-item">
            <ItemIcon item={chosen} />
          </div>
          <h3>{items[chosen].name}</h3>
          <p>{items[chosen].detail}</p>
          <button
            className="wide"
            onClick={() => {
              select(index)
              panel(null)
            }}
          >
            {count === undefined ? (
              <>
                <Hand />
                장착하기
              </>
            ) : (
              <>
                <MapPin />
                위치 표시
              </>
            )}
          </button>
        </div>
      </div>
      <p className="bag-tip">가까이서 채집 버튼을 꾹 누르면 알맞은 도구로 바뀌어요.</p>
    </div>
  )
}

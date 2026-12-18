import { useState } from 'react'
import { Check, Heart, Drumstick, Sun, MoonStar, Swords, X, TentTree, MapPin, Star } from 'lucide-react'
import { AdventureIcon } from './AdventureIcon'
import { PieceIcon } from './PieceIcon'
import { ItemIcon } from './ItemIcon'
import { items, slots, type Material } from './harvest'
import { equipment, forge, levelOf, quests, questProgress, timeOfDay, type Gear } from './adventure'
import { attackPower, damageTaken, rankOf } from './voyage'
import { consume, equip, fieldAction, receive, rest, sheltered } from './survival'
import { input, live, panel, select, useGame } from './play'

export function Vitals() {
  const a = useGame((s) => s.adventure)
  return (
    <div className="vitals">
      <button className="level-badge" aria-label="레벨과 경험치" onClick={() => panel('journal')}>
        <span>Lv.</span>
        {levelOf(a.xp)}
      </button>
      <div>
        <div className="life-track" aria-label={'체력 ' + a.health}>
          <Heart size={23} fill="#fc4051" />
          <i style={{ width: a.health + '%' }} />
          <b>{a.health}</b>
        </div>
        <div className="life-track hunger" aria-label={'포만감 ' + a.hunger}>
          <Drumstick size={22} fill="#ffb21a" />
          <i style={{ width: a.hunger + '%' }} />
          <b>{a.hunger}</b>
        </div>
      </div>
      <button
        className="snack"
        onClick={consume}
        aria-label={'야자열매 먹기 ' + a.food + '개'}
        title="야자열매 먹기 (H)"
      >
        <AdventureIcon item="food" />
        <span>{a.food}</span>
      </button>
    </div>
  )
}
export function AdventureHud() {
  const s = useGame()
  const { day, night, label } = timeOfDay(s.adventure.elapsed)
  const available = quests.filter((q) => !s.adventure.claimed.includes(q.id) && questProgress(q.id, s)).length
  const combat = typeof s.encounter === 'number'
  return (
    <>
      <div className="island-time">
        {night ? <MoonStar /> : <Sun />}
        {day}일차 <b>{label}</b>
      </div>
      <button
        className="tool-link journal-link"
        aria-label="모험 일지"
        onClick={() => panel('journal')}
        title="퀘스트와 장비 (J)"
      >
        <AdventureIcon item="book" />
        <span>모험 일지</span>
        <kbd>J</kbd>
        {available > 0 && <b>{available}</b>}
      </button>
      {s.encounter !== null && (
        <button
          className={'field-action' + (combat ? ' battle' : '')}
          aria-label={s.encounter === 3 ? '수정 수호자 공격' : combat ? '브릭 게 공격' : '보물상자 열기'}
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            fieldAction(combat)
          }}
          onLostPointerCapture={() => (input.combatHeld = false)}
          onClick={(e) => {
            if (!e.detail) fieldAction()
          }}
        >
          <kbd>F</kbd>
          {combat ? <Swords size={25} /> : <AdventureIcon item="chest" />}
          {combat ? '공격' : '상자 열기'}
        </button>
      )}
      {!!s.hurt && <div key={s.hurt} className="hurt-fx" />}
    </>
  )
}

export function Journal() {
  const s = useGame(),
    a = s.adventure
  const [gear, setGear] = useState(s.panel === 'forge')
  const [message, setMessage] = useState('')
  const level = levelOf(a.xp)
  const atCamp = sheltered(s.builds, live)
  const { night } = timeOfDay(a.elapsed)
  const openTab = (tab: boolean) => {
    setGear(tab)
    setMessage('')
  }
  function track(key: Material | 'gems') {
    if (key === 'gems') return panel('map')
    select(slots.indexOf(key))
    panel(null)
  }
  const ready = quests.some((q) => !a.claimed.includes(q.id) && questProgress(q.id, s))
  return (
    <div className="logbook">
      <button className="close" aria-label="닫기" onClick={() => panel(null)}>
        <X />
      </button>
      <h2 id="menu-title">
        <AdventureIcon item="book" />
        모험 일지
      </h2>
      <div className="xp-line">
        <strong>Lv. {level}</strong>
        <div>
          <i style={{ width: (level === 20 ? 100 : a.xp % 100) + '%' }} />
          <b>{level === 20 ? '최고 레벨' : (a.xp % 100) + ' / 100 XP'}</b>
        </div>
        <span>
          <Swords size={18} /> 공격력 {attackPower(a, s.voyage)}
        </span>
      </div>
      <div className="log-tabs">
        <button aria-pressed={!gear} onClick={() => openTab(false)}>
          <Star fill="#ffcd32" size={19} />
          퀘스트 {a.claimed.length}/5{ready && <i />}
        </button>
        <button aria-pressed={gear} onClick={() => openTab(true)}>
          <Swords size={19} />
          장비 제작
        </button>
      </div>
      {gear ? (
        <div className="forge-list">
          {(Object.keys(equipment) as Gear[]).map((k) => {
            const spec = equipment[k]
            return (
              <div className="gear-row" key={k}>
                <AdventureIcon item={k} />
                <div className="gear-info">
                  <strong>
                    {spec.name}
                    {a[k] && rankOf(s.voyage, k) > 0 ? ' +' + rankOf(s.voyage, k) : ''}
                  </strong>
                  <small>
                    {!a[k]
                      ? spec.effect
                      : k === 'blade'
                        ? '현재 공격력 ' + attackPower(a, s.voyage)
                        : '집게 피해 12 → ' + damageTaken(a, s.voyage, 12)}
                  </small>
                  {!a[k] && (
                    <div className="gear-cost">
                      {Object.entries(spec.cost).map(([key, count]) => {
                        const m = key as Material | 'gems'
                        const value = m === 'gems' ? a.gems : s.inventory[m]
                        return (
                          <button
                            key={m}
                            className={value < count ? 'lack' : ''}
                            onClick={() => track(m)}
                            title={(m === 'gems' ? '수정' : items[m].name) + ' 찾기'}
                          >
                            {m === 'gems' ? <AdventureIcon item="gem" /> : <ItemIcon item={m} />}
                            {value}/{count}
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
                {a[k] ? (
                  <span className="completed">
                    <Check />
                    장착 중
                  </span>
                ) : (
                  <button
                    className="log-action"
                    aria-label={spec.name + ' 제작'}
                    disabled={!forge(a, s.inventory, k)}
                    onClick={() => setMessage(equip(k) ?? '')}
                  >
                    제작
                  </button>
                )}
              </div>
            )
          })}
          <p>
            재료를 누르면 위치를 확인할 수 있어요.
            <br />
            수정은 보물상자와 브릭 게에게서 얻어요.
          </p>
        </div>
      ) : (
        <div className="quest-list">
          {quests.map((q, index) => {
            const done = a.claimed.includes(q.id)
            const ok = questProgress(q.id, s)
            return (
              <div className="quest-line" key={q.id}>
                {q.id === 'home' ? (
                  <PieceIcon kind="cabin" />
                ) : (
                  <AdventureIcon item={(['book', 'chest', 'blade', 'crab'] as const)[index]} />
                )}
                <div>
                  <strong>{q.title}</strong>
                  <small>
                    {q.goal}
                    {q.id === 'hunt' ? ' · ' + Math.min(2, a.kills) + '/2' : ''}
                  </small>
                </div>
                <b>+{q.xp} XP</b>
                {done ? (
                  <span className="completed">
                    <Check />
                    완료
                  </span>
                ) : ok ? (
                  <button
                    className="log-action"
                    aria-label={q.title + ' 보상 받기'}
                    onClick={() => setMessage(receive(q.id) ?? '')}
                  >
                    받기
                  </button>
                ) : (
                  <button
                    className="log-guide"
                    onClick={() =>
                      q.id === 'forge'
                        ? openTab(true)
                        : q.id === 'home'
                          ? setMessage('B 건축 모드에서 오두막을 설치하세요')
                          : panel('map')
                    }
                  >
                    {q.id === 'forge' ? (
                      '제작'
                    ) : q.id === 'home' ? (
                      '안내'
                    ) : (
                      <>
                        <MapPin size={15} />
                        지도
                      </>
                    )}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      <div className="log-footer">
        <span>
          <AdventureIcon item="gem" />
          수정 {a.gems}
        </span>
        <button onClick={() => setMessage(consume())}>
          <AdventureIcon item="food" />
          먹기 {a.food}
        </button>
        <button disabled={!atCamp || a.hunger < 10} onClick={rest}>
          <TentTree size={18} />
          {night ? '아침' : '밤'}까지 휴식
        </button>
      </div>
      <div className="log-tip" aria-live="polite">
        {message || (atCamp ? '휴식 시 체력 +35 · 포만감 −10' : '야영지나 내 오두막에서 쉴 수 있어요.')}
      </div>
    </div>
  )
}

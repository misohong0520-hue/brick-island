import { useState } from 'react'
import { X, ChevronRight, Anchor, Flag, ArrowUpCircle } from 'lucide-react'
import { AdventureIcon } from './AdventureIcon'
import { VoyageIcon } from './VoyageIcon'
import { ItemIcon } from './ItemIcon'
import { chime, panel, save, useGame, live } from './play'
import { materials, items } from './harvest'
import { equipment, type Gear } from './adventure'
import { assemble, bossMax, rankOf, recipes, strengthen, type Vehicle } from './voyage'
import { mountCar, prompts, travelNow } from './travel'

export const regionTitle = { home: '본섬', sea: '수정 해협', island: '수정섬', cave: '수정 동굴' }
export const directions = {
  home: '북쪽 선착장에서 보트로 출발하세요',
  sea: '북쪽은 수정섬, 남쪽은 본섬이에요',
  island: '보라색 광맥을 찾고 북쪽 신전으로 가세요',
  cave: '남쪽 청록색 발판에서 나갈 수 있어요',
}
export function VoyageHud() {
  const { zone, ride, bossHP, voyage, adventure, travel } = useGame()
  const active = zone !== 'home' || !!ride
  return (
    <>
      <button
        className="tool-link garage-link"
        aria-label="원정 공방"
        onClick={() => panel('garage')}
        title="탈것 조립과 장비 강화 (T)"
      >
        <VoyageIcon item={zone === 'cave' ? 'relic' : (ride ?? 'boat')} />
        <span>원정 공방</span>
        <kbd>T</kbd>
      </button>
      {zone === 'cave' && (
        <div className="boss-meter">
          <VoyageIcon item="guardian" />
          <div>
            <span>
              수정 수호자{' '}
              <b>
                {bossHP === null
                  ? '재등장 ' + Math.max(0, voyage.bossReady - adventure.elapsed) + '초'
                  : bossHP + ' / ' + bossMax}
              </b>
            </span>
            <div>
              <i style={{ width: ((bossHP ?? 0) / bossMax) * 100 + '%' }} />
            </div>
          </div>
        </div>
      )}
      {travel && (
        <button
          className={'travel-action' + (active ? ' remote' : '')}
          onClick={travelNow}
          aria-label={prompts[travel]}
        >
          <kbd>V</kbd>
          {travel === 'ore' ? (
            <VoyageIcon item="relic" />
          ) : travel === 'park' ? (
            <VoyageIcon item="car" />
          ) : travel === 'boat' || travel === 'craft' ? (
            <VoyageIcon item="boat" />
          ) : travel === 'gate' || travel === 'exit' ? (
            <Flag />
          ) : (
            <Anchor />
          )}
          {prompts[travel]}
        </button>
      )}
      {active && (
        <div className="travel-guide">
          {ride ? (
            <>
              <VoyageIcon item={ride} />
              <span>{ride === 'car' ? '브릭 버기' : live.safeZ < -30 ? '남쪽 본섬' : '북쪽 수정섬'}</span>
              <small className="desktop">W 전진 · S 후진 · A D 회전 · Space 제동</small>
              <small className="mobile">스틱으로 운전 · 정지 버튼으로 제동</small>
            </>
          ) : (
            <>
              <VoyageIcon item="relic" />
              <span>희귀 브릭 {voyage.relics}</span>
              <small>
                {zone === 'island'
                  ? '보라색 광맥에서 채굴'
                  : bossHP !== null
                    ? '붉은 원을 벗어나거나 점프하세요'
                    : '남쪽 출구로 돌아가세요'}
              </small>
            </>
          )}
        </div>
      )}
    </>
  )
}

export function Garage() {
  const { voyage: v, adventure: a, inventory, ride, travel, zone } = useGame()
  const [note, setNote] = useState('')
  function finish(msg: string) {
    chime(784)
    setNote(msg)
    void save()
  }
  function build(kind: Vehicle) {
    const result = assemble(v, inventory, kind)
    if (!result) return
    useGame.setState(result)
    finish(
      recipes[kind].name +
        ' 조립 완료! ' +
        (kind === 'boat' ? '선착장에서 탑승하세요' : '본섬의 넓은 땅에서 탑승하세요'),
    )
  }
  function improve(gear: Gear) {
    const voyage = strengthen(v, a, gear)
    if (!voyage) return
    useGame.setState({ voyage })
    finish(equipment[gear].name + ' +' + rankOf(voyage, gear) + ' 강화 완료!')
  }
  return (
    <div className="logbook garage">
      <button className="close" aria-label="닫기" onClick={() => panel(null)}>
        <X />
      </button>
      <h2 id="menu-title">
        <VoyageIcon item="boat" />
        원정 공방
      </h2>
      <div className="route">
        <span>북쪽 선착장</span>
        <ChevronRight />
        <span className={v.discovered ? 'found' : ''}>수정섬</span>
        <ChevronRight />
        <span className={v.cleared ? 'found' : ''}>수정 수호자{v.cleared ? ' ✓' : ''}</span>
      </div>
      <div className="vehicle-list">
        {(['boat', 'car'] as const).map((kind) => {
          const { name, cost } = recipes[kind]
          const boat = kind === 'boat'
          const owned = v[kind]
          const riding = ride === kind
          const canBoard = boat
            ? travel === 'boat' ||
              travel === 'craft' ||
              (ride === 'boat' && (travel === 'home' || travel === 'island'))
            : zone === 'home'
          const canBuild = !!assemble(v, inventory, kind)
          const label = !owned
            ? '조립하기'
            : riding
              ? travel
                ? prompts[travel]
                : '항해 중'
              : canBoard
                ? '탑승하기'
                : boat
                  ? '부두에서 탑승'
                  : '본섬에서 탑승'
          return (
            <div key={kind}>
              <VoyageIcon item={kind} />
              <h3>{name}</h3>
              <div className="parts">
                {owned
                  ? boat
                    ? '두 섬의 부두를 오가요'
                    : '본섬을 빠르게 달려요'
                  : materials.map(
                      (item) =>
                        cost[item] && (
                          <span
                            key={item}
                            title={items[item].name}
                            aria-label={items[item].name + ' ' + inventory[item] + ' / ' + cost[item]}
                            className={inventory[item] >= cost[item]! ? 'enough' : ''}
                          >
                            <ItemIcon item={item} />
                            {inventory[item]}/{cost[item]}
                          </span>
                        ),
                    )}
              </div>
              <button
                aria-label={name + ' ' + label}
                disabled={owned ? !canBoard : !canBuild}
                onClick={() => {
                  if (!owned) return build(kind)
                  if (boat || riding) return travelNow()
                  setNote(mountCar() ?? '')
                }}
              >
                {label}
              </button>
            </div>
          )
        })}
      </div>
      <h3 className="upgrade-title">
        장비 강화{' '}
        <span>
          <VoyageIcon item="relic" />
          희귀 브릭 {v.relics}
        </span>
      </h3>
      {(['blade', 'armor'] as const).map((gear) => {
        const rank = rankOf(v, gear)
        return (
          <div key={gear} className="upgrade">
            <AdventureIcon item={gear} />
            <div>
              {equipment[gear].name} <b>+{rank}</b>
              <small>{gear === 'blade' ? '단계마다 공격력 +6' : '단계마다 받는 피해 추가 감소'}</small>
            </div>
            {!a[gear] ? (
              <button
                className="forge-link"
                aria-label={equipment[gear].name + ' 제작 탭 열기'}
                onClick={() => panel('forge')}
              >
                일지에서 제작
              </button>
            ) : (
              <button
                disabled={!strengthen(v, a, gear)}
                onClick={() => improve(gear)}
                aria-label={equipment[gear].name + ' 강화'}
              >
                {rank === 3 ? (
                  '최대 강화'
                ) : (
                  <>
                    <VoyageIcon item="relic" />
                    {rank + 1}
                    <ArrowUpCircle size={18} />
                    강화
                  </>
                )}
              </button>
            )}
          </div>
        )
      })}
      <div className="work-tip" role="status">
        {note || (v.boat ? directions[zone] : '야자수 한 그루를 채집하면 보트를 만들 수 있어요')}
      </div>
    </div>
  )
}

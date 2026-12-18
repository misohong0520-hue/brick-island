import { eat, equipment, forge, questProgress, quests } from './adventure'
import { maxBuilds, missing, recipes as buildings } from './construction'
import { items, limit, type Inventory, type Kind, type Material } from './harvest'
import type { useGame } from './play'
import { resources, sites } from './terrain'
import { assemble, bossMax, rankOf, recipes, strengthen } from './voyage'

export type GuideGoal = 'next' | 'build' | 'battle' | 'voyage'
export type GuideAction = 'map' | 'journal' | 'forge' | 'garage' | 'bag' | 'build' | Material | 'play'
export type GuideStep = { id: string; title: string; detail: string; action: GuideAction }
type State = Pick<
  ReturnType<typeof useGame.getState>,
  | 'adventure'
  | 'voyage'
  | 'ride'
  | 'travel'
  | 'zone'
  | 'bossHP'
  | 'inventory'
  | 'stock'
  | 'builds'
  | 'visited'
  | 'depleted'
>

// These are alternatives for the current frame. No suggestion assumes that an earlier one was followed.
export function guidePlan(s: State, goal: GuideGoal): GuideStep[] {
  const { adventure: a, voyage: v, inventory: bag, zone, ride, travel } = s
  const home = zone === 'home' && !ride
  const danger = a.health <= 35 || a.hunger <= 20
  const steps: GuideStep[] = []
  function add(id: string, title: string, detail: string, action: GuideAction) {
    if (!steps.some((step) => step.id === id)) steps.push({ id, title, detail, action })
  }

  const available = (kind: Kind) =>
    home && resources.some((node) => node.kind === kind && !s.depleted[node.id])
  function gather({ name, cost }: { name: string; cost: Partial<Inventory> }) {
    const need = (m: Material) => Math.max(0, (cost[m] ?? 0) - bag[m])
    const palm = (['wood', 'leaf'] as const).filter(need)
    if (palm.length && available('tree')) {
      const list = palm.map((m) => items[m].name + ' ' + need(m) + '개').join(', ')
      add('tree', '야자수 베기', name + ' 재료로 ' + list + ' 더 필요해요.', palm[0])
    }
    if (need('stone') && available('rock'))
      add('rock', '바위 깨기', name + ' 재료로 돌 ' + need('stone') + '개가 더 필요해요.', 'stone')
    if (need('gold') && available('cache'))
      add('gold', '황금 블록 깨기', name + ' 재료로 황금 브릭 ' + need('gold') + '개가 더 필요해요.', 'gold')
  }

  function chest() {
    const place = sites.find((site) => !a.opened.includes(site.id))
    if (place && home)
      add('chest', place.name + ' 보물상자', '상자 옆에서 열기 버튼을 눌러 수정과 야자열매를 얻어요.', 'map')
  }
  function explore() {
    const place = sites.find((site) => !s.visited.includes(site.id))
    if (place)
      add('discover', place.name + ' 찾아가기', '지도에서 노란 마름모를 찾아 가까이 다가가세요.', 'map')
    chest()
  }
  function build() {
    if (s.builds.length >= maxBuilds) {
      add(
        'build',
        '건축 공간 비우기',
        '설치 한도에 닿았어요. 철거 도구로 맨 위 부품부터 회수하세요.',
        'build',
      )
      return
    }
    if (!questProgress('home', s) && (goal === 'build' || !a.claimed.includes('home'))) {
      if (s.stock.cabin || !missing('cabin', bag)) {
        const label = s.stock.cabin ? '설치하기' : '제작 후 설치'
        add('cabin', '바닷가 오두막 설치', '평지에서 오두막을 고르고 ‘' + label + '’를 누르세요.', 'build')
      } else gather(buildings.cabin)
    }
    if (goal === 'build' && !s.builds.some((b) => b.kind === 'lamp')) {
      if (s.stock.lamp || !missing('lamp', bag))
        add('build', '황금 램프 놓기', '황금 램프를 골라 빈 칸이나 평평한 브릭 위에 놓으세요.', 'build')
      else gather(buildings.lamp)
    }
  }
  function gear() {
    for (const key of ['blade', 'armor'] as const) {
      if (forge(a, bag, key)) {
        add(key, equipment[key].name + ' 제작', '재료가 충분해요. 제작하면 바로 장착해요.', 'forge')
      } else if (strengthen(v, a, key)) {
        const cost = rankOf(v, key) + 1
        add(
          'upgrade',
          equipment[key].name + ' 강화',
          '희귀 브릭 ' + cost + '개로 +' + cost + '까지 강화하세요.',
          'garage',
        )
      }
    }
  }
  function battle() {
    gear()
    if (!a.blade) gather(equipment.blade)
    if (!a.armor) {
      if (a.gems < equipment.armor.cost.gems) chest()
      gather(equipment.armor)
    }
    if (!danger && a.respawns.some((time) => time <= a.elapsed) && (goal === 'battle' || a.kills < 2))
      add('crab', '브릭 게 사냥', '게 가까이서 공격을 길게 누르고 붉은 원 밖으로 피하세요.', 'map')
  }
  function voyage() {
    if (v.boat) {
      if (!danger)
        add(
          'sail',
          '수정섬으로 출항',
          '북쪽 선착장에서 보트를 타고 주황색 부표를 따라가세요.',
          travel === 'boat' ? 'garage' : 'map',
        )
    } else if (assemble(v, bag, 'boat')) {
      add('boat', '브릭 보트 조립', '원정 공방에서 브릭 보트를 조립할 재료가 모였어요.', 'garage')
    } else gather(recipes.boat)
  }

  if (danger) {
    const after = eat(a)
    if (after)
      add(
        'eat',
        '야자열매 먹기',
        '한 개 먹으면 체력 ' + after.health + ', 포만감 ' + after.hunger + '이 돼요.',
        'journal',
      )
    else if (available('tree') && (bag.wood < limit || bag.leaf < limit))
      add('tree', '야자열매 구하기', '야자수를 베어 열매를 얻고 모험 일지에서 먹으세요.', 'wood')
    else chest()
  }
  const reward = quests.find((q) => !a.claimed.includes(q.id) && questProgress(q.id, s))
  if (reward)
    add(
      'reward',
      '퀘스트 보상 받기',
      '‘' + reward.title + '’의 받기 버튼을 눌러 ' + reward.xp + ' XP를 챙기세요.',
      'journal',
    )

  if (ride === 'car') {
    add('park', '버기에서 내리기', '원정 공방에서 버기를 내리면 채집과 건축이 가능해요.', 'garage')
  } else if (ride === 'boat' || zone === 'sea') {
    if (travel === 'island' || travel === 'home') {
      const shore = travel === 'home' ? '본섬' : '수정섬'
      add('land', shore + ' 상륙', '원정 공방에서 ‘' + shore + ' 상륙’을 누르면 부두에 내려요.', 'garage')
    }
    if (travel !== 'home')
      add('return', '본섬으로 돌아가기', '남쪽으로 항해해 본섬 부두에서 상륙하세요.', 'play')
    if (travel !== 'island' && !danger)
      add('sail', '수정섬으로 항해', '주황색 부표 사이를 지나 북쪽 부두에서 상륙하세요.', 'play')
  } else if (zone === 'island') {
    if (danger || goal === 'build')
      add('return', '본섬으로 돌아가기', '남쪽 부두에서 보트를 타고 본섬으로 가세요.', 'map')
    const count = v.veins.filter((time) => time <= a.elapsed).length
    if (count && v.relics < limit)
      add('mine', '희귀 브릭 채굴', '채굴할 광맥이 ' + count + '곳 있어요. 보라색 광맥에 다가가세요.', 'map')
    if (!danger && a.elapsed >= v.bossReady)
      add('cave', '수정 동굴 입장', '북쪽 신전 앞에서 동굴 입장 버튼을 누르세요.', 'play')
    add('return', '본섬으로 돌아가기', '남쪽 부두에서 보트를 타고 본섬으로 가세요.', 'map')
  } else if (zone === 'cave') {
    if (!danger && a.elapsed >= v.bossReady) {
      const enraged = (s.bossHP ?? bossMax) <= bossMax / 2
      add(
        'boss',
        '수정 수호자 공략',
        enraged
          ? '충격파가 빨라졌어요. 붉은 원에서 벗어나거나 점프하세요.'
          : '수호자 가까이서 공격을 길게 누르고 충격파는 점프로 피하세요.',
        'play',
      )
    }
    add('exit', '동굴 나가기', '남쪽 청록색 발판에서 동굴 나가기 버튼을 누르세요.', 'play')
  } else {
    const plans = { build, voyage, battle, next: explore }
    plans[goal]()
    for (const other of ['next', 'battle', 'build', 'voyage'] as const) {
      if (other !== goal) plans[other]()
    }
    add('build', '건축 도면 살펴보기', '원하는 부품을 고르면 필요한 재료와 설치 위치가 보여요.', 'build')
  }
  if (!home) gear()
  add('map', '내 위치 확인', '지도의 화살표로 위치와 바라보는 방향을 확인하세요.', 'map')
  add('bag', '재료 살펴보기', '인벤토리에서 재료를 누르면 채집 방법을 볼 수 있어요.', 'bag')
  return steps.slice(0, 5)
}

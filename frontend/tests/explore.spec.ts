import { test, expect, type Page } from '@playwright/test'
import { type Checkpoint, spawn } from '../src/game/world'

// Keep browser tests isolated from the player's local PostgreSQL slot.
async function start(page: Page, initial: Checkpoint = spawn) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Exercise the guest path without ever touching a member's cloud data.
  await page.addInitScript((seed) => {
    const key = 'brick-island:guest:v6',
      original = window.fetch
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ checkpoint: seed }))
    window.fetch = async (url, init) => {
      if (String(url).endsWith('/api/auth/get-session')) return Response.json(null)
      if (String(url).endsWith('/api/checkpoint')) throw Error('Guest tried to use cloud saves')
      return original(url, init)
    }
  }, initial)
  await page.goto('/')
  await expect(page.getByRole('button', { name: '지도 보기' })).toBeVisible({ timeout: 45000 })
  return {
    save: () =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('brick-island:guest:v6')!).checkpoint as Checkpoint,
      ),
    errors,
  }
}
async function walk(page: Page, key: string, axis: 'x' | 'z', goal: number) {
  await page.keyboard.down(key)
  try {
    await page.waitForFunction(
      ({ axis, goal, key }) => {
        const mark = document.querySelector<SVGGElement>('.mini svg > g:last-child')!
        const { e, f } = mark.transform.baseVal.getItem(0).matrix
        const delta = (axis === 'x' ? e : f) - goal
        return key === 'w' || key === 'a' ? delta <= 0 : delta >= 0
      },
      { axis, goal, key },
      { timeout: 8000 },
    )
  } finally {
    await page.keyboard.up(key)
  }
}
test('walk, sprint, jump, turn camera, visit dock, restore and reset', async ({ page }) => {
  const game = await start(page)
  await page.keyboard.press('Space')
  await page.waitForTimeout(900)
  await page.keyboard.down('Shift')
  await walk(page, 'w', 'z', -13.3)
  await page.keyboard.up('Shift')
  await expect(page.locator('.mission')).toContainText('1/3')
  await page.mouse.move(440, 320)
  await page.mouse.down()
  await page.mouse.move(570, 340, { steps: 3 })
  await page.mouse.up()
  await page.keyboard.press('m')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect.poll(async () => (await game.save()).visited).toContain('dock')
  await expect.poll(async () => (await game.save()).yaw).toBeGreaterThan(0.3)
  await page.reload()
  await expect(page.locator('.mission')).toContainText('1/3')
  await page.getByRole('button', { name: '소리 끄기' }).click()
  await expect(page.getByRole('button', { name: '소리 켜기' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByText('처음부터', { exact: true }).click()
  await page.getByRole('button', { name: '처음부터 시작' }).click()
  await expect(page.locator('.mission')).toContainText('0/3')
  await expect.poll(game.save).toEqual(spawn)
  expect(game.errors).toEqual([])
})
test('touch controls, pause, and return to safety after stepping off the pier', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const game = await start(page, { ...spawn, x: -1, z: -18, visited: ['dock'] })
  const stick = await page.locator('.stick').boundingBox()
  if (!stick) throw Error('missing touch control')
  await page.mouse.move(stick.x + 45, stick.y + 15)
  await page.mouse.down()
  await expect(page.getByRole('status')).toContainText('첨벙')
  await page.mouse.up()
  await page.waitForTimeout(900)
  await page.getByRole('button', { name: '일시 정지' }).click()
  await expect(page.getByRole('dialog')).toContainText('일시 정지')
  expect((await game.save()).z).toBeGreaterThanOrEqual(-19.5)
  await page.getByText('계속 탐험하기').click()
  await expect(page.getByRole('dialog')).not.toBeVisible()
  expect(game.errors).toEqual([])
})
test('walk into camp and stop at the tent', async ({ page }) => {
  const game = await start(page, { ...spawn, x: -9, z: 3 })
  await walk(page, 'w', 'z', 0.55)
  await page.keyboard.down('w')
  await page.waitForTimeout(1000)
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await game.save()).visited).toContain('camp')
  expect((await game.save()).z).toBeGreaterThan(-1.4)
  expect(game.errors).toEqual([])
})
test('climb terraced steps to the lighthouse, finish and continue exploring', async ({ page }) => {
  const game = await start(page, { ...spawn, visited: ['dock', 'camp'] })
  await walk(page, 'w', 'z', 2)
  await walk(page, 'd', 'x', 7.5)
  await walk(page, 'w', 'z', -2.86)
  await expect(page.getByRole('dialog')).toContainText('섬 탐험 완료')
  await page.getByText('계속 탐험하기').click()
  await expect(page.locator('.mission')).toContainText('3/3')
  await expect.poll(async () => (await game.save()).visited).toContain('lighthouse')
  expect(game.errors).toEqual([])
})

test('two clicks break the starter block, save once and keep it gone on reload', async ({ page }) => {
  const game = await start(page)
  const gold = page.locator('.slot').nth(5)
  await expect(page.locator('.gather')).toContainText('황금 블록')
  await page.mouse.click(445, 445)
  await expect(page.locator('.hit')).toHaveCount(1)
  await expect(gold).toHaveAccessibleName('황금 브릭 0개')
  await page.waitForTimeout(450)
  await page.mouse.click(445, 445)
  await expect(gold).toHaveAccessibleName('황금 브릭 1개')
  await expect(page.locator('.pickup')).toContainText('+1')
  await expect.poll(async () => (await game.save()).depleted['cache-0']).toBeGreaterThan(Date.now())
  await page.keyboard.press('i')
  const bag = page.getByRole('dialog')
  await expect(bag).toContainText('황금 브릭')
  await bag.getByRole('button', { name: /황금 브릭/ }).click()
  await bag.getByRole('button', { name: '위치 표시' }).click()
  await expect(page.locator('.mini circle[fill="#ff4a59"]')).toHaveCount(4)
  await page.reload()
  await expect(gold).toHaveAttribute('aria-pressed', 'true')
  await expect(gold).toHaveAccessibleName('황금 브릭 1개')
  await expect(page.locator('.gather')).not.toContainText('황금 블록')
  await page.keyboard.press('Escape')
  await page.getByText('처음부터', { exact: true }).click()
  await page.getByRole('button', { name: '처음부터 시작' }).click()
  await expect(gold).toHaveAccessibleName('황금 브릭 0개')
  await expect(page.locator('.gather')).toContainText('황금 블록')
  await expect.poll(game.save).toEqual(spawn)
  expect(game.errors).toEqual([])
})
test('axe harvest removes a solid trunk and awards both items only once', async ({ page }) => {
  const game = await start(page, { ...spawn, x: -5.15, z: 6.1, selected: 1 })
  await page.keyboard.down('a')
  await page.waitForTimeout(650)
  await page.keyboard.up('a')
  await page.keyboard.press('i')
  await expect.poll(async () => (await game.save()).x).toBeLessThan(-5.5)
  expect((await game.save()).x).toBeGreaterThan(-6.85)
  await page.keyboard.press('i')
  await page.keyboard.down('e')
  await expect(page.locator('.slot').nth(2)).toHaveAccessibleName('목재 3개')
  await expect(page.locator('.slot').nth(4)).toHaveAccessibleName('야자잎 2개')
  await page.keyboard.up('e')
  await expect(page.locator('.slot').first()).toHaveAttribute('aria-pressed', 'true')
  await walk(page, 'a', 'x', -7.5)
  await page.keyboard.press('m')
  await expect.poll(async () => (await game.save()).x).toBeLessThan(-7)
  expect((await game.save()).inventory).toEqual({ wood: 3, stone: 0, leaf: 2, gold: 0 })
  expect(game.errors).toEqual([])
})
test('mobile harvest button mines stone and inventory access pauses the game', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const game = await start(page, { ...spawn, x: 4, z: 7.4 })
  const gather = page.getByRole('button', { name: '바위 채집' })
  await gather.hover()
  await page.mouse.down()
  await expect(page.locator('.slot').nth(3)).toHaveAccessibleName('돌 4개')
  await page.mouse.up()
  await page.getByRole('button', { name: '인벤토리' }).click()
  await expect(page.getByRole('dialog')).toContainText('4개')
  await page.keyboard.press('e')
  await page.getByRole('button', { name: '닫기' }).click()
  await page.keyboard.press('3')
  await expect(page.locator('.tracking')).toContainText('목재')
  await page.keyboard.press('2')
  await expect(page.locator('.tracking')).toHaveCount(0)
  await expect.poll(async () => (await game.save()).selected).toBe(1)
  expect((await game.save()).inventory.stone).toBe(4)
  expect(game.errors).toEqual([])
})

test('harvest gold, craft, rotate, place, reload and reclaim a lamp without duplicating it', async ({
  page,
}) => {
  const game = await start(page)
  await page.keyboard.down('e')
  await expect(page.locator('.slot').nth(5)).toHaveAccessibleName('황금 브릭 1개')
  await page.keyboard.up('e')
  await page.keyboard.press('b')
  await expect(page.getByRole('button', { name: '황금 램프', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('c')
  await expect.poll(async () => (await game.save()).stock.lamp).toBe(1)
  expect((await game.save()).inventory.gold).toBe(0)
  await page.keyboard.press('r')
  await page.keyboard.press('d')
  await page.keyboard.press('Space')
  const lamp = { kind: 'lamp', x: 1, z: 4, level: 0, turn: 1 }
  await expect.poll(async () => (await game.save()).builds).toEqual([lamp])
  expect((await game.save()).stock.lamp).toBe(0)
  await page.keyboard.press('Space')
  await page.reload()
  await page.locator('.mini').waitFor()
  await page.keyboard.press('b')
  await page.keyboard.press('x')
  await page.locator('.salvage').click()
  await expect.poll(async () => (await game.save()).builds).toEqual([])
  expect((await game.save()).stock.lamp).toBe(1)
  await page.keyboard.press('5')
  await page.keyboard.press('Space')
  await expect.poll(async () => (await game.save()).stock.lamp).toBe(0)
  expect((await game.save()).inventory.gold).toBe(0)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await page.getByText('처음부터', { exact: true }).click()
  await page.getByText('처음부터 시작', { exact: true }).click()
  await expect.poll(game.save).toEqual(spawn)
  expect(game.errors).toEqual([])
})

test('build a walkable cabin, enter it, collide with the back wall and restore inside', async ({ page }) => {
  const game = await start(page, { ...spawn, inventory: { wood: 3, stone: 4, leaf: 2, gold: 0 } })
  await page.locator('.build-button').click()
  await page.locator('.confirm-build').click()
  await expect
    .poll(async () => (await game.save()).builds)
    .toEqual([{ kind: 'cabin', turn: 0, x: -1, z: 3, level: 0 }])
  expect((await game.save()).inventory).toEqual(spawn.inventory)
  await page.locator('.finish-build').click()
  await walk(page, 'w', 'z', 4.3)
  await page.keyboard.down('w')
  await page.waitForTimeout(900)
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await game.save()).z).toBeLessThan(3.6)
  expect((await game.save()).z).toBeGreaterThan(3)
  await page.reload()
  await page.locator('.mini').waitFor()
  await expect(page.locator('.mini rect[fill="#f3542c"]')).toHaveCount(1)
  await walk(page, 's', 'z', 6)
  expect(game.errors).toEqual([])
})

test('mobile workshop locates missing materials, picks a grid cell and stacks two bricks', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const game = await start(page, { ...spawn, inventory: { ...spawn.inventory, stone: 2 } })
  await page.locator('.build-button').click()
  await page.getByRole('button', { name: '바닷가 오두막', exact: true }).click()
  await page.locator('.find-supply').click()
  await expect(page.locator('.tracking')).toContainText('목재')
  await page.locator('.build-button').click()
  await page.mouse.click(265, 385)
  await page.locator('.turn-build').click()
  await page.locator('.confirm-build').click()
  await expect.poll(async () => (await game.save()).builds.length).toBe(1)
  const [first] = (await game.save()).builds
  expect(first.turn).toBe(1)
  expect([first.x, first.z]).not.toEqual([0, 4])
  await page.locator('.confirm-build').click()
  await expect.poll(async () => (await game.save()).builds).toEqual([first, { ...first, level: 1 }])
  await page.locator('.remove-tool').click()
  await page.locator('.salvage').click()
  await expect.poll(async () => (await game.save()).builds).toEqual([first])
  expect((await game.save()).stock.stone).toBe(1)
  expect(game.errors).toEqual([])
})

test('camp chest, quest rewards, rest, gear and food persist without repeated payment', async ({ page }) => {
  const game = await start(page, {
    ...spawn,
    x: -8.6,
    z: 1.5,
    inventory: { wood: 3, stone: 4, gold: 1, leaf: 0 },
    adventure: { ...spawn.adventure, gems: 1, health: 35, hunger: 68 },
  })
  const read = async () => (await game.save()).adventure
  await page.getByRole('button', { name: '보물상자 열기' }).click()
  await page.keyboard.press('j')
  await expect.poll(async () => (await read()).opened).toEqual(['camp'])
  const book = page.getByRole('dialog')
  await book.getByRole('button', { name: '첫 발자국 보상 받기' }).click()
  await book.getByRole('button', { name: '섬의 비밀 보상 받기' }).click()
  await expect(book).toContainText('Lv. 2')
  await expect.poll(async () => (await read()).xp).toBe(100)
  await book.getByText('장비 제작').click()
  await book.getByRole('button', { name: '강철 검 제작' }).click()
  await book.getByRole('button', { name: '수정 갑옷 제작' }).click()
  await expect.poll(async () => (await read()).armor).toBe(true)
  expect((await read()).blade).toBe(true)
  expect((await read()).gems).toBe(0)
  expect((await game.save()).inventory).toEqual({ wood: 1, stone: 2, gold: 0, leaf: 0 })
  const stopped = (await read()).elapsed
  await page.waitForTimeout(1200)
  await book.getByRole('button', { name: /먹기/ }).click()
  await expect.poll(async () => (await read()).health).toBe(60)
  expect((await read()).elapsed).toBe(stopped)
  expect((await read()).food).toBe(2)
  await book.getByText('밤까지 휴식').click()
  await expect.poll(async () => (await read()).health).toBe(95)
  await expect(page.locator('.island-time')).toContainText('20:')
  await page.reload()
  await page.locator('.mini').waitFor()
  await expect(page.locator('.field-action')).toHaveCount(0)
  await page.keyboard.press('j')
  await expect(book.getByText('완료', { exact: true })).toHaveCount(2)
  await expect(book.getByText('아침까지 휴식')).toBeEnabled()
  await book.getByText('아침까지 휴식').click()
  await expect(page.locator('.island-time')).toContainText('2일차')
  expect(game.errors).toEqual([])
})

test('armor halves damage, holding attack defeats a crab and preserves its cooldown on reload', async ({
  page,
}) => {
  const game = await start(page, {
    ...spawn,
    x: -2.6,
    z: 3.35,
    adventure: { ...spawn.adventure, armor: true, blade: true, elapsed: 115, kills: 1, xp: 75 },
  })
  const read = async () => (await game.save()).adventure
  await expect(page.getByRole('button', { name: '브릭 게 공격' })).toBeVisible()
  await expect.poll(async () => (await read()).health).toBe(94)
  await page.keyboard.down('f')
  await expect.poll(async () => (await read()).kills).toBe(2)
  await page.keyboard.up('f')
  const result = await read()
  expect(result.respawns[0]).toBeGreaterThan(result.elapsed)
  expect(result.gems).toBe(1)
  expect(result.xp).toBe(110)
  await page.reload()
  await page.locator('.mini').waitFor()
  await expect(page.locator('.field-action')).toHaveCount(0)
  await page.keyboard.press('j')
  await page.getByRole('button', { name: '집게발 결투 보상 받기' }).click()
  await expect.poll(async () => (await read()).xp).toBe(190)
  expect(game.errors).toEqual([])
})

test('starvation returns to safety with buildings, equipment and materials intact', async ({ page }) => {
  const builds: Checkpoint['builds'] = [{ kind: 'stone', x: 1, z: 5, turn: 0, level: 0 }]
  const game = await start(page, {
    ...spawn,
    x: -4,
    z: 9,
    visited: ['camp'],
    builds,
    inventory: { ...spawn.inventory, wood: 3 },
    adventure: { ...spawn.adventure, blade: true, elapsed: 3, hunger: 0, health: 4 },
  })
  await expect.poll(async () => (await game.save()).adventure.health).toBe(100)
  const data = await game.save()
  expect(data.adventure.hunger).toBe(65)
  expect(data.adventure.blade).toBe(true)
  expect(data.x).toBe(spawn.x)
  expect(data.z).toBe(spawn.z)
  expect(data.builds).toEqual(builds)
  expect(data.inventory.wood).toBe(3)
  expect(data.visited).toEqual(['camp'])
  await expect(page.locator('.gather')).toContainText('황금 블록')
  expect(game.errors).toEqual([])
})

test.describe('touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('phone controls can open a chest, eat fruit and access the journal', async ({ page }) => {
    const game = await start(page, {
      ...spawn,
      x: -8.6,
      z: 1.5,
      adventure: { ...spawn.adventure, hunger: 35 },
    })
    await page.locator('.field-action').tap()
    await expect.poll(async () => (await game.save()).adventure.gems).toBe(2)
    await page.locator('.snack').tap()
    await expect.poll(async () => (await game.save()).adventure.food).toBe(2)
    expect((await game.save()).adventure.hunger).toBeGreaterThan(70)
    await page.locator('.journal-link').tap()
    await page.getByRole('button', { name: '섬의 비밀 보상 받기' }).tap()
    await expect.poll(async () => (await game.save()).adventure.xp).toBe(70)
    expect(game.errors).toEqual([])
  })
})

test('assemble a buggy, drive and park without consuming more parts', async ({ page }) => {
  const game = await start(page, { ...spawn, inventory: { wood: 2, stone: 3, leaf: 0, gold: 1 } })
  await page.keyboard.press('t')
  await expect(page.getByLabel('브릭 보트 조립하기')).toBeDisabled()
  await page.getByLabel('브릭 버기 조립하기').click()
  await page.getByLabel('브릭 버기 탑승하기').click()
  await expect(page.getByLabel('버기 내리기')).toBeVisible()
  await page.keyboard.press('b')
  await expect(page.getByRole('status')).toContainText('탈것')
  await walk(page, 'w', 'z', 3)
  await page.keyboard.press('v')
  await expect(page.locator('.quickbar')).toBeVisible()
  await expect.poll(async () => (await game.save()).z).toBeLessThan(3.1)
  await page.reload()
  await page.locator('.mini').waitFor()
  await page.keyboard.press('v')
  await expect(page.getByLabel('버기 내리기')).toBeVisible()
  expect((await game.save()).inventory).toEqual(spawn.inventory)
  expect(game.errors).toEqual([])
})

test('sail from the pier, restore on dry land, defeat the guardian, upgrade and sail back', async ({
  page,
}) => {
  const game = await start(page, {
    ...spawn,
    x: -1,
    z: -17,
    visited: ['dock'],
    inventory: { wood: 3, stone: 0, leaf: 2, gold: 0 },
    adventure: { ...spawn.adventure, blade: true, armor: true },
  })
  const steerUntil = async (label: string) => {
    await page.keyboard.down('w')
    try {
      await expect(page.getByLabel(label)).toBeVisible({ timeout: 20000 })
    } finally {
      await page.keyboard.up('w')
    }
  }
  await page.keyboard.press('v')
  await page.getByLabel('브릭 보트 조립하기').click()
  await page.getByLabel('브릭 보트 탑승하기').click()
  await walk(page, 'w', 'z', -25)
  await page.keyboard.press('m')
  await expect.poll(async () => (await game.save()).z).toBe(-18)
  await page.reload()
  await page.getByLabel('보트 타기').click()
  await steerUntil('수정섬 상륙')
  await page.keyboard.press('v')
  await expect.poll(async () => (await game.save()).voyage.discovered).toBe(true)
  await steerUntil('동굴 입장')
  await page.keyboard.press('v')
  await expect(page.locator('.boss-meter')).toContainText('200 / 200')
  await page.keyboard.down('f')
  await expect.poll(async () => (await game.save()).voyage.cleared, { timeout: 24000 }).toBe(true)
  await page.keyboard.up('f')
  const win = await game.save()
  expect(win.voyage.relics).toBe(4)
  expect(win.adventure.xp).toBe(150)
  await page.keyboard.press('t')
  await page.getByLabel('강철 검 강화').click()
  await page.getByLabel('강철 검 강화').click()
  await expect(page.getByLabel('강철 검 강화')).toBeDisabled()
  await page.getByLabel('수정 갑옷 강화').click()
  await expect.poll(async () => (await game.save()).voyage.relics).toBe(0)
  await page.reload()
  await expect(page.locator('.boss-meter')).toContainText('재등장')
  expect((await game.save()).voyage).toMatchObject({ bladeRank: 2, armorRank: 1, cleared: true, boat: true })
  await page.getByLabel('동굴 나가기').click()
  await steerUntil('보트 타기')
  await page.keyboard.press('v')
  await steerUntil('본섬 상륙')
  await page.keyboard.press('v')
  await expect(page.locator('.mission')).toContainText('1/3')
  await expect.poll(async () => (await game.save()).z).toBe(-18)
  expect(game.errors).toEqual([])
})

test('falling in the cavern returns the explorer and keeps the boat', async ({ page }) => {
  const game = await start(page, {
    ...spawn,
    x: 65,
    z: -44,
    adventure: { ...spawn.adventure, health: 1 },
    voyage: { ...spawn.voyage, boat: true, discovered: true, relics: 2 },
  })
  await expect(page.locator('.boss-meter')).toBeVisible()
  await expect(page.locator('.quickbar')).toBeVisible({ timeout: 20000 })
  const data = await game.save()
  expect(data.x).toBe(spawn.x)
  expect(data.voyage).toMatchObject({ boat: true, discovered: true, relics: 2 })
  expect(data.adventure.health).toBe(100)
  expect(game.errors).toEqual([])
})

test.describe('voyage touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('dock controls fit beside a chest and the joystick can cross the channel', async ({ page }) => {
    const game = await start(page, {
      ...spawn,
      x: -1,
      z: -15,
      visited: ['dock'],
      voyage: { ...spawn.voyage, boat: true },
    })
    const boat = page.getByLabel('보트 타기')
    const chest = page.getByLabel('보물상자 열기')
    await expect(boat).toBeVisible()
    await expect(chest).toBeVisible()
    const left = await boat.boundingBox(),
      right = await chest.boundingBox()
    expect(left!.x + left!.width).toBeLessThan(right!.x)
    await boat.tap()
    await expect(page.getByLabel('제동')).toBeVisible()
    const pad = await page.locator('.stick').boundingBox()
    await page.mouse.move(pad!.x + pad!.width / 2, pad!.y + 10)
    await page.mouse.down()
    try {
      await expect(page.getByLabel('수정섬 상륙')).toBeVisible({ timeout: 20000 })
    } finally {
      await page.mouse.up()
    }
    await page.getByLabel('수정섬 상륙').tap()
    await expect.poll(async () => (await game.save()).voyage.discovered).toBe(true)
    expect(game.errors).toEqual([])
  })
  test('mine a vein once and upgrade a sword on mobile', async ({ page }) => {
    const game = await start(page, {
      ...spawn,
      x: -3,
      z: -45,
      adventure: { ...spawn.adventure, blade: true },
      voyage: { ...spawn.voyage, boat: true, discovered: true },
    })
    await page.getByLabel('희귀 브릭 채굴').tap()
    await expect.poll(async () => (await game.save()).voyage.relics).toBe(1)
    await page.getByLabel('원정 공방').tap()
    await page.getByLabel('강철 검 강화').tap()
    await expect(page.getByLabel('강철 검 강화')).toBeDisabled()
    await page.reload()
    await page.locator('.mini').waitFor()
    await expect(page.getByLabel('희귀 브릭 채굴')).toHaveCount(0)
    expect((await game.save()).voyage).toMatchObject({ relics: 0, bladeRank: 1 })
    expect(game.errors).toEqual([])
  })
})

import { expect, test, type Page } from '@playwright/test'
import { spawn, type Checkpoint } from '../src/game/world'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const prompt = '창문과 빨간 지붕이 있는 작은 매점 앞에 황금 램프 두 개를 세워 줘'
const kiosk = {
  title: '별빛 매점',
  site: 'nearby',
  parts: [
    { kind: 'plank', x: 1, z: 0, level: 0, turn: 0 },
    { kind: 'stone', x: 0, z: 1, level: 0, turn: 0 },
    { kind: 'stone', x: 3, z: 1, level: 0, turn: 0 },
    { kind: 'window', x: 1, z: 0, level: 1, turn: 0 },
    { kind: 'lamp', x: 0, z: 1, level: 1, turn: 0 },
    { kind: 'lamp', x: 3, z: 1, level: 1, turn: 0 },
    { kind: 'roof', x: 1, z: 0, level: 2, turn: 0 },
  ],
}
const player = { id: 'builder', name: '설계사', email: 'builder@example.invalid' }

async function openGuide(page: Page, initial: Checkpoint = spawn) {
  // Never let even a page-unload save reach the developer's Express instance.
  await page.addInitScript(() => {
    const original = window.fetch.bind(window)
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
        url.pathname = '/__blueprint_test__' + url.pathname
        input = input instanceof Request ? new Request(url, input) : url
      }
      return original(input, init)
    }
  })
  const saves = [initial]
  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (path.endsWith('/api/auth/get-session')) return route.fulfill({ json: { user: player } })
    if (path.endsWith('/api/shop')) {
      return route.fulfill({ json: { enabled: false, product: { id: 'aurora', amount: 1000 }, orders: [] } })
    }
    if (!path.endsWith('/api/checkpoint')) return route.abort()
    if (req.method() === 'PUT') {
      expect(req.headers()['x-player-id']).toBe(player.id)
      saves.push(req.postDataJSON())
    }
    return route.fulfill({
      json: { userId: player.id, checkpoint: saves.at(-1), revision: saves.length, savedAt: null },
    })
  })
  await page.goto('/')
  await expect(button(page, 'AI 가이드')).toBeVisible({ timeout: 45000 })
  await button(page, 'AI 가이드').click()
  return saves
}

test('preview, rotate and reopen a design before committing the complete structure once', async ({
  page,
}, info) => {
  const inventory = { wood: 4, stone: 3, leaf: 2, gold: 2 }
  const stock = { ...spawn.stock, plank: 1, stone: 1 }
  const saves = await openGuide(page, { ...spawn, inventory, stock })
  const calls: unknown[] = []
  await page.route('**/api/guide/blueprint', (route) => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers()['x-player-id']).toBe(player.id)
    calls.push(route.request().postDataJSON())
    return route.fulfill({ json: kiosk })
  })
  await button(page, 'AI 건축 설계').click()
  const field = page.getByRole('textbox', { name: '건축 요청' })
  // Game shortcuts must not open maps, bags or other panels while typing.
  await field.clear()
  await field.pressSequentially('gmitj ')
  await expect(field).toHaveValue('gmitj ')
  await field.fill(prompt)
  await page.screenshot({ path: info.outputPath('designer.png') })
  await button(page, '설계도 만들기').click()
  await expect(page.getByText(kiosk.title, { exact: true })).toBeVisible()
  const confirm = button(page, '건축 확정')
  await expect(confirm).toBeEnabled()
  await page.screenshot({ path: info.outputPath('preview.png') })
  await button(page, '회전').click()
  for (let i = 0; i < 3; i++) await page.keyboard.press('r')
  await button(page, '설계로 돌아가기').click()
  await expect(field).toHaveValue(prompt)
  await button(page, '닫기').click()
  await button(page, '건축 모드').click()
  await button(page, 'AI 건축 설계').click()
  await button(page, '미리보기 다시 열기').click()
  await expect(confirm).toBeEnabled()
  expect(calls).toEqual([{ prompt, inventory, stock }])
  for (const save of saves) expect(save).toMatchObject({ inventory, stock, builds: [] })

  await confirm.click()
  await expect(button(page, 'AI 가이드')).toBeVisible()
  await expect.poll(() => saves.at(-1)?.builds.length).toBe(kiosk.parts.length)
  // Autosaves may update the game clock but must never persist a partial or duplicate build.
  const built = saves.at(-1)!.builds
  const shape = ({ kind, level }: { kind: string; level: number }) => kind + level
  expect(built.map(shape).sort()).toEqual(kiosk.parts.map(shape).sort())
  for (const save of saves.filter((s) => s.builds.length)) {
    expect(save.builds).toEqual(built)
    expect(save.inventory).toEqual({ wood: 3, stone: 1, leaf: 1, gold: 0 })
    expect(save.stock).toEqual(spawn.stock)
  }
  await page.reload()
  await button(page, '건축 모드').click({ timeout: 45000 })
  await expect(page.getByText(/^7\s*\/\s*240$/)).toBeVisible()
  expect(calls).toHaveLength(1)
})

test('mobile rejects floating parts and previews an unaffordable design without consuming items', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const saves = await openGuide(page)
  let attempts = 0
  await page.route('**/api/guide/blueprint', (route) => {
    const floatingRoof = { ...kiosk, parts: [kiosk.parts.at(-1)] }
    return route.fulfill({ json: ++attempts === 1 ? floatingRoof : kiosk })
  })
  await button(page, 'AI 건축 설계').click()
  const field = page.getByRole('textbox', { name: '건축 요청' })
  await field.fill(prompt)
  const create = button(page, '설계도 만들기')
  await page.screenshot({ path: info.outputPath('designer-mobile.png') })
  await create.click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('부품')
  await expect(field).toHaveValue(prompt)
  await expect(button(page, '건축 확정')).toHaveCount(0)
  await create.click()
  const confirm = button(page, '건축 확정')
  await expect(confirm).toBeInViewport()
  await expect(confirm).toBeDisabled()
  await expect(button(page, '설계로 돌아가기')).toBeInViewport()
  await page.screenshot({ path: info.outputPath('preview-mobile.png') })
  await page.getByRole('button', { name: /^목재 보유/ }).click()
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('섬 지도')
  await button(page, '닫기').click()
  await button(page, 'AI 가이드').click()
  await button(page, 'AI 건축 설계').click()
  await button(page, '미리보기 다시 열기').click()
  await button(page, '설계로 돌아가기').click()
  await expect(field).toHaveValue(prompt)
  expect(attempts).toBe(2)
  for (const save of saves) {
    expect(save).toMatchObject({ inventory: spawn.inventory, stock: spawn.stock, builds: [] })
  }
})

test('the existing recommendation still works without the former model disclaimer', async ({ page }) => {
  await openGuide(page)
  await page.route('**/api/guide', (route) => {
    const { options } = route.request().postDataJSON()
    return route.fulfill({ json: { picks: options.slice(0, 3), advice: '필요한 재료를 모아 보세요.' } })
  })
  await button(page, 'AI 추천 받기').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('루미의 AI 추천')
  await expect(dialog).not.toContainText(/Gemini.*추천이에요|실제 게임 상황과 다를/)
})

test('closing a pending request cannot open a preview or spend inventory later', async ({ page }) => {
  const saves = await openGuide(page)
  let finish!: () => void
  const hold = new Promise<void>((resolve) => {
    finish = resolve
  })
  let requests = 0
  await page.route('**/api/guide/blueprint', async (route) => {
    requests++
    await hold
    await route.fulfill({ json: kiosk })
  })
  await button(page, 'AI 건축 설계').click()
  await expect(button(page, '설계도 만들기')).toBeDisabled()
  await button(page, '바닷가 등대').click()
  await button(page, '설계도 만들기').click()
  await expect.poll(() => requests).toBe(1)
  await expect(button(page, '설계 중…')).toBeDisabled()
  await button(page, '닫기').click()
  finish()
  await button(page, 'AI 가이드').click()
  await button(page, 'AI 건축 설계').click()
  await expect(button(page, '미리보기 다시 열기')).toHaveCount(0)
  await expect(button(page, '설계도 만들기')).toBeDisabled()
  expect(requests).toBe(1)
  for (const save of saves) expect(save).toMatchObject({ inventory: spawn.inventory, builds: [] })
})

test('failed design requests preserve the input and stay in the editor', async ({ page }) => {
  await openGuide(page)
  await button(page, 'AI 건축 설계').click()
  const field = page.getByRole('textbox', { name: '건축 요청' })
  await field.fill(prompt)
  for (const [status, error, message] of [
    [503, 'guide_disabled', '꺼져'],
    [429, 'guide_limit', '1분'],
    [401, 'authentication_required', '로그인'],
  ] as const) {
    await page.route(
      '**/api/guide/blueprint',
      (route) => route.fulfill({ status, json: { error }, headers: { 'Retry-After': '60' } }),
      { times: 1 },
    )
    await button(page, '설계도 만들기').click()
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText(message)
    await expect(field).toHaveValue(prompt)
    await expect(button(page, '건축 확정')).toHaveCount(0)
  }
})

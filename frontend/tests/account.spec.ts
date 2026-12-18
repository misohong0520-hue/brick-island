import { spawn as startProcess, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { spawn, type Checkpoint } from '../src/game/world'

// Run the real Express app with a private database, its own signing key and an OS-assigned port.
// Loading source with the backend's tsx dependency also works before the first production build.
let backend: ChildProcess
let api: string
test.beforeAll(async ({}, info) => {
  const launch = `
    import { randomBytes } from 'node:crypto'
    import { openDatabase } from './src/database.ts'
    import { createApp } from './src/app.ts'
    import { vertexGuide, vertexBlueprint } from './src/vertex.ts'
    process.once('disconnect', () => process.exit(0))
    const db = await openDatabase('memory://')
    // Only this private test process accepts synthetic checkout results.
    const liveGuide = process.env.BRICK_TEST_VERTEX === '1'
    const liveBuild = process.env.BRICK_TEST_BLUEPRINT === '1'
    const realFetch = globalThis.fetch
    globalThis.fetch = async (url, init) => {
      if ((liveGuide || liveBuild) && !String(url.url ?? url).includes('tosspayments.com')) return realFetch(url,init)
      if (String(url) !== 'https://api.tosspayments.com/v1/payments/confirm' || init.method !== 'POST')
        throw Error('Unexpected external request')
      const {orderId,paymentKey,amount} = JSON.parse(init.body)
      if (paymentKey !== 'sim_' + orderId || amount !== 1000 || init.headers['Idempotency-Key'] !== orderId)
        throw Error('Incorrect confirmation')
      return Response.json({status:'DONE',orderId,paymentKey,totalAmount:amount,currency:'KRW'})
    }
    const app = createApp(db.prisma, {
      baseURL: process.env.BETTER_AUTH_URL,
      secret: randomBytes(48).toString('hex'),
      blueprint: liveBuild
        ? vertexBlueprint({ VERTEX_AI_ENABLED:'true', GOOGLE_CLOUD_PROJECT:process.env.GOOGLE_CLOUD_PROJECT })
        : async () => ({ title:'야자수 매점', site:'palm', parts:[
            {kind:'plank',x:1,z:0,level:0,turn:0},
            {kind:'window',x:1,z:0,level:1,turn:0},
            {kind:'roof',x:1,z:0,level:2,turn:0},
          ] }),
      guide: liveGuide
        ? vertexGuide({ VERTEX_AI_ENABLED:'true', GOOGLE_CLOUD_PROJECT:process.env.GOOGLE_CLOUD_PROJECT })
        : async ({options}) => ({advice:'야자수를 베어 보트에 필요한 목재와 야자잎을 모아 보세요.',picks:options.slice(0,3)}),
      toss: {clientKey: 'test_ck_' + randomBytes(16).toString('hex'),secretKey: 'test_sk_' + randomBytes(16).toString('hex')},
    })
    const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port))
  `
  backend = startProcess(process.execPath, ['--import', 'tsx', '--input-type=module', '--eval', launch], {
    cwd: resolve(__dirname, '../../backend'),
    windowsHide: true,
    stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
    env: { ...process.env, NODE_ENV: 'test', BETTER_AUTH_URL: info.project.use.baseURL },
  })
  const [port] = await Promise.race([
    once(backend, 'message'),
    once(backend, 'exit').then(([code]) => {
      throw Error('Isolated account API exited during startup (' + code + ')')
    }),
  ])
  api = 'http://127.0.0.1:' + port
  expect((await fetch(api + '/api/health')).ok).toBe(true)
})
test.afterAll(() => {
  backend?.kill()
})

async function isolate(context: BrowserContext) {
  // Prefix in the document too. Even a keepalive request that outlives interception on
  // navigation cannot match Next's /api rewrite to the developer's persistent server.
  await context.addInitScript(() => {
    const original = window.fetch.bind(window)
    window.fetch = (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input, location.href)
      if (url.origin === location.origin && url.pathname.startsWith('/api/')) {
        url.pathname = '/__account_test__' + url.pathname
        input = input instanceof Request ? new Request(url, input) : url
      }
      return original(input, init)
    }
  })
  await context.route('**/api/**', async (route) => {
    const url = new URL(route.request().url())
    const target = api + url.pathname.replace(/^\/__account_test__/, '') + url.search
    const response = await route.fetch({ url: target, maxRedirects: 0 })
    await route.fulfill({ response })
  })
}
test.beforeEach(async ({ context }) => isolate(context))

test('local setup gives separate callback addresses without requesting OAuth credentials', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expectPlayer(page)
  await button(page, '로그인').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: /Google로 로그인.*설정 필요/ }).click()
  await expect(dialog).toContainText('http://127.0.0.1:3171/api/auth/callback/google')
  await expect(dialog).toContainText('https://brick.hongsik.blog/api/auth/callback/google')
  await expect(dialog.locator('input')).toHaveCount(0)
  await button(page, '카카오').click()
  await expect(dialog).toContainText('https://brick.hongsik.blog/api/auth/callback/kakao')
  await expect(dialog).toContainText('이메일 권한은 필요 없어요')
  await expect(dialog).toContainText('KAKAO_CLIENT_ID')
  await button(page, '계정 화면으로').click()
  await expect(dialog.getByLabel('이메일', { exact: true })).toBeVisible()
  await button(page, '게스트로 계속하기').click()
  await expectPlayer(page)
})

test('Kakao-only players see their account type without an internal address or unusable links', async ({
  page,
}) => {
  const user = { id: 'kakao-only', name: '파도', email: 'test@kakao.brick-island.invalid' }
  await page.route('**/api/auth/get-session', (route) => route.fulfill({ json: { user } }))
  await page.route('**/api/checkpoint', (route) =>
    route.fulfill({ json: { userId: user.id, revision: 0, checkpoint: null, savedAt: null } }),
  )
  await page.goto('/')
  await expectPlayer(page, user.name)
  await button(page, '내 계정').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('카카오 계정')
  await expect(dialog).not.toContainText(user.email)
  await expect(dialog.getByRole('button', { name: 'Google 연결' })).toHaveCount(0)
})

test('social redirects stay on the correct provider and cancellation restores the guest island', async ({
  page,
  baseURL,
}) => {
  await page.route('**/api/auth/providers', (route) => route.fulfill({ json: { google: true, kakao: true } }))
  await page.route('**/api/auth/sign-in/social', (route) => {
    const { provider } = route.request().postDataJSON()
    const target = new URL(
      provider === 'google'
        ? 'https://accounts.google.com/o/oauth2/v2/auth'
        : 'https://kauth.kakao.com/oauth/authorize',
    )
    target.searchParams.set('redirect_uri', baseURL + '/api/auth/callback/' + provider)
    target.searchParams.set('state', 'test-state')
    return route.fulfill({ json: { url: target.href, redirect: false } })
  })
  const seen: string[] = []
  await page.route(/^https:\/\/(accounts\.google\.com|kauth\.kakao\.com)\//, (route) => {
    const location = new URL(route.request().url())
    seen.push(location.hostname)
    return route.fulfill({
      status: 302,
      headers: { Location: baseURL + '/?social=error&error=access_denied&error_description=untrusted-text' },
    })
  })
  await page.goto('/')
  await expectPlayer(page)
  await mineGold(page)
  for (const name of ['Google로 로그인', '카카오 로그인']) {
    await button(page, '로그인').click()
    await expect(page.getByRole('dialog')).toContainText('기존 섬은 원래 계정으로 로그인')
    await button(page, name).click()
    const alert = page.getByRole('dialog').getByRole('alert')
    await expect(alert).toContainText('인증을 취소했어요')
    await expect(alert).not.toContainText('untrusted-text')
    await expect(page).toHaveURL(baseURL + '/')
    await button(page, '게스트로 계속하기').click()
    await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')
  }
  expect(seen).toEqual(['accounts.google.com', 'kauth.kakao.com'])
})

type RemoteSave = { userId: string; revision: number; checkpoint: Checkpoint | null }
async function read(context: BrowserContext): Promise<RemoteSave> {
  const response = await context.request.get(api + '/api/checkpoint')
  expect(response.status()).toBe(200)
  return response.json()
}

const password = 'Aa1!' + randomBytes(12).toString('hex')
const gold = (page: Page) => page.locator('.slot').nth(5)
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function expectPlayer(page: Page, name?: string) {
  await expect(button(page, name ? '내 계정' : '로그인')).toBeVisible({ timeout: 45000 })
  if (name) await expect(button(page, '내 계정')).toContainText(name)
  await expect(page.locator('.mini')).toBeVisible()
}

async function register(page: Page, name: string, email: string, copyGuest = false) {
  await button(page, '로그인').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('tab', { name: '회원가입' }).click()
  await dialog.getByLabel('닉네임', { exact: true }).fill(name)
  await dialog.getByLabel('이메일', { exact: true }).fill(email)
  await dialog.getByLabel('비밀번호', { exact: true }).fill(password)
  if (copyGuest) await dialog.getByLabel('게스트 섬 복사').check()
  await dialog.locator('button[type=submit]').click()
  await expectPlayer(page, name)
}

async function mineGold(page: Page) {
  await expect(page.locator('.gather')).toContainText('황금 블록')
  await page.keyboard.down('e')
  try {
    await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')
  } finally {
    await page.keyboard.up('e')
  }
}

test('Lumi blueprint uses an authenticated API and commits to the isolated island only on approval', async ({
  page,
}, info) => {
  const inventory = { wood: 40, stone: 40, leaf: 40, gold: 40 }
  await page.addInitScript((checkpoint) => {
    localStorage.setItem('brick-island:guest:v6', JSON.stringify({ checkpoint }))
  }, { ...spawn, inventory })
  await page.goto('/')
  await expectPlayer(page)
  await register(page, '루미건축가', 'designer@example.com', true)
  await page.keyboard.press('g')
  await button(page, 'AI 건축 설계').click()
  await button(page, '야자수 카페').click()
  await page.screenshot({ path: info.outputPath('design-request.png') })
  const response = page.waitForResponse((r) => r.url().endsWith('/api/guide/blueprint'))
  await button(page, '설계도 만들기').click()
  const res = await response
  expect(res.status()).toBe(200)
  const design = await res.json()
  expect(design.site).toBe('palm')
  expect(design.parts.length).toBeGreaterThan(1)
  await expect(page.getByText(design.title, { exact: true })).toBeVisible()
  const before = (await read(page.context())).checkpoint
  expect(before).toMatchObject({ inventory, builds: [] })
  await page.screenshot({ path: info.outputPath('design-preview.png') })
  await button(page, '건축 확정').click()
  await expect.poll(async () => (await read(page.context())).checkpoint?.builds.length).toBe(design.parts.length)
  const saved = (await read(page.context())).checkpoint!
  expect(saved.inventory).not.toEqual(inventory)
  expect(JSON.stringify(saved)).not.toContain('카페')
  await button(page, '건축 모드').click()
  await expect(page.locator('.site-title strong')).toHaveText(design.parts.length + ' / 240')
})

test('Lumi offers offline actions, AI suggestions and material tracking without changing the save', async ({
  page,
}, info) => {
  const aiCalls: unknown[] = []
  page.on('request', (request) => {
    if (request.url().endsWith('/api/guide')) aiCalls.push(request.postDataJSON())
  })
  await page.goto('/')
  await expectPlayer(page)
  await page.keyboard.press('g')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('기본 추천')
  await expect(button(page, '로그인하고 AI 추천 받기')).toBeVisible()
  await button(page, '건축').click()
  await expect(dialog).toContainText('목재 3개')
  await button(page, '닫기').click()
  await register(page, '루미탐험대', 'lumi@example.com')
  await expectPlayer(page, '루미탐험대')
  await page.screenshot({ path: info.outputPath('guide-hud.png') })
  await button(page, 'AI 가이드').click()
  await button(page, '원정').click()
  await expect(dialog).toContainText('브릭 보트')
  expect(aiCalls).toHaveLength(0)
  await button(page, 'AI 추천 받기').click()
  await expect(dialog).toContainText('루미의 AI 추천', { timeout: 20000 })
  await expect(dialog).not.toContainText(/Gemini|실제 게임 상황과 다를 수 있어요/)
  await expect(page.locator('.lumi-choice')).toHaveCount(3)
  expect(aiCalls).toHaveLength(1)
  expect(Object.keys(aiCalls[0] as object).sort()).toEqual([
    'goal',
    'health',
    'hunger',
    'level',
    'options',
    'supplies',
    'zone',
  ])
  expect(JSON.stringify(aiCalls)).not.toMatch(/example|루미탐험대|email|playerId|payment/i)
  await page.screenshot({ path: info.outputPath('guide.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(button(page, '기본 추천 보기')).toBeInViewport()
  await page.screenshot({ path: info.outputPath('guide-mobile.png') })
  await button(page, '기본 추천 보기').click()
  await dialog.getByRole('button', { name: /야자수 베기/ }).click()
  await expect(dialog.getByRole('heading')).toHaveText('섬 지도')
  await button(page, '닫기').click()
  await page.screenshot({ path: info.outputPath('guide-hud-mobile.png') })
  await button(page, 'AI 가이드').click()
  await button(page, '전투').click()
  await page.route('**/api/guide', (route) =>
    route.fulfill({ status: 503, json: { error: 'guide_unavailable' } }),
  )
  await button(page, 'AI 추천 받기').click()
  await expect(dialog).toContainText('기본 추천을 먼저')
  await expect(page.locator('.lumi-choice')).toHaveCount(3)
  await expect(button(page, '다시 시도')).toBeEnabled()
  await button(page, '닫기').click()
  await expectPlayer(page, '루미탐험대')
  const save = await read(page.context())
  expect(save.checkpoint?.inventory).toEqual(spawn.inventory)
  expect(save.checkpoint?.selected).toBe(2)
})

test('shop uses the Toss redirect, restores the island, and remembers the selected outfit', async ({
  page,
}, info) => {
  let responseMode = 'cancel'
  const calls: string[] = []
  await page.route('https://js.tosspayments.com/**', (route) => {
    calls.push(responseMode)
    return route.fulfill({
      contentType: 'application/javascript',
      body: `
      window.TossPayments=clientKey=>({payment:({customerKey})=>({requestPayment:async request=>{
        if (!clientKey.startsWith('test_ck_') || customerKey.length < 22 ||
          request.amount.value !== 1000 || request.amount.currency !== 'KRW' ||
          request.method !== 'CARD' || request.windowTarget !== 'self' || !request.orderName)
          throw Error('Invalid payment request')
        const mode=${JSON.stringify(responseMode)}
        const target = new URL(mode==='cancel'?request.failUrl:request.successUrl)
        if(mode==='cancel') target.searchParams.set('code','PAY_PROCESS_CANCELED')
        else {
          target.searchParams.set('paymentKey','sim_'+request.orderId)
          target.searchParams.set('orderId',request.orderId)
          target.searchParams.set('amount',mode==='modified'?'1':'1000')
        }
        location.assign(target.href)
      }})})
    `,
    })
  })
  await page.goto('/')
  await expectPlayer(page)
  await button(page, '브릭 상점').click()
  await expect(button(page, '로그인하고 구매하기')).toBeVisible()
  await button(page, '닫기').click()
  await register(page, '오로라', 'aurora@example.com')
  await mineGold(page)
  const dialog = page.getByRole('dialog')
  const orders = page.getByRole('link', { name: '주문 내역 보기' })
  await button(page, '브릭 상점').click()
  await expect(button(page, '토스로 테스트 결제')).toBeEnabled()
  await expect(dialog).toContainText('1,000원')
  await button(page, '기본').click()
  await expect(button(page, '기본')).toHaveAttribute('aria-pressed', 'true')
  await button(page, '오로라').click()
  await page.screenshot({ path: info.outputPath('shop.png') })
  await button(page, '주문 내역').click()
  await expect(dialog).toContainText('아직 주문한')
  await button(page, '탐험복').click()
  await button(page, '토스로 테스트 결제').click()
  await expect(page.getByRole('heading', { name: '결제를 취소했어요' })).toBeVisible()
  await orders.click()
  await expect(dialog).toContainText('주문 취소')
  await button(page, '탐험복').click()
  responseMode = 'modified'
  await button(page, '토스로 테스트 결제').click()
  await expect(page.getByRole('heading', { name: '주문 정보가 일치하지 않아요' })).toBeVisible()
  await expect(page).toHaveURL(/\/payment$/)
  await orders.click()
  await button(page, '대기 주문 취소').click()
  await expect(dialog).toContainText('대기 주문을 취소했어요')
  await button(page, '탐험복').click()
  responseMode = 'success'
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(button(page, '토스로 테스트 결제')).toBeInViewport()
  await page.screenshot({ path: info.outputPath('shop-mobile.png') })
  await button(page, '토스로 테스트 결제').click()
  await expect(page.getByRole('heading', { name: '오로라 탐험복을 받았어요!' })).toBeVisible()
  await expect(page).toHaveURL(/\/payment$/)
  await orders.click()
  await expect(dialog).toContainText('지급 완료')
  await button(page, '탐험복').click()
  await expect(button(page, '토스로 테스트 결제')).toHaveCount(0)
  await expect(dialog).toContainText('착용 중')
  await button(page, '닫기').click()
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')
  await page.setViewportSize({ width: 1120, height: 700 })
  await page.screenshot({ path: info.outputPath('aurora.png') })
  await button(page, '브릭 상점').click()
  await button(page, '기본 탐험복 입기').click()
  await expect(dialog).toContainText('기본 탐험복으로 갈아입었어요')
  await page.reload()
  await expectPlayer(page, '오로라')
  await button(page, '브릭 상점').click()
  await expect(button(page, '오로라 탐험복 입기')).toBeEnabled()
  expect(calls).toEqual(['cancel', 'modified', 'success'])
})

test('guest, two members and a second browser keep distinct islands', async ({
  browser,
  baseURL,
  page,
  context,
}) => {
  await page.goto('/')
  await expectPlayer(page)
  const stone = page.locator('.slot').nth(3)
  await stone.click()
  await page.reload()
  await expect(stone).toHaveAttribute('aria-pressed', 'true')
  await register(page, '하늘', 'sky@example.com')
  await expect(stone).toHaveAttribute('aria-pressed', 'false')
  await mineGold(page)
  await expect.poll(async () => (await read(context)).checkpoint?.inventory.gold).toBe(1)
  const first = await read(context)
  await page.reload()
  await expectPlayer(page, '하늘')
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')

  await button(page, '내 계정').click()
  await button(page, '로그아웃').click()
  await expectPlayer(page)
  expect((await context.request.get(api + '/api/checkpoint')).status()).toBe(401)
  await expect(stone).toHaveAttribute('aria-pressed', 'true')
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 0개')

  await register(page, '바다', 'sea@example.com')
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 0개')
  await page.locator('.slot').nth(4).click()
  await expect.poll(async () => (await read(context)).checkpoint?.selected).toBe(4)
  expect((await read(context)).userId).not.toBe(first.userId)

  // No cookies, backup or pending writes from the first browser.
  const other = await browser.newContext({ baseURL })
  try {
    await isolate(other)
    const fresh = await other.newPage()
    await fresh.goto('/')
    await expectPlayer(fresh)
    await button(fresh, '로그인').click()
    const dialog = fresh.getByRole('dialog')
    await dialog.getByLabel('이메일', { exact: true }).fill('sky@example.com')
    const field = dialog.getByLabel('비밀번호', { exact: true })
    await field.fill(password + 'wrong')
    await dialog.locator('button[type=submit]').click()
    await expect(dialog.getByRole('alert')).toBeVisible()
    expect((await other.request.get(api + '/api/checkpoint')).status()).toBe(401)
    await field.fill(password)
    await dialog.locator('button[type=submit]').click()
    await expectPlayer(fresh, '하늘')
    await expect(gold(fresh)).toHaveAccessibleName('황금 브릭 1개')
    expect((await read(other)).userId).toBe(first.userId)
    expect((await read(context)).checkpoint?.inventory.gold).toBe(0)
  } finally {
    await other.close()
  }
})

test.describe('touch account controls', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } })
  test('explicit guest copy and expired session do not overwrite the guest save', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    await expectPlayer(page)
    await mineGold(page)
    await register(page, '모래', 'sand@example.com', true)
    await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')
    await expect.poll(async () => (await read(context)).checkpoint?.inventory.gold).toBe(1)

    await context.clearCookies()
    await page.locator('.slot').nth(3).tap()
    await expect(page.locator('.save-blocked')).toContainText('로그인이 만료되었어요')
    await button(page, '다시 로그인').tap()
    await expect(page.getByRole('dialog').getByLabel('이메일', { exact: true })).toBeVisible()
    await button(page, '게스트로 계속하기').tap()
    await expectPlayer(page)
    await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')
    await expect(page.locator('.slot').nth(3)).toHaveAttribute('aria-pressed', 'false')
  })
})

test('conflicting saves and failed restores never replace the newer server island', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expectPlayer(page)
  await register(page, '파도', 'wave@example.com')

  // Commit a newer save from outside this tab, using the account's real session.
  const current = await read(context)
  const data = current.checkpoint ?? spawn
  const changed = await context.request.put(api + '/api/checkpoint', {
    headers: {
      Origin: new URL(page.url()).origin,
      'X-Player-Id': current.userId,
      'X-Save-Revision': String(current.revision),
    },
    data: { ...data, inventory: { ...data.inventory, stone: 13 } },
  })
  expect(changed.status()).toBe(200)
  await page.keyboard.press('3')
  await expect(page.locator('.save-blocked')).toContainText('다른 곳에서 저장한 기록이 있어요')
  expect((await read(context)).checkpoint?.inventory.stone).toBe(13)
  await button(page, '서버 기록 불러오기').click()
  const stone = page.locator('.slot').nth(3)
  await expect(stone).toHaveAccessibleName('돌 13개')

  await page.route('**/api/checkpoint', (route) =>
    route.request().method() === 'GET' ? route.fulfill({ status: 503 }) : route.fallback(),
  )
  await page.reload()
  await expect(page.locator('.save-blocked')).toContainText('섬을 불러오지 못했어요')
  await page.unroute('**/api/checkpoint')
  await button(page, '다시 시도').click()
  await expectPlayer(page, '파도')
  await expect(stone).toHaveAccessibleName('돌 13개')
  expect((await read(context)).checkpoint?.inventory.stone).toBe(13)
})

test('a temporary save failure survives a reload and retries only for its owner', async ({
  page,
  context,
}) => {
  await page.goto('/')
  await expectPlayer(page)
  await register(page, '노을', 'sunset@example.com')
  const { userId } = await read(context)
  const pendingKey = 'brick-island:pending:v6:' + userId
  await page.route('**/api/checkpoint', (route) =>
    route.request().method() === 'PUT' ? route.fulfill({ status: 503 }) : route.fallback(),
  )
  await mineGold(page)
  await button(page, '내 계정').click()
  await expect(page.locator('.island-summary')).toContainText('기기에 임시 저장')
  await button(page, '로그아웃').click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('섬이 아직 저장되지 않았어요')
  expect((await read(context)).checkpoint?.inventory.gold ?? 0).toBe(0)
  expect(await page.evaluate((key) => !!localStorage.getItem(key), pendingKey)).toBe(true)
  await page.reload()
  await expectPlayer(page, '노을')
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 1개')
  await page.unroute('**/api/checkpoint')
  await expect.poll(async () => (await read(context)).checkpoint?.inventory.gold).toBe(1)
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), pendingKey)).toBeNull()
})

test('stage 5 guest progress remains playable when the session service is unavailable', async ({ page }) => {
  await page.addInitScript((base) => {
    localStorage.setItem('brick-island:last-saved:v5', JSON.stringify(base))
    localStorage.setItem(
      'brick-island:pending:v5',
      JSON.stringify({
        ...base,
        inventory: { ...base.inventory, gold: 7 },
      }),
    )
  }, spawn)
  const writes: string[] = []
  page.on('request', (req) => {
    if (req.url().endsWith('/api/checkpoint')) writes.push(req.method())
  })
  await page.route('**/api/auth/get-session', (route) => route.fulfill({ status: 503 }))
  await page.goto('/')
  await expect(page.locator('.save-blocked')).toContainText('섬을 불러오지 못했어요')
  await button(page, '이 브라우저에서 게스트로 플레이').click()
  await expectPlayer(page)
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 7개')
  await page.locator('.slot').nth(4).click()
  await page.unroute('**/api/auth/get-session')
  await page.reload()
  await expectPlayer(page)
  await expect(page.locator('.slot').nth(4)).toHaveAttribute('aria-pressed', 'true')
  await expect(gold(page)).toHaveAccessibleName('황금 브릭 7개')
  expect(writes).toEqual([])
})

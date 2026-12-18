import { authChange, useProfile } from './progress'

export type Provider = 'google' | 'kakao'
export type Providers = Record<Provider, boolean>
const authorizers = {
  google: 'https://accounts.google.com/o/oauth2/v2/auth',
  kakao: 'https://kauth.kakao.com/oauth/authorize',
}
const returnKey = 'brick-island:social-action'

export async function socialStatus(path: 'providers' | 'linked', signal: AbortSignal): Promise<Providers> {
  const res = await fetch('/api/auth/' + path, {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
  })
  if (!res.ok) throw Error()
  const status = await res.json()
  if (typeof status?.google !== 'boolean' || typeof status?.kakao !== 'boolean') throw Error()
  return { google: status.google, kakao: status.kakao }
}

export async function startSocial(provider: Provider, playerId?: string) {
  const action = playerId ? 'link-social' : 'sign-in/social'
  try {
    const res = await fetch('/api/auth/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(playerId && { 'X-Player-Id': playerId }) },
      body: JSON.stringify({ provider, disableRedirect: true }),
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    })
    if (res.status === 404) return '이 로그인 서비스는 아직 설정 중이에요.'
    if (res.status === 401) return '다시 로그인한 뒤 내 계정에서 연결해 주세요.'
    if (res.status === 403) return '게임 접속 주소와 계정 상태를 확인한 뒤 다시 시도해 주세요.'
    if (res.status === 429) return '시도가 많아요. 잠시 후 다시 시도하세요.'
    if (!res.ok) throw Error()
    const { url } = await res.json()
    const target = new URL(url)
    if (
      target.origin + target.pathname !== authorizers[provider] ||
      target.username ||
      target.password ||
      !target.searchParams.get('state') ||
      target.searchParams.get('redirect_uri') !== location.origin + '/api/auth/callback/' + provider
    )
      return '로그인 주소가 일치하지 않아요. 게임을 열었던 주소를 확인해 주세요.'
    try {
      sessionStorage.setItem(returnKey, action)
    } catch {}
    window.location.assign(target.href)
  } catch {
    return '간편 로그인에 연결하지 못했어요. 잠시 후 다시 시도하세요.'
  }
}

// These hints only control the dialog. The server session always decides which island to load.
export function socialReturn() {
  let action: string | null = null
  try {
    action = sessionStorage.getItem(returnKey)
    sessionStorage.removeItem(returnKey)
  } catch {}
  if (new URLSearchParams(location.search).get('social') === 'error') return true
  if (action === 'sign-in/social' && useProfile.getState().player) {
    try {
      localStorage.setItem(authChange, String(Date.now()))
    } catch {}
    return false
  }
  return action === 'link-social' || action === 'sign-in/social'
}

export function socialError() {
  const url = new URL(window.location.href)
  if (url.searchParams.get('social') !== 'error') return ''
  switch (url.searchParams.get('error')) {
    case 'access_denied':
      return '인증을 취소했어요. 원할 때 다시 시도할 수 있어요.'
    case 'email_not_found':
    case 'email_not_verified':
      return '로그인 서비스에서 이메일 인증을 확인해 주세요.'
    case 'invalid_kakao_profile':
      return '카카오 회원번호를 확인하지 못했어요. 카카오 로그인을 다시 시도해 주세요.'
    case 'account_not_linked':
      return '이미 가입한 이메일이에요. 기존 방식으로 로그인한 뒤 내 계정에서 연결해 주세요.'
    case 'email_does_not_match':
      return '게임 계정과 같은 이메일을 쓰는 계정만 연결할 수 있어요.'
    case 'account_already_linked_to_different_user':
      return '이미 다른 탐험가에게 연결된 계정이에요.'
    case 'state_not_found':
    case 'state_mismatch':
    case 'state_expired':
      return '인증 시간이 지났거나 브라우저가 바뀌었어요. 같은 창에서 다시 시도해 주세요.'
    default:
      return '계정 인증을 완료하지 못했어요. 다시 시도하거나 기존 방식으로 로그인해 주세요.'
  }
}

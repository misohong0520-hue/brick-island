import { create } from 'zustand'
import { sanitize, spawn, type Checkpoint } from './world'

export type Player = { id: string; name: string; email: string }
type Phase =
  'loading' | 'ready' | 'saving' | 'offline' | 'volatile' | 'error' | 'expired' | 'conflict' | 'switching'
type Profile = { player: Player | null; phase: Phase; savedAt: string | null }
export const useProfile = create<Profile>(() => ({ player: null, phase: 'loading', savedAt: null }))
export const blocked = (p: Phase) => p === 'error' || p === 'expired' || p === 'conflict' || p === 'switching'
export const authChange = 'brick-island:identity-change'
const guestKey = 'brick-island:guest:v6'
const memberKey = (id: string) => 'brick-island:pending:v6:' + id
const previous = [5, 4, 3, 2, 1].flatMap((n) => [
  'brick-island:pending:v' + n,
  'brick-island:last-saved:v' + n,
])
type RecordData = { checkpoint: Checkpoint | null; revision: number; savedAt: string | null; userId: string }
type Write = { data: string; exiting: boolean }
type Session = {
  owner: string | null
  key: string
  revision: number
  last: string
  next?: Write
  writing?: Promise<void>
}
let active: Session | undefined
function storageRead(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function storageWrite(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
function loadGuest() {
  const local = storageRead(guestKey)
  const saved = sanitize(local?.checkpoint)
  if (saved) return { checkpoint: saved, savedAt: typeof local.savedAt === 'string' ? local.savedAt : null }
  // Existing v1–v5 browser data belongs to the local guest. The old shared database slot stays private.
  for (const key of previous) {
    const checkpoint = sanitize(storageRead(key))
    if (checkpoint) return { checkpoint, savedAt: null }
  }
  return { checkpoint: spawn, savedAt: null }
}
function newGuest() {
  const { checkpoint, savedAt } = loadGuest()
  active = { owner: null, key: guestKey, last: JSON.stringify(checkpoint), revision: 0 }
  useProfile.setState({ phase: 'ready', player: null, savedAt })
  return checkpoint
}

async function identity(signal?: AbortSignal): Promise<Player | null> {
  const res = await fetch('/api/auth/get-session', {
    cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Error()
  const value = await res.json()
  if (value === null) return null
  const user = value?.user
  if (!user?.id || typeof user.name !== 'string' || typeof user.email !== 'string') throw Error()
  return { id: user.id, name: user.name, email: user.email }
}
async function readRecord(res: Response, id: string): Promise<RecordData> {
  if (!res.ok) throw Error()
  const record = await res.json()
  if (record?.userId !== id || !Number.isSafeInteger(record.revision) || record.revision < 0) throw Error()
  const checkpoint = record.checkpoint === null ? null : sanitize(record.checkpoint)
  if (checkpoint === undefined || (record.revision === 0) !== (checkpoint === null)) throw Error()
  return { ...record, checkpoint }
}
export async function openSave(signal: AbortSignal, guestOnly = false): Promise<Checkpoint | undefined> {
  if (guestOnly) return newGuest()
  try {
    const player = await identity(signal)
    if (signal.aborted) return
    if (!player) return newGuest()
    const res = await fetch('/api/checkpoint', {
      cache: 'no-store',
      signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    })
    if (signal.aborted) return
    if (res.status === 401 || res.status === 403) {
      useProfile.setState({ phase: 'expired' })
      return
    }
    const remote = await readRecord(res, player.id)
    if (signal.aborted) return
    const key = memberKey(player.id)
    const pending = storageRead(key)
    const local = sanitize(pending?.checkpoint)
    const server = remote.checkpoint ?? spawn
    const last = JSON.stringify(server)
    const dirty = !!local && JSON.stringify(local) !== last
    active = { owner: player.id, key, last, revision: remote.revision }
    if (dirty && pending.revision !== remote.revision) {
      useProfile.setState({ phase: 'conflict', player, savedAt: remote.savedAt })
      return
    }
    if (pending && !dirty) storageWrite(key, null)
    useProfile.setState({ player, phase: 'ready', savedAt: remote.savedAt })
    return dirty ? local : server
  } catch {
    if (!signal.aborted) useProfile.setState({ phase: 'error' })
  }
}

function stage(s: Session, data: string) {
  return storageWrite(s.key, { revision: s.revision, checkpoint: JSON.parse(data) })
}
// Keep one PUT in flight. A newer snapshot replaces the queue, never the identity of a pending write.
async function drain(s: Session) {
  while (active === s && s.owner && s.next) {
    const { data, exiting } = s.next
    s.next = undefined
    try {
      const res = await fetch('/api/checkpoint', {
        method: 'PUT',
        cache: 'no-store',
        keepalive: exiting,
        signal: AbortSignal.timeout(12000),
        headers: {
          'Content-Type': 'application/json',
          'X-Player-Id': s.owner,
          'X-Save-Revision': String(s.revision),
        },
        body: data,
      })
      if (active !== s) return
      if ([401, 403, 409].includes(res.status)) {
        useProfile.setState({ phase: res.status === 409 ? 'conflict' : 'expired' })
        return
      }
      const result = await readRecord(res, s.owner)
      if (active !== s) return
      if (result.revision !== s.revision + 1) throw Error()
      s.last = data
      s.revision = result.revision
      const queued = s.next as Write | undefined
      if (queued && queued.data !== data) stage(s, queued.data)
      else {
        s.next = undefined
        const pending = storageRead(s.key)
        if (pending?.revision === s.revision - 1 && JSON.stringify(pending.checkpoint) === data)
          storageWrite(s.key, null)
      }
      useProfile.setState({ phase: s.next ? 'saving' : 'ready', savedAt: result.savedAt })
    } catch {
      if (active === s) {
        const queued = s.next as Write | undefined
        const kept = stage(s, queued?.data ?? data)
        useProfile.setState({ phase: kept ? 'offline' : 'volatile' })
      }
      return
    }
  }
}
export async function persist(checkpoint: Checkpoint, exiting = false) {
  const s = active
  if (!s || blocked(useProfile.getState().phase)) return
  const data = JSON.stringify(checkpoint)
  if (data === s.last && !s.writing && !s.next && useProfile.getState().phase === 'ready') return
  if (!s.owner) {
    const savedAt = new Date().toISOString()
    if (!storageWrite(guestKey, { checkpoint, savedAt })) {
      useProfile.setState({ phase: 'volatile' })
      return
    }
    s.last = data
    useProfile.setState({ phase: 'ready', savedAt })
    return
  }
  stage(s, data)
  s.next = { data, exiting }
  if (!s.writing) {
    useProfile.setState({ phase: 'saving' })
    s.writing = drain(s).finally(() => {
      s.writing = undefined
    })
  }
  return s.writing
}

export function reloadIdentity(announce = false) {
  active = undefined
  useProfile.setState({ phase: 'switching' })
  if (announce) storageWrite(authChange, Date.now())
  window.location.reload()
}
export function discardConflict() {
  if (active?.owner) storageWrite(active.key, null)
  reloadIdentity()
}
export function loginAgain() {
  try {
    sessionStorage.setItem('brick-island:signin', '1')
  } catch {}
  reloadIdentity()
}
export function wantsLogin() {
  try {
    const flag = sessionStorage.getItem('brick-island:signin')
    sessionStorage.removeItem('brick-island:signin')
    return flag === '1'
  } catch {
    return false
  }
}
export async function verifySession() {
  const s = active
  if (!s || blocked(useProfile.getState().phase)) return
  try {
    const current = await identity()
    if (s === active && !blocked(useProfile.getState().phase) && (current?.id ?? null) !== s.owner) {
      useProfile.setState({ phase: 'expired' })
    }
  } catch {
    /* A network interruption is not a logout. */
  }
}

type AuthInput = { email: string; password: string; name?: string }
export async function authenticate(
  action: 'sign-in/email' | 'sign-up/email' | 'sign-out',
  body?: AuthInput,
  copyGuest = false,
) {
  try {
    const res = await fetch('/api/auth/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(18000),
    })
    if (!res.ok) {
      if (res.status === 429) return '시도가 많아요. 잠시 후 다시 시도하세요.'
      if (res.status >= 500) return '계정 서버에 연결하지 못했어요. 잠시 후 다시 시도하세요.'
      if (action === 'sign-in/email') return '이메일이나 비밀번호를 확인해 주세요.'
      if (action === 'sign-out') return '로그아웃하지 못했어요. 연결을 확인하고 다시 시도하세요.'
      const reason = (await res.json().catch(() => null))?.code
      return typeof reason === 'string' && reason.includes('ALREADY_EXISTS')
        ? '이미 가입한 이메일이에요. 로그인해 주세요.'
        : '가입 정보를 확인해 주세요. 이미 가입했다면 로그인해 주세요.'
    }
    if (action === 'sign-up/email' && copyGuest) {
      // A new account can opt in to a copy. Existing accounts can never inherit the guest on login.
      const id = (await res.json())?.user?.id
      if (typeof id === 'string' && active && !active.owner) {
        if (!storageWrite(memberKey(id), { revision: 0, checkpoint: JSON.parse(active.last) })) {
          return '가입했지만 복사하지 못했어요. 게스트 기록은 이 기기에 남아 있어요. 새로고침해 주세요.'
        }
      }
    }
    reloadIdentity(true)
  } catch {
    return '계정 서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.'
  }
}

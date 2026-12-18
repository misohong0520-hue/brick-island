import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CloudCheck,
  CloudOff,
  Eye,
  EyeOff,
  Flag,
  Laptop,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  RefreshCw,
  UserRound,
  X,
} from 'lucide-react'
import { levelOf } from './adventure'
import { PlayerBadge, PassportArt } from './PassportArt'
import { useProfile, authenticate, discardConflict, loginAgain, blocked } from './progress'
import { panel, save, restore, useGame } from './play'
import { socialError, startSocial, type Provider } from './social'
import { SocialLogin, SocialSetup } from './SocialLogin'

export function AccountButton() {
  const player = useProfile((s) => s.player)
  return (
    <button
      className="account-button"
      aria-label={player ? '내 계정' : '로그인'}
      title={player ? '내 계정 · ' + player.name : '로그인 및 회원가입'}
      onClick={() => panel('account')}
    >
      <PlayerBadge />
      <span>{player?.name ?? '로그인'}</span>
    </button>
  )
}

export function SaveStatus() {
  const { player, phase, savedAt } = useProfile()
  const time = savedAt
    ? new Date(savedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    : ''
  if (phase === 'saving')
    return (
      <span className="sync-status">
        <LoaderCircle className="sync-spin" />
        섬을 저장하는 중…
      </span>
    )
  if (phase === 'volatile')
    return (
      <span className="sync-status danger">
        <CloudOff />
        저장 실패 · 브라우저 저장 공간을 확인하세요
      </span>
    )
  if (phase === 'offline')
    return (
      <span className="sync-status danger">
        <CloudOff />
        기기에 임시 저장 · 연결되면 다시 시도해요
      </span>
    )
  return (
    <span className="sync-status">
      {player ? <CloudCheck /> : <Laptop />}
      {player ? (savedAt ? '계정에 저장됨' : '새 섬 · 자동 저장 켜짐') : '게스트 · 이 브라우저에 저장'}
      {time && ' · ' + time}
    </span>
  )
}
function Cover({ member }: { member: boolean }) {
  return (
    <div className="passport-cover" aria-hidden="true">
      <div className="passport-logo">
        <span>BRICK</span> ISLAND
      </div>
      <PassportArt />
      <div className="passport-caption">{member ? '다시 만났어요!' : '내 섬을 어디서든'}</div>
      <div className="passport-sub">
        {member ? '오늘도 모험을 이어 가요.' : '로그인하면 다른 기기에서도'}
        <br />
        {member ? '' : '이어서 플레이할 수 있어요.'}
      </div>
    </div>
  )
}

export function AccountPanel() {
  const { player, phase } = useProfile()
  const a = useGame((s) => s.adventure),
    visited = useGame((s) => s.visited)
  const [join, setJoin] = useState(false)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [copy, setCopy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(socialError)
  const [setup, setSetup] = useState<Provider>()
  const [working, setWorking] = useState<Provider>()
  useEffect(() => {
    const url = new URL(location.href)
    if (url.searchParams.get('social') !== 'error') return
    for (const key of ['social', 'error', 'error_description']) url.searchParams.delete(key)
    history.replaceState(history.state, '', url)
  }, [])
  const tab = (signup: boolean) => {
    if (join === signup) return
    setJoin(signup)
    setPassword('')
    setError('')
    setReveal(false)
    setCopy(false)
  }
  async function submit(provider?: Provider) {
    if (busy) return
    if (!player && !provider) {
      if (join && !name.trim()) return setError('닉네임을 입력해 주세요.')
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('이메일 주소를 확인해 주세요.')
      if (password.length < 8 || password.length > 128) return setError('비밀번호는 8~128자로 입력해 주세요.')
    }
    setBusy(true)
    setWorking(provider)
    setError('')
    await save()
    const state = useProfile.getState()
    if (blocked(state.phase)) return
    if (state.phase === 'volatile' || (player && state.phase === 'offline')) {
      setWorking(undefined)
      setBusy(false)
      return setError('섬이 아직 저장되지 않았어요. 연결과 저장 공간을 확인한 후 다시 시도하세요.')
    }
    const issue = provider
      ? await startSocial(provider, player?.id)
      : player
        ? await authenticate('sign-out')
        : await authenticate(
            join ? 'sign-up/email' : 'sign-in/email',
            {
              email: email.trim(),
              password,
              ...(join ? { name: name.trim() } : {}),
            },
            join && copy,
          )
    if (issue) {
      setWorking(undefined)
      setError(issue)
      setBusy(false)
    }
  }
  const close = () => panel(null)
  const kakaoOnly = player?.email.endsWith('@kakao.brick-island.invalid')
  const social = kakaoOnly ? null : (
    <SocialLogin
      member={!!player}
      busy={busy}
      working={working}
      start={(id) => void submit(id)}
      setup={setSetup}
    />
  )
  return (
    <div className="passport" aria-busy={busy}>
      <Cover member={!!player} />
      <form
        className="passport-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (!setup) void submit()
        }}
        noValidate
      >
        <button className="close" aria-label="닫기" type="button" disabled={busy} onClick={close}>
          <X />
        </button>
        {setup ? (
          <SocialSetup provider={setup} change={setSetup} back={() => setSetup(undefined)} />
        ) : player ? (
          <>
            <h2 id="menu-title">내 계정</h2>
            <div className="member-id">
              <PlayerBadge />
              <div>
                <strong>{player.name}</strong>
                <small>{kakaoOnly ? '카카오 계정' : player.email}</small>
              </div>
            </div>
            <div className="island-summary">
              <div>
                <b>Lv. {levelOf(a.xp)}</b>
                <span>
                  <Flag size={17} />
                  명소 {visited.length} / 3
                </span>
              </div>
              <SaveStatus />
            </div>
            {social}
            <button className="wide" type="button" onClick={close} disabled={busy}>
              계속 탐험하기
            </button>
            <button type="submit" className="sign-out" disabled={busy}>
              <LogOut size={18} />
              {busy && !working ? '저장 후 로그아웃 중…' : '로그아웃'}
            </button>
          </>
        ) : (
          <>
            <h2 id="menu-title">탐험가 계정</h2>
            <div className="pass-tabs" role="tablist" aria-label="계정 선택">
              {[false, true].map((signup) => (
                <button
                  key={String(signup)}
                  disabled={busy}
                  type="button"
                  role="tab"
                  aria-selected={join === signup}
                  onClick={() => tab(signup)}
                >
                  {signup ? '회원가입' : '로그인'}
                </button>
              ))}
            </div>
            {!join && social}
            {join && (
              <label className="pass-field">
                닉네임
                <span>
                  <UserRound />
                  <input
                    name="name"
                    autoComplete="nickname"
                    maxLength={24}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={busy}
                    placeholder="탐험가 이름"
                  />
                </span>
              </label>
            )}
            <label className="pass-field">
              이메일
              <span>
                <Mail />
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={busy}
                  placeholder="island@example.com"
                />
              </span>
            </label>
            <div className="pass-field">
              <label htmlFor="player-password">비밀번호</label>
              <span>
                <LockKeyhole />
                <input
                  id="player-password"
                  type={reveal ? 'text' : 'password'}
                  name="password"
                  autoComplete={join ? 'new-password' : 'current-password'}
                  minLength={8}
                  maxLength={128}
                  required
                  disabled={busy}
                  placeholder={join ? '8자 이상 입력하세요' : '비밀번호를 입력하세요'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={reveal ? '비밀번호 숨기기' : '비밀번호 보기'}
                  onClick={() => setReveal(!reveal)}
                >
                  {reveal ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </div>
            {join && (
              <label className="pass-copy">
                <input
                  aria-label="게스트 섬 복사"
                  type="checkbox"
                  checked={copy}
                  onChange={(e) => setCopy(e.target.checked)}
                  disabled={busy}
                />
                지금 플레이하던 게스트 섬을 새 계정에 복사
              </label>
            )}
            <button type="submit" className="wide" disabled={busy}>
              {busy && !working ? (
                <>
                  <LoaderCircle className="sync-spin" />
                  계정 확인 중…
                </>
              ) : join ? (
                '가입하고 시작하기'
              ) : (
                '로그인'
              )}
            </button>
            <button type="button" className="pass-guest" onClick={close} disabled={busy}>
              게스트로 계속하기
            </button>
            <p className="guest-note">게스트 기록은 이 브라우저에만 저장돼요.</p>
          </>
        )}
        {error && !setup && (
          <p className="account-error" role="alert">
            <AlertCircle size={18} />
            {error}
          </p>
        )}
      </form>
    </div>
  )
}

export function SaveGate() {
  const phase = useProfile((s) => s.phase)
  if (phase === 'switching')
    return (
      <div className="splash">
        <span className="loader" />
        섬을 전환하는 중…
      </div>
    )
  const expired = phase === 'expired',
    conflict = phase === 'conflict'
  return (
    <div className="splash">
      <div className="save-blocked" role="alert">
        <PlayerBadge />
        <h2>
          {expired
            ? '로그인이 만료되었어요'
            : conflict
              ? '다른 곳에서 저장한 기록이 있어요'
              : '섬을 불러오지 못했어요'}
        </h2>
        <p>
          {expired
            ? '세션이 끝났거나 계정이 바뀌었어요. 다시 로그인하면 내 섬으로 돌아갈 수 있어요.'
            : conflict
              ? '다른 기기의 기록을 보호하기 위해 자동 저장을 멈췄어요. 서버 기록을 불러오면 이 기기에서 저장하지 못한 진행 상황이 사라져요.'
              : '인터넷과 서버 연결을 확인한 뒤 다시 시도하세요. 기존 계정 기록은 그대로 유지돼요.'}
        </p>
        <button
          className="wide"
          onClick={expired ? loginAgain : conflict ? discardConflict : () => window.location.reload()}
        >
          <RefreshCw size={20} />
          {expired ? '다시 로그인' : conflict ? '서버 기록 불러오기' : '다시 시도'}
        </button>
        {phase === 'error' && (
          <button className="pass-guest" onClick={() => void restore(new AbortController().signal, true)}>
            이 브라우저에서 게스트로 플레이
          </button>
        )}
      </div>
    </div>
  )
}

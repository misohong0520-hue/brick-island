import { useEffect, useState } from 'react'
import { ArrowLeft, Check, Copy, ExternalLink, LoaderCircle } from 'lucide-react'
import { socialStatus, type Provider, type Providers } from './social'

const services = ['google', 'kakao'] as const
const labels = { google: 'Google', kakao: '카카오' }
const consoleUrls = {
  google: 'https://console.cloud.google.com/auth/clients',
  kakao: 'https://developers.kakao.com/console/app',
}

function ProviderMark({ provider }: { provider: Provider }) {
  return provider === 'google' ? (
    <svg aria-hidden="true" viewBox="0 0 18 18">
      <path
        fill="#4285F4"
        d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.909c1.702-1.567 2.683-3.874 2.683-6.614Z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.957-2.181l-2.909-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.583-5.036-3.711H.957v2.332A9 9 0 0 0 9 18Z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.709A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.96H.957A9.003 9.003 0 0 0 0 9c0 1.452.348 2.827.957 4.041l3.007-2.332Z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.346l2.582-2.581C13.463.892 11.426 0 9 0A9 9 0 0 0 .957 4.96L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58Z"
      />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path
        fill="#000"
        d="M12 2C5.925 2 1 5.891 1 10.692c0 3.019 1.953 5.68 4.918 7.24l-1.249 4.42c-.11.39.328.705.662.48l5.347-3.51c.434.041.875.062 1.322.062 6.075 0 11-3.891 11-8.692S18.075 2 12 2Z"
      />
    </svg>
  )
}

type LoginProps = {
  member: boolean
  busy: boolean
  working?: Provider
  start: (provider: Provider) => void
  setup: (provider: Provider) => void
}
export function SocialLogin({ member, busy, working, start, setup }: LoginProps) {
  const [status, setStatus] = useState<{ enabled: Providers; linked?: Providers } | null>()
  const [retry, setRetry] = useState(0)
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    setStatus(undefined)
    Promise.all([socialStatus('providers', signal), member ? socialStatus('linked', signal) : undefined])
      .then(([enabled, linked]) => {
        if (!signal.aborted) setStatus({ enabled, linked })
      })
      .catch(() => {
        if (!signal.aborted) setStatus(null)
      })
    return () => controller.abort()
  }, [member, retry])
  if (status === undefined)
    return (
      <span className="social-note" role="status">
        로그인 서비스 확인 중…
      </span>
    )
  if (status === null)
    return (
      <button className="social-retry" type="button" disabled={busy} onClick={() => setRetry(retry + 1)}>
        간편 로그인 다시 확인
      </button>
    )
  const available = services.filter((id) => local || status.enabled[id] || status.linked?.[id])
  if (!available.length) return null
  const missing = available.find((id) => !status.enabled[id])
  return (
    <div className="social-login">
      {member && (
        <p className="social-note">
          {status.linked?.google
            ? '이 섬에 로그인하는 방법'
            : 'Google은 같은 이메일로만 연결할 수 있어요.'}
        </p>
      )}
      <div className="social-buttons">
        {available.map((id) => {
          const linked = status.linked?.[id]
          const enabled = status.enabled[id]
          const label = linked
            ? '연결됨'
            : member
              ? '연결'
              : id === 'google'
                ? 'Google로 로그인'
                : '카카오 로그인'
          return (
            <button
              key={id}
              className={'social-button ' + id}
              type="button"
              disabled={busy || linked}
              aria-label={
                (member ? labels[id] + ' ' : '') + label + (!enabled && !linked ? ' · 설정 필요' : '')
              }
              onClick={() => (enabled ? start(id) : setup(id))}
            >
              {working === id ? <LoaderCircle className="sync-spin" /> : <ProviderMark provider={id} />}
              {member ? labels[id] + ' ' : ''}
              {label}
              {linked && <Check size={15} />}
            </button>
          )
        })}
      </div>
      {missing ? (
        <button className="setup-link" type="button" disabled={busy} onClick={() => setup(missing)}>
          {available
            .filter((id) => !status.enabled[id])
            .map((id) => labels[id])
            .join(' · ')}{' '}
          설정 필요 <u>설정 방법</u>
        </button>
      ) : (
        !member && (
          <p className="social-note">
            처음 로그인하면 새 섬이 생겨요.
            <br />
            기존 섬은 원래 계정으로 로그인한 뒤 내 계정에서 연결하세요.
          </p>
        )
      )}
    </div>
  )
}

export function SocialSetup({
  provider,
  change,
  back,
}: {
  provider: Provider
  change: (id: Provider) => void
  back: () => void
}) {
  const [copied, setCopied] = useState('')
  const addresses = [
    ['로컬', location.origin],
    ['운영', 'https://brick.hongsik.blog'],
  ]
  const google = provider === 'google'
  async function copy(callback: string) {
    try {
      await navigator.clipboard.writeText(callback)
      setCopied(callback)
    } catch {
      setCopied('manual')
    }
  }
  return (
    <div className="social-setup">
      <h2 id="menu-title">간편 로그인 설정</h2>
      <div className="pass-tabs">
        {services.map((id) => (
          <button
            type="button"
            key={id}
            aria-pressed={provider === id}
            onClick={() => {
              setCopied('')
              change(id)
            }}
          >
            {labels[id]}
          </button>
        ))}
      </div>
      <a href={consoleUrls[provider]} target="_blank" rel="noopener noreferrer">
        {google ? 'Google 인증 플랫폼' : '카카오 디벨로퍼스'} 열기 <ExternalLink size={16} />
      </a>
      <ol>
        <li>
          {google
            ? '웹 애플리케이션 유형의 OAuth 클라이언트를 만드세요.'
            : '카카오 로그인을 켜고 동의항목에서 닉네임을 설정하세요. 이메일 권한은 필요 없어요.'}
        </li>
        <li>
          {google
            ? '승인된 리디렉션 URI에 아래 주소를 추가하세요.'
            : '앱 → 플랫폼 키 → REST API 키의 카카오 로그인 리다이렉트 URI에 아래 주소를 추가하세요.'}
          {addresses.map(([label, origin]) => {
            const callback = origin + '/api/auth/callback/' + provider
            return (
              <div className="callback-line" key={label}>
                <div>
                  <b>{label}</b>
                  <code>{callback}</code>
                </div>
                <button
                  type="button"
                  onClick={() => void copy(callback)}
                  aria-label={label + ' 콜백 주소 복사'}
                >
                  {copied === callback ? <Check size={18} /> : <Copy size={18} />}
                </button>
              </div>
            )
          })}
          {copied && (
            <small role="status">
              {copied !== 'manual' ? '주소를 복사했어요.' : '주소를 선택해 직접 복사하세요.'}
            </small>
          )}
        </li>
        <li>
          <code>backend/.env</code>에 두 값을 입력하고 서버를 다시 시작하세요.
          <div className="key-list">
            <code>{google ? 'GOOGLE_CLIENT_ID' : 'KAKAO_CLIENT_ID'}</code>{' '}
            {google ? '클라이언트 ID' : 'REST API 키'}
            <br />
            <code>{google ? 'GOOGLE_CLIENT_SECRET' : 'KAKAO_CLIENT_SECRET'}</code> 클라이언트 시크릿
          </div>
        </li>
      </ol>
      <p>
        <code>BETTER_AUTH_URL</code>은 로컬과 운영 서버에서 각각 게임 접속 주소에 맞게 설정하세요.
      </p>
      <button type="button" className="pass-guest" onClick={back}>
        <ArrowLeft size={18} />
        계정 화면으로
      </button>
    </div>
  )
}

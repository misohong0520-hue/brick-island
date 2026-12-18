'use client'

import dynamic from 'next/dynamic'
import { useGame } from '../game/play'

const Game = dynamic(() => import('../game/Game'), { ssr: false })

export default function Home() {
  const ready = useGame((s) => s.ready)
  return (
    <main>
      {!ready && (
        <div className="splash" role="status">
          <span className="loader" />
          섬을 조립하는 중…
        </div>
      )}
      <Game />
    </main>
  )
}

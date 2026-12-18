import type { Metadata, Viewport } from 'next'
import '@fontsource/jua'
import '@fontsource-variable/nunito'
import './game.css'
import './inventory.css'
import './build.css'
import './adventure.css'
import './voyage.css'
import './account.css'
import './shop.css'
import './guide.css'
import './design.css'

export const metadata: Metadata = {
  referrer: 'no-referrer',
  title: 'Brick Island · 브릭 아일랜드',
  description: '나만의 섬을 짓고 브릭 보트로 수정섬을 찾아가 신전의 수호자에게 도전하세요.',
}
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#74d6fb',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}

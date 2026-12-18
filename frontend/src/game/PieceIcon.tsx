import type { PieceKind } from './construction'

const plastic = {
  stone: ['#d9efff', '#86a7cb', '#405b80'],
  plank: ['#ffca68', '#ef8325', '#883e21'],
  window: ['#fffde5', '#ffd67a', '#97633c'],
  roof: ['#ff8670', '#df352f', '#841f35'],
  lamp: ['#fff591', '#ffa619', '#86431e'],
}

function Studs({ color, points }: { color: keyof typeof plastic; points: number[][] }) {
  const [top, side, rim] = plastic[color]
  return points.map(([x, y, size = 1]) => (
    <g key={x + '-' + y} transform={`translate(${x} ${y}) scale(${size})`} stroke={rim} strokeWidth="1.7">
      <path fill={side} d="M-5 0V4C-5 7.8 5 7.8 5 4V0Z" />
      <ellipse fill={top} rx="5" ry="2.8" />
      <path stroke="#fff" d="M-2.5 0Q-1.5 -1 0 -1" />
    </g>
  ))
}

function Stone() {
  return (
    <>
      <path fill="#98b9dc" d="M6 21 32 8 58 21V46L32 59 6 46Z" />
      <path fill="#5e7da8" strokeWidth="2" d="M32 34 58 21V46L32 59Z" />
      <path fill="#daefff" strokeWidth="2" d="M6 21 32 8 58 21 32 34Z" />
      <g strokeWidth="2">
        <path stroke="#e8f7ff" d="M9 25 29 35M9 37 29 47" />
        <path stroke="#496087" d="M7 33 32 45M21 29V39M15 37V49" />
        <path stroke="#293f64" d="M32 45 57 33M48 26V37M41 41V54" />
        <path stroke="#aacded" d="M34 35 44 30M44 42 54 37" />
      </g>
      <path stroke="none" fill="#7493bd" d="M10 28 16 31V34L10 31ZM22 46 27 48V51L22 49Z" />
      <Studs color="stone" points={[[32, 9, 1.24], [19, 15.5, 1.24], [45, 15.5, 1.24], [32, 22, 1.24]]} />
    </>
  )
}

function Plank() {
  return (
    <>
      <path fill="#ff922c" d="M3 18 22 9 61 25V45L42 55 3 38Z" />
      <path fill="#c85523" strokeWidth="2" d="M42 35 61 25V45L42 55Z" />
      <path fill="#ffcd6e" strokeWidth="2" d="M3 18 22 9 61 25 42 35Z" />
      <g strokeWidth="2.1">
        <path stroke="#ffed94" d="M6 22 39 36" />
        <path stroke="#a9471b" d="M5 29 14 33Q17 29 23 36T31 40L40 44M10 35 16 38M29 45 36 48" />
        <path stroke="#ffc159" d="M8 26 14 29M27 36 36 40M46 43V37L56 32M49 47 56 43V38L51 41" />
      </g>
      <ellipse fill="#b24920" stroke="none" cx="20" cy="37" rx="3.6" ry="1.8" transform="rotate(30 20 37)" />
      <Studs
        color="plank"
        points={[[22, 9], [32, 13], [42, 17], [52, 21], [12, 14], [22, 18], [32, 22], [42, 26]]}
      />
    </>
  )
}

function Window() {
  return (
    <>
      <path fill="#ffc668" d="M6 13 17 8 58 16V52L47 58 6 50Z" />
      <path fill="#fffcd9" strokeWidth="2" d="M6 13 17 8 58 16 47 21Z" />
      <path stroke="#ac6c3e" strokeWidth="2" d="M52 23 55 21V47L52 49" />
      <g transform="matrix(1 .195 0 1 6 13)">
        <path fill="#fff4cd" strokeWidth="2" d="M0 0H41V37H0Z" />
        <path fill="#19cad0" strokeWidth="2.2" d="M5 5H36V32H5Z" />
        <path fill="#8bfff1" stroke="none" d="M6 6H26L6 26ZM6 30 30 6H35L10 31H6ZM21 31 35 17V23L27 31Z" />
        <path stroke="#fff" strokeWidth="2.4" d="M9 15 15 9M26 27 31 22" />
        <path stroke="#24657a" strokeWidth="5.5" d="M20.5 5V32M5 18H36" />
        <path stroke="#fffce4" strokeWidth="3.2" d="M20.5 4V33M4 18H37" />
        <path fill="#ffe194" strokeWidth="2" d="M-2 32H43V38H-2Z" />
        <path stroke="#fffbea" strokeWidth="2" d="M1 34.4H39" />
      </g>
      <Studs color="window" points={[[17, 7], [27, 9], [37, 11], [47, 13]]} />
    </>
  )
}

function Roof() {
  return (
    <>
      <path fill="#bd2636" d="M4 32 10 29V24L17 20V15L25 10 60 23V45L40 56 4 43Z" />
      <g strokeWidth="2">
        <path fill="#ff7661" d="M17 15 25 10 60 23 53 28Z" />
        <path fill="#ef3d34" d="M17 15 53 28V34L17 21Z" />
        <path fill="#ff8460" d="M10 24 17 20 53 33 46 37Z" />
        <path fill="#ee362c" d="M10 24 46 37V43L10 30Z" />
        <path fill="#ff8263" d="M4 33 10 29 46 42 40 46Z" />
        <path fill="#f43933" d="M4 33 40 46V56L4 43Z" />
        <path stroke="#ffb68b" d="M13 24 31 30.5M7 33 23 39M8 37 17 40" />
        <path stroke="#9c2331" d="M34 23V27M22 30V34M31 44V51M46 47 56 41" />
        <path d="M40 46 46 42V37L53 33V28L60 23" />
      </g>
      <Studs color="roof" points={[[26, 9, 0.91], [35, 12, 0.91], [44, 15, 0.91], [53, 18, 0.91]]} />
    </>
  )
}

function Lamp() {
  return (
    <>
      <path fill="#ed8721" d="M23 37H41L43 44 52 49V55L32 61 12 55V49L21 44Z" />
      <path fill="#ffda34" strokeWidth="2" d="M12 49 21 44H43L52 49 32 55Z" />
      <path fill="#995231" strokeWidth="2" d="M25 37H39V47L32 50 25 47Z" />
      <path fill="#ffaf13" d="M13 19H51L47 40 32 45 17 40Z" />
      <path fill="#fff787" strokeWidth="2.2" d="M16 21 33 25 32 41 19 37Z" />
      <path fill="#ffda20" strokeWidth="2.2" d="M33 25 48 21 45 37 32 41Z" />
      <path stroke="none" fill="#fffdeb" d="M18 23 28 26 20 34ZM22 36 31 27V32L27 37ZM35 27 44 24 35 34Z" />
      <path fill="#ffc216" d="M10 17 24 7H40L54 17V21L32 27 10 21Z" />
      <path strokeWidth="1.8" fill="#fff16e" d="M10 17 24 7H40L54 17 32 23Z" />
      <path stroke="none" fill="#ff9e11" d="M34 21 40 9 51 17Z" />
      <Studs color="lamp" points={[[32, 7, 1.42]]} />
      <path fill="#fffbb9" strokeWidth="2" d="M13 5Q14 13 22 15Q14 16 13 25Q12 16 4 15Q12 13 13 5Z" />
      <path fill="#fffbb9" strokeWidth="2" d="M54 26Q55 33 61 34Q55 35 54 42Q53 35 47 34Q53 33 54 26Z" />
    </>
  )
}

function Cabin() {
  return (
    <g strokeWidth="2.8">
      <path fill="#ffcb47" d="M8 27 22 12 56 23V51L39 60 8 54Z" />
      <path fill="#ef8c28" strokeWidth="2" d="M39 33 56 23V51L39 60Z" />
      <path stroke="#cf691f" strokeWidth="1.5" d="M10 34 38 39M10 42 38 47M10 49 38 54" />
      <path stroke="#fff6cd" strokeWidth="3" d="M11 28V52L37 57V33M54 27V50" />
      <path strokeWidth="1.8" fill="#27d8d1" d="M43 36 51 32V45L43 49Z" />
      <path stroke="#affffb" strokeWidth="2" d="M45 40 49 35" />
      <path stroke="#fffada" strokeWidth="2.6" d="M42 51 52 46" />
      <path stroke="#fff4d5" strokeWidth="4" fill="#192e4b" d="M17 54V39Q22 32 29 41V56Z" />
      <path fill="#19a9a5" strokeWidth="1.7" d="M28 39 35 36V53L28 57Z" />
      <circle stroke="none" fill="#ffed76" cx="32" cy="47" r="1.4" />
      <circle strokeWidth="1.8" fill="#43dddb" cx="22" cy="26" r="3.6" />
      <path fill="#fc4934" d="M3 27 21 10 39 4 61 25V29L42 37 22 17 3 32Z" />
      <path fill="#c53234" strokeWidth="1.8" d="M3 27 21 10 42 32 61 25V29L42 37 22 17 3 32Z" />
      <path stroke="#92213a" strokeWidth="1.7" d="M29 17 46 11M36 24 53 18" />
      <path stroke="#ff9f67" strokeWidth="2.3" d="M25 11 37 7M39 26 48 23" />
      <path fill="#e26937" strokeWidth="2" d="M43 8H52V20L48 22 43 18Z" />
      <path fill="#ffeece" strokeWidth="2" d="M41 6 53 5V10L41 11Z" />
      <path strokeWidth="2" fill="#6ed333" d="M6 54Q2 53 4 49Q6 47 8 48Q9 41 15 46Q20 46 18 54Z" />
    </g>
  )
}

const icons = { stone: Stone, plank: Plank, window: Window, roof: Roof, lamp: Lamp, cabin: Cabin }

export function PieceIcon({ kind }: { kind: PieceKind }) {
  const Icon = icons[kind]
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      fill="none"
      stroke="#142f50"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Icon />
    </svg>
  )
}

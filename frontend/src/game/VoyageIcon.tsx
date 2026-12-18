function Car() {
  return (
    <>
      <path fill="#25314c" d="M9 47 4 38 11 32 16 18 25 11 39 14 49 25 57 29 58 41 31 52Z" />
      <path fill="#46cbef" d="M12 31 19 18 37 21 33 35Z" />
      <path fill="#dbffff" stroke="none" d="M16 29 20 20 26 22 19 30ZM22 30 30 22 33 23 26 31Z" />
      <path d="M39 19 52 29M38 19 35 36M10 32 18 17 38 19" strokeWidth="4" />
      <path fill="#fff47d" strokeWidth="2.6" d="M17 11 37 13 36 21 16 18ZM24 12 23 19M31 13 30 20" />
      <path fill="#ffb213" d="M4 33 12 27 34 31 47 24 61 24 59 30 56 30 51 41 27 49 4 44Z" />
      <path fill="#ff6717" strokeWidth="2.5" d="M4 33 30 37 37 32 53 27 56 35 30 51 4 46Z" />
      <path fill="#fff4cc" stroke="none" d="M12 33 18 30 25 31 20 34ZM37 35 44 33 44 39 37 42Z" />
      <path fill="#34425d" d="M5 44 29 47V52L5 49Z" />
      <path stroke="#172646" strokeWidth="4" d="M13 40 20 41" />
      <path stroke="#fffaaf" strokeWidth="4.5" d="M8 38V40M25 40V42" />
      <path fill="#293148" d="M7 50 16 51 14 55 7 54Z" />
      {[[52, 39], [34, 49]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y}) rotate(12)`}>
          <rect x="-8.5" y="-10" width="16" height="20" rx="7" fill="#34344a" />
          <ellipse cx="1" rx="4.7" ry="6.5" fill="#ffbf19" strokeWidth="1.7" />
          <circle cx="1" r="2.4" fill="#c84c0b" stroke="none" />
        </g>
      ))}
    </>
  )
}

function Boat() {
  return (
    <>
      <path d="M17 35V6" />
      <path fill="#ff5f14" d="M17 6 4 8 6 13 3 18 17 17Z" strokeWidth="2.5" />
      <path stroke="#ffdc76" strokeWidth="2" d="M10 12 15 11" />
      <path fill="#00b69c" d="M6 34 24 27 33 21 45 24 60 26 49 44 16 48Z" />
      <path fill="#4bd7fa" d="M21 32 26 17 40 15 48 28Z" />
      <path strokeWidth="2.6" d="M32 17 31 30" />
      <path fill="#e4ffff" stroke="none" d="M34 23 37 17H39L41 20 34 27ZM25 28 28 20H30Z" />
      <path fill="#fffdf1" d="M4 34 18 35 60 25Q55 40 41 49L13 50Z" />
      <path fill="#00cdbb" strokeWidth="2.5" d="M8 41 21 42 56 34Q49 46 40 51L14 51Z" />
      <path fill="#007fa2" stroke="none" d="M10 42 21 43 23 49 15 49Z" />
      <path stroke="#ff6612" d="M24 37 40 33" />
      <path fill="#4be5ff" strokeWidth="2.7" d="M4 51 12 47 20 51 28 47 36 51 44 47 52 51 60 47 58 54 52 58 44 55 36 58 28 55 20 58 12 55 6 57Z" />
      <path stroke="#f7ffff" strokeWidth="2.1" d="M26 51 29 50 35 53M42 51 44 50 50 53" />
    </>
  )
}

function Relic() {
  return (
    <>
      <path fill="#c15dff" d="M6 22 32 9 58 22V45L32 58 6 45Z" />
      <path fill="#7d26ed" strokeWidth="2" d="M32 35 58 22V45L32 58Z" />
      <path fill="#e2aaff" strokeWidth="2" d="M6 22 32 9 58 22 32 35Z" />
      <path fill="#f2bdff" stroke="none" d="M8 25 19 30 8 40ZM9 45 23 32 29 35 14 47Z" />
      <path fill="#ed8aff" stroke="none" d="M34 36 52 27 34 47ZM36 52 56 29 56 36Z" />
      {[[32, 10], [19, 16.5], [45, 16.5], [32, 23]].map(([x, y]) => (
        <g key={y + '-' + x} transform={`translate(${x} ${y})`} stroke="#59269a" strokeWidth="2">
          <path fill="#ae44ed" d="M-6 0V5C-6 9 6 9 6 5V0Z" />
          <ellipse fill="#e79eff" rx="6" ry="3.4" />
          <path stroke="#fff3ff" d="M-3 0Q-2 -1 0 -1" />
        </g>
      ))}
      <path fill="#ffca26" strokeWidth="2.5" d="M32 31 45 44 32 57 19 44Z" />
      <path fill="#9733ff" strokeWidth="1.8" d="M32 36 40 44 32 52 24 44Z" />
      <path fill="#fff0ff" stroke="none" d="M32 39 36 44 32 49 28 44Z" />
      <path fill="#fffced" strokeWidth="2.1" d="M53 4Q54 12 61 13Q54 14 53 22Q52 14 45 13Q52 12 53 4Z" />
    </>
  )
}

function Guardian() {
  return (
    <>
      <path fill="#07817f" d="M8 19 16 9H48L56 19V46L45 57H19L8 46Z" />
      <path fill="#122142" d="M12 23H52V42L43 51H21L12 42Z" />
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'translate(64 0) scale(-1 1)' : undefined}>
          <path fill="#ffbb24" d="M5 7 17 16H32V24H12L4 16Z" />
          <path stroke="#fff675" strokeWidth="2.3" d="M7 12 14 19H18" />
          <path fill="#00b4a7" strokeWidth="2.8" d="M11 22 32 28V35L11 30Z" />
          <path fill="#45f9dd" stroke="none" d="M13 24 30 29 25 30 13 27Z" />
          <path fill="#c562ff" stroke="none" d="M16 33 29 37V42L17 41Z" />
          <path stroke="#fff0ff" strokeWidth="3" d="M20 37 25 38" />
          <path fill="#0cc3ae" strokeWidth="2.5" d="M7 31 13 33 15 44 22 47 19 54 8 47Z" />
          <path fill="#00b69b" strokeWidth="2.6" d="M16 8V5H26V9H16Z" />
        </g>
      ))}
      <path fill="#ffbf1e" strokeWidth="2.6" d="M32 6 44 18 32 30 20 18Z" />
      <path fill="#b43bff" strokeWidth="1.8" d="M32 11 39 18 32 25 25 18Z" />
      <path fill="#ffedff" stroke="none" d="M32 14 35 18 32 22 29 18Z" />
      <path fill="#0eb1a2" d="M18 49 32 45 46 49 43 58H21Z" />
      <path stroke="#066179" strokeWidth="3" d="M27 57V52M37 57V52" />
    </>
  )
}

const icons = { car: Car, boat: Boat, relic: Relic, guardian: Guardian }

export function VoyageIcon({ item }: { item: keyof typeof icons }) {
  const Icon = icons[item]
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

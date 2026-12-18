function Spark({ x, y }: { x: number; y: number }) {
  return (
    <path
      transform={`translate(${x} ${y})`}
      d="M0 -9Q1 -1 8 0Q1 1 0 9Q-1 1 -8 0Q-1 -1 0 -9Z"
      fill="#fffde7"
      strokeWidth="2.1"
    />
  )
}

function Blade() {
  return (
    <>
      <g transform="translate(21 43) rotate(45)">
        <path fill="#b1e1ff" d="M0 -54 8 -41V-1H-8V-41Z" />
        <path stroke="none" fill="#f8ffff" d="M0 -50V-4H-6V-40Z" />
        <path stroke="none" fill="#5397dc" d="M0 -47 4 -39V-6H0Z" />
        <path stroke="#3372ad" strokeWidth="2" d="M0 -39V-14" />
        <path fill="#ffae12" d="M-5 0H5V19H-5Z" />
        <path stroke="#af4c19" strokeWidth="2" d="M-4 10 4 7M-4 15 4 12" />
        <path fill="#ffdb38" d="M-7 16H7L5 21H-5Z" />
        <path fill="#ffc71c" d="M-17 -8 -10 -8 -7 -5H7L10 -8H17L14 1 0 4 -14 1Z" />
        <path stroke="#fff99b" strokeWidth="2.2" d="M-14 -5H-11L-8 -2M8 -2 11 -5H14" />
        <circle cy="-1" r="6.3" fill="#0084ef" strokeWidth="2.4" />
        <path stroke="#89faff" strokeWidth="3" d="M-3 -1Q-3 -4 0 -4" />
      </g>
      <Spark x={28} y={13} />
    </>
  )
}

function Armor() {
  return (
    <>
      <path fill="#00afba" d="M12 13 22 6Q32 22 42 6L52 13 46 39 49 54 32 60 15 54 18 39Z" />
      <path fill="#0679a5" strokeWidth="2.3" d="M16 46 32 51 48 46 49 54 32 60 15 54Z" />
      <path fill="#42f6e3" strokeWidth="2.4" d="M12 22 21 14 32 21 43 14 52 22 46 37 32 45 18 37Z" />
      <path fill="#0c8cbd" stroke="none" d="M33 42 41 28 49 24 45 36Z" />
      <path fill="#d4fffe" stroke="none" d="M15 23 21 16 29 22 20 30Z" />
      <path fill="#22dcd0" d="M3 25 6 13 17 7 23 19 13 29ZM61 25 58 13 47 7 41 19 51 29Z" />
      <path fill="#088eb5" stroke="none" d="M5 24 17 13 21 19 12 27ZM43 19 55 16 59 24 51 27Z" />
      <path stroke="#d9fffb" strokeWidth="3" d="M8 19 9 15 15 12M47 15 49 11 54 14" />
      <path fill="#ffb100" strokeWidth="2.5" d="M32 18 42 28 32 41 22 28Z" />
      <path stroke="none" fill="#fff88c" d="M32 20V38L24 28Z" />
      <path stroke="none" fill="#fff" d="M27 28 32 23 34 26 30 31Z" />
    </>
  )
}

function Gem() {
  return (
    <>
      <path fill="#1de5ff" d="M36 3 55 23 43 48 22 61 8 39 17 14Z" />
      <path fill="#a2ffff" stroke="none" d="M36 4 34 21 17 15Z" />
      <path fill="#169aff" stroke="none" d="M36 4 45 24 54 23 43 48 22 60 33 42Z" />
      <path fill="#0064d8" stroke="none" d="M22 60 33 42 43 48Z" />
      <path fill="#84ffff" stroke="none" d="M9 39 17 15 24 22 17 39 22 60Z" />
      <path
        stroke="#086dae"
        strokeWidth="2.1"
        d="M17 14 24 22 44 25 55 23M36 4 24 22 17 39 22 60 33 42 44 25 36 4M9 39H17L33 42 43 48"
      />
      <path fill="#e9ffff" stroke="none" d="M26 24 32 25 20 37ZM36 25 42 26 27 40 23 39Z" />
      <path d="M36 3 55 23 43 48 22 61 8 39 17 14Z" />
      <Spark x={14} y={14} />
      <Spark x={51} y={46} />
    </>
  )
}

function Food() {
  return (
    <>
      <path fill="#45c85f" d="M35 22Q29 11 36 3L44 7 47 17 43 24Z" />
      <path fill="#94e53e" d="M37 26Q40 8 60 8L55 19 50 20 52 23 44 27Z" />
      <path stroke="#167242" strokeWidth="2.1" d="M39 23 52 14" />
      <g transform="rotate(19 31 36)">
        <path fill="#b45c2d" d="M6 29H56V35Q55 57 31 59Q7 57 6 35Z" />
        <path fill="#783422" stroke="none" d="M54 35Q54 54 32 57L17 53Q35 54 42 38Z" />
        <path stroke="#632c21" strokeWidth="2.2" d="M21 46 25 52M34 48 33 52M41 45 39 48" />
        <path stroke="#ef984d" strokeWidth="2.7" d="M12 40 16 46" />
        <ellipse cx="31" cy="29" rx="25" ry="14" fill="#e78643" />
        <ellipse cx="31" cy="29" rx="21" ry="10.8" fill="#fff9e9" stroke="#954426" strokeWidth="1.6" />
        <ellipse cx="31" cy="29" rx="14" ry="6.2" fill="#a5dedf" stroke="#69adaf" strokeWidth="1.8" />
        <path fill="#e1ffff" stroke="none" d="M19 31Q31 25 43 31Q31 38 19 31" />
        <path stroke="#fff" strokeWidth="2" d="M22 28Q25 26 29 26" />
      </g>
    </>
  )
}

function Chest() {
  return (
    <>
      <path fill="#bd4924" d="M5 24 59 26V50L42 58 5 51Z" />
      <path fill="#823128" strokeWidth="2.3" d="M42 33 59 26V50L42 58Z" />
      <path stroke="#742625" strokeWidth="2" d="M6 41 42 48 58 41" />
      <path fill="#e76528" d="M4 29Q4 8 17 9L51 15Q61 16 60 30L42 38Z" />
      <path fill="#ff9a49" stroke="none" d="M8 17Q10 10 17 11L49 17 43 23Z" />
      <path stroke="#8e3423" strokeWidth="2" d="M6 21 42 28" />
      <g fill="#ffc51b" strokeWidth="2.2">
        <path d="M5 51 4 29Q4 8 17 9L23 10Q11 11 11 30V52Z" />
        <path d="M35 56V35Q35 15 48 15Q61 15 60 30V49L54 52V30Q54 19 48 21Q42 22 42 37V58Z" />
        <path d="M4 26 42 33 60 25V32L42 40 4 33Z" />
      </g>
      <path stroke="#fff490" strokeWidth="2.5" d="M8 22Q9 16 13 14M39 29Q40 22 45 20M8 29 32 33.5" />
      <path fill="#ffdc39" strokeWidth="2.4" d="M16 26 30 29V42L23 46 16 40Z" />
      <path fill="#142f50" stroke="none" d="M21 35a3 3 0 1 1 4 0L26 40 20 39Z" />
      <Spark x={51} y={12} />
    </>
  )
}

function Crab() {
  return (
    <>
      {[false, true].map((flip) => (
        <g key={String(flip)} transform={flip ? 'translate(64 0) scale(-1 1)' : undefined}>
          <path fill="#e92c32" d="M20 35 9 36 4 47 13 43 9 55 20 49 21 58 29 48Z" />
          <path fill="#ff4933" d="M18 35 6 28 3 15 13 8 14 20 22 14 23 26Z" />
          <path fill="#ce2232" stroke="none" d="M7 23 14 26 21 20 21 26 18 33 8 27Z" />
          <path stroke="#ffb870" strokeWidth="2.8" d="M7 20 6 16 10 13" />
        </g>
      ))}
      <path fill="#f94031" d="M14 33 20 24H44L50 33V45L42 52H22L14 45Z" />
      <path fill="#fc7840" stroke="none" d="M16 33 21 26H43L48 33Z" />
      <path fill="#ffcc78" stroke="none" d="M18 46Q32 39 46 46L41 50H23Z" />
      <path stroke="#ffb254" strokeWidth="3" d="M19 39H22M42 39H45" />
      <path strokeWidth="2.8" d="M26 42 29 40 32 42 35 40 38 42" />
      {[25, 39].map((x) => (
        <g key={x} transform={`translate(${x} 27)`}>
          <rect x="-6" y="-10" width="12" height="16" rx="4" fill="#fff" strokeWidth="2.7" />
          <path strokeWidth="5" d="M0 -3V1" />
        </g>
      ))}
      <path strokeWidth="4" d="M18 16 30 21M46 16 34 21" />
    </>
  )
}

function Book() {
  return (
    <g transform="rotate(12 32 32)">
      <path fill="#8f3725" d="M9 12Q9 7 16 7H54V57H16Q9 57 9 50Z" />
      <path fill="#fff7c4" strokeWidth="2.2" d="M16 44H51V54H16Q8 49 16 44Z" />
      <path stroke="#ca9157" strokeWidth="2" d="M17 50H48" />
      <path fill="#14c5b0" strokeWidth="2" d="M34 49H44V61L39 57 34 61Z" />
      <path fill="#c5612b" d="M9 11Q9 5 16 5H54V46H16Q10 46 9 51Z" />
      <path strokeWidth="2" fill="#923d25" d="M9 12Q9 5 17 5V46Q10 46 9 51Z" />
      <path stroke="#ffbd71" strokeWidth="2.2" d="M21 9H41M21 13V35" />
      <path
        fill="#ffca24"
        strokeWidth="2"
        d="M44 5H54V15H50L44 9ZM44 46H54V36H50L44 42ZM9 13H17V19H9ZM9 33H17V39H9Z"
      />
      <path
        fill="#ffbf16"
        strokeWidth="2.4"
        d="M35 12 39 20 49 22 42 29 44 38 35 34 26 38 28 29 21 22 31 20Z"
      />
      <path fill="#fff389" stroke="none" d="M35 15V26L28 35 30 28 24 23 32 22Z" />
    </g>
  )
}

const icons = { blade: Blade, armor: Armor, gem: Gem, food: Food, chest: Chest, crab: Crab, book: Book }

export function AdventureIcon({ item }: { item: keyof typeof icons }) {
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

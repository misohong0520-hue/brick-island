const brickColors = {
  wood: { top: '#ffbd6d', face: '#e88338', side: '#a94b28', rim: '#8c401d', shine: '#ffe3a0' },
  stone: { top: '#d9edfb', face: '#99b6d3', side: '#597896', rim: '#496582', shine: '#ffffff' },
  gold: { top: '#fff279', face: '#ffbf11', side: '#f48206', rim: '#c9750a', shine: '#ffffdd' },
}

type BrickKind = keyof typeof brickColors

function Brick({ item }: { item: BrickKind }) {
  const color = brickColors[item]
  return (
    <>
      <path fill={color.face} d="M4 22 32 9 60 22V44L32 58 4 44Z" />
      <path stroke="none" fill={color.side} d="M32 36 60 22V44L32 58Z" />
      <path strokeWidth="2" fill={color.top} d="M4 22 32 9 60 22 32 36Z" />
      <path stroke={color.shine} strokeWidth="2" d="M8 26.5 29 37" />
      <path strokeWidth="2" d="M32 36V57" />
      {item === 'wood' && (
        <g strokeWidth="2.2">
          <path stroke={color.rim} d="M5 32 12 35.5Q14 41 20 39L31 45M33 48 45 42M49 40 59 35" />
          <path stroke={color.rim} d="M11 42 24 48.5M23 39 27 41" />
          <path stroke={color.face} d="M38 41 49 35M46 48 55 43.5" />
        </g>
      )}
      {item === 'stone' && (
        <g stroke="none">
          <path fill={color.side} d="M4 38 11 36 15 43 12 48 4 44ZM19 36 26 39 25 44 22 43Z" />
          <path fill="#405675" d="M38 38 49 31 45 39 41 42 40 50 36 44ZM53 40 60 36V44L48 50Z" />
          <path fill={color.top} d="M19 47 26 48 28 54 24 51Z" />
        </g>
      )}
      {item === 'gold' && (
        <path
          fill="#fff799"
          stroke="none"
          d="M7 25 14 28 6 39V28ZM18 30 24 33 12 48 7 45ZM38 33 50 27 34 50V40Z"
        />
      )}
      <path d="M4 22 32 9 60 22V44L32 58 4 44Z" />
      {[[32, 10], [18, 17], [46, 17], [32, 24]].map(([x, y]) => (
        <g key={x + '-' + y} transform={`translate(${x} ${y})`} stroke={color.rim} strokeWidth="1.9">
          <path d="M-7 0V5C-7 10 7 10 7 5V0Z" fill={color.face} />
          <ellipse rx="7" ry="3.8" fill={color.top} />
          <path stroke={color.shine} d="M-4 0Q-2 -2 1 -1.5" />
        </g>
      ))}
      {item === 'gold' && (
        <g fill="#ffffeb" strokeWidth="2">
          <path d="M51 3Q52 11 59 12Q52 13 51 21Q50 13 43 12Q50 11 51 3Z" />
          <path d="M10 39Q11 46 17 47Q11 48 10 55Q9 48 3 47Q9 46 10 39Z" />
        </g>
      )}
    </>
  )
}

function Leaves() {
  return (
    <>
      <path fill="#37c05b" d="M30 50 15 47 6 37 13 38 6 31 3 17 18 20 26 28 27 22 35 34Z" />
      <path fill="#0a935b" d="M27 51 34 30 45 25 44 31 50 25 61 25 57 38 50 42 55 43 42 51Z" />
      <path fill="#89eb4c" stroke="none" d="M6 19 17 22 27 34 28 44Z" />
      <path fill="#66e252" stroke="none" d="M58 27 38 43 45 34 51 27Z" />
      <path fill="#6ce236" d="M27 47 19 32 21 20 26 24 25 15 39 4 45 19 42 26 47 23 44 35 33 48Z" />
      <path fill="#21b447" stroke="none" d="M39 9 43 19 39 30 45 27 42 34 32 45Z" />
      <path stroke="#e1ff7b" strokeWidth="3" d="M28 20V16L35 11" />
      <path stroke="#12643c" strokeWidth="2.6" d="M14 31 30 48 47 38M29 47 37 19" />
      <path fill="#a0db38" d="M24 58 28 44 35 46 32 60Z" />
    </>
  )
}

function Tool({ item }: { item: 'axe' | 'pick' }) {
  const axe = item === 'axe'
  return (
    <g transform={axe ? 'translate(38 20) rotate(42)' : 'translate(38 22) rotate(42)'}>
      <path d="M-5 -12Q0 -14 5 -12L6 47Q0 51 -6 47Z" fill="#ed8a3c" />
      <path d="M1 5 4 6 4.5 45 0 46Z" fill="#a44e28" stroke="none" />
      <path d="M-2 13V32" stroke="#ffd87d" strokeWidth="2.5" />
      <path d="M-6 35 6 33 6 46 0 49 -6 47Z" fill="#a74c27" strokeWidth="2.5" />
      <path d="M-4 40 4 38M-4 45 4 43" stroke="#f99d49" strokeWidth="2" />
      {axe ? (
        <>
          <path d="M-12 -6H8L20 -10Q26 2 20 18L6 9 -12 7Z" fill="#87b9da" />
          <path d="M8 -5 19 -8 19 -3 7 4Z" fill="#d9f5ff" stroke="none" />
          <path d="M16 -8Q21 2 15 14L20 18Q26 2 20 -10Z" fill="#f4ffff" strokeWidth="2" />
          <path d="M-6 -8H7V11L-6 9Z" fill="#fa4e24" />
          <path d="M-3 -5H3" stroke="#ffbc6d" />
          <circle cx=".5" cy="1.6" r="2.4" fill="#ffd44b" strokeWidth="1.7" />
        </>
      ) : (
        <>
          <path d="M-28 14Q-23 -6 -5 -7H5Q23 -6 28 14L13 6 5 5H-5L-13 6Z" fill="#80b6db" />
          <path d="M-24 10Q-18 -4 -5 -5H5Q18 -4 24 10L13 1 6 -1H-6L-13 1Z" fill="#e3faff" stroke="none" />
          <path d="M-7 -8H7V8L0 12 -7 8Z" fill="#1689ee" />
          <path d="M-4 -5H3" stroke="#72f3ff" />
          <circle cy="2" r="3.2" fill="#bdf7ff" strokeWidth="2" />
        </>
      )}
    </g>
  )
}

export function ItemIcon({ item }: { item: 'axe' | 'pick' | 'wood' | 'stone' | 'leaf' | 'gold' }) {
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
      {item === 'axe' || item === 'pick' ? (
        <Tool item={item} />
      ) : item === 'leaf' ? (
        <Leaves />
      ) : (
        <Brick item={item} />
      )}
    </svg>
  )
}

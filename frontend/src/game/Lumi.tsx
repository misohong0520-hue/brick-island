const ink = '#122d50'

function Helmet() {
  return (
    <g>
      <rect x="56" y="6" width="30" height="19" rx="5" fill="#ff9b17" />
      <ellipse cx="71" cy="8" rx="14" ry="4" fill="#ffeb76" strokeWidth="3" />
      <path fill="#ffca21" d="M23 55Q24 16 64 16H80Q119 16 121 55Z" />
      <g stroke="none">
        <path fill="#ff9218" d="M94 21Q107 29 108 48H34L30 55H119Q117 29 94 21Z" />
        <path fill="#ffea61" d="M29 43Q36 18 63 18H80Q94 18 103 25Q49 23 29 43Z" />
      </g>
      <path fill="none" d="M39 34Q45 27 56 26" stroke="#fff7c9" />
      <path fill="#0790a3" strokeWidth="3" d="M24 43Q72 37 120 43V54H24Z" />
      <path
        fill="#ffb619"
        d="M16 53Q70 45 127 53Q133 54 133 60Q133 67 126 66Q71 60 16 66Q9 67 9 60Q9 55 16 53Z"
      />
      <path fill="none" d="M16 58Q63 52 113 56" stroke="#ffed75" strokeWidth="4" />
      <g transform="translate(78 39)" strokeWidth="3">
        <circle r="16" fill="#fff6ba" />
        <circle r="12.5" fill={ink} stroke="none" />
        <g transform="rotate(35)" stroke="none">
          <path fill="#ff5a35" d="M0-12 6 0H-6Z" />
          <path fill="#dffff6" d="M0 12 6 0H-6Z" />
          <circle r="2.5" fill="#ffcf31" />
        </g>
      </g>
    </g>
  )
}

function Visor() {
  return (
    <g>
      <rect x="10" y="68" width="121" height="28" rx="9" fill="#00c9be" />
      <path stroke="#93ffeb" strokeWidth="4" d="M16 77V83M125 77V83" />
      <rect x="21" y="51" width="100" height="64" rx="22" fill="#10dbbe" />
      <path
        fill="#008da6"
        stroke="none"
        d="M24 87Q28 106 47 106H96Q115 106 118 87V94Q117 112 98 112H44Q25 112 24 93Z"
      />
      <rect x="29" y="58" width="84" height="46" rx="18" fill={ink} stroke="#a5fff1" strokeWidth="3" />
      <g stroke="none">
        <path fill="#224c74" d="M33 81Q32 68 46 67H97Q109 68 109 75Q62 74 33 91Z" />
        {[50, 92].map((x) => (
          <g key={x} transform={`translate(${x} 82)`}>
            <rect x="-7" y="-10" width="14" height="20" rx="7" fill="#36f7e1" />
            <circle cx="-1.5" cy="-4" r="4.5" fill="white" />
            <rect x="-6" y="12" width="12" height="4" rx="2" fill="#ff8869" />
          </g>
        ))}
      </g>
      <path d="M64 87Q71 96 78 87" stroke="#fafff0" strokeWidth="4" fill="none" />
    </g>
  )
}

export function Lumi() {
  return (
    <svg
      viewBox="0 0 144 144"
      width="100%"
      aria-hidden="true"
      stroke={ink}
      strokeWidth="5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path fill="#009da7" d="M25 125Q28 108 48 108H94Q114 108 119 125L101 134H44Z" />
      <rect x="42" y="108" width="60" height="31" rx="9" fill="#32e5c9" />
      <path fill="#ff6035" d="M46 109 48 121 76 134 98 119 99 105Z" strokeWidth="4" />
      <path d="M53 118 75 128" stroke="#ffab54" strokeWidth="3" />
      <g transform="rotate(-6 72 79)">
        <Visor />
        <Helmet />
      </g>
      <g fill="#fff685" stroke="none">
        <path d="M14 19Q15 31 25 32Q15 33 14 45Q13 33 3 32Q13 31 14 19Z" />
        <path d="M130 100Q131 112 141 113Q131 114 130 126Q129 114 119 113Q129 112 130 100Z" />
      </g>
    </svg>
  )
}

import { useId } from 'react'

const ink = '#122d50'
const gold = '#ffcf31'
const cream = '#fff4c4'
const skin = '#ffc18a'
const hair = '#532c32'
const mint = '#19efc9'

function Compass() {
  return (
    <g strokeWidth="2.5">
      <circle r="17" fill={gold} />
      <circle r="13.3" fill={ink} stroke="none" />
      <path d="M0-11.8 3.3-3.3 11.8 0 3.3 3.3 0 11.8-3.3 3.3-11.8 0-3.3-3.3Z" fill={gold} stroke="none" />
      <path d="M0-11.8 3.3-3.3 0 0-11.8 0-3.3-3.3Z" fill={cream} stroke="none" />
      <circle r="2.8" fill={mint} strokeWidth="1.5" />
      <path d="M-12-9Q-8-15-2-15" stroke={cream} fill="none" />
    </g>
  )
}

function Cap({ aurora }: { aurora: boolean }) {
  const id = useId()
  const light = aurora ? '#a4fff2' : '#ffc180'
  const shadow = aurora ? '#0099aa' : '#cf2826'
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0.25" y2="1">
          <stop stopColor={aurora ? '#56ffce' : '#ff9143'} />
          <stop offset="1" stopColor={aurora ? '#00d6bb' : '#ff3c18'} />
        </linearGradient>
      </defs>
      {aurora ? (
        <ellipse cx="108" cy="13" rx="21" ry="7" fill={gold} strokeWidth="3.5" />
      ) : (
        <rect x="97" y="7" width="22" height="13" rx="6" fill={shadow} />
      )}
      <path fill={`url(#${id})`} d="M46 68V51Q46 17 85 14L140 14Q183 14 185 48V66L89 76Z" />
      <path fill={shadow} stroke="none" d="M49 57Q49 35 67 28Q79 23 105 24Q80 35 86 69L49 64Z" />
      <path fill={light} stroke="none" d="M60 30Q70 17 92 17H140Q164 17 173 31Q144 22 103 26Z" />
      <path fill="none" d="M92 49Q94 35 105 31M113 29H124" stroke={light} strokeWidth="5" />
      <path d="M46 60 94 66V77L46 71Z" fill={aurora ? ink : shadow} strokeWidth="3" />
      <circle cx="66" cy="49" r="4" fill={aurora ? gold : shadow} strokeWidth="2.5" />
      <g transform="translate(142 38) scale(.92 .95)">
        {aurora ? <Compass /> : (
          <>
            <circle r="16" fill={cream} stroke={shadow} strokeWidth="3" />
            <path fill="#ff4421" stroke="none" d="M0-11 11 0 0 11-11 0Z" />
          </>
        )}
      </g>
      <path d="M86 66Q93 57 135 57H175Q188 57 196 63L210 72Q217 78 208 82L197 83Q152 73 86 78Z" fill={shadow} />
      <path
        d="M85 67Q92 58 134 58H178Q188 58 196 63L210 72Q214 77 204 77Q144 67 87 75Q82 75 85 67Z"
        fill={aurora ? mint : '#ff6934'}
        strokeWidth="3.5"
      />
      <path d="M103 66Q120 63 144 64" stroke={light} fill="none" strokeWidth="4" />
    </g>
  )
}

function Head({ aurora }: { aurora: boolean }) {
  return (
    <g transform="rotate(-6 120 83)">
      <path fill={hair} d="M49 58H181L183 100 158 123 80 121 66 125 68 117Q44 112 49 58Z" />
      <path fill={skin} d="M73 65H185L186 103Q186 130 157 132H109Q84 132 77 114Z" />
      <g stroke="none">
        <path fill="#ff9b61" d="M80 103Q89 124 110 125H161Q176 125 183 113Q179 129 157 130H108Q85 129 80 112Z" />
        <path fill="#ffab71" d="M83 71H183V88Q126 78 86 92Z" />
      </g>
      <path
        fill={hair}
        d="M54 57 174 64 183 80 159 78 151 84 139 78 109 81 101 79 89 86 85 101 74 103Z"
        strokeWidth="3.5"
      />
      <path fill={skin} d="M80 99Q75 91 65 94Q52 99 61 112Q67 121 80 116" />
      <path d="M68 103Q72 102 74 108" fill="none" stroke="#ee834d" strokeWidth="4" />
      <g stroke="none" fill={ink}>
        <rect x="103" y="92" width="14" height="19" rx="6" />
        <rect x="157" y="92" width="13" height="19" rx="6" />
        <circle cx="108" cy="97" r="3" fill="white" />
        <circle cx="162" cy="97" r="3" fill="white" />
        <path d="M97 115H107M166 115H175" stroke="#ff8059" strokeWidth="7" />
      </g>
      <path d="M102 89 113 87M160 87 169 89" fill="none" stroke={hair} strokeWidth="3" />
      <path d="M126 113Q137 125 148 113" fill="none" />
      <Cap aurora={aurora} />
    </g>
  )
}

function Backpack({ aurora }: { aurora: boolean }) {
  return (
    <g transform="translate(24 116) rotate(8 41 31)">
      <rect x="5" y="4" width="76" height="62" rx="11" fill={aurora ? '#008892' : '#e9791b'} />
      <rect x="2" y="27" width="39" height="31" rx="7" fill={aurora ? '#00c9b9' : '#ffb421'} strokeWidth="3" />
      <path d="M8 39H30M15 39V45" strokeWidth="3" />
      <rect width="80" height="31" rx="9" fill={aurora ? mint : '#ffe349'} />
      <path d="M7 20Q20 24 50 21V29H10Q3 29 3 20Z" fill={aurora ? '#00b8ad' : '#ffae20'} stroke="none" />
      <path d="M8 8H30" fill="none" stroke={cream} strokeWidth="3" />
      {aurora ? (
        <g transform="translate(21 20) scale(.72)">
          <Compass />
        </g>
      ) : (
        <g strokeWidth="2.5">
          <rect x="14" y="18" width="12" height="17" rx="3" fill="#864128" />
          <circle cx="20" cy="28" r="3" stroke="none" fill={cream} />
        </g>
      )}
      <path d="M39 1V30" stroke={aurora ? gold : '#e58919'} strokeWidth="6" />
    </g>
  )
}

function Boot({ aurora }: { aurora: boolean }) {
  return (
    <g strokeWidth="4">
      <rect width="31" height="30" rx="5" fill={aurora ? '#1e3871' : '#21579b'} />
      <rect x="-1" y="11" width="33" height="9" rx="2" strokeWidth="2.5" fill={aurora ? mint : '#329eea'} />
      <path d="M-3 22Q-3 19 2 19H26L34 23Q46 22 46 32V38H-3Z" fill={aurora ? '#08617a' : '#964523'} />
      <path d="M4 25V30" stroke={gold} />
      <path d="M23 25H30" stroke={cream} />
      <rect x="-4" y="33" width="51" height="9" rx="3" fill={cream} />
    </g>
  )
}

export function OutfitArt({ aurora }: { aurora: boolean }) {
  const coat = aurora ? '#244783' : '#1588ef'
  const cuff = aurora ? gold : '#84dfff'
  const strap = aurora ? '#0b6a79' : '#854226'
  return (
    <svg
      viewBox="0 0 240 240"
      width="100%"
      aria-hidden="true"
      stroke={ink}
      strokeWidth="4.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g stroke="none">
        <ellipse cx="120" cy="222" rx="78" ry="10" fill="#164575" opacity=".23" />
        <path fill="white" d="M24 49Q25 63 36 63Q25 64 24 77Q22 64 11 63Q22 63 24 49ZM197 166Q198 177 209 178Q198 179 197 191Q196 179 185 178Q196 177 197 166Z" />
        <path fill="#fff887" d="M201 14 205 26 216 30 205 34 201 46 197 34 186 30 197 26ZM43 188 46 196 54 199 46 202 43 210 40 202 32 199 40 196Z" />
      </g>
      <Backpack aurora={aurora} />
      <g transform="translate(130 174) rotate(-15)">
        <Boot aurora={aurora} />
      </g>
      <g transform="translate(81 176) rotate(6 15 42)">
        <Boot aurora={aurora} />
      </g>
      {/* Far arm with a raised fist and wristwatch. */}
      <path fill={coat} d="M146 134Q159 124 170 133L182 133 188 151Q171 166 146 159Z" />
      <path fill={cuff} d="M168 134 180 130 187 152 176 156Z" strokeWidth="3" />
      <path fill={skin} d="M179 130 185 121Q183 112 191 111L202 111Q209 112 210 118L213 131Q214 139 205 142L186 149Z" />
      <path fill="#ff9b61" stroke="none" d="M189 144Q207 137 210 130Q212 137 202 141L189 146Z" />
      <path d="M182 128 191 124Q197 122 199 127L199 133" fill={skin} strokeWidth="3.3" />
      <path d="M182 132 188 147" strokeWidth="8" />
      <circle cx="187" cy="143" r="5.5" fill={cream} strokeWidth="2.5" />
      {/* Coat, straps and scarf. */}
      <path d="M88 128H153L159 176 133 185 82 177Z" fill={coat} />
      <path d="M88 157 128 168 155 156 157 174 133 182 85 175Z" fill={ink} stroke="none" opacity=".45" />
      <path d="M133 144V176" stroke={cuff} strokeWidth="3" />
      <path d="M104 131 101 162 111 164 115 132M141 130 145 163 155 161 152 127" strokeWidth="3" fill={strap} />
      <g fill={gold} strokeWidth="2.5">
        <rect x="100" y="149" width="14" height="9" rx="2" />
        <rect x="143" y="149" width="13" height="9" rx="2" />
        <path d="M84 166 132 173 159 168V179L132 185 84 178Z" fill={ink} />
        <rect x="123" y="171" width="19" height="14" rx="3" />
      </g>
      <path d="M94 133 102 117 152 120 156 132 138 140 134 151 120 141Z" fill={aurora ? mint : '#ff5524'} strokeWidth="3.5" />
      {/* Near sleeve and hand. */}
      <g transform="rotate(14 79 148)">
        <rect x="64" y="131" width="36" height="39" rx="12" fill={coat} />
        <path d="M71 148Q71 139 83 138" stroke="white" strokeWidth="4" opacity=".4" fill="none" />
        <path d="M69 163V173Q64 176 65 186Q66 193 75 193H85Q94 193 95 186L96 179 95 163Z" fill={skin} />
        <path fill="#ff9b61" stroke="none" d="M68 187Q87 190 92 181Q94 191 84 191H75Q69 191 68 187Z" />
        <path d="M96 182Q98 173 91 172Q85 171 85 180" strokeWidth="3.4" fill={skin} />
        {aurora && <path d="M67 153H97" stroke={mint} strokeWidth="4" />}
        <rect x="63" y="159" width="38" height="10" rx="3" fill={cuff} strokeWidth="3.3" />
      </g>
      <Head aurora={aurora} />
    </svg>
  )
}

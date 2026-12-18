const ink = '#142f50'
const skin = '#ffbd80'

function ExplorerHead() {
  return (
    <g stroke={ink} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <rect x="7" y="21" width="86" height="60" rx="18" fill="#522f32" />
      <rect x="2" y="54" width="96" height="20" rx="9" fill="#ff9e65" />
      <path fill={skin} d="M13 43H87V73Q87 90 69 90H31Q13 90 13 73Z" />
      <path fill="#ff975a" stroke="none" d="M15 71Q17 81 33 83H70Q82 83 85 75Q83 88 69 88H32Q15 88 15 71" />
      <path fill="#522f32" d="M10 38H90V55L83 59 79 44 53 48 49 43 28 49 20 46 17 60 10 58Z" />
      <g stroke="none">
        <rect x="27" y="55" width="9" height="14" rx="4.5" fill={ink} />
        <rect x="65" y="55" width="9" height="14" rx="4.5" fill={ink} />
        <circle cx="30" cy="59" r="2" fill="white" />
        <circle cx="68" cy="59" r="2" fill="white" />
        <path stroke="#fc8054" strokeWidth="5" d="M23 73H29M72 73H78" />
      </g>
      <path d="M42 71Q50 81 59 71" fill="none" strokeWidth="4" />
      <rect x="42" y="1" width="15" height="10" rx="5" fill="#d93326" />
      <path fill="#ff4322" d="M7 39V28Q7 6 33 6H66Q92 6 92 28V39Z" />
      <path fill="#ce2421" stroke="none" d="M68 8Q79 15 78 33H90Q91 12 68 8" />
      <path d="M15 24Q18 13 31 13" stroke="#ff9671" strokeWidth="5" fill="none" />
      <circle cx="51" cy="21" r="10" fill="#fff7cf" stroke="#c92924" strokeWidth="2" />
      <path fill="#ff4322" stroke="none" d="M51 14 58 21 51 28 44 21Z" />
      <path fill="#ff6237" d="M9 34Q50 30 90 34L95 40Q98 47 87 45Q50 40 13 45Q1 47 4 40Z" />
      <path stroke="#ffbc82" strokeWidth="3" d="M16 38 38 36.7" />
    </g>
  )
}

export function PlayerBadge() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" width="100%">
      <circle cx="60" cy="60" r="56" fill="#ffca2e" stroke={ink} strokeWidth="7" />
      <path d="M10 55A50 50 0 0 1 110 55Q67 20 10 55" fill="#fff496" />
      <path d="M25 94Q59 125 95 94L81 81H39Z" fill="#199fea" stroke={ink} strokeWidth="4" />
      <g transform="translate(11 8) rotate(-6 50 45)">
        <ExplorerHead />
      </g>
    </svg>
  )
}

function Explorer() {
  return (
    <g>
      <ellipse cx="154" cy="167" rx="47" ry="10" stroke="none" fill="#ce7a28" opacity=".55" />
      <rect x="109" y="92" width="61" height="50" rx="9" fill="#ffbb16" />
      <rect x="106" y="96" width="32" height="17" rx="6" fill="#ffdf39" />
      <path fill="#ff9b16" d="M107 114H125V132H107Z" />
      <path fill="#18498a" d="M131 134H177L179 161H159L154 148 151 161H129Z" />
      {[126, 158].map((x) => (
        <g key={x} transform={'translate(' + x + ' 155)'}>
          <rect width="25" height="16" rx="5" fill="#965332" />
          <path stroke="#fff2cc" strokeWidth="3.5" d="M3 12H22" />
          <path stroke="#ffc937" d="M9 5H16" />
        </g>
      ))}
      <path fill="#147fe2" d="M139 101Q117 93 112 130L129 134Z" />
      <path fill={skin} d="M115 124Q106 127 108 139Q116 152 123 142L128 135 124 127Z" />
      <path fill="#147fe2" d="M166 106 205 90 217 104 174 129Z" />
      <g transform="translate(222 82) rotate(24)">
        <path
          fill={skin}
          d="M-9 23V15Q-16 13-19 1Q-20-5-15-5L-10-1V-15Q-9-23-3-18V-20Q0-27 5-20V-17Q10-22 12-15V-11Q18-13 18-6V4Q17 13 10 16V23Z"
        />
        <path stroke="#ce663e" strokeWidth="2" d="M-3-18V-9M5-17V-9M12-12V-6M-10-1Q-3-3 0 4" />
        <rect x="-12" y="15" width="24" height="8" rx="2" fill="#8be0ff" />
      </g>
      <path fill="#219aff" d="M133 100H169L177 110V141H129V110Z" />
      <path fill="#1162c5" stroke="none" d="M131 129 175 122V139H131Z" />
      <path stroke="#8be0ff" d="M153 111V135" />
      <path d="M137 104V123M169 104V123" strokeWidth="7" stroke="#58392e" />
      <path d="M137 117V121M169 117V121" strokeWidth="5" stroke="#ffe358" />
      <rect x="128" y="134" width="50" height="8" rx="2" fill="#233d59" />
      <rect x="146" y="133" width="13" height="10" rx="2" fill="#ffca2e" />
      <path d="M135 98H172L153 118Z" fill="#ff512a" />
      <g transform="translate(103 17) rotate(-6 50 45)">
        <ExplorerHead />
      </g>
    </g>
  )
}

function Palm() {
  return (
    <g transform="translate(67 66)">
      <ellipse cx="20" cy="88" rx="21" ry="5" stroke="none" fill="#d97b28" opacity=".5" />
      <path fill="#db7941" d="M9 92 -8 45 -5 4H9L7 43 27 88Z" />
      <path fill="#954129" stroke="none" d="M2 7H7L5 43 25 87 17 89 0 44Z" />
      <path fill="none" d="M-7 23 8 24M-8 45 7 43M0 68 15 61" />
      <g>
        <path fill="#64cc33" d="M0 0Q4-51 43-45L35-38 35-32 25-30 27-22 19-20 9 5Z" />
        <path fill="#9ce72a" d="M0 0Q-12-49-58-27L-41-22 -43-16 -26-15 -27-9 -12-8Z" />
        <path fill="#1cb369" d="M1 1Q-40-24-58 24L-39 17 -37 21 -25 12 -22 16 -13 8 1 8Z" />
        <path fill="#188e58" d="M4 1Q32-21 55 12L42 10 39 16 22 11 20 16 4 9Z" />
        <path fill="#5ad541" d="M1-5Q-35 0-30 46L-15 35 -15 27 -9 28 -7 17 -2 20 9 3Z" />
        <path stroke="#deff7e" d="M-40-27Q-19-31-9-13M10-17Q15-33 29-39" fill="none" />
        <path stroke="#a3f767" d="M-24 30Q-20 9 -8 4" fill="none" />
        <circle cx="12" cy="12" r="10" fill="#ff9323" />
        <circle cx="-2" cy="15" r="9" fill="#ffc52c" />
      </g>
    </g>
  )
}

function Islet() {
  return (
    <g>
      <path
        fill="#20b6ea"
        stroke="#91f8ff"
        strokeWidth="4"
        d="M19 174 57 158 121 155 219 156 277 175 269 187 281 190 251 201 211 207 191 216 124 218 81 209 34 193 45 188Z"
      />
      <path fill="#ef9734" d="M45 163 77 140 208 138 255 157V178L224 189V195L143 210 72 193V186L45 181Z" />
      <path fill="#ffed95" d="M45 163 103 135 192 135 255 157 224 166V173L143 188 72 171V168Z" />
      <path stroke="#fffae1" d="M77 170 143 185 177 179" fill="none" strokeWidth="2" />
      <path fill="#ffbe35" d="M72 171 143 188V210L72 193Z" />
      <path
        d="M45 172 72 178M106 180V201M143 199 224 184M182 181V191M209 188V197M224 166V189M239 162V183"
        fill="none"
        strokeWidth="1.8"
      />
      {[
        [62, 162],
        [89, 165],
        [110, 172],
        [134, 179],
        [158, 179],
        [181, 174],
        [204, 169],
        [231, 158],
      ].map(([x, y]) => (
        <g transform={'translate(' + x + ' ' + y + ')'} key={x} stroke="#b96b23" strokeWidth="1.45">
          <path d="M-7-4V0Q-7 4 0 4T7 0V-4Z" fill="#ffba33" />
          <ellipse cy="-4" rx="7" ry="3.4" fill="#fff5b5" />
        </g>
      ))}
      <path
        fill="#20b368"
        d="M201 157 186 144 194 140 210 147 214 130 226 129 222 144 238 134 243 144 220 158Z"
      />
      <path fill="#96ee35" d="M201 157 195 134 205 134 211 148 225 142 222 157Z" />
    </g>
  )
}

export function PassportArt() {
  return (
    <svg
      viewBox="0 0 300 230"
      width="100%"
      aria-hidden="true"
      stroke={ink}
      strokeWidth="3.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g fill="white" stroke="none">
        <path d="M176 43H193V35H205V23H230V31H243V42H259V52H176Z" opacity=".6" />
        <path d="M8 134V124H18V114H36V121H49V129H57V134Z" opacity=".7" />
        <path d="M253 84Q253 99 266 99Q253 99 253 114Q253 99 240 99Q253 99 253 84ZM79 3Q79 13 89 13Q79 13 79 23Q79 13 69 13Q79 13 79 3Z" />
      </g>
      <path fill="none" stroke="#fff772" strokeWidth="4" d="M243 65 253 58M247 75 259 74" />
      <Islet />
      <Palm />
      <Explorer />
      <path
        stroke="#e3fffd"
        strokeWidth="4"
        fill="none"
        d="M8 188H27M61 204H88M218 210H234M268 165H288M109 223H134"
      />
    </svg>
  )
}

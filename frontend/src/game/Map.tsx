import { memo, useEffect, useRef } from 'react'
import { Expand, Check } from 'lucide-react'
import { input, live, panel, useGame } from './play'
import { sites, tiles, resources, chests } from './world'
import { nests } from './encounters'
import { AdventureIcon } from './AdventureIcon'
import { VoyageIcon } from './VoyageIcon'
import { docks, islandTiles, trees, veins, guardianPosition, type Zone } from './archipelago'
import { matched } from './harvest'
import { bounds } from './construction'

function terrain<T extends { x: number; z: number }>(cells: T[], colorOf: (cell: T) => string) {
  return Object.entries(Object.groupBy(cells, colorOf)).map(([color, list]) => (
    <path
      key={color}
      fill={color}
      d={list!.map(({ x, z }) => 'M' + (x - 0.5) + ' ' + (z - 0.5) + 'h1.04v1.04h-1.04z').join('')}
    />
  ))
}

const homeLand = terrain(tiles, (t) =>
  t.beach ? '#ffdb87' : t.path ? '#f6bc63' : t.height > 1 ? '#48a14d' : '#89cb4d',
)
const crystalLand = terrain(islandTiles, (t) =>
  t.pier ? '#a16c3e' : !t.height ? '#ffe29b' : t.height < 0.5 ? '#a6de76' : '#42c18c',
)

const Ground = memo(function Ground() {
  return (
    <g>
      {homeLand}
      <path d="M-1 -13V-19" stroke="#a16c3e" strokeWidth="2.4" strokeDasharray=".8 .14" />
      <path
        stroke="white"
        strokeWidth=".34"
        opacity=".62"
        d="M-16 -13h3m-1 1h3M14 12h2m-1 1h3M-19 6h2M5 -16h3m-1 1h3M-7 -18h2"
      />
    </g>
  )
})

function Label({ x, z, text, size = 1 }: { x: number; z: number; text: string; size?: number }) {
  const w = text.length * 1.9 + 2.6
  return (
    <g transform={`translate(${x} ${z}) scale(${size})`}>
      <rect x={-w / 2} y="-1.57" width={w} height="3.14" rx="1.35" fill="#163556" />
      <text textAnchor="middle" y=".67" fontSize="1.9" fill="white">
        {text}
      </text>
    </g>
  )
}

function RouteArrow({ south = false, large }: { south?: boolean; large: boolean }) {
  return (
    <path
      transform={
        south
          ? 'translate(-1 -36.3) rotate(180) scale(.78)'
          : large
            ? 'translate(-1 -18.8)'
            : 'translate(-4.9 -17.1)'
      }
      d="M0 -2.3 2.4 0H1V1.55H-1V0H-2.4Z"
      fill="#fffbbb"
      stroke="#115475"
      strokeWidth=".42"
      strokeLinejoin="round"
    />
  )
}

function HomeMap({ large }: { large: boolean }) {
  const adventure = useGame((s) => s.adventure)
  const builds = useGame((s) => s.builds)
  const selected = useGame((s) => s.selected),
    depleted = useGame((s) => s.depleted)
  const visited = useGame((s) => s.visited)
  return (
    <>
      <Ground />
      <RouteArrow large={large} />
      {large && <Label x={5.7} z={-18} text="수정섬" size={0.93} />}
      {builds
        .filter((b) => b.level === 0)
        .map((b) => {
          const p = bounds(b)
          return (
            <rect
              key={b.x + ',' + b.z}
              x={p.x - p.w / 2}
              y={p.z - p.d / 2}
              width={p.w}
              height={p.d}
              fill={b.kind === 'cabin' ? '#f3542c' : '#547795'}
              stroke="#fff"
              strokeWidth=".18"
            />
          )
        })}
      {selected >= 2 &&
        resources
          .filter((n) => !depleted[n.id] && matched(n.kind, selected))
          .map((n) => (
            <circle key={n.id} cx={n.x} cy={n.z} r=".95" fill="#ff4a59" stroke="white" strokeWidth=".36" />
          ))}
      {sites.map((s) => {
        const yes = visited.includes(s.id)
        return (
          <g key={s.id} transform={'translate(' + s.x + ' ' + s.z + ')'}>
            {large && (
              <Label x={s.id === 'dock' ? -6.3 : 0} z={s.id === 'dock' ? -4.3 : -3.34} text={s.name} />
            )}
            <rect
              x="-1.28"
              y="-1.28"
              width="2.56"
              height="2.56"
              rx=".49"
              stroke="#713c19"
              strokeWidth=".36"
              fill={yes ? '#0d9277' : '#ffbf10'}
              transform="rotate(45)"
            />
            {yes ? (
              <Check x="-1.15" y="-1.15" width="2.3" height="2.3" strokeWidth="4" color="white" />
            ) : (
              <circle r=".55" fill="white" />
            )}
          </g>
        )
      })}
      {nests.map(
        (n, i) =>
          adventure.respawns[i] <= adventure.elapsed &&
          (large ? (
            <svg key={i} x={n.x - 1.8} y={n.z - 1.8} width="3.6" height="3.6">
              <AdventureIcon item="crab" />
            </svg>
          ) : (
            <path
              key={i}
              transform={'translate(' + n.x + ' ' + n.z + ')'}
              fill="#e63736"
              stroke="#80262d"
              strokeWidth=".27"
              d="M-1.45 -1 -1 -.58 -.74 -1.1 -.57 -.4 Q0 -1 .57 -.4 L.74 -1.1 1 -.58 1.45 -1 1.47 0 .82 .27 .61 .8 -.61 .8 -.82 .27 -1.47 0Z"
            />
          )),
      )}
      {large &&
        chests.map(
          (c) =>
            !adventure.opened.includes(c.id) && (
              <svg key={c.id} x={c.x - (c.id === 'dock' ? 3.4 : 1.95)} y={c.z - 1.7} width="3.9" height="3.9">
                <AdventureIcon item="chest" />
              </svg>
            ),
        )}
    </>
  )
}

const SeaMap = memo(function SeaMap({ large }: { large: boolean }) {
  return (
    <>
      <Ground />
      {crystalLand}
      <rect x="-16" y="-34.5" width="30" height="12.9" rx="1.2" opacity=".38" fill="#0481cb" />
      <path
        stroke="#d2fbff"
        opacity=".65"
        strokeWidth=".39"
        d="M-14 -32h3m-1 1h4M8 -26h3m-1 1h2M-10 -24h2M6 -31h2m-1 1h3M8 -37h3M-10 -40h2"
      />
      <path stroke="#fff" strokeWidth=".38" strokeDasharray=".84 .62" d="M-1 -34.5V-21.6" />
      {(['home', 'island'] as const).map((id) => {
        const { x, launch } = docks[id]
        const north = id === 'island'
        return (
          <g key={id} transform={`translate(${x} ${launch})`}>
            <circle r="3.1" fill="#ecffcc" fillOpacity=".44" stroke="#fff" strokeWidth=".35" />
            <circle r="1.21" fill="#ffb50b" stroke="#613814" strokeWidth=".35" />
            <circle r=".5" fill="#fffde0" />
            {large && <Label x={0} z={north ? -6.5 : 6.5} text={north ? '수정섬' : '본섬'} />}
          </g>
        )
      })}
    </>
  )
})

function CrystalMap({ large }: { large: boolean }) {
  const respawns = useGame((s) => s.voyage.veins)
  const elapsed = useGame((s) => s.adventure.elapsed)
  return (
    <>
      {crystalLand}
      {trees.map(([x, z, scale]) => (
        <path
          key={x + ',' + z}
          transform={`translate(${x} ${z}) scale(${scale})`}
          fill="#058761"
          d="M0 -.58Q-.87 -1.9 -1.48 -.63L-.58 -.37Q-1.84 -.41 -1.26 .87L-.39 .21 0 1.39 .39 .21 1.26 .87Q1.84 -.41 .58 -.37L1.48 -.63Q.87 -1.9 0 -.58Z"
        />
      ))}
      <path d="M-1 -37V-43" stroke="#e1a95d" strokeWidth="2.6" strokeDasharray=".8 .15" />
      <RouteArrow south large={large} />
      {large && <Label x={3.5} z={-39} text="본섬" size={0.8} />}
      <g transform="translate(-1 -51)">
        <rect
          x="-4.5"
          y="-6.5"
          width="9"
          height="5"
          rx=".46"
          fill="#436084"
          stroke="#163556"
          strokeWidth=".29"
        />
        <path d="M-2.4 0V-2.3L-1.3 -3.4H1.3L2.4 -2.3V0Z" fill="#153657" stroke="#ffd556" strokeWidth=".43" />
        <path d="M-1.25 -.42 0 -1.72 1.25 -.42" stroke="#fff" strokeWidth=".46" fill="none" />
        {large && <Label x={0} z={-5.8} text="동굴 입구" size={0.81} />}
      </g>
      {veins.map(({ x, z }, i) => (
        <g key={i} opacity={respawns[i] > elapsed ? 0.34 : 1}>
          {large ? (
            <svg x={x - 1.78} y={z - 1.78} width="3.56" height="3.56">
              <VoyageIcon item="relic" />
            </svg>
          ) : (
            <path
              transform={`translate(${x} ${z})`}
              d="M0 -1.5 1.2 0 0 1.5 -1.2 0Z"
              fill="#be53ff"
              stroke="#4f286d"
              strokeWidth=".36"
            />
          )}
        </g>
      ))}
    </>
  )
}

function CaveMap({ large }: { large: boolean }) {
  const hp = useGame((s) => s.bossHP)
  const waiting = useGame((s) => s.adventure.elapsed < s.voyage.bossReady)
  const marker = useRef<SVGGElement>(null)
  useEffect(() => {
    let id = 0
    function draw() {
      marker.current?.setAttribute(
        'transform',
        'translate(' + (guardianPosition.x - 65) + ' ' + (guardianPosition.z + 50) + ')',
      )
      id = requestAnimationFrame(draw)
    }
    if (!waiting) draw()
    else marker.current?.removeAttribute('transform')
    return () => cancelAnimationFrame(id)
  }, [waiting])
  return (
    <g transform="translate(65 -50)">
      <circle r="13" fill="#192746" />
      <rect x="-8" y="-8" width="16" height="16" fill="#455985" stroke="#838db2" strokeWidth="1" />
      <rect x="-7" y="-7" width="14" height="14" fill="none" stroke="#8198c6" strokeWidth=".18" />
      <circle r="4.7" fill="#364b7a" stroke="#617bb0" strokeWidth=".25" />
      <path d="M-1.5 7V9H1.5V7" fill="#122346" stroke="#ffca47" strokeWidth=".34" />
      <path d="M0 8.5V6.1M-.85 7.7 0 8.55 .85 7.7" fill="none" stroke="#fff" strokeWidth=".35" />
      {large && <Label x={0} z={10.08} text="출구" size={0.65} />}
      {large ? (
        <>
          <g ref={marker}>
            <svg x="-2.1" y="-2.1" width="4.2" height="4.2" opacity={waiting ? 0.45 : 1}>
              <VoyageIcon item="guardian" />
            </svg>
          </g>
          <Label
            x={0}
            z={-5.7}
            text={waiting ? '수호자 휴식 중' : hp == null ? '수호자' : '수호자 · ' + hp}
            size={0.68}
          />
        </>
      ) : (
        <g ref={marker}>
          <path
            d="M0 -1.7 1.7 0 0 1.7 -1.7 0Z"
            fill={waiting ? '#7891af' : '#de87ff'}
            stroke="#ffcd45"
            strokeWidth=".32"
          />
        </g>
      )}
    </g>
  )
}

const maps = {
  home: { view: '-22 -22 44 44', name: '섬 지도', render: HomeMap },
  sea: { view: '-21 -48 40 40', name: '두 섬 사이의 항로', render: SeaMap },
  island: { view: '-18 -68 34 34', name: '수정섬 지도', render: CrystalMap },
  cave: { view: '52 -63 26 26', name: '동굴 지도', render: CaveMap },
} satisfies Record<Zone, { view: string; name: string; render: React.ComponentType<{ large: boolean }> }>

export function IslandMap({ large = false }: { large?: boolean }) {
  const zone = useGame((s) => s.zone)
  const { view, name, render: Chart } = maps[zone]
  const ref = useRef<SVGGElement>(null)
  useEffect(() => {
    let id = 0
    function draw() {
      ref.current?.setAttribute(
        'transform',
        'translate(' + live.x + ' ' + live.z + ') rotate(' + (input.yaw * 180) / Math.PI + ')',
      )
      id = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(id)
  }, [])
  const map = (
    <svg className="island-map" viewBox={view} aria-label={name}>
      <Chart large={large} />
      <g ref={ref}>
        <path
          d="M0 -3.1 2 1.9 0 1.05 -2 1.9Z"
          transform={zone === 'home' ? undefined : zone === 'cave' ? 'scale(.54)' : 'scale(.76)'}
          fill="#fff"
          stroke="#152f53"
          strokeWidth=".62"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  )
  return large ? (
    map
  ) : (
    <button
      type="button"
      className="mini"
      title="지도 보기 (M)"
      aria-label="지도 보기"
      onClick={() => panel('map')}
    >
      {map}
      <span>N</span>
      <i>
        <Expand size={16} strokeWidth={3} />
      </i>
    </button>
  )
}

export function Compass() {
  const compass = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let id = 0
    function update() {
      const shift = (((input.yaw / (Math.PI * 2) + 1.5) % 1) - 0.5) * 960
      if (compass.current) compass.current.style.transform = 'translateX(' + -shift + 'px)'
      id = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div className="compass" aria-hidden="true">
      <div ref={compass}>
        {Array.from({ length: 97 }, (_, i) => {
          const mark = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.floor(i / 6) % 8]
          return (
            <span
              key={i}
              style={{ left: (i - 48) * 20 }}
              className={i % 6 ? 'tick' : mark.length === 2 ? 'half' : ''}
            >
              {i % 6 ? '' : mark}
            </span>
          )
        })}
      </div>
    </div>
  )
}

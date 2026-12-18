import { Suspense, useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Shadow, type ShadowType } from '@react-three/drei/core/Shadow'
import { Physics } from '@react-three/rapier'
import * as T from 'three'
import { makeClouds, makeHorizon, makeIsland } from './island'
import { Player, IslandColliders } from './Player'
import { Sources } from './Sources'
import { Construction } from './ConstructionScene'
import { AdventureField } from './AdventureField'
import { Expedition } from './Expedition'
import { timeOfDay } from './adventure'
import { instanceMask } from './kit'
import { covers, bounds } from './construction'
import { live, useGame } from './play'
import { floorAt, sea, sites } from './world'

const vertex = `
  varying vec3 vPos;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    vPos=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`
const atmosphere = `
  varying vec3 vPos;
  uniform float time;
  uniform float twilight;
  uniform float night;
  uniform float east;
  const vec3 moon = vec3(-.235,.255,-1.);
  const vec3 horizon = vec3(.075,.258,.555);
  float random(vec2 p) {return fract(sin(dot(p,vec2(13.135,42.54)))*4364.15);}
  vec3 sunDirection() {return vec3(east*.175,.125,-1.);}
`
const sky =
  atmosphere +
  `
  float stars(vec3 ray) {
    // Anchor the stars to the sky instead of the camera.
    vec2 p=vec2(atan(ray.x,-ray.z)*25.46,ray.y*26.);
    vec2 cell=floor(p);
    float seed=random(cell);
    vec2 offset=vec2(random(cell+71.),random(cell-39.));
    vec2 d=abs(fract(p)-.18-.64*offset);
    float pulse=.74+.26*sin(seed*96.+time*2.4);
    float size=.025+.034*seed;
    float glow=1.-smoothstep(.0,size,length(d));
    float sparkle=(1.-smoothstep(.0,size*2.,max(d.x,d.y)))*(1.-smoothstep(.0,.023,min(d.x,d.y)));
    return step(.69,seed)*pulse*(glow+step(.94,seed)*sparkle)*smoothstep(.012,.13,ray.y);
  }
  void main(){
    vec3 ray=normalize(vPos-cameraPosition);
    float y=clamp(ray.y*1.6,0.0,1.0);
    vec3 color=mix(vec3(.59,.91,1.),vec3(.012,.42,.95),pow(y,.52));
    color+=vec3(.38,.24,.1)*pow(max(0.,dot(ray,normalize(vec3(-.67,.51,-.6)))),12.);
    if(twilight>0.){
      float sun=distance(ray,normalize(sunDirection()));
      vec3 dusk=mix(vec3(1.,.41,.18),vec3(.133,.066,.412),smoothstep(-.1,.7,ray.y));
      dusk+=vec3(1.,.5,.12)*exp(-sun*7.)+vec3(1.,.87,.5)*(1.-smoothstep(.057,.061,sun));
      color=mix(color,dusk,twilight);
    }
    if(night>0.){
      float r=distance(ray,normalize(moon));
      vec3 blue=mix(horizon,vec3(.006,.012,.112),pow(y,.61));
      blue+=vec3(.28,.48,.86)*exp(-r*14.);
      blue+=vec3(.87,.96,1.)*stars(ray);
      vec3 disk=vec3(1.,.99,.79)+vec3(0.,0.,.18)*smoothstep(.03,.06,r);
      color=mix(color,mix(blue,disk,1.-smoothstep(.053,.056,r)),night);
    }
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
  }`
const water =
  atmosphere +
  `
  void main(){
    vec2 p=vPos.xz;
    float dist=min(length(p),length(p+vec2(1.,52.))+5.);
    float coast=dist+.5*sin(p.x*.7+time)+.31*cos(p.y*2.);
    vec3 col=mix(vec3(.028,.84,.73),vec3(.001,.415,.846),smoothstep(14.,35.,coast));
    col=mix(col,vec3(.006,.255,.635),smoothstep(34.,62.,dist));
    vec2 st=vec2(p.x*.42+sin(p.y+time*.77)*.27,p.y*2.1+time*.32);
    float seed=random(floor(st));
    vec2 point=abs(fract(st)-.5);
    float glint=(.54+.46*sin(seed*72.+time*2.)) * step(.8,seed) * step(point.y,.073)*step(point.x,.25);
    vec3 haze=vec3(.64,.92,1.);
    if(twilight>0.){
      vec2 dir=normalize(vPos.xz-cameraPosition.xz);
      float streak=sin(p.x*4.+time*.83)*.032+sin(p.y*5.+time*1.68)*.054;
      float light=distance(dir,normalize(sunDirection().xz));
      float silver=distance(dir,normalize(moon.xz));
      vec3 tint=mix(vec3(1.,.47,.12),vec3(.35,.8,1.),night);
      float reflection=1.-smoothstep(0.,.22,mix(light,silver,night)+streak);
      float ripple=step(.16,sin(19.*p.y+time*2.35+seed*3.));
      vec3 dusk=mix(col*vec3(.55,.44,.72),vec3(.46,.12,.254),smoothstep(15.,62.,dist));
      vec3 deep=mix(vec3(.012,.28,.38),vec3(.005,.034,.18),smoothstep(13.,33.,coast));
      col=mix(col,mix(dusk,deep,night),twilight);
      col+=tint*reflection*(.19+.44*ripple+glint)*twilight;
      haze=mix(haze,mix(vec3(1.,.41,.18),horizon,night),twilight);
    }
    col+=vec3(.46,.53,.46)*glint*(1.-smoothstep(35.,65.,dist))*(1.-.72*night);
    col+=vec3(.14,.17,.15)*(step(.7,sin(coast*3.5-time*1.65))*(1.-smoothstep(14.,22.,dist)));
    col=mix(col,haze,smoothstep(54.,125.,dist));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`

const colors = {
  fog: ['#abe6fb', '#f9a784', '#4d85c4'],
  sky: ['#e0f3ff', '#ffd7dd', '#9cbcff'],
  ground: ['#bbd0ff', '#b097dc', '#8489d6'],
  key: ['#fff1cf', '#ffb066', '#86b9ff'],
}
const palette = (stops: string[]) => {
  const [day, dusk, night] = stops.map((c) => new T.Color(c))
  return (target: T.Color, warm: number, dark: number) => target.copy(day).lerp(dusk, warm).lerp(night, dark)
}
const fogColor = palette(colors.fog)
const skyColor = palette(colors.sky)
const groundColor = palette(colors.ground)
const keyColor = palette(colors.key)

function Daylight() {
  const fog = useRef<T.Fog>(null!)
  const ambient = useRef<T.HemisphereLight>(null!)
  const sun = useRef<T.DirectionalLight>(null!)
  const player = useRef<T.PointLight>(null!)
  const fire = useRef<T.PointLight>(null!)
  const lantern = useRef<T.PointLight>(null!)
  const gardenLight = useRef<T.PointLight>(null!)
  const builds = useGame((s) => s.builds)
  const lamps = useMemo(() => builds.filter((b) => b.kind === 'lamp').map(bounds), [builds])
  // Supply the uniform records to both constructors. R3F copies individual uniform props.
  const { uniforms, skyMaterial, waterMaterial } = useMemo(() => {
    const uniforms = { time: { value: 0 }, twilight: { value: 0 }, night: { value: 0 }, east: { value: 1 } }
    const skyMaterial = { uniforms, side: T.BackSide, vertexShader: vertex, fragmentShader: sky }
    const waterMaterial = { uniforms, vertexShader: vertex, fragmentShader: water }
    return { uniforms, skyMaterial, waterMaterial }
  }, [])
  const elapsed = useGame((s) => s.adventure.elapsed)
  const { hour } = timeOfDay(elapsed)
  const offset = Math.abs(hour - 12.5)
  const warm = T.MathUtils.smoothstep(offset, 4.4, 5.95)
  const dark = T.MathUtils.smoothstep(offset, 5.95, 7.15)
  useFrame((_, dt) => {
    if (useGame.getState().panel) return
    // Ease between one-second clock ticks and load a restored world at the correct hour.
    const blend = uniforms.time.value === 0 ? 1 : 1 - Math.exp(-dt * 3)
    const t = (uniforms.time.value += Math.min(dt, 0.08))
    const w = (uniforms.twilight.value = T.MathUtils.lerp(uniforms.twilight.value, warm, blend))
    const n = (uniforms.night.value = T.MathUtils.lerp(uniforms.night.value, dark, blend))
    uniforms.east.value = hour < 12.5 ? 1 : -1
    fogColor(fog.current.color, w, n)
    skyColor(ambient.current.color, w, n)
    groundColor(ambient.current.groundColor, w, n)
    keyColor(sun.current.color, w, n)
    ambient.current.intensity = 1.61 - 0.29 * w - 0.2 * n
    sun.current.intensity = 2.4 - 0.35 * w - 0.67 * n
    const origin = -52 * T.MathUtils.smoothstep(-live.z, 18, 38)
    sun.current.position.z = origin + 10
    sun.current.target.position.z = origin
    sun.current.target.updateMatrixWorld()
    player.current.position.set(live.x, live.y + 2.8, live.z + 0.7)
    player.current.intensity = 6 * n
    fire.current.intensity = (w + n) * (6 + 0.5 * Math.sin(8 * t) + 0.3 * Math.sin(12.5 * t))
    lantern.current.intensity = (w + n) * 11
    // Bound the number of dynamic lights even for large settlements.
    let nearest = 12
    for (const lamp of lamps) {
      const distance = Math.hypot(lamp.x - live.x, lamp.z - live.z)
      if (distance < nearest) {
        nearest = distance
        gardenLight.current.position.set(lamp.x, lamp.y + 1.24, lamp.z)
      }
    }
    gardenLight.current.intensity = (w + n) * 5 * (1 - T.MathUtils.smoothstep(nearest, 9, 12))
  })
  return (
    <>
      <fog ref={fog} attach="fog" args={['#abe6fb', 26, 82]} />
      <hemisphereLight ref={ambient} />
      <directionalLight
        ref={sun}
        castShadow
        position={[-16, 26, 10]}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-23}
        shadow-camera-right={23}
        shadow-camera-top={23}
        shadow-camera-bottom={-23}
        shadow-camera-far={74}
        shadow-bias={-0.00034}
        shadow-normalBias={0.026}
        shadow-radius={2}
      />
      <directionalLight position={[2, 8, -9]} intensity={0.37} color="#b9eaff" />
      <pointLight ref={player} distance={6} color="#ffdb93" />
      <pointLight ref={gardenLight} distance={5} color="#ffb83c" />
      <pointLight ref={fire} position={[-6.22, floorAt(-9, -3) + 1.65, -1.37]} distance={7} color="#ff961c" />
      <pointLight ref={lantern} position={[8, floorAt(8, -8) + 8.1, -6.3]} distance={10} color="#ffd34e" />
      <mesh>
        <sphereGeometry args={[160, 32, 16]} />
        <shaderMaterial args={[skyMaterial]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={sea}>
        <planeGeometry args={[290, 290]} />
        <shaderMaterial args={[waterMaterial]} />
      </mesh>
    </>
  )
}

function Scenery() {
  const { island, plants } = useMemo(makeIsland, []),
    far = useMemo(makeHorizon, []),
    clouds = useMemo(makeClouds, [])
  const clock = useRef(0)
  const birds = useRef<T.Group>(null!)
  const shadow = useRef<ShadowType>(null!)
  const builds = useGame((s) => s.builds)
  const hidePlants = useMemo(() => instanceMask(plants), [plants])
  useEffect(() => {
    hidePlants((x, _, z) =>
      builds.some((b) => b.level === 0 && covers(b, { x: Math.round(x), z: Math.round(z) })),
    )
  }, [builds, hidePlants])
  useFrame((_, dt) => {
    if (useGame.getState().panel) return
    const y = floorAt(live.x, live.z)
    shadow.current.position.set(live.x, y + 0.012, live.z)
    shadow.current.material.opacity = 0.42 / (1 + Math.max(0, live.y - y))
    clock.current += Math.min(dt, 0.08)
    clouds.rotation.y = clock.current * 0.004
    birds.current.position.x = -8 + Math.sin(clock.current * 0.08) * 12
    birds.current.position.y = 8 + Math.sin(clock.current * 0.95) * 0.4
    birds.current.children.forEach((w, i) => {
      w.rotation.z = (i % 2 ? -1 : 1) * (0.35 + 0.35 * Math.sin(clock.current * 4 + (i >> 1)))
    })
  })
  useEffect(
    () => () => {
      for (const group of [island, far, clouds])
        group.traverse((obj) => {
          if (obj instanceof T.InstancedMesh) {
            obj.dispose()
            obj.geometry.dispose()
            obj.material.dispose()
          }
        })
    },
    [island, far, clouds],
  )
  return (
    <>
      <Daylight />
      <primitive object={island} />
      <Sources />
      <primitive object={far} />
      <primitive object={clouds} />
      <Shadow ref={shadow} scale={[1.85, 1.3, 1]} color="#472b12" colorStop={0.22} />
      <group ref={birds} position-z={-17}>
        {Array.from({ length: 6 }, (_, i) => (
          <mesh key={i} position={[(i >> 1) * 2.5 + (i % 2 ? -0.24 : 0.24), [0, 1, 0.45][i >> 1], i >> 1]}>
            <boxGeometry args={[0.56, 0.095, 0.2]} />
            <meshBasicMaterial color="#266392" />
          </mesh>
        ))}
      </group>
      <Waypoints />
    </>
  )
}

function Waypoints() {
  const visited = useGame((s) => s.visited)
  const group = useRef<T.Group>(null!)
  useFrame(({ clock, camera }) => {
    group.current.children.forEach((g, i) => {
      g.position.y = floorAt(g.position.x, g.position.z) + 2.15 + 0.105 * Math.sin(clock.elapsedTime * 2 + i)
      g.quaternion.copy(camera.quaternion)
    })
  })
  return (
    <group ref={group}>
      {sites.map((s) => (
        <group key={s.id} visible={!visited.includes(s.id)} position={[s.tx, 2, s.tz]}>
          <mesh rotation-z={Math.PI / 4}>
            <boxGeometry args={[0.57, 0.57, 0.14]} />
            <meshStandardMaterial color="#ffb300" />
          </mesh>
          <mesh rotation-z={Math.PI / 4} position-z={0.08}>
            <boxGeometry args={[0.42, 0.42, 0.045]} />
            <meshBasicMaterial color="#ffdf36" />
          </mesh>
          <mesh position-z={0.11}>
            <circleGeometry args={[0.115, 12]} />
            <meshBasicMaterial color="#fffceb" />
          </mesh>
        </group>
      ))}
    </group>
  )
}

export default function Scene() {
  const cave = useGame((s) => s.zone === 'cave')
  const panel = useGame((s) => s.panel),
    reset = useGame((s) => s.reset)
  return (
    <Canvas
      shadows={{ type: T.PCFShadowMap }}
      flat
      dpr={[1, 1.6]}
      frameloop={panel ? 'demand' : 'always'}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 5, 17], fov: 65, near: 0.055, far: 210 }}
      fallback={<div className="splash">WebGL 2를 지원하는 브라우저에서 열어 주세요.</div>}
    >
      <Suspense fallback={null}>
        {!cave && <Scenery />}
        <Physics gravity={[0, -25, 0]} paused={!!panel} timeStep={1 / 60}>
          <IslandColliders />
          <Player key={reset} />
          <Construction />
          <AdventureField key={'adventure' + reset} />
          <Expedition />
        </Physics>
      </Suspense>
    </Canvas>
  )
}

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ADVENTURES, FIELD_THINGS, FX, swayAt, type FieldThing } from '../game/level'
import { FIELDS, type Field as FieldDef } from '../game/fields'
import { useGame } from '../game/store'
import { world } from '../game/world'
import { seeThrough, softDot } from '../../shared/fx'
import { PlantBody, Scatter, meadowGeo, plantMat, windy } from './Garden'
import { glowTex } from './Night'
import { bladeGeo, rng } from './shape'
import { capGeos, groundGeo, padMesh, plateGeo, reachZ, rockGeo, bikeGeo } from './fieldgeo'
import { at, merge, rbox } from './shapes'
import { merge as blend } from './shape'
import { Life } from './FieldLife'

// 2~6 지역의 작은 맵(fields.ts)을 그린다. 놀이 규칙은 fieldsim.ts 에 있고 여기서는 읽기만 한다.
const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide })
seeThrough(solid)
/** 밤에 스스로 빛나는 식물과 버섯 */
const shine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide, emissive: '#3fae9c', emissiveIntensity: 0.55 })
const capShine = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, emissive: '#2f8f86', emissiveIntensity: 0.75 })
seeThrough(shine); seeThrough(capShine)
const std = (color: string, roughness = 0.9, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })

/** 땅의 잔무늬 (꼭짓점 색에 곱한다) */
function grain() {
  const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s
  const c = cv.getContext('2d')!, r = rng(5)
  c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, s, s)
  for (let i = 0; i < 2600; i++) {
    const k = r()
    c.fillStyle = k < 0.5 ? `rgba(255,255,255,${0.2 + r() * 0.4})` : `rgba(110,115,105,${0.12 + r() * 0.26})`
    c.beginPath(); c.ellipse(r() * s, r() * s, 1 + r() * 2.6, 0.8 + r() * 1.4, r() * 3.14, 0, 6.29); c.fill()
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}
/** 모양을 만들고, 맵을 떠날 때 치운다 */
function useGeo<T extends THREE.BufferGeometry | null>(make: () => T, key: unknown) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(make, [key])
  useEffect(() => () => g?.dispose(), [g])
  return g
}

function Ground({ f }: { f: FieldDef }) {
  const geo = useGeo(() => groundGeo(f), f), mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, map: grain(), roughness: f.kind === 'storm' || f.kind === 'stream' ? 0.78 : 0.95 }), [f])
  return <mesh geometry={geo} material={mat} receiveShadow />
}

/** 식물: 물리(swayAt)와 같은 값으로 기울인다 */
function Plants({ list }: { list: FieldThing[] }) {
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => list.forEach((pl, i) => {
    const g = refs.current[i]
    if (!g || !pl.sway) return
    const [ox, oz] = swayAt(pl, world.t), H = pl.h - g.position.y
    g.rotation.z = -ox / H; g.rotation.x = oz / H
  }))
  return <>{list.map((pl, i) => <group key={i} ref={(g) => void (refs.current[i] = g)} position={[pl.x, FIELDS_Y(pl), pl.z]}><PlantBody pl={pl} mat={pl.glow ? shine : plantMat} /></group>)}</>
}
let cur: FieldDef = FIELDS['sunflower.s01']
const FIELDS_Y = (p: { x: number; z: number }) => cur.ground(p.x - FX, p.z)

/** 움직이지 않는 단단한 것들은 하나로 합쳐 그린다. 가라앉는 돌만 따로 움직인다 */
function Solids({ f, list }: { f: FieldDef; list: FieldThing[] }) {
  const geo = useGeo(() => {
    const out: THREE.BufferGeometry[] = []
    for (const r of f.rocks ?? []) if (!r.sink) out.push(rockGeo(r).applyMatrix4(new THREE.Matrix4().setPosition(FX + r.x, f.ground(r.x, r.z), r.z)))
    for (const q of f.plates ?? []) { const g = plateGeo(q); if (g) out.push(g) }
    for (const q of f.pads ?? []) out.push(padMesh(q))
    if (f.decor === 'bike') out.push(bikeGeo())
    return out.length ? blend(out) : null
  }, f)
  const sinks = list.filter((t) => t.sink), sg = useMemo(() => sinks.map((t) => rockGeo(f.rocks![t.rock!])), [f]) // eslint-disable-line react-hooks/exhaustive-deps
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useEffect(() => () => sg.forEach((g) => g.dispose()), [sg])
  useFrame(() => sinks.forEach((t, i) => { const m = refs.current[i]; if (m) { const d = t.h0 - t.h; m.position.y = f.ground(t.x - FX, t.z) - d; m.rotation.z = Math.sin(world.t * 9) * 0.02 * Math.min(1, d) } }))
  const caps = useMemo(() => capGeos(f), [f])
  useEffect(() => () => { caps.plain?.dispose(); caps.glow?.dispose() }, [caps])
  return (
    <>
      {geo && <mesh geometry={geo} material={solid} castShadow receiveShadow />}
      {sinks.map((t, i) => <mesh key={i} ref={(m) => void (refs.current[i] = m)} geometry={sg[i]} material={solid} position={[t.x, f.ground(t.x - FX, t.z), t.z]} castShadow receiveShadow />)}
      {caps.plain && <mesh geometry={caps.plain} material={solid} castShadow receiveShadow />}
      {caps.glow && <mesh geometry={caps.glow} material={capShine} castShadow receiveShadow />}
    </>
  )
}

/** 풀숲(숨는 곳)과 맵 가장자리의 키 큰 풀 */
function Blades({ f }: { f: FieldDef }) {
  const list = useMemo(() => {
    const r = rng(37), out: [number, number, number, number, number][] = []
    for (const [x, z, R] of f.cover ?? []) for (let i = 0; i < R * R * 22; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R; out.push([x + Math.cos(a) * d, z + Math.sin(a) * d, 1.9 + r() * 1.7, r(), 0.6 + r() * 0.4]) }
    // 가장자리
    const dry = (x: number, z: number) => !waterless(f, x, z) && !(f.lanes ?? []).some((l) => x > l.tracks[0] - 9 && x < l.tracks[l.tracks.length - 1] + 9)
    for (let i = 0; i < 1500; i++) { const s = r() < 0.5 ? -1 : 1, x = -10 + r() * (f.len + 20), z = s * (f.wid + 0.5 + r() * 12); if (dry(x, z) && !(f.kind === 'city' && Math.abs(z) < 26)) out.push([x, z, 2.4 + r() * 3, r(), 0.4 + r() * 0.5]) }
    for (let i = 0; i < 300; i++) { const x = r() < 0.5 ? -2 - r() * 10 : f.len + 2 + r() * 10, z = (r() * 2 - 1) * f.wid; if (f.kind !== 'city') out.push([x, z, 2.2 + r() * 2.6, r(), 0.4 + r() * 0.5]) }
    return out
  }, [f])
  const ref = useRef<THREE.InstancedMesh>(null!), geo = useGeo(() => bladeGeo(0.4, 0.1), f)
  useEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    list.forEach(([x, z, h, lean, dark], i) => {
      o.position.set(FX + x, f.ground(x, z) - 0.05, z); o.rotation.set(0, lean * 6.28, (((lean * 7) % 1) - 0.5) * 0.3); const w = 0.9 + h * 0.45; o.scale.set(w, h * 1.15, w); o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix); ref.current.setColorAt(i, c.setHSL((f.kind === 'night' ? 0.36 : 0.25) + 0.06 * lean, f.kind === 'night' ? 0.45 : 0.6, (f.kind === 'night' ? 0.4 : 0.5) - 0.15 * dark))
    })
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [f, list])
  return <instancedMesh ref={ref} args={[geo, bladeMat, list.length]} frustumCulled={false} castShadow receiveShadow />
}
const bladeMat = windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), true)
const waterless = (f: FieldDef, x: number, z: number) => !!f.water?.some((w) => w.wet(x, z))

/** 토끼풀, 들꽃, 작은 버섯, 떨어진 잎 */
function Meadow({ f }: { f: FieldDef }) {
  const g = useMemo(meadowGeo, [])
  useEffect(() => () => Object.values(g).forEach((x) => x.dispose()), [g])
  const place = useMemo(() => {
    const free = (r: () => number, o: THREE.Object3D, lift = 0) => {
      let x = 0, z = 0, n = 0, ok = false
      while (!ok && n++ < 30) { x = -4 + r() * (f.len + 8); z = (r() * 2 - 1) * (f.wid + 4); ok = !waterless(f, x, z) && !(f.paint?.(x, z) ?? []).some(([p, w]) => p !== 'moss' && w > (f.kind === 'city' && p === 'soil' ? 1.1 : 0.4)) && Math.abs(f.ground(x + 0.3, z) - f.ground(x - 0.3, z)) < 0.5 && !(f.rocks ?? []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.3) }
      o.position.set(FX + x, ok ? f.ground(x, z) + lift : -99, z); o.rotation.y = r() * 6.283
    }
    const T = ['#ffffff', '#fff1a8', '#ffd0e0', '#d9c8ff'], F = ['#e9a13b', '#d9682e', '#f2c94c', '#b8632a']
    return {
      clover: (r: () => number, o: THREE.Object3D, c: THREE.Color) => { free(r, o); o.scale.setScalar(0.7 + r() * 0.8); c.setHSL(f.kind === 'night' ? 0.42 : 0.3 + r() * 0.05, 0.5, f.kind === 'night' ? 0.3 : 0.4 + r() * 0.12) },
      daisy: (r: () => number, o: THREE.Object3D, c: THREE.Color) => { free(r, o); o.scale.setScalar(0.7 + r() * 0.7); c.set(T[Math.floor(r() * 4)]) },
      shroom: (r: () => number, o: THREE.Object3D) => { free(r, o); o.scale.setScalar(0.6 + r() * 1.1) },
      fallen: (r: () => number, o: THREE.Object3D, c: THREE.Color) => { free(r, o, 0.05); o.rotation.x = (r() - 0.5) * 0.3; o.scale.setScalar(0.7 + r() * 0.8); c.set(F[Math.floor(r() * 4)]) },
    }
  }, [f])
  const k = f.kind === 'city' ? 0.35 : 1
  return (
    <>
      <Scatter geo={g.clover} n={Math.round(700 * k)} seed={41} place={place.clover} />
      <Scatter geo={g.daisy} n={Math.round((f.kind === 'night' ? 60 : f.kind === 'sun' ? 420 : 200) * k)} seed={43} place={place.daisy} />
      <Scatter shadow geo={g.shroom} n={f.kind === 'night' || f.kind === 'storm' ? 34 : 6} seed={47} place={place.shroom} />
      <Scatter geo={g.fallen} n={Math.round(90 * k)} seed={53} place={place.fallen} />
    </>
  )
}

/** 먼 둘레: 산울타리와 나무. 도시에서는 건물. 찻길과 물길이 지나는 자리는 비워 둔다 */
function Backdrop({ f }: { f: FieldDef }) {
  const bush = useRef<THREE.InstancedMesh>(null!), back = useRef<THREE.InstancedMesh>(null!), N = 300, W = 2 * Math.ceil((f.len + 70) / 6)
  const open = (x: number) => (f.lanes ?? []).some((l) => x > l.tracks[0] - 12 && x < l.tracks[l.tracks.length - 1] + 12) || (f.water ?? []).some((w) => Math.abs(w.box[2]) > 40 && x > w.box[0] - 5 && x < w.box[1] + 5)
  useEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(71)
    for (let i = 0; i < N; i++) {
      const side = i % 4, s = 6 + r() * 5
      let x = 0, z = 0, n = 0
      if (side < 2) { do x = -24 + r() * (f.len + 48); while (open(x) && n++ < 12); z = (side ? 1 : -1) * (f.wid + 13 + r() * 14) }
      else { x = side === 2 ? -19 - r() * 8 : f.len + 19 + r() * 8; z = (r() * 2 - 1) * (f.wid + 24) }
      const far = side < 2 && open(x)
      o.position.set(FX + x, far ? -99 : 4 + r() * (f.kind === 'city' ? 9 : 22), z); o.scale.set(s, s * 0.85, s); o.rotation.y = r() * 6; o.updateMatrix(); bush.current.setMatrixAt(i, o.matrix)
      bush.current.setColorAt(i, c.setHSL((f.kind === 'night' ? 0.4 : 0.29) + r() * 0.05, 0.42, (f.kind === 'night' ? 0.2 : 0.27) + r() * 0.1))
    }
    // 수풀 사이로 빈 하늘이 보이지 않게 그 뒤를 어두운 초록으로 막는다
    for (let i = 0; i < W; i++) { const x = -35 + Math.floor(i / 2) * 6; o.position.set(FX + x, open(x) ? -99 : 5, (i % 2 ? 1 : -1) * (f.wid + 25)); o.scale.set(6.2, 22, 2); o.rotation.y = 0; o.updateMatrix(); back.current.setMatrixAt(i, o.matrix) }
    back.current.instanceMatrix.needsUpdate = true
    bush.current.instanceMatrix.needsUpdate = true; bush.current.instanceColor!.needsUpdate = true
  })
  const trees = useMemo(() => {
    const out: [number, number, number, boolean][] = (f.trunks ?? []).map(([x, z, r]) => [x, z, r, true])
    if (f.kind !== 'city') for (const [x, z, r] of [[6, -52, 4], [f.len * 0.42, -60, 5], [f.len - 8, -50, 4], [16, 54, 4.6], [f.len * 0.6, 62, 5], [f.len + 2, 50, 4]] as const) if (!open(x)) out.push([x, z, r, false])
    return out
  }, [f]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <instancedMesh ref={bush} args={[undefined, undefined, N]} frustumCulled={false}><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial roughness={1} /></instancedMesh>
      <instancedMesh ref={back} args={[undefined, undefined, W]} frustumCulled={false}><boxGeometry /><meshStandardMaterial color={f.kind === 'night' ? '#1d3b2c' : '#356b34'} roughness={1} /></instancedMesh>
      {[-27, f.len + 27].map((x) => <mesh key={x} position={[FX + x, 5, 0]}><boxGeometry args={[2, 22, f.wid * 2 + 52]} /><meshStandardMaterial color={f.kind === 'night' ? '#1d3b2c' : '#356b34'} roughness={1} /></mesh>)}
      {trees.map(([x, z, r, near], i) => (
        <group key={i} position={[FX + x, f.ground(x, z), z]}>
          <mesh position={[0, 30, 0]} castShadow={near}><cylinderGeometry args={[r * 0.72, r * 1.15, 62, 16]} /><meshStandardMaterial color={f.kind === 'night' ? '#4f3a2b' : '#7a5a3c'} roughness={1} /></mesh>
          {[[0, 62, 0, 15], [10, 54, 5, 11], [-9, 56, -6, 12], [3, 52, -11, 10]].map(([a, b, c, s], k) => <mesh key={k} position={[a, b, c]} scale={[s, s * 0.8, s]}><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial color={f.kind === 'night' ? '#2c5a40' : k % 2 ? '#4c9440' : '#3f8338'} roughness={1} /></mesh>)}
        </group>
      ))}
    </>
  )
}

/** 도시의 둘레: 건물과 창, 벽돌담, 카페 앞, 건널목 */
function winTex() {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256
  const c = cv.getContext('2d')!
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 256)
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) { c.fillStyle = (x + y) % 3 ? '#a9c6d8' : '#c8dde8'; c.beginPath(); c.roundRect(12 + x * 38, 14 + y * 49, 26, 32, 5); c.fill() }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace
  return t
}
function Town({ f }: { f: FieldDef }) {
  const tex = useMemo(winTex, []), cx = FX + f.len / 2
  const homes = useMemo(() => {
    const r = rng(17), out: { x: number; z: number; w: number; h: number; c: string }[] = [], C = ['#e8cfae', '#d9b7a3', '#c9d3cf', '#e6dcc4', '#cbb9d0', '#bfd0dc']
    const lane = (x: number, w: number) => (f.lanes ?? []).some((l) => x + w / 2 > l.tracks[0] - 10 && x - w / 2 < l.tracks[l.tracks.length - 1] + 10)
    for (const s of [-1, 1]) for (let x = -34; x < f.len + 36; x += 27) { const w = 25; if (!lane(x, w)) out.push({ x, z: s * (72 + r() * 6), w, h: 58 + r() * 52, c: C[Math.floor(r() * 6)] }) }
    for (const s of [-1, 1]) for (let z = -54; z <= 54; z += 27) out.push({ x: s < 0 ? -52 : f.len + 52, z, w: 25, h: 62 + r() * 46, c: C[Math.floor(r() * 6)] })
    return out
  }, [f])
  const wall = useGeo(() => {
    if (f.decor !== 'wall') return null
    const out: THREE.BufferGeometry[] = []
    for (let k = 0; k < 10; k++) out.push(at(rbox(f.len + 70, 2.1, 1.4, 0.3, 2), cx, 3 + k * 2.3, -28.6 - (k % 2) * 0.08))
    return merge(out)
  }, f)
  return (
    <>
      {homes.map((b, i) => <group key={i} position={[FX + b.x, b.h / 2, b.z]}><mesh><boxGeometry args={[b.w, b.h, 20]} /><meshStandardMaterial color={b.c} map={tex} roughness={0.9} /></mesh><mesh position={[0, b.h / 2 + 1, 0]}><boxGeometry args={[b.w + 2, 2, 22]} /><meshStandardMaterial color="#8e8a86" roughness={0.9} /></mesh></group>)}
      {wall && <><mesh geometry={wall} receiveShadow castShadow><meshStandardMaterial color="#c47b5e" roughness={0.9} /></mesh><mesh position={[cx, 1, -28.4]} material={STONE} receiveShadow><boxGeometry args={[f.len + 70, 3, 2.4]} /></mesh><mesh position={[cx, 26.4, -28.6]} material={STONE} castShadow><boxGeometry args={[f.len + 70, 1.6, 3]} /></mesh></>}
      {f.decor === 'cafe' && (
        <group position={[FX + 50, 0, -31]}>
          <mesh position={[0, 30, -3]} material={CREAM} receiveShadow><boxGeometry args={[86, 62, 6]} /></mesh>
          {[-26, 2].map((x) => <group key={x} position={[x, 20, 0.2]}><mesh material={TEAL}><boxGeometry args={[24, 26, 1]} /></mesh><mesh position={[0, 0, 0.4]} material={GLASS}><boxGeometry args={[21.4, 23.4, 0.8]} /></mesh><mesh position={[0, 0, 0.9]} material={TEAL}><boxGeometry args={[0.8, 23.4, 0.5]} /></mesh></group>)}
          <mesh position={[28, 17, 0.3]} material={TEAL}><boxGeometry args={[15, 34, 1.2]} /></mesh><mesh position={[28, 21, 0.8]} material={GLASS}><boxGeometry args={[10, 20, 0.8]} /></mesh><mesh position={[33, 15, 1.6]} material={BRASS}><sphereGeometry args={[0.9, 16, 12]} /></mesh>
          {/* 차양: 줄무늬 천 */}
          {Array.from({ length: 15 }, (_, i) => <mesh key={i} position={[-42 + i * 6, 37, 5]} rotation={[0.42, 0, 0]} material={i % 2 ? CREAM : CORAL} castShadow><boxGeometry args={[6, 0.6, 13]} /></mesh>)}
        </group>
      )}
    </>
  )
}
const STONE = std('#b9b3a8'), CREAM = std('#f5ead2'), TEAL = std('#3f8f86', 0.6), GLASS = std('#a5cfe0', 0.15, 0.2), BRASS = std('#e0b64a', 0.3, 0.6), CORAL = std('#f0786a', 0.8)

/** 물: 흐르는 무늬가 쪽마다 다르다. 폭포가 있으면 물줄기가 떨어진다 */
function flowTex() {
  const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s
  const c = cv.getContext('2d')!, r = rng(11)
  c.clearRect(0, 0, s, s); c.lineCap = 'round'
  for (let i = 0; i < 46; i++) {
    const x = r() * s, y = r() * s, l = 22 + r() * 60
    c.strokeStyle = `rgba(255,255,255,${0.1 + r() * 0.3})`; c.lineWidth = 1.5 + r() * 3
    for (const [a, b] of [[0, 0], [s, 0], [-s, 0], [0, s], [0, -s]]) { c.beginPath(); c.moveTo(x + a, y + b); c.quadraticCurveTo(x + a + (r() - 0.5) * 3, y + b + l / 2, x + a, y + b + l); c.stroke() }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
function Water({ f }: { f: FieldDef }) {
  const list = f.water!, R = reachZ(f)
  const tex = useMemo(() => list.map((w) => { const t = flowTex(), [a, b, c, d] = w.box, far = Math.abs(c) > 40, along = !!w.flow && Math.abs(w.flow[0]) > Math.abs(w.flow[1]); t.center.set(0.5, 0.5); t.rotation = along ? Math.PI / 2 : 0; t.repeat.set((along ? (far ? R * 2 : d - c) : b - a) / 14, (along ? b - a : far ? R * 2 : d - c) / 20); return t }), [list, R])
  const fall = useMemo(() => { const t = flowTex(); t.repeat.set(1.4, 1); return t }, [])
  // 폭포: 벼랑 겉을 따라 흘러내리는 물 (벼랑 속으로 들어가지 않게 높이마다 땅의 끝을 찾는다)
  const curtain = useGeo(() => {
    if (list.length < 2) return null
    const [hi, lo] = list, N = 14, pos: number[] = [], uv: number[] = [], idx: number[] = []
    let x = hi.box[1] - 1.5
    for (let i = 0; i <= N; i++) {
      const k = i / N, y = hi.y + 0.05 + (lo.y - hi.y) * k
      if (i) while (x < lo.box[0] + 12 && [-4, -2, 0, 2, 4].some((z) => f.ground(x, z) > y - 0.25)) x += 0.05
      for (const s of [-1, -0.5, 0, 0.5, 1]) { pos.push(x + 0.25 + 0.5 * Math.sin(k * 1.57), y, s * (4.5 + 0.5 * k)); uv.push((s + 1) / 2, 1 - k) }
      if (i) for (let q = 0; q < 4; q++) { const a = (i - 1) * 5 + q; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.x = x + 0.75
    return g
  }, f), foam = useRef<(THREE.Sprite | null)[]>([])
  useFrame((_, dt) => {
    list.forEach((w, i) => { const v = w.flow ? Math.max(Math.abs(w.flow[0]), Math.abs(w.flow[1])) : 0.12; tex[i].offset.y = (tex[i].offset.y + (dt * v) / 20) % 1 })
    fall.offset.y = (fall.offset.y + dt * 0.95) % 1
    if (curtain) foam.current.forEach((q, i) => { if (!q) return; const u = (world.t * 0.7 + i * 0.37) % 1; q.position.set(FX + curtain.userData.x + u * 1.2, list[1].y + 0.25 + Math.sin(u * 3.14) * 0.9, ((i + 0.5) / 16 - 0.5) * 10); q.scale.setScalar(1.6 + u * 1.6); q.material.opacity = 0.75 * (1 - u) })
  })
  const color = f.kind === 'storm' ? '#7d98a0' : '#62b4e0'
  return (
    <>
      {list.map((w, i) => {
        const [a, b, c, d] = w.box, far = Math.abs(c) > 40, sz = far ? R * 2 : d - c
        return (
          <group key={i} position={[FX + (a + b) / 2, w.y - 0.03, far ? 0 : (c + d) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
            <mesh receiveShadow renderOrder={1}><planeGeometry args={[b - a, sz]} /><meshStandardMaterial color={color} roughness={0.06} metalness={0.25} transparent opacity={f.kind === 'storm' ? 0.86 : 0.74} depthWrite={false} /></mesh>
            <mesh position={[0, 0, 0.02]} renderOrder={2}><planeGeometry args={[b - a, sz]} /><meshBasicMaterial map={tex[i]} transparent opacity={w.flow ? 0.75 : 0.28} depthWrite={false} /></mesh>
          </group>
        )
      })}
      {curtain && (
        <>
          {[0, 1, 2].map((i) => <mesh key={i} geometry={curtain} position={[FX + i * 0.14, 0, 0]} scale={[1, 1, 1 - i * 0.1]} renderOrder={3 + i}><meshStandardMaterial map={i ? fall : null} color={i ? '#ffffff' : '#a5dcf2'} transparent opacity={i ? 0.95 : 0.8} depthWrite={false} side={THREE.DoubleSide} roughness={0.25} /></mesh>)}
          {Array.from({ length: 16 }, (_, i) => <sprite key={i} ref={(q) => void (foam.current[i] = q)} renderOrder={6}><spriteMaterial map={softDot()} color="#ffffff" transparent depthWrite={false} /></sprite>)}
        </>
      )}
    </>
  )
}

/** 밤의 빛: 빛나는 버섯의 빛무리, 떼 지어 깜박이는 반딧불이, 옮겨 다니는 진짜 빛 하나 */
function NightLights({ f }: { f: FieldDef }) {
  const map = useMemo(() => glowTex(), []), light = useRef<THREE.PointLight>(null!), halos = useRef<(THREE.Sprite | null)[]>([])
  const L = useMemo(() => [...(f.lamps ?? []).map(([x, z, s], i) => [FX + x, f.ground(x, z) + s * 0.9, z, s * 4, i % 2] as const), ...(f.caps ?? []).filter((c) => c.glow).map((c, i) => [FX + c.x, f.ground(c.x, c.z) + c.h + 0.2, c.z, c.r * 3.4, i % 2] as const), ...(f.plants ?? []).filter((p) => p.glow).map((p, i) => [FX + p.x, f.ground(p.x, p.z) + p.t, p.z, 3, i % 2] as const)], [f])
  const flies = useMemo(() => {
    const r = rng(23), home: number[][] = []
    for (const [x, z] of f.swarm ?? []) for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 4, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; home.push([FX + px, f.ground(px, pz) + 0.6 + r() * 3.6, pz, r() * 6.28, 0.5 + r(), r() * 6.28, 0.5 + r() * 0.7]) }
    for (let i = 0; i < 60; i++) { const px = r() * f.len, pz = (r() * 2 - 1) * f.wid; home.push([FX + px, f.ground(px, pz) + 0.6 + r() * 7, pz, r() * 6.28, 0.5 + r() * 1.2, r() * 6.28, 0.3 + r() * 0.5]) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(home.length * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(home.length * 3), 3))
    return { g, home }
  }, [f])
  useEffect(() => () => flies.g.dispose(), [flies])
  useFrame(({ clock, camera }) => {
    const t = clock.elapsedTime, pos = flies.g.getAttribute('position') as THREE.BufferAttribute, col = flies.g.getAttribute('color') as THREE.BufferAttribute
    flies.home.forEach(([x, y, z, ph, sp, bp, bs], i) => {
      pos.setXYZ(i, x + Math.sin(t * 0.5 * sp + ph) * 1.1, y + Math.sin(t * 0.6 * sp + ph * 1.7) * 0.6, z + Math.cos(t * 0.45 * sp + ph) * 1.1)
      const b = Math.max(0, Math.sin(t * bs * 2 + bp)) ** 3; col.setXYZ(i, 0.75 * b, b, 0.35 * b)
    })
    pos.needsUpdate = col.needsUpdate = true
    let best = 0, bd = Infinity
    L.forEach((l, i) => { const d = (l[0] - camera.position.x) ** 2 + (l[1] - camera.position.y) ** 2 + (l[2] - camera.position.z) ** 2; if (d < bd) { bd = d; best = i } const h = halos.current[i]; if (h) h.scale.setScalar(l[3] * (0.95 + 0.1 * Math.sin(t * 1.3 + i * 1.9))) })
    if (L.length) { light.current.position.set(L[best][0], L[best][1] + 0.6, L[best][2]); light.current.color.set(GLOW[L[best][4]]); light.current.intensity = 14 }
  })
  return (
    <>
      <points geometry={flies.g} frustumCulled={false}><pointsMaterial size={0.6} sizeAttenuation vertexColors transparent map={map} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></points>
      {L.map(([x, y, z, s, c], i) => <sprite key={i} ref={(o) => void (halos.current[i] = o)} position={[x, y, z]} scale={s}><spriteMaterial map={map} color={GLOW[c]} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></sprite>)}
      <pointLight ref={light} distance={13} decay={1.5} intensity={0} />
    </>
  )
}
const GLOW = ['#9dffb0', '#7fe9ff']

function Stage({ id }: { id: string }) {
  const f = FIELDS[id], T = FIELD_THINGS[id]
  cur = f
  const plants = useMemo(() => T.filter((t) => t.kind !== 'post'), [T]), posts = useMemo(() => T.filter((t) => t.kind === 'post'), [T])
  return (
    <>
      <Ground f={f} />
      <Plants list={plants} />
      <Solids f={f} list={posts} />
      <Blades f={f} />
      <Meadow f={f} />
      <Backdrop f={f} />
      {f.kind === 'city' && <Town f={f} />}
      {f.water && <Water f={f} />}
      {f.kind === 'night' && <NightLights f={f} />}
      <Life f={f} />
    </>
  )
}
/** 지금 하는 모험이 작은 맵이면 그 맵을 그린다 */
export function Field() {
  const adv = useGame((s) => s.adv), id = adv >= 0 ? ADVENTURES[adv].field : undefined
  return id ? <Stage key={id} id={id} /> : null
}

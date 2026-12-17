import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FX, height } from '../game/level'
import { gustAt, type Field } from '../game/fields'
import { fw } from '../game/fieldsim'
import { player as P, world } from '../game/world'
import { seeThrough } from '../../shared/fx'
import { ball, beeGeo, frogGeo, lampGeo, webTex } from './Garden'
import { at, dye, leafGeo, merge, rng, rod } from './shape'
import { raftGeo } from './fieldgeo'
import { Guests, Signal, Sleeper, Traffic } from './FieldTown'

// 작은 맵의 움직이는 것들 (fieldsim.ts 의 fw 를 읽기만 한다). 도시와 밤의 큰 것들은 FieldTown.tsx
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })
const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })
seeThrough(body)
const UP = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), u3 = new THREE.Vector3(), o = new THREE.Object3D(), col = new THREE.Color()
const YELLOW = '#ffd43b', MAD = new THREE.Color('#ff5a3c')
type G = THREE.Group | null

function Rafts({ f }: { f: Field }) {
  const g = useRef<G[]>([]), geo = useMemo(() => f.rafts!.map((r) => raftGeo(r.k, r.r)), [f])
  useEffect(() => () => geo.forEach((x) => x.dispose()), [geo])
  useFrame(({ clock }) => fw.rafts.forEach((r, i) => {
    const m = g.current[i], t = clock.elapsedTime
    if (!m) return
    const ride = P.grounded && P.on === -20 - i, k = f.rafts![i].k
    m.position.set(r.x, r.y + (ride ? 0 : Math.sin(t * 2 + i) * 0.03), r.z)
    // 배는 가는 쪽을 보고, 폭포에서는 앞이 숙여진다
    if (k === 'leaf' && Math.hypot(r.dx, r.dz) > 1e-4) { const a = Math.atan2(r.dx, r.dz) - m.rotation.y; m.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * 0.06 }
    else if (k === 'lily') m.rotation.y = Math.sin(t * 0.2 + i) * 0.4
    m.rotation.x = Math.sin(t * 1.3 + i) * 0.03 + (r.dy < -0.01 ? Math.min(0.9, -r.dy * 8) : 0); m.rotation.z = Math.sin(t * 1.7 + i) * 0.03
  }))
  return <>{geo.map((x, i) => <group key={i} ref={(m) => void (g.current[i] = m)} rotation={[0, 0, 0, 'YXZ']}><mesh geometry={x} material={paint} castShadow receiveShadow /></group>)}</>
}

/** 바람: 불기 전에는 잎 몇 장이 뒹굴고, 불면 잎이 줄지어 날아간다. 상승기류에서는 잎이 빙글빙글 오른다 */
const LEAVES = 70, SPIN = 22
function Winds({ f }: { f: Field }) {
  const m = useRef<THREE.InstancedMesh>(null), s = useRef<THREE.InstancedMesh>(null), rings = useRef<(THREE.Mesh | null)[]>([])
  const geo = useMemo(() => dye(leafGeo(0.75, 0.24, 0.12, 0.2), '#ffffff', at(0, 0, -0.35)), [])
  const bits = useMemo(() => { const r = rng(9); return Array.from({ length: LEAVES }, () => ({ x: (r() * 2 - 1) * 15, y: 0.3 + r() * r() * 6, z: (r() * 2 - 1) * 15, k: r() })) }, [])
  const lifts = f.lifts ?? []
  useEffect(() => {
    for (let i = 0; i < LEAVES; i++) m.current?.setColorAt(i, col.set(['#a9d65f', '#e9b13b', '#7fbf4a', '#f2d27a'][i % 4]))
    for (let i = 0; i < SPIN * lifts.length; i++) s.current?.setColorAt(i, col.set(['#d8f0a0', '#fff1a8', '#a9d65f'][i % 3]))
  }, [f, lifts.length])
  useFrame((_, dt) => {
    const t = world.t, x = P.x - FX
    let ax = 0, az = 0, k = 0, pre = 0
    for (const g of f.gusts ?? []) if (x > g.x0 - 6 && x < g.x1 + 6) { const w = gustAt(g, t); ax = g.ax; az = g.az; k = Math.max(k, w.k); pre = Math.max(pre, w.pre) }
    const n = Math.hypot(ax, az) || 1, v0 = (k * 15 + pre * 3.5) * Math.min(0.05, dt), show = Math.max(k, pre * 0.45)
    if (m.current) {
      m.current.visible = show > 0.02
      if (show > 0.02) bits.forEach((b, i) => {
        b.x += (ax / n) * v0 * (0.7 + b.k * 0.6); b.z += (az / n) * v0 * (0.7 + b.k * 0.6)
        for (const q of ['x', 'z'] as const) { if (b[q] > 15) b[q] -= 30; if (b[q] < -15) b[q] += 30 }
        const wx = P.x + b.x, wz = P.z + b.z
        o.position.set(wx, height(wx, wz) + b.y * (0.35 + 0.65 * k) + Math.sin(t * 4 + i) * 0.25, wz)
        o.rotation.set(t * 3 * (0.5 + b.k) + i, i * 1.7, t * 4 * b.k + i); o.scale.setScalar(i / LEAVES < show ? 0.7 + b.k * 0.6 : 0)
        o.updateMatrix(); m.current!.setMatrixAt(i, o.matrix)
      })
      m.current.instanceMatrix.needsUpdate = true
    }
    if (!s.current) return
    lifts.forEach((l, j) => {
      const gy = height(FX + l.x, l.z)
      for (let i = 0; i < SPIN; i++) {
        const u = (t * 0.16 + i / SPIN) % 1, a = u * 11 + i * 2.1, r = l.r * (0.55 + 0.4 * Math.sin(i * 3.3)) * (0.6 + 0.5 * u)
        o.position.set(FX + l.x + Math.cos(a) * r, gy + 0.3 + u * l.top, l.z + Math.sin(a) * r); o.rotation.set(a, a * 1.3, i); o.scale.setScalar(0.9 * Math.sin(u * Math.PI)); o.updateMatrix(); s.current!.setMatrixAt(j * SPIN + i, o.matrix)
      }
      for (let i = 0; i < 3; i++) { const q = rings.current[j * 3 + i]; if (q) { const u = (t * 0.28 + i / 3) % 1; q.position.y = gy + 0.3 + u * l.top; q.scale.setScalar(l.r * (0.8 + 0.25 * u)); (q.material as THREE.MeshBasicMaterial).opacity = 0.3 * Math.sin(u * Math.PI) } }
    })
    s.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      {!!f.gusts && <instancedMesh ref={m} args={[geo, paint, LEAVES]} frustumCulled={false} />}
      {!!lifts.length && <instancedMesh ref={s} args={[geo, paint, SPIN * lifts.length]} frustumCulled={false} />}
      {lifts.flatMap((l, j) => [0, 1, 2].map((i) => <mesh key={`${j}-${i}`} ref={(q) => void (rings.current[j * 3 + i] = q)} position={[FX + l.x, 0, l.z]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1, 0.035, 6, 44]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.2} depthWrite={false} /></mesh>))}
    </>
  )
}

/** 벌 떼: 제 꽃 둘레를 돌다가, 화가 나면 사마귀 쪽으로 몰려온다. 바닥의 꽃가루 점은 벌이 신경 쓰는 둘레다 */
const SWARM = 9, DOTS = 46
function Bees({ f }: { f: Field }) {
  const m = useRef<THREE.InstancedMesh>(null!), w = useRef<THREE.InstancedMesh>(null!), d = useRef<THREE.InstancedMesh>(null!)
  const bee = useMemo(beeGeo, []), wing = useMemo(() => merge([1, -1].map((s) => dye(new THREE.CircleGeometry(0.12, 12), '#ffffff', at(0.13 * s, 0.09, -0.03, -Math.PI / 2, 0, 0.5 * s, 1, 0.5, 1)))), [])
  const N = f.bees!.length
  const tops = useMemo(() => f.bees!.map(([x, z, r]) => { const near = (f.plants ?? []).filter((p) => p.k === 'flower' && Math.hypot(p.x - x, p.z - z) < r).map((p) => new THREE.Vector3(FX + p.x, f.ground(p.x, p.z) + p.t, p.z)); return near.length ? near : [new THREE.Vector3(FX + x, f.ground(x, z) + 4, z)] }), [f])
  const pos = useMemo(() => Array.from({ length: N * SWARM }, (_, i) => { const t = tops[Math.floor(i / SWARM)]; return t[i % t.length].clone() }), [N, tops])
  useEffect(() => {
    f.bees!.forEach(([x, z, r], j) => { for (let i = 0; i < DOTS; i++) { const a = (i / DOTS) * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; o.position.set(FX + px, f.ground(px, pz) + 0.14, pz); o.rotation.set(0, 0, 0); o.scale.setScalar(i % 2 ? 0.1 : 0.15); o.updateMatrix(); d.current.setMatrixAt(j * DOTS + i, o.matrix) } })
    d.current.instanceMatrix.needsUpdate = true
  }, [f])
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    fw.bees.forEach((b, j) => {
      const mad = Math.min(1, b.anger * 1.4)
      for (let i = 0; i < SWARM; i++) {
        const n = j * SWARM + i, p = pos[n], h = tops[j][(i + Math.floor(t * 0.12 + i * 0.37)) % tops[j].length], a = t * (1.1 + (i % 4) * 0.25) + i * 2.4, r = 0.9 + (i % 3) * 0.5
        v.set(h.x + Math.cos(a) * r, h.y + 0.5 + Math.sin(t * 1.7 + i) * 0.4, h.z + Math.sin(a) * r)
        if (mad > 0.1 && i < 6) v.lerp(u3.set(P.x + Math.cos(a * 2) * 1.5, P.y + 1 + Math.sin(a * 3) * 0.5, P.z + Math.sin(a * 2) * 1.5), mad)
        const dx = v.x - p.x, dz = v.z - p.z
        p.lerp(v, Math.min(1, dt * (2 + mad * 5)))
        o.position.copy(p); o.rotation.set(0, Math.atan2(dx, dz), 0); o.scale.setScalar(1.9); o.updateMatrix(); m.current.setMatrixAt(n, o.matrix)
        o.scale.set(1.9, 1.9 * (0.6 + 0.4 * Math.sin(t * 70 + i)), 1.9); o.updateMatrix(); w.current.setMatrixAt(n, o.matrix)
      }
      col.set('#ffd257').lerp(MAD, mad)
      for (let i = 0; i < DOTS; i++) d.current.setColorAt(j * DOTS + i, col)
    })
    m.current.instanceMatrix.needsUpdate = w.current.instanceMatrix.needsUpdate = true
    if (d.current.instanceColor) d.current.instanceColor.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={m} args={[bee, body, N * SWARM]} frustumCulled={false} castShadow />
      <instancedMesh ref={w} args={[wing, undefined, N * SWARM]} frustumCulled={false}><meshBasicMaterial color="#eef9ff" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} /></instancedMesh>
      <instancedMesh ref={d} args={[undefined, undefined, N * DOTS]} frustumCulled={false}><sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial transparent opacity={0.85} /></instancedMesh>
    </>
  )
}

/** 물고기: 물속의 그림자가 다가와 물결을 일으키고, 조금 뒤 뛰어오른다 */
function Fish({ f }: { f: Field }) {
  const sh = useRef<G[]>([]), fi = useRef<G[]>([]), rip = useRef<(THREE.Mesh | null)[]>([]), y = f.water![0].y
  const geo = useMemo(() => merge([
    dye(ball(1, 18), '#f0913a', at(0, 0, 0, 0, 0, 0, 0.34, 0.5, 1.05)), dye(ball(1, 14), '#fff0d8', at(0, -0.14, 0.1, 0, 0, 0, 0.28, 0.38, 0.85)),
    dye(leafGeo(0.8, 0.42, 0.1, 0.2), '#f7b25a', at(0, 0, -0.85, 0, Math.PI, Math.PI / 2)), dye(leafGeo(0.6, 0.25, 0.1), '#f7b25a', at(0, 0.4, 0.1, -0.9, Math.PI, Math.PI / 2)),
    ...[1, -1].flatMap((s) => [dye(ball(0.1, 10), '#ffffff', at(0.25 * s, 0.12, 0.62)), dye(ball(0.065, 8), '#1c1c1c', at(0.31 * s, 0.13, 0.65)), dye(leafGeo(0.5, 0.18, -0.2), '#f7b25a', at(0.28 * s, -0.1, 0.2, 0, 2 * s, 0))]),
  ]), [])
  useFrame(() => fw.fish.forEach((q, i) => {
    const s = sh.current[i], m = fi.current[i], r = rip.current[i]
    if (!s || !m || !r) return
    const tx = q.raft >= 0 ? fw.rafts[q.raft].x + q.ox : q.ox, tz = q.raft >= 0 ? fw.rafts[q.raft].z + q.oz : q.oz
    s.visible = q.mode !== 'leap'; s.position.set(q.x, y + 0.03, q.z); s.rotation.y = q.facing + Math.sin(world.t * 7 + i) * 0.12
    r.visible = q.mode === 'aim'; r.position.set(tx, y + 0.34, tz); r.scale.setScalar(0.4 + q.t * 1.1)
    m.visible = q.mode === 'leap'
    if (m.visible) { const k = q.t / 0.7; m.position.set(tx, y - 0.6 + Math.sin(k * Math.PI) * 2.8, tz + 1 - k * 2); m.rotation.set(-1.2 + k * 2.4, Math.PI, 0) }
  }))
  return <>{f.fish!.map((_, i) => (
    <group key={i}>
      <group ref={(g) => void (sh.current[i] = g)}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} scale={[0.6, 1.7, 1]} renderOrder={2}><circleGeometry args={[1, 28]} /><meshBasicMaterial color="#17394d" transparent opacity={0.5} depthWrite={false} /></mesh>
        <mesh position={[0, 0, -2]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.8, 0.5, 1]} renderOrder={2}><circleGeometry args={[0.9, 20]} /><meshBasicMaterial color="#17394d" transparent opacity={0.42} depthWrite={false} /></mesh>
      </group>
      <mesh ref={(g) => void (rip.current[i] = g)} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={4}><ringGeometry args={[0.82, 1, 36]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.9} depthWrite={false} /></mesh>
      <group ref={(g) => void (fi.current[i] = g)} visible={false} scale={1.5}><mesh geometry={geo} material={body} castShadow /></group>
    </group>
  ))}</>
}

/** 개구리: 몸을 돌려 겨누고(노란 표시) 혀를 쏜다 */
function Frogs({ f }: { f: Field }) {
  const geo = useMemo(frogGeo, []), y = f.water?.[0].y ?? 0
  const g = useRef<G[]>([]), jaw = useRef<G[]>([]), tg = useRef<(THREE.Mesh | null)[]>([]), tip = useRef<(THREE.Mesh | null)[]>([]), mark = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => fw.frogs.forEach((q, i) => {
    const b = g.current[i], t = tg.current[i], p = tip.current[i], k = mark.current[i], j = jaw.current[i]
    if (!b || !t || !p || !k || !j) return
    b.rotation.y = q.facing; j.rotation.x = (q.mode === 'aim' ? Math.min(1, q.t * 3) : q.tongue) * 0.5
    b.scale.set(1, 1 + Math.sin(world.t * 2.4 + i) * 0.03 - (q.mode === 'aim' ? 0.06 : 0), 1)
    k.visible = q.mode === 'aim'; k.position.set(q.tx, Math.max(height(q.tx, q.tz), q.ty) + 0.12, q.tz); k.scale.setScalar(1 + Math.sin(world.t * 16) * 0.06);
    (k.material as THREE.MeshBasicMaterial).color.set(q.t > 0.65 ? '#ff5a4a' : YELLOW)
    t.visible = p.visible = q.tongue > 0.02
    if (!t.visible) return
    const ax = q.x + Math.sin(q.facing) * 1.3, ay = q.y + 0.8, az = q.z + Math.cos(q.facing) * 1.3
    v.set((q.tx - ax) * q.tongue, (q.ty + 0.4 - ay) * q.tongue, (q.tz - az) * q.tongue)
    p.position.set(ax + v.x, ay + v.y, az + v.z); t.position.set(ax + v.x / 2, ay + v.y / 2, az + v.z / 2)
    const len = v.length() || 0.01
    t.quaternion.setFromUnitVectors(UP, v.divideScalar(len)); t.scale.set(1, len, 1)
  }))
  return <>{f.frogs!.map(([x, z], i) => (
    <group key={i}>
      <group ref={(m) => void (g.current[i] = m)} position={[FX + x, y + 0.18, z]}>
        <mesh geometry={geo} material={body} castShadow receiveShadow />
        {[1, -1].map((s) => (
          <group key={s} position={[0.5 * s, 1.46, 0.98]} rotation={[-0.15, 0.25 * s, 0]}>
            <mesh castShadow><sphereGeometry args={[0.3, 18, 12]} /><meshStandardMaterial color="#f8e36c" roughness={0.15} /></mesh>
            <mesh position={[0, 0, 0.2]} scale={[1.25, 0.8, 0.6]}><sphereGeometry args={[0.17, 14, 10]} /><meshBasicMaterial color="#1d2414" /></mesh>
            <mesh position={[0.07, 0.08, 0.29]}><sphereGeometry args={[0.045, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
          </group>
        ))}
        <group ref={(m) => void (jaw.current[i] = m)} position={[0, 0.7, 0.75]}>
          <mesh position={[0, -0.12, 0.3]} scale={[0.7, 0.16, 0.5]}><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#e9f1b0" roughness={0.4} /></mesh>
          <mesh position={[0, -0.02, 0.3]} scale={[0.6, 0.06, 0.42]}><sphereGeometry args={[1, 14, 8]} /><meshBasicMaterial color="#c2465a" /></mesh>
        </group>
      </group>
      <mesh position={[FX + x, y + 0.1, z]} receiveShadow><cylinderGeometry args={[2.3, 2.2, 0.12, 30]} /><meshStandardMaterial color="#4a9440" roughness={0.6} /></mesh>
      <mesh ref={(m) => void (tg.current[i] = m)} visible={false}><cylinderGeometry args={[0.1, 0.13, 1, 8]} /><meshStandardMaterial color="#f06a86" roughness={0.3} /></mesh>
      <mesh ref={(m) => void (tip.current[i] = m)} visible={false}><sphereGeometry args={[0.24, 12, 9]} /><meshStandardMaterial color="#f58aa2" roughness={0.3} /></mesh>
      <mesh ref={(m) => void (mark.current[i] = m)} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={4}><ringGeometry args={[0.82, 0.98, 36]} /><meshBasicMaterial color={YELLOW} transparent opacity={0.95} depthWrite={false} /></mesh>
    </group>
  ))}</>
}

/** 거미줄: 가까이 가면 또렷해진다. 군데군데 작은 거미가 앉아 있다 */
function Webs({ f }: { f: Field }) {
  const tex = useMemo(webTex, []), g = useRef<(THREE.Mesh | null)[]>([])
  const spider = useMemo(() => merge([
    dye(ball(0.2, 12), '#4b4058', at(0, -0.12, 0.04, 0, 0, 0, 0.95, 1.15, 0.8)), dye(ball(0.12, 10), '#5a4d68', at(0, 0.14, 0.03)), ...[1, -1].map((s) => dye(ball(0.04, 8), '#ffffff', at(0.05 * s, 0.2, 0.11))),
    ...[1, -1].flatMap((s) => [0.95, 0.4, -0.25, -0.85].flatMap((a) => { const x = Math.cos(a) * s, y = Math.sin(a); return [rod([0.08 * x, 0.12 + 0.05 * y, 0.03], [0.34 * x, 0.12 + 0.34 * y, 0.2], 0.02, '#4b4058'), rod([0.34 * x, 0.12 + 0.34 * y, 0.2], [0.6 * x, 0.12 + 0.6 * y, -0.03], 0.02, '#4b4058', 0.01)] })),
  ]), [])
  useFrame(() => f.webs!.forEach((w, i) => { const m = g.current[i]; if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.6 * (1 - THREE.MathUtils.smoothstep(Math.hypot(P.x - FX - w.x, P.z - w.z), 4, 16)) }))
  return <>{f.webs!.map((w, i) => (
    <group key={i} position={[FX + w.x, f.ground(w.x, w.z) + w.y, w.z]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh ref={(m) => void (g.current[i] = m)} rotation={[0, 0, i]} renderOrder={3}><circleGeometry args={[w.r * 1.08, 12]} /><meshBasicMaterial map={tex} color="#e6f2ff" transparent opacity={0.3} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      {i % 3 === 0 && <mesh geometry={spider} material={body} position={[w.r * 0.45, w.r * 0.5, 0.05]} scale={1.4} />}
    </group>
  ))}</>
}

/** 빛나는 작은 버섯: 빈틈과 길을 알려 준다 */
function Lamps({ f }: { f: Field }) {
  const geo = useMemo(lampGeo, [])
  return <>{f.lamps!.map(([x, z, s], i) => (
    <group key={i} position={[FX + x, f.ground(x, z) - 0.03, z]} scale={s}>
      {[[0, 0, 1], [0.8, 0.35, 0.6], [-0.5, 0.7, 0.45]].map(([a, b, k], j) => <mesh key={j} geometry={geo} position={[a, 0, b]} scale={k} rotation={[0, j, 0.06 * j]}><meshStandardMaterial vertexColors emissive={i % 2 ? '#7fe9ff' : '#9dffb0'} emissiveIntensity={1.5} roughness={0.6} /></mesh>)}
    </group>
  ))}</>
}

export function Life({ f }: { f: Field }) {
  return (
    <>
      {f.rafts && <Rafts f={f} />}
      {(f.gusts || f.lifts) && <Winds f={f} />}
      {f.bees && <Bees f={f} />}
      {f.fish && <Fish f={f} />}
      {f.frogs && <Frogs f={f} />}
      {f.webs && <Webs f={f} />}
      {f.lamps && <Lamps f={f} />}
      {f.sitters && <Guests f={f} />}
      {f.lanes && <Traffic f={f} />}
      {f.signal && <Signal f={f} />}
      {f.sleeper && <Sleeper f={f} />}
    </>
  )
}

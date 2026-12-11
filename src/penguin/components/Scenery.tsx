import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CAVE, FLOES, HAVEN, WATER, ground, height, map, northShore, southShore } from '../game/terrain'
import { REACH, player, world } from '../game/world'
import { STAGES } from '../game/stages'
import { Bubbles, FloorGlow, Plankton, SeaFloor, SeaShafts } from './Underwater'
import { Corals, Jellies, Wake } from './SeaLife'
import { Polish, snowGlitter, softDot } from './Polish'
import { Hazards } from './Hazards'

export const SKY = '#bfe3f7'
export const DEEP = '#1a6fb0'

const C = (hex: string) => new THREE.Color(hex)
const SNOW = C('#dce8f4'), SNOW2 = C('#c2d9ee'), ICE = C('#9fd2ee'), SHORE = C('#c9ecf7'), SHALLOW = C('#3f93be'), ABYSS = C('#123f66')

/** 지형 메시: 눈, 얼음벽, 바닷속 바닥 */
function Terrain() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(290, 290, 200, 200)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const col = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      // 움직이는 유빙은 따로 그린다: 지형 메시에는 움직이지 않는 땅만 넣는다
      const x = pos.getX(i), z = pos.getZ(i), y = ground(x, z)
      pos.setY(i, y)
      const gx = (ground(x + 0.3, z) - ground(x - 0.3, z)) / 0.6, gz = (ground(x, z + 0.3) - ground(x, z - 0.3)) / 0.6
      const steep = Math.hypot(gx, gz)
      const n = 0.5 + 0.5 * Math.sin(x * 0.8 + z * 1.1) * Math.cos(x * 0.31 - z * 0.47)
      if (y < -0.3) c.copy(SHALLOW).lerp(ABYSS, Math.min(1, -y / 8))
      else if (y < 0.35) c.copy(SHORE)
      else c.copy(SNOW).lerp(SNOW2, n)
      if (steep > 0.9 && y > 0.5) c.lerp(ICE, Math.min(1, (steep - 0.9) * 1.6))
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [])
  return (
    <mesh geometry={geo} receiveShadow>
      {/* 눈 결정이 보는 각도에 따라 반짝인다 */}
      <meshStandardMaterial vertexColors flatShading roughness={0.9} onBeforeCompile={snowGlitter} />
    </mesh>
  )
}

function Water() {
  const mat = useRef<THREE.MeshStandardMaterial>(null!)
  useFrame(() => {
    mat.current.color.set(STAGES[world.stage].theme.water)
    mat.current.emissive.copy(mat.current.color).multiplyScalar(0.6)
  })
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER, 0]}>
      <planeGeometry args={[400, 400]} />
      <meshStandardMaterial ref={mat} color="#49b0e4" emissive="#2a88c0" emissiveIntensity={0.35} transparent opacity={0.6} roughness={0.2} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

/** 유빙의 옆면이 얼음처럼 보이도록 푸른 테두리를 두른다 */
function FloeRims() {
  return (
    <>
      {FLOES.map(([x, z, r], i) => (
        <mesh key={i} position={[x, -0.9, z]}>
          <cylinderGeometry args={[r - 1.2, r - 2.2, 2.4, 20, 1, true]} />
          <meshStandardMaterial color="#aee0f5" roughness={0.4} transparent opacity={0.85} />
        </mesh>
      ))}
    </>
  )
}

/** 먼 바다의 빙산 (배경) */
function Icebergs() {
  const list = useMemo(() => {
    let seed = 77
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    const out: { p: [number, number, number]; s: [number, number, number]; r: number }[] = []
    for (let i = 0; i < 60 && out.length < 16; i++) {
      const x = (rnd() < 0.5 ? -1 : 1) * (78 + rnd() * 46), z = southShore(x) + 16 + rnd() * (northShore(x) - southShore(x) - 32)
      if (height(x, z) > -4) continue
      const w = 4 + rnd() * 5
      out.push({ p: [x, 0, z], s: [w, 5 + rnd() * 9, w * (0.7 + rnd() * 0.6)], r: rnd() * 6 })
    }
    return out
  }, [])
  return (
    <>
      {list.map((b, i) => (
        <mesh key={i} position={b.p} scale={b.s} rotation={[0, b.r, 0]} castShadow>
          <coneGeometry args={[1, 1.6, 5]} />
          <meshStandardMaterial color="#e9f6fd" roughness={0.5} flatShading />
        </mesh>
      ))}
    </>
  )
}

/** 얼음 동굴: 푸른 얼음 아치가 이어진 굴. 안에 동료들이 숨어 있다. */
function Cave() {
  const y = height(CAVE.x, CAVE.z)
  return (
    <group position={[CAVE.x, y, CAVE.z]} rotation={[0, -0.25, 0]}>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, -0.3, 2 - i * 3.6]} scale={[1 + (i % 2) * 0.06, 1 + (i % 2) * 0.1, 1]} castShadow>
          <torusGeometry args={[8, 1.4, 6, 14, Math.PI]} />
          <meshStandardMaterial color={i % 2 ? '#8fcdf0' : '#a9dcf6'} roughness={0.3} flatShading side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* 굴 끝을 막은 얼음 */}
      <mesh position={[0, 3, -12.5]} scale={[9, 8, 2.5]}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#7fc1e8" roughness={0.3} flatShading />
      </mesh>
      {[[-10.5, 4.5], [10.5, 3.6]].map(([x, z], i) => (
        <mesh key={i} position={[x, 1.2, z]} scale={[2.2, 4 + i, 2.2]} rotation={[0, i, 0]} castShadow>
          <coneGeometry args={[1, 1.6, 5]} />
          <meshStandardMaterial color="#c4e8fa" roughness={0.4} flatShading />
        </mesh>
      ))}
      <pointLight position={[0, 2.5, -5]} color="#7fd8ff" intensity={30} distance={14} />
    </group>
  )
}

/** 안식처: 얼음 절벽이 바람을 막아 주는 곳. 큰 무리가 기다리고 있다. */
function Haven() {
  const y = height(HAVEN.x, HAVEN.z)
  const colony = useMemo(() => {
    let seed = 5
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    // 마지막 스테이지에서는 수백 마리가 기다린다: 수가 많을수록 넓게 퍼진다
    const n = STAGES[world.stage].colony ?? 26
    return Array.from({ length: n }, () => {
      // 평평한 자리에만 선다 (얼음 절벽 비탈로 올라가지 않게 몇 번 다시 고른다)
      let x = HAVEN.x, z = HAVEN.z
      for (let k = 0; k < 12; k++) {
        const a = Math.PI * (0.05 + rnd() * 0.9) + (n > 60 ? (rnd() - 0.5) * 2.4 : 0), r = 6 + rnd() * (7 + n * 0.09)
        x = HAVEN.x + Math.cos(a) * r * 1.3; z = HAVEN.z + Math.sin(a) * r
        if (height(x, z) < y + 2.2 && Math.hypot(x, z) < 117) break
      }
      return { x, z, y: height(x, z), s: 0.8 + rnd() * 0.3, f: Math.atan2(HAVEN.x - x, HAVEN.z - 14 - z) + (rnd() - 0.5) }
    })
  }, [])
  const body = useRef<THREE.InstancedMesh>(null!)
  const belly = useRef<THREE.InstancedMesh>(null!)
  const head = useRef<THREE.InstancedMesh>(null!)
  const beam = useRef<THREE.Mesh>(null!)
  const done = useRef(false)
  useFrame(({ clock }) => {
    ;(beam.current.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.sin(clock.elapsedTime * 2) * 0.05
    // 골인하면 기다리던 무리도 함께 뛴다
    if (done.current && world.party <= 0) return
    done.current = true
    const o = new THREE.Object3D()
    const t = clock.elapsedTime
    colony.forEach((q, i) => {
      const p = world.party > 0 ? { ...q, y: q.y + Math.abs(Math.sin(t * 6 + i * 1.7)) * 0.45 } : q
      o.rotation.set(0, p.f, 0)
      o.position.set(p.x, p.y + 0.55 * p.s, p.z)
      o.scale.set(0.36 * p.s, 0.55 * p.s, 0.33 * p.s)
      o.updateMatrix()
      body.current.setMatrixAt(i, o.matrix)
      o.position.set(p.x + Math.sin(p.f) * 0.13 * p.s, p.y + 0.5 * p.s, p.z + Math.cos(p.f) * 0.13 * p.s)
      o.scale.set(0.28 * p.s, 0.42 * p.s, 0.23 * p.s)
      o.updateMatrix()
      belly.current.setMatrixAt(i, o.matrix)
      o.position.set(p.x, p.y + 1.07 * p.s, p.z)
      o.scale.setScalar(0.23 * p.s)
      o.updateMatrix()
      head.current.setMatrixAt(i, o.matrix)
    })
    head.current.instanceMatrix.needsUpdate = true
    body.current.instanceMatrix.needsUpdate = true
    belly.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <group position={[HAVEN.x, y, HAVEN.z]}>
        {Array.from({ length: 9 }, (_, i) => {
          const a = Math.PI * (0.02 + (i / 8) * 0.96)
          return (
            <mesh key={i} position={[Math.cos(a) * 19, 3, Math.sin(a) * 13 + 2]} scale={[4.5, 9 + (i % 3) * 4, 4.5]} rotation={[0, i * 1.3, 0]} castShadow>
              <coneGeometry args={[1, 1.6, 5]} />
              <meshStandardMaterial color={i % 2 ? '#cfeafa' : '#e6f5fd'} roughness={0.4} flatShading />
            </mesh>
          )
        })}
        {/* 멀리서도 보이는 목적지 표시 */}
        <mesh ref={beam} position={[0, 30, 0]}>
          <cylinderGeometry args={[2.2, 3.2, 60, 16, 1, true]} />
          <meshBasicMaterial color="#ffe9a8" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} fog={false} />
        </mesh>
      </group>
      <instancedMesh ref={body} args={[undefined, undefined, colony.length]} castShadow frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#2a3142" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={belly} args={[undefined, undefined, colony.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#f8f8f3" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={head} args={[undefined, undefined, colony.length]} castShadow frustumCulled={false}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#1d2230" roughness={0.8} />
      </instancedMesh>
    </>
  )
}

/** 주인공 주변에 흩날리는 눈 */
function Snow() {
  const N = 1100
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const p = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) p.set([(Math.random() - 0.5) * 60, Math.random() * 26, (Math.random() - 0.5) * 60], i * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return g
  }, [])
  useFrame((_, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute
    // 눈보라 스테이지에서는 눈이 많고 옆으로 세차게 날린다
    const k = STAGES[world.stage].theme.snow
    geo.setDrawRange(0, Math.min(N, Math.round(360 * k)))
    for (let i = 0; i < N; i++) {
      let y = a.getY(i) - dt * (1.6 + (i % 5) * 0.3) * (0.7 + 0.3 * k)
      if (y < 0) y += 26
      a.setY(i, y)
      a.setX(i, a.getX(i) + dt * 1.2 * k * k)
      if (a.getX(i) > 30) a.setX(i, -30)
    }
    a.needsUpdate = true
    ref.current.position.set(player.x, Math.max(player.y, 0), player.z)
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#ffffff" size={0.2} map={softDot()} transparent opacity={0.9} depthWrite={false} />
    </points>
  )
}

/** 골인 지점: 깃발과 빛기둥. 가까이 가면 깃발이 보이고 멀리서는 빛기둥이 보인다 */
function GoalFlag() {
  const kind = STAGES[world.stage].goalKind ?? 'flag'
  const root = useRef<THREE.Group>(null!)
  const flag = useRef<THREE.Mesh>(null!)
  const beam = useRef<THREE.Mesh>(null!)
  const ring = useRef<THREE.Mesh>(null!)
  const area = useRef<THREE.Mesh>(null!)
  useFrame(({ clock }) => {
    const st = STAGES[world.stage], g = st.goal
    root.current.position.set(g.x, height(g.x, g.z), g.z)
    const t = clock.elapsedTime
    if (flag.current) flag.current.rotation.y = Math.sin(t * 3) * 0.25
    // 마지막 할 일(골인)일 때 더 밝게 빛난다
    const last = world.mission === st.missions.length - 1
    ;(beam.current.material as THREE.MeshBasicMaterial).opacity = (last ? 0.3 : 0.1) + Math.sin(t * 2) * 0.04
    ring.current.scale.setScalar(REACH * (0.94 + Math.sin(t * 2.5) * 0.06)) // 이 원 안, 깃발 앞까지 와야 도착
    ;(ring.current.material as THREE.MeshBasicMaterial).opacity = last ? 0.9 : 0.3
    // 바깥 큰 원은 "이 근처"라는 표시일 뿐이다. 안쪽 작은 원까지 들어가야 도착
    area.current.scale.setScalar(g.r)
    ;(area.current.material as THREE.MeshBasicMaterial).opacity = last ? 0.28 : 0.1
  })
  return (
    <group ref={root}>
      {/* 도착지의 모습은 스테이지마다 다르다: 깃발, 햇살이 드는 쉼터, 얼음섬의 얼음 기둥 (바위·무리는 따로 그린다) */}
      {kind === 'flag' && (
        <>
          <mesh position={[0, 2.2, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 4.4, 6]} />
            <meshStandardMaterial color="#5b4a3a" />
          </mesh>
          <mesh ref={flag} position={[0, 3.7, 0]}>
            <boxGeometry args={[0.04, 1, 1.6]} onUpdate={(g: THREE.BufferGeometry) => g.translate(0, 0, 0.8)} />
            <meshStandardMaterial color="#ff5a5a" emissive="#ff3a3a" emissiveIntensity={0.5} />
          </mesh>
        </>
      )}
      {kind === 'sun' && (
        <>
          <mesh position={[0, 9, 0]}>
            <coneGeometry args={[7, 18, 20, 1, true]} />
            <meshBasicMaterial color="#fff0b0" transparent opacity={0.16} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]}>
            <circleGeometry args={[6.5, 32]} />
            <meshBasicMaterial color="#ffe9a0" transparent opacity={0.22} depthWrite={false} />
          </mesh>
        </>
      )}
      {kind === 'isle' && [[-3.4, -2.2, 3.4, 0.4], [3.2, -2.6, 4.4, 1.9], [0.4, -4, 2.6, 3.1]].map(([x, z, h, r], i) => (
        <mesh key={i} position={[x, h * 0.7, z]} scale={[1.3, h, 1.3]} rotation={[0, r, 0]} castShadow>
          <coneGeometry args={[1, 1.6, 5]} />
          <meshStandardMaterial color={i % 2 ? '#bfe6fa' : '#e2f4fd'} roughness={0.35} flatShading />
        </mesh>
      ))}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 0]}>
        <ringGeometry args={[0.82, 1, 48]} />
        <meshBasicMaterial color="#ffd23f" transparent opacity={0.6} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={area} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]}>
        <ringGeometry args={[0.975, 1, 64]} />
        <meshBasicMaterial color="#fff3c4" transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={beam} position={[0, 30, 0]}>
        <cylinderGeometry args={[1.2, 1.8, 60, 14, 1, true]} />
        <meshBasicMaterial color="#ffe08a" transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} fog={false} />
      </mesh>
    </group>
  )
}

/** 밤 스테이지: 별이 뜨고 오로라가 일렁인다 */
function NightSky() {
  const root = useRef<THREE.Group>(null!)
  const stars = useMemo(() => {
    const p = new Float32Array(500 * 3)
    for (let i = 0; i < 500; i++) {
      const a = Math.random() * Math.PI * 2, e = 0.08 + Math.random() * 1.4
      p.set([Math.cos(a) * Math.cos(e) * 380, Math.sin(e) * 380, Math.sin(a) * Math.cos(e) * 380], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    return g
  }, [])
  // 오로라: 물결치는 띠 세 줄. 아래는 밝고 위로 갈수록 사라진다
  const bands = useMemo(() => [0, 1, 2].map((k) => {
    const g = new THREE.PlaneGeometry(520, 70, 80, 1)
    const col = new Float32Array(g.attributes.position.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < g.attributes.position.count; i++) {
      const top = g.attributes.position.getY(i) > 0
      c.set(['#3dffb0', '#5fd0ff', '#b98cff'][k]).multiplyScalar(top ? 0 : 0.9)
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }), [])
  useFrame(({ clock }) => {
    const on = !!STAGES[world.stage].theme.night
    root.current.visible = on
    if (!on) return
    root.current.position.set(player.x, 0, player.z)
    // 별만 뜨는 밤에는 오로라를 끈다
    const aurora = STAGES[world.stage].theme.aurora !== false
    root.current.children.forEach((c, i) => { if (i > 0) c.visible = aurora })
    const t = clock.elapsedTime
    bands.forEach((g, k) => {
      const a = g.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 0.022 + t * (0.25 + k * 0.08) + k * 2) * 26 + Math.sin(a.getX(i) * 0.06 - t * 0.4) * 7)
      a.needsUpdate = true
    })
  })
  return (
    <group ref={root} visible={false}>
      <points geometry={stars} frustumCulled={false}>
        <pointsMaterial color="#ffffff" size={1.6} sizeAttenuation={false} fog={false} transparent opacity={0.9} depthWrite={false} />
      </points>
      {bands.map((g, k) => (
        <mesh key={k} geometry={g} position={[0, 95 + k * 22, 190 - k * 40]} rotation={[0.25, 0, 0]} frustumCulled={false}>
          <meshBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

export function Scenery() {
  return (
    <>
      <Polish />
      <Terrain />
      <Water />
      <FloeRims />
      <Hazards />
      <Icebergs />
      {map().cave && <Cave />}
      {map().haven && <Haven />}
      <Snow />
      <GoalFlag />
      <NightSky />
      <SeaFloor />
      <SeaShafts />
      <Plankton />
      <FloorGlow />
      <Bubbles />
      <Wake />
      <Jellies />
      <Corals />
    </>
  )
}

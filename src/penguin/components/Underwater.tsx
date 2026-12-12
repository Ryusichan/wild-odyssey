// 물속에 있다는 느낌을 만드는 것들: 물방울, 떠다니는 부유물, 바닥의 해초와 바위, 수면에서 내려오는 빛줄기
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { height, northShore, southShore } from '../game/terrain'
import { player, world } from '../game/world'
import { STAGES } from '../game/stages'
import { flush, makePool, pointScale, sparkle } from '../../shared/fx'
import { softDot } from './Polish'

/** 지금 스테이지가 얼마나 어두운가 (0 = 밝은 낮, 1 = 밤). 어두울수록 물속 생물이 스스로 빛난다. */
export const darkK = () => {
  const th = STAGES[world.stage].theme
  return th.night ? 1 : th.sun[1] < 1.2 ? 0.6 : 0
}
/** 어둠 속에서 빛나는 색 */
export const VIVID = ['#ff4fb8', '#3df2ff', '#9dff4a', '#ffb02e', '#a56bff', '#ff6b5e', '#4affc0', '#ffe94a']

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/** 헤엄치는 펭귄 뒤로 피어오르는 물방울. 빠를수록 많이 나온다. */
export function Bubbles() {
  const N = 220
  const ref = useRef<THREE.Points>(null!)
  const life = useRef(new Float32Array(N)).current
  const next = useRef(0)
  const carry = useRef(0)
  const geo = useMemo(() => {
    const a = new Float32Array(N * 3).fill(-999)
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))
  }, [])
  useFrame((_, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute
    const emit = (x: number, y: number, z: number) => {
      const i = (next.current = (next.current + 1) % N)
      a.setXYZ(i, x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.4, z + (Math.random() - 0.5) * 0.5)
      life[i] = 1.2 + Math.random() * 1.2
    }
    // 주인공: 속도에 비례해서, 동료: 가끔
    if (player.pose === 'swim' && player.y < 0) {
      carry.current += dt * (4 + player.speed * 3.5)
      const bx = player.x - Math.sin(player.facing) * 0.6, bz = player.z - Math.cos(player.facing) * 0.6
      while (carry.current >= 1) { carry.current--; emit(bx, player.y + 0.4, bz) }
    }
    for (const b of world.buddies) {
      if (b.pose === 'swim' && b.state !== 'dead' && b.speed > 3 && Math.random() < dt * 5) emit(b.x, b.y + 0.3, b.z)
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue
      life[i] -= dt
      const y = a.getY(i) + dt * (1.3 + (i % 4) * 0.35)
      // 수면에 닿으면 터진다
      if (life[i] <= 0 || y > -0.05) { life[i] = 0; a.setY(i, -999); continue }
      a.setXYZ(i, a.getX(i) + Math.sin(life[i] * 9 + i) * dt * 0.4, y, a.getZ(i) + Math.cos(life[i] * 8 + i) * dt * 0.4)
    }
    a.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#e8fbff" size={0.2} map={softDot()} transparent opacity={0.75} depthWrite={false} />
    </points>
  )
}

/** 물속에 떠 있는 작은 부유물. 제자리에 있으므로 헤엄치면 스쳐 지나가 속도감이 난다. */
export function Plankton() {
  const N = 520, BOX = 48, CELL = 8
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const a = new Float32Array(N * 3)
    const c = new Float32Array(N * 3), tint = ['#9ff6ff', '#ffffff', '#ffb3e6', '#b9a6ff', '#9dffd6'].map((h) => new THREE.Color(h))
    for (let i = 0; i < N; i++) {
      a.set([(Math.random() - 0.5) * BOX, -0.4 - Math.random() * 10, (Math.random() - 0.5) * BOX], i * 3)
      tint[i % tint.length].toArray(c, i * 3)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3))
  }, [])
  useFrame(({ camera }) => {
    const p = ref.current
    p.visible = camera.position.y < 0.3
    ;(p.material as THREE.PointsMaterial).size = 0.16 + darkK() * 0.16
    // 격자 단위로만 따라가서, 낱알은 물속에 고정된 것처럼 보인다
    p.position.set(Math.round(camera.position.x / CELL) * CELL, 0, Math.round(camera.position.z / CELL) * CELL)
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial vertexColors size={0.16} map={softDot()} transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

/** 바다 밑바닥: 물결에 흔들리는 해초와 바위 */
export function SeaFloor() {
  const { kelp, rocks } = useMemo(() => {
    const rnd = rng(404)
    const kelp: { x: number; y: number; z: number; h: number; r: number }[] = []
    const rocks: { x: number; y: number; z: number; s: number; r: number }[] = []
    for (let i = 0; i < 2600 && kelp.length + rocks.length < 520; i++) {
      const x = (rnd() - 0.5) * 230
      const z = southShore(x) + rnd() * (northShore(x) - southShore(x))
      const y = height(x, z), h = 1.5 + rnd() * 4, r = rnd() * 6
      if (y > -3.5) continue
      if (rnd() < 0.72) kelp.push({ x, y, z, h: Math.min(h, -y - 1.2), r })
      else rocks.push({ x, y, z, s: 0.5 + rnd() * 1.6, r })
    }
    return { kelp, rocks }
  }, [])
  const kelpRef = useRef<THREE.InstancedMesh>(null!)
  const rockRef = useRef<THREE.InstancedMesh>(null!)
  const o = useRef(new THREE.Object3D()).current
  useLayoutEffect(() => {
    rocks.forEach((p, i) => {
      o.position.set(p.x, p.y + p.s * 0.2, p.z)
      o.rotation.set(p.r, p.r * 2, 0)
      o.scale.set(p.s, p.s * 0.6, p.s * 1.2)
      o.updateMatrix()
      rockRef.current.setMatrixAt(i, o.matrix)
    })
    rockRef.current.instanceMatrix.needsUpdate = true
  }, [kelp, rocks, o])
  const glow = useRef({ value: 0 }).current
  const painted = useRef(-1)
  const kelpMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true, emissive: '#1f8f6a', emissiveIntensity: 0.35 })
    // 어두운 바다에서는 해초가 제 색으로 빛난다
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = glow
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uGlow;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance += vColor.rgb * uGlow;\n#endif')
    }
    return m
  }, [glow])
  useFrame(({ clock, camera }) => {
    const k = darkK()
    if (painted.current !== k) {
      painted.current = k
      const c = new THREE.Color()
      kelp.forEach((_, i) => kelpRef.current.setColorAt(i, c.set(k > 0 ? VIVID[(i * 7) % VIVID.length] : i % 3 ? '#2f8f6a' : '#3fae70')))
      kelpRef.current.instanceColor!.needsUpdate = true
      kelpMat.emissiveIntensity = k > 0 ? 0 : 0.35
    }
    glow.value = k * (0.75 + Math.sin(clock.elapsedTime * 1.3) * 0.15)
    // 물 위에서는 거의 보이지 않으니 흔들림 계산을 건너뛴다
    if (camera.position.y > 6 && clock.elapsedTime > 1) return
    const t = clock.elapsedTime
    kelp.forEach((p, i) => {
      o.position.set(p.x, p.y + p.h / 2, p.z)
      o.rotation.set(Math.sin(t * 0.9 + p.r) * 0.16, p.r, Math.cos(t * 0.7 + p.r * 2) * 0.16)
      o.scale.set(1, p.h, 1)
      o.updateMatrix()
      kelpRef.current.setMatrixAt(i, o.matrix)
    })
    kelpRef.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={kelpRef} args={[undefined, kelpMat, kelp.length]} frustumCulled={false}>
        <coneGeometry args={[0.22, 1, 5]} />
      </instancedMesh>
      <instancedMesh ref={rockRef} args={[undefined, undefined, rocks.length]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3f6a86" roughness={1} flatShading />
      </instancedMesh>
    </>
  )
}

/** 수면에서 비스듬히 내려오는 빛줄기 (물속에서만 보인다) */
export function SeaShafts() {
  // 빛줄기는 제자리에 서 있다: 카메라를 따라 한꺼번에 옮기지 않고, 멀어진 것만 하나씩 반대편으로 넘긴다
  const N = 9, TILE = 84
  const group = useRef<THREE.Group>(null!)
  const offs = useMemo(() => {
    const rnd = rng(8)
    return Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * TILE, z: (rnd() - 0.5) * TILE, w: 0.7 + rnd() * 1.1, p: rnd() * 6 }))
  }, [])
  useFrame(({ camera, clock }) => {
    const g = group.current
    g.visible = camera.position.y < 0.3
    if (!g.visible) return
    const k = darkK()
    g.children.forEach((m, i) => {
      const mat = (m as THREE.Mesh).material as THREE.MeshBasicMaterial
      const o = offs[i]
      m.position.x = o.x + Math.round((camera.position.x - o.x) / TILE) * TILE
      m.position.z = o.z + Math.round((camera.position.z - o.z) / TILE) * TILE
      // 은은하게: 옅고 느리게 숨 쉬고, 멀리서 서서히 나타난다 (넘어갈 때 튀지 않는다)
      const far = Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z)
      mat.opacity = (0.04 + Math.sin(clock.elapsedTime * 0.25 + o.p) * 0.012) * Math.max(0, Math.min(1, (TILE * 0.5 - far) / 14))
      // 밤바다에는 오로라 빛이 색색으로 스며든다
      mat.color.set(k >= 1 ? VIVID[i % VIVID.length] : '#bff2ff')
    })
  })
  return (
    <group ref={group} visible={false}>
      {offs.map((s, i) => (
        <mesh key={i} position={[s.x, -6, s.z]} rotation={[0.2, 0, -0.3]} scale={[s.w, 1, s.w]}>
          <cylinderGeometry args={[0.4, 1.6, 13, 8, 1, true]} />
          <meshBasicMaterial color="#bff2ff" transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      ))}
    </group>
  )
}

/** 어두운 바다 바닥에 깔린 빛: 색색의 빛 알갱이가 무리 지어 깜박인다 (밝은 스테이지에서는 꺼진다) */
export function FloorGlow() {
  const N = 1300
  const pool = useMemo(() => makePool(N, sparkle(), THREE.AdditiveBlending, 46), [])
  const info = useMemo(() => {
    const rnd = rng(2025), tint = VIVID.map((h) => new THREE.Color(h))
    const col = new Float32Array(N * 3), ph = new Float32Array(N)
    let n = 0
    for (let i = 0; i < 9000 && n < N; i++) {
      // 군데군데 모여 있다: 한 무리는 한두 가지 색
      const cx = (rnd() - 0.5) * 230, cz0 = rnd(), hue = Math.floor(rnd() * tint.length)
      for (let j = 0; j < 14 && n < N; j++) {
        const x = cx + (rnd() - 0.5) * 9
        const z = southShore(x) + cz0 * (northShore(x) - southShore(x)) + (rnd() - 0.5) * 9
        const y = height(x, z)
        if (y > -2.5) continue
        pool.pos.set([x, y + 0.12 + rnd() * 0.5, z], n * 3)
        pool.size[n] = 0.35 + rnd() * 0.55
        tint[(hue + (rnd() < 0.25 ? 1 : 0)) % tint.length].toArray(col, n * 3)
        ph[n] = rnd() * 6.28
        n++
      }
    }
    return { col, ph, n }
  }, [pool])
  const ref = useRef<THREE.Points>(null!)
  useFrame(({ camera, gl, clock }) => {
    const k = darkK()
    ref.current.visible = k > 0 && camera.position.y < 0.3
    if (!ref.current.visible) return
    const t = clock.elapsedTime, { col, ph, n } = info
    for (let i = 0; i < n; i++) {
      const dx = pool.pos[i * 3] - camera.position.x, dz = pool.pos[i * 3 + 2] - camera.position.z
      const far = 1 - Math.min(1, Math.max(0, (Math.hypot(dx, dz) - 28) / 40))
      const a = k * far * (0.55 + 0.45 * Math.sin(t * (0.8 + (i % 5) * 0.25) + ph[i]))
      pool.tint.set([col[i * 3], col[i * 3 + 1], col[i * 3 + 2], a], i * 4)
    }
    flush(pool, pointScale(gl, camera))
  })
  return <points ref={ref} geometry={pool.geo} material={pool.mat} frustumCulled={false} visible={false} />
}

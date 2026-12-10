import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { MAX_COLS, MAX_ROWS, PALETTE, STAGES, WALL_Z, type DispenserDef } from '../game/level'
import { colX, world, type Enemy } from '../game/world'
import { blockTexture } from './blockTex'

function EnemyMesh({ e }: { e: Enemy }) {
  const ref = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  useFrame(() => {
    const g = ref.current
    if (!e.alive) {
      // 밟히면 납작해졌다가 사라진다
      g.visible = e.deadT < 0.45
      body.current.scale.set(1.3, Math.max(0.12, 1 - e.deadT * 8), 1.3)
      return
    }
    g.visible = true
    g.position.set(e.x, e.y, e.z)
    const yaw = e.def.axis === 'x' ? (e.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : e.dir > 0 ? 0 : Math.PI
    g.rotation.y += Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)) * 0.2
    const wob = Math.sin(e.t * 9) * 0.06
    body.current.scale.set(1 - wob, 1 + wob, 1 - wob)
  })
  return (
    <group ref={ref} position={[e.x, e.y, e.z]}>
      <group ref={body}>
        <mesh position={[0, 0.42, 0]} scale={[1, 0.82, 1]} castShadow>
          <sphereGeometry args={[0.5, 20, 16]} />
          <meshStandardMaterial color="#9b6bff" roughness={0.6} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.18, 0.5, 0.4]}>
              <sphereGeometry args={[0.12, 12, 10]} />
              <meshStandardMaterial color="#ffffff" />
            </mesh>
            <mesh position={[s * 0.18, 0.49, 0.5]}>
              <sphereGeometry args={[0.055, 10, 8]} />
              <meshStandardMaterial color="#2b1d4d" />
            </mesh>
            {/* 화난 눈썹 */}
            <mesh position={[s * 0.18, 0.66, 0.42]} rotation-z={s * -0.5}>
              <boxGeometry args={[0.22, 0.05, 0.05]} />
              <meshStandardMaterial color="#2b1d4d" />
            </mesh>
            <mesh position={[s * 0.24, 0.07, 0.08]} scale={[1, 0.6, 1.3]}>
              <sphereGeometry args={[0.15, 10, 8]} />
              <meshStandardMaterial color="#ffb347" />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

/** 색깔 블럭 더미 — 여기서 블럭을 든다 */
function Dispenser({ d, index }: { d: DispenserDef; index: number }) {
  const float = useRef<THREE.Mesh>(null!)
  const hex = PALETTE[d.color].hex
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const on = world.targetDisp === index
    float.current.rotation.y = t * 1.5 + index
    float.current.position.y = 1.75 + Math.sin(t * 2.5 + index) * 0.12
    const k = on ? 0.75 : 0.5
    float.current.scale.setScalar(float.current.scale.x + (k - float.current.scale.x) * 0.2)
  })
  return (
    <group position={[d.x, d.y, d.z]}>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[1.15, 1.25, 0.12, 24]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
      {[[-0.38, 0.47, 0.1, 0.2], [0.4, 0.47, -0.12, -0.3], [0.02, 1.17, 0, 0.5]].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} rotation-y={r} scale={0.7} castShadow receiveShadow>
          <boxGeometry />
          <meshStandardMaterial color={hex} map={blockTexture()} roughness={0.8} />
        </mesh>
      ))}
      <mesh ref={float} position={[0, 1.75, 0]} scale={0.5}>
        <boxGeometry />
        <meshStandardMaterial color={hex} map={blockTexture()} emissive={hex} emissiveIntensity={0.35} />
      </mesh>
    </group>
  )
}

/** 건축대: 쌓인 블럭, 다음에 놓을 칸 미리보기, 도안 간판 */
function Build() {
  const { W, H } = world.info
  const rows = STAGES[world.stage].rows
  const pool = useRef<THREE.Group>(null!)
  const ghost = useRef<THREE.Mesh>(null!)
  const marker = useRef<THREE.Mesh>(null!)

  useFrame(({ clock }) => {
    pool.current.children.forEach((obj, i) => {
      const c = Math.floor(i / MAX_ROWS), r = i % MAX_ROWS
      const ch = world.cols[c]?.[r]
      obj.visible = !!ch
      if (!ch) return
      const m = obj as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>
      m.position.set(colX(c), r + 0.5, WALL_Z)
      m.material.color.set(PALETTE[ch].hex)
      const pop = world.pop.c === c && world.pop.r === r ? world.pop.t : 0
      m.scale.setScalar(1 + pop * 0.25)
    })
    const c = world.targetCol
    const h = c >= 0 ? world.cols[c].length : 0
    const need = c >= 0 ? world.info.target[c][h] : undefined
    const g = ghost.current
    g.visible = !!need
    if (need) {
      g.position.set(colX(c), h + 0.5, WALL_Z)
      const mat = g.material as THREE.MeshStandardMaterial
      mat.color.set(PALETTE[need].hex)
      mat.opacity = 0.35 + Math.sin(clock.elapsedTime * 5) * 0.12
    }
    marker.current.visible = c >= 0
    if (c >= 0) marker.current.position.set(colX(c), 0.03, WALL_Z + 1.1)
  })

  const signX = W / 2 + 2.6
  const cell = 0.5
  return (
    <>
      {/* 받침대와 뒤판 */}
      <mesh position={[0, 0.03, WALL_Z]} receiveShadow>
        <boxGeometry args={[W + 0.5, 0.06, 1.5]} />
        <meshStandardMaterial color="#5b5f77" />
      </mesh>
      <mesh position={[0, H / 2, WALL_Z - 0.56]}>
        <boxGeometry args={[W, H, 0.06]} />
        <meshStandardMaterial color="#ffffff" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (W / 2 + 0.12), H / 2, WALL_Z - 0.56]} castShadow>
          <boxGeometry args={[0.16, H, 0.16]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}

      <group ref={pool}>
        {Array.from({ length: MAX_COLS * MAX_ROWS }, (_, i) => (
          <mesh key={i} visible={false} castShadow receiveShadow>
            <boxGeometry />
            <meshStandardMaterial map={blockTexture()} roughness={0.8} />
          </mesh>
        ))}
      </group>
      <mesh ref={ghost} visible={false}>
        <boxGeometry args={[0.96, 0.96, 0.96]} />
        <meshStandardMaterial transparent opacity={0.4} depthWrite={false} />
      </mesh>
      {/* 지금 마주한 열 표시 */}
      <mesh ref={marker} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.28, 0.42, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.9} />
      </mesh>

      {/* 도안 간판 */}
      <group position={[signX, 0, WALL_Z - 0.4]}>
        <mesh position={[0, 0.6, -0.1]} castShadow>
          <boxGeometry args={[0.2, 1.2, 0.2]} />
          <meshStandardMaterial color="#a86b3c" />
        </mesh>
        <group position={[0, 1.2 + (H * cell) / 2 + 0.15, 0]}>
          <mesh castShadow>
            <boxGeometry args={[W * cell + 0.3, H * cell + 0.3, 0.12]} />
            <meshStandardMaterial color="#fffdf5" />
          </mesh>
          {rows.flatMap((row, r) =>
            [...row].map((ch, c) =>
              ch === '.' ? null : (
                <mesh key={`${r}-${c}`} position={[(c - (W - 1) / 2) * cell, ((H - 1) / 2 - r) * cell, 0.08]}>
                  <boxGeometry args={[cell * 0.94, cell * 0.94, 0.06]} />
                  <meshStandardMaterial color={PALETTE[ch].hex} map={blockTexture()} />
                </mesh>
              ),
            ),
          )}
        </group>
      </group>
    </>
  )
}

export function Entities() {
  return (
    <>
      {world.enemies.map((e, i) => <EnemyMesh key={i} e={e} />)}
      {world.def.dispensers.map((d, i) => <Dispenser key={i} d={d} index={i} />)}
      <Build />
    </>
  )
}

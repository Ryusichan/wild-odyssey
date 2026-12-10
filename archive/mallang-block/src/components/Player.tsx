import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { MAX_CARRY, player as p, world } from '../game/world'
import { PALETTE } from '../game/level'
import { blockTexture } from './blockTex'

const TEAL = '#2ec4b6'
const CREAM = '#fff4d6'
const ORANGE = '#ff9f43'

/** 오리지널 주인공 "말랑이" — 프리미티브만으로 만든 동글동글한 친구 */
export function Player() {
  const root = useRef<THREE.Group>(null!)
  const yaw = useRef<THREE.Group>(null!)
  const pivot = useRef<THREE.Group>(null!)
  const footL = useRef<THREE.Mesh>(null!)
  const footR = useRef<THREE.Mesh>(null!)
  const shadow = useRef<THREE.Mesh>(null!)
  const carry = useRef<THREE.Group>(null!)

  useFrame(() => {
    root.current.position.set(p.x, p.y, p.z)
    root.current.visible = p.invuln <= 0 || Math.floor(world.time * 20) % 2 === 0
    yaw.current.rotation.y = p.facing
    // 스쿼시 & 스트레치
    const stretch = p.grounded ? 0 : Math.min(0.2, Math.abs(p.vy) / 60)
    const sy = 1 - 0.3 * p.squash + stretch
    const sxz = 1 + 0.22 * p.squash - stretch * 0.5
    yaw.current.scale.set(sxz, sy, sxz)
    // 2단 점프 공중제비
    pivot.current.rotation.x = p.spin > 0 ? (1 - p.spin) * Math.PI * 2 : 0
    // 발
    if (p.grounded) {
      const s = Math.sin(p.runPhase), c = Math.cos(p.runPhase)
      footL.current.position.set(-0.18, 0.07 + Math.max(0, c) * 0.12, s * 0.22)
      footR.current.position.set(0.18, 0.07 + Math.max(0, -c) * 0.12, -s * 0.22)
    } else {
      footL.current.position.set(-0.2, 0.1, -0.12)
      footR.current.position.set(0.2, 0.14, 0.1)
    }
    // 머리 위에 쌓아 든 블럭 (움직이면 살짝 흔들린다)
    const sway = Math.min(1, Math.hypot(p.vx, p.vz) / 7) * Math.sin(world.time * 10) * 0.05
    carry.current.children.forEach((obj, i) => {
      const ch = world.carried[i]
      obj.visible = !!ch
      if (!ch) return
      const m = obj as THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>
      m.material.color.set(PALETTE[ch].hex)
      m.position.set(sway * (i + 1), 1.5 + i * 0.62, 0)
      m.rotation.z = -sway * (i + 1) * 0.6
    })
    // 착지 지점을 알려주는 그림자
    const sh = shadow.current
    sh.visible = p.shadowY > -Infinity
    if (sh.visible) {
      const k = Math.max(0.35, 1 - (p.y - p.shadowY) / 9)
      sh.position.set(p.x, p.shadowY + 0.03, p.z)
      sh.scale.setScalar(k)
    }
  })

  return (
    <>
      <group ref={root}>
        <group ref={yaw}>
          <group ref={pivot} position={[0, 0.48, 0]}>
            <group position={[0, -0.48, 0]}>
              <mesh position={[0, 0.5, 0]} scale={[1, 1.06, 1]} castShadow>
                <sphereGeometry args={[0.44, 24, 18]} />
                <meshStandardMaterial color={TEAL} roughness={0.55} />
              </mesh>
              <mesh position={[0, 0.4, 0.2]}>
                <sphereGeometry args={[0.3, 18, 14]} />
                <meshStandardMaterial color={CREAM} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.3, -0.42]} castShadow>
                <sphereGeometry args={[0.14, 12, 10]} />
                <meshStandardMaterial color={CREAM} />
              </mesh>
              {[-1, 1].map((s) => (
                <group key={s}>
                  <mesh position={[s * 0.24, 0.95, 0]} rotation-z={s * -0.3} castShadow>
                    <coneGeometry args={[0.13, 0.3, 10]} />
                    <meshStandardMaterial color={TEAL} roughness={0.55} />
                  </mesh>
                  <mesh position={[s * 0.16, 0.62, 0.36]}>
                    <sphereGeometry args={[0.11, 12, 10]} />
                    <meshStandardMaterial color="#ffffff" />
                  </mesh>
                  <mesh position={[s * 0.16, 0.62, 0.45]}>
                    <sphereGeometry args={[0.055, 10, 8]} />
                    <meshStandardMaterial color="#1d2b3a" />
                  </mesh>
                  <mesh position={[s * 0.3, 0.47, 0.32]} scale={[1, 0.6, 0.5]}>
                    <sphereGeometry args={[0.07, 8, 6]} />
                    <meshStandardMaterial color="#ff8fab" />
                  </mesh>
                  <mesh position={[s * 0.45, 0.42, 0.04]} castShadow>
                    <sphereGeometry args={[0.11, 10, 8]} />
                    <meshStandardMaterial color={TEAL} roughness={0.55} />
                  </mesh>
                </group>
              ))}
              {/* 머리 위 새싹 */}
              <mesh position={[0, 1.02, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.16, 6]} />
                <meshStandardMaterial color="#57c84d" />
              </mesh>
              <mesh position={[0.09, 1.12, 0]} rotation-z={-0.7} scale={[1, 0.35, 0.6]}>
                <sphereGeometry args={[0.13, 10, 8]} />
                <meshStandardMaterial color="#7ed957" />
              </mesh>
              <mesh ref={footL} scale={[1, 0.6, 1.4]} castShadow>
                <sphereGeometry args={[0.13, 10, 8]} />
                <meshStandardMaterial color={ORANGE} />
              </mesh>
              <mesh ref={footR} scale={[1, 0.6, 1.4]} castShadow>
                <sphereGeometry args={[0.13, 10, 8]} />
                <meshStandardMaterial color={ORANGE} />
              </mesh>
            </group>
          </group>
        </group>
        <group ref={carry}>
          {Array.from({ length: MAX_CARRY }, (_, i) => (
            <mesh key={i} visible={false} scale={0.6} castShadow>
              <boxGeometry />
              <meshStandardMaterial map={blockTexture()} roughness={0.8} />
            </mesh>
          ))}
        </group>
      </group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.42, 20]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </>
  )
}

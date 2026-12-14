import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { gilaAt } from '../game/level'
import { world } from '../game/world'

// 모델: "Low-Poly Gila Monster" by AlicePandaArt (CC BY 4.0, sketchfab.com/AlicePandaArt). 무늬 그림만 잘라 가볍게 다시 쌌고, 걷는 움직임은 직접 넣었다.
const URL = import.meta.env.BASE_URL + 'models/gecko/gila.glb'
/** 모델 길이(약 670)를 게임 속 길이 4.4로. 발바닥은 모델의 y -43 */
const SIZE = 0.0066
const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), r = new THREE.Quaternion()
// 뼈 이름 (three 가 이름의 점을 지운다). 머리가 -z, +x 쪽 다리가 side 1
const SPINE = 'Spine_00', CHEST = 'Bone002_02', NECK = 'Bone003_03', HEAD = 'Bone004_04', TAIL = ['Bone005_013', 'Bone006_014', 'Bone007_015']
const LEGS: [string, number, number][] = [['Bone009_05', 1, 0], ['Bone016_07', -1, Math.PI], ['Bone010_09', 1, Math.PI], ['Bone012_011', -1, 0]]

/**
 * 힐러 몬스터: 배를 땅에 끌듯 낮게, 대각선 다리를 같이 내딛으며 몸을 좌우로 흔들고 걷는다.
 * 뼈를 '모델 기준 축'으로 돌린다: 쉬는 자세의 세계 회전 W 에 대해 local = rest · W⁻¹ · R · W.
 */
export function Gila() {
  const { scene } = useGLTF(URL)
  const grp = useRef<THREE.Group>(null!), walk = useRef(0)
  const bones = useMemo(() => {
    scene.updateMatrixWorld(true)
    const m = new Map<string, { b: THREE.Object3D; rest: THREE.Quaternion; w: THREE.Quaternion; wi: THREE.Quaternion }>()
    for (const n of [SPINE, CHEST, NECK, HEAD, ...TAIL, ...LEGS.map((l) => l[0])]) {
      const b = scene.getObjectByName(n)
      if (b) { const w = b.getWorldQuaternion(new THREE.Quaternion()); m.set(n, { b, rest: b.quaternion.clone(), w, wi: w.clone().invert() }) }
    }
    return m
  }, [scene])
  useEffect(() => { scene.traverse((o) => { o.castShadow = true; o.frustumCulled = false }) }, [scene])
  /** 뼈 n 을 쉬는 자세에서 모델 축 기준 회전 R 만큼 돌린다 */
  const turn = (n: string, R: THREE.Quaternion) => { const k = bones.get(n); if (k) k.b.quaternion.copy(k.rest).multiply(q.copy(k.wi).multiply(R).multiply(k.w)) }

  useFrame(({ clock }, dt) => {
    const g = gilaAt(world.t), t = clock.elapsedTime
    grp.current.position.set(g.x, g.y, g.z)
    grp.current.rotation.set(0, g.facing + Math.PI, 0)
    // 멈출 때는 발을 디딘 채로 서서히 가라앉는다
    walk.current += ((g.moving ? 1 : 0) - walk.current) * Math.min(1, dt * 4)
    const k = walk.current, p = g.walk * 5.2, sway = Math.sin(p) * 0.16 * k
    turn(SPINE, r.setFromAxisAngle(UP, sway))
    turn(CHEST, r.setFromAxisAngle(UP, -sway * 1.9))
    turn(NECK, r.setFromAxisAngle(UP, sway * 0.6 + Math.sin(t * 0.4) * 0.25 * (1 - k)))
    turn(HEAD, r.setFromAxisAngle(UP, sway * 0.4 + Math.sin(t * 0.4) * 0.2 * (1 - k)))
    TAIL.forEach((n, i) => turn(n, r.setFromAxisAngle(UP, Math.sin(p - 0.9 - i * 0.8) * 0.26 * k + Math.sin(t * 0.7 - i) * 0.08)))
    for (const [n, side, off] of LEGS) {
      const ph = p + off, swing = Math.sin(ph) * 0.5 * k, lift = Math.max(0, Math.cos(ph)) * 0.3 * k
      turn(n, r.setFromAxisAngle(UP, side * swing).multiply(q.setFromAxisAngle(FWD, side * lift)))
    }
  })

  return (
    <group ref={grp}>
      <primitive object={scene} scale={SIZE} position={[0, 43 * SIZE + 0.02, -0.5]} />
    </group>
  )
}
useGLTF.preload(URL)

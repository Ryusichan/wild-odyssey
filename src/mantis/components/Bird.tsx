import { forwardRef, useEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import { useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'

// 모델: "Bird low poly Animation" by carbofos (CC BY 4.0, sketchfab.com/carbofos). 날갯짓은 직접 넣었다.
const URL = import.meta.env.BASE_URL + 'models/bird/bird.glb'

/** 접힌 날개(몸 옆에 세로로 붙은 판)를 옆으로 눕혀 펴는 회전: 긴 쪽은 바깥으로, 얇은 쪽은 위로 */
const SPREAD = [1, -1].map((sd) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -sd, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-sd, 0, 0))))
const WINGS = ['Cube002_6', 'Cube001_5'], AXIS = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion()

/** 날개를 든 각도. 게임과 보기 화면이 프레임마다 적는다 (0 수평, 양수면 위로) */
export const birdWing = { v: 0 }

/**
 * 파란 새. 앞은 +z. 모델에는 서서 깜빡이는 움직임만 들어 있어서,
 * 날 때(fly)는 몸을 앞으로 눕히고 날개 마디를 직접 펴서 birdWing.v 만큼 든다.
 */
export const Bird = forwardRef<THREE.Group, JSX.IntrinsicElements['group'] & { fly?: boolean }>(({ fly = true, ...props }, ref) => {
  const { scene, animations } = useGLTF(URL)
  const { actions, names } = useAnimations(animations, scene)
  useEffect(() => {
    scene.traverse((o) => { o.castShadow = true })
    actions[names[0]]?.reset().play()
  }, [actions, names, scene])
  // useAnimations 의 갱신 뒤에 돌아서 날개를 덮어쓴다
  useFrame(() => {
    if (!fly) return
    WINGS.forEach((name, i) => {
      const w = scene.getObjectByName(name)
      if (!w) return
      w.quaternion.copy(SPREAD[i]).premultiply(q.setFromAxisAngle(AXIS, (i ? -1 : 1) * (0.1 + birdWing.v)))
      w.scale.set(0.15, 0.63, 0.85)
    })
  })
  return (
    <group ref={ref} {...props}>
      <group rotation={[fly ? 0.9 : 0, 0, 0]}>
        <primitive object={scene} scale={0.72} position={[0, fly ? -0.5 : 0.85, 0]} />
      </group>
    </group>
  )
})
useGLTF.preload(URL)

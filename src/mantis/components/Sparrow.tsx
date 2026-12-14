import { forwardRef } from 'react'
import * as THREE from 'three'

const brown = new THREE.MeshStandardMaterial({ color: '#b98350', roughness: 0.8 })
const crown = new THREE.MeshStandardMaterial({ color: '#8f5229', roughness: 0.8 })
const wingMat = new THREE.MeshStandardMaterial({ color: '#94623a', roughness: 0.8 })
const tipMat = new THREE.MeshStandardMaterial({ color: '#6e452a', roughness: 0.8 })
const cream = new THREE.MeshStandardMaterial({ color: '#f6ead4', roughness: 0.9 })
const beak = new THREE.MeshStandardMaterial({ color: '#f5b338', roughness: 0.5 })
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })
const ink = new THREE.MeshBasicMaterial({ color: '#1d150f' })
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' })
const blush = new THREE.MeshBasicMaterial({ color: '#ff9d8a', transparent: true, opacity: 0.6 })

/**
 * 참새: 통통하고 둥근 몸, 큰 눈, 밤색 모자, 흰 뺨의 검은 점. 앞은 +z.
 * 자식 1번과 2번이 날개다 (rotation.z 로 친다).
 */
export const Sparrow = forwardRef<THREE.Group, JSX.IntrinsicElements['group']>((props, ref) => (
  <group ref={ref} {...props}>
    <mesh scale={[1.3, 1.2, 1.55]} material={brown} castShadow><sphereGeometry args={[1, 20, 14]} /></mesh>
    {[1, -1].map((sd) => (
      <group key={sd} position={[0.85 * sd, 0.45, -0.1]}>
        <mesh position={[1.25 * sd, 0, 0]} scale={[1.45, 0.14, 0.95]} material={wingMat} castShadow><sphereGeometry args={[1, 14, 8]} /></mesh>
        <mesh position={[2.1 * sd, -0.02, -0.25]} scale={[0.85, 0.11, 0.6]} material={tipMat} castShadow><sphereGeometry args={[1, 12, 8]} /></mesh>
      </group>
    ))}
    <group>
      {/* 배와 꼬리 */}
      <mesh position={[0, -0.42, 0.42]} scale={[0.98, 0.85, 1.15]} material={cream}><sphereGeometry args={[1, 16, 12]} /></mesh>
      <mesh position={[0, 0.15, -1.9]} rotation={[0.25, 0, 0]} scale={[0.6, 0.1, 1]} material={tipMat} castShadow><sphereGeometry args={[1, 10, 6]} /></mesh>
      {/* 큰 머리 */}
      <group position={[0, 0.95, 1.2]}>
        <mesh material={brown} castShadow><sphereGeometry args={[1.08, 20, 14]} /></mesh>
        <mesh rotation={[-0.35, 0, 0]} material={crown}><sphereGeometry args={[1.11, 20, 10, 0, Math.PI * 2, 0, 0.95]} /></mesh>
        <mesh position={[0, -0.4, 0.36]} scale={[0.92, 0.66, 0.78]} material={cream}><sphereGeometry args={[1, 16, 10]} /></mesh>
        <mesh position={[0, -0.05, 1.06]} rotation={[Math.PI / 2, 0, 0]} scale={[1.2, 1, 0.9]} material={beak}><coneGeometry args={[0.26, 0.6, 10]} /></mesh>
        {[1, -1].map((sd) => (
          <group key={sd}>
            <group position={[0.52 * sd, 0.22, 0.82]} rotation={[0, 0.5 * sd, 0]}>
              <mesh scale={[1, 1.12, 0.55]} material={white}><sphereGeometry args={[0.34, 16, 12]} /></mesh>
              <mesh position={[0, -0.01, 0.1]} scale={[1, 1.12, 0.5]} material={ink}><sphereGeometry args={[0.24, 14, 10]} /></mesh>
              <mesh position={[0.08, 0.1, 0.2]} material={glint}><sphereGeometry args={[0.075, 8, 6]} /></mesh>
            </group>
            <mesh position={[0.86 * sd, -0.3, 0.52]} rotation={[0, 1.0 * sd, 0]} material={ink}><circleGeometry args={[0.17, 12]} /></mesh>
            <mesh position={[0.66 * sd, -0.42, 0.82]} rotation={[0, 0.7 * sd, 0]} scale={[1, 0.7, 1]} material={blush}><circleGeometry args={[0.17, 12]} /></mesh>
            <mesh position={[0.4 * sd, -1.95, -0.9]} material={beak}><sphereGeometry args={[0.2, 8, 6]} /></mesh>
          </group>
        ))}
      </group>
    </group>
  </group>
))

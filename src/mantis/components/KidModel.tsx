import { forwardRef, useImperativeHandle, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bake, fuse, modelUrl, smallest } from '../../shared/models'

/** 움직일 수 있는 마디 */
export interface KidRig { spine: THREE.Bone; legL: THREE.Bone; legR: THREE.Bone; armL: THREE.Bone; armR: THREE.Bone }

/** 아이의 키 (직접 만든 아이와 어깨 높이가 비슷하게) */
export const KID_H = 22

/**
 * 내려받은 아이 모델 (둘 다 micaelsampaio, CC BY 4.0). 뼈대가 없는 한 덩어리라서 여기서 뼈대를 심는다.
 * 키에 대한 비율: hip 골반 높이, band 골반에서 섞이는 폭, arm 팔이 시작되는 좌우 거리(섞이는 구간), sh 어깨 높이, hx 다리 사이 반폭.
 */
const MODELS = [
  { name: 'kid/boy', hip: 0.47, band: 0.035, arm: [0.1, 0.135], sh: 0.75, hx: 0.045 },
  { name: 'kid/child', hip: 0.4, band: 0.035, arm: [0.09, 0.125], sh: 0.66, hx: 0.045 },
]
export const KID_MODELS = MODELS.length

function build(scene: THREE.Object3D, o: (typeof MODELS)[number]) {
  const parts = bake(scene)
  // 발이 y=0, 얼굴(가장 작은 조각인 입)이 +z, 키가 KID_H 가 되게 맞춘다. 팔을 벌리고 있어 좌우(x)가 앞뒤보다 넓다
  const box = new THREE.Box3()
  for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!) }
  const c = box.getCenter(new THREE.Vector3()), k = KID_H / (box.max.y - box.min.y)
  const fit = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeRotationY(smallest(parts).z > c.z ? 0 : Math.PI)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z))
  const { geo, mats } = fuse(parts, fit)
  const pos = geo.attributes.position, n = pos.count
  const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4)
  const hip = o.hip * KID_H, band = o.band * KID_H
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), left = x > 0
    // 팔: 몸통 바깥쪽. 다리: 골반 아래. 나머지는 윗몸 (골반 근처와 어깨는 부드럽게 섞는다)
    const a = THREE.MathUtils.smoothstep(Math.abs(x), o.arm[0] * KID_H, o.arm[1] * KID_H)
    const l = (1 - a) * (1 - THREE.MathUtils.smoothstep(y, hip - band, hip + band))
    idx.set([1, left ? 2 : 3, left ? 4 : 5, 0], i * 4)
    wt.set([1 - a - l, l, a, 0], i * 4)
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4))
  const bone = (parent: THREE.Object3D, x: number, y: number) => { const b = new THREE.Bone(); b.position.set(x, y, 0); parent.add(b); return b }
  // 받은 모델은 빛을 받지 않는 재질이라 정원의 빛과 그림자를 받도록 바꾼다
  const lit = mats.map((m) => new THREE.MeshStandardMaterial({ map: (m as THREE.MeshBasicMaterial).map, roughness: 0.85 }))
  const mesh = new THREE.SkinnedMesh(geo, lit)
  const root = bone(mesh, 0, hip), spine = bone(root, 0, 0)
  const legL = bone(root, o.hx * KID_H, 0), legR = bone(root, -o.hx * KID_H, 0)
  const armL = bone(spine, o.arm[0] * KID_H, o.sh * KID_H - hip), armR = bone(spine, -o.arm[0] * KID_H, o.sh * KID_H - hip)
  mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton([root, spine, legL, legR, armL, armR]))
  mesh.castShadow = true
  mesh.frustumCulled = false
  return { mesh, rig: { spine, legL, legR, armL, armR } as KidRig }
}

/** 뼈대를 심은 아이 모델 한 명. ref 로 마디를 내준다 */
export const KidModel = forwardRef<KidRig, { index: number }>(({ index }, ref) => {
  const { scene } = useGLTF(modelUrl(MODELS[index].name))
  const made = useMemo(() => build(scene, MODELS[index]), [scene, index])
  useImperativeHandle(ref, () => made.rig, [made])
  return <primitive object={made.mesh} />
})
MODELS.forEach((m) => useGLTF.preload(modelUrl(m.name)))

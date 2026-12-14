import { forwardRef, useImperativeHandle, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bake, fuse, modelUrl, smallest } from '../../shared/models'

/** 움직일 수 있는 마디. hip 은 서 있을 때 골반 높이(다리 길이), 무릎은 그 절반에 있다 */
export interface KidRig {
  root: THREE.Bone; spine: THREE.Bone; head: THREE.Bone
  legL: THREE.Bone; legR: THREE.Bone; kneeL: THREE.Bone; kneeR: THREE.Bone
  footL: THREE.Bone; footR: THREE.Bone
  armL: THREE.Bone; armR: THREE.Bone; elbowL: THREE.Bone; elbowR: THREE.Bone
  /** 허벅지 길이, 정강이 길이(무릎에서 발목), 발목 높이 */
  hip: number; thigh: number; shin: number; ankle: number
}

/** 아이의 키 (직접 만든 아이와 어깨 높이가 비슷하게) */
export const KID_H = 22

/**
 * 내려받은 아이 모델 (둘 다 micaelsampaio, CC BY 4.0). 뼈대가 없는 한 덩어리라서 여기서 뼈대를 심는다.
 * 키에 대한 비율: hip 골반 높이, band 골반에서 섞이는 폭, arm 팔이 시작되는 좌우 거리(섞이는 구간), sh 어깨 높이, hx 다리 사이 반폭.
 */
const MODELS = [
  { name: 'kid/boy', hip: 0.47, band: 0.035, arm: [0.1, 0.135], elbow: 0.185, sh: 0.75, neck: 0.79, hx: 0.045 },
  { name: 'kid/child', hip: 0.4, band: 0.035, arm: [0.09, 0.125], elbow: 0.16, sh: 0.66, neck: 0.72, hx: 0.045 },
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
  const hip = o.hip * KID_H, band = o.band * KID_H, knee = hip / 2, neck = o.neck * KID_H, elbow = o.elbow * KID_H, ankle = 0.045 * KID_H
  const ss = THREE.MathUtils.smoothstep
  // 마디 번호: 0 골반, 1 윗몸, 2 머리, 3·4 허벅지, 5·6 정강이, 7·8 위팔, 9·10 아래팔, 11·12 발 (왼쪽이 +x)
  const w = new Float32Array(13), order = Array.from({ length: 13 }, (_, k) => k)
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), sd = x > 0 ? 0 : 1
    w.fill(0)
    // 팔: 몸통 바깥쪽(팔꿈치에서 위·아래로 나뉜다). 다리: 골반 아래(무릎에서 나뉜다). 머리: 목 위. 나머지는 윗몸. 경계는 부드럽게 섞는다
    const a = ss(Math.abs(x), o.arm[0] * KID_H, o.arm[1] * KID_H), fore = ss(Math.abs(x), elbow - band * 0.6, elbow + band * 0.6)
    const l = (1 - a) * (1 - ss(y, hip - band, hip + band)), shin = 1 - ss(y, knee - band * 0.7, knee + band * 0.7)
    const up = 1 - a - l, h = ss(y, neck - band * 0.5, neck + band * 0.5)
    w[7 + sd] = a * (1 - fore); w[9 + sd] = a * fore
    const ft = 1 - ss(y, ankle - 0.3, ankle + 0.5)
    w[3 + sd] = l * (1 - shin); w[5 + sd] = l * shin * (1 - ft); w[11 + sd] = l * shin * ft
    w[2] = up * h; w[1] = up * (1 - h)
    order.sort((p, q) => w[q] - w[p])
    const sum = w[order[0]] + w[order[1]] + w[order[2]] + w[order[3]]
    for (let k = 0; k < 4; k++) { idx[i * 4 + k] = order[k]; wt[i * 4 + k] = w[order[k]] / sum }
  }
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4))
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(wt, 4))
  const bone = (parent: THREE.Object3D, x: number, y: number) => { const b = new THREE.Bone(); b.position.set(x, y, 0); parent.add(b); return b }
  // 받은 모델은 빛을 받지 않는 재질이라 정원의 빛과 그림자를 받도록 바꾼다
  const lit = mats.map((m) => new THREE.MeshStandardMaterial({ map: (m as THREE.MeshBasicMaterial).map, roughness: 0.85 }))
  const mesh = new THREE.SkinnedMesh(geo, lit)
  const root = bone(mesh, 0, hip), spine = bone(root, 0, 0), head = bone(spine, 0, neck - hip)
  const hx = o.hx * KID_H, sx = o.arm[0] * KID_H, sy = o.sh * KID_H - hip
  const legL = bone(root, hx, 0), legR = bone(root, -hx, 0), kneeL = bone(legL, 0, -knee), kneeR = bone(legR, 0, -knee)
  const footL = bone(kneeL, 0, ankle - knee), footR = bone(kneeR, 0, ankle - knee)
  const armL = bone(spine, sx, sy), armR = bone(spine, -sx, sy)
  // 팔은 비스듬히 벌린 자세로 만들어져 있다: 팔꿈치는 그 기울기를 따라 내려간 자리
  const elbowL = bone(armL, elbow - sx, -(elbow - sx)), elbowR = bone(armR, -(elbow - sx), -(elbow - sx))
  mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton([root, spine, head, legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, footL, footR]))
  mesh.castShadow = true
  mesh.frustumCulled = false
  return { mesh, rig: { root, spine, head, legL, legR, kneeL, kneeR, armL, armR, elbowL, elbowR, footL, footR, hip, thigh: hip - knee, shin: knee - ankle, ankle } as KidRig }
}

/** 뼈대를 심은 아이 모델 한 명. ref 로 마디를 내준다 */
export const KidModel = forwardRef<KidRig, { index: number }>(({ index }, ref) => {
  const { scene } = useGLTF(modelUrl(MODELS[index].name))
  const made = useMemo(() => build(scene, MODELS[index]), [scene, index])
  useImperativeHandle(ref, () => made.rig, [made])
  return <primitive object={made.mesh} />
})
MODELS.forEach((m) => useGLTF.preload(modelUrl(m.name)))

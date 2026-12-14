import { forwardRef, useImperativeHandle, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { modelUrl } from '../../shared/models'

/**
 * 움직일 수 있는 마디. 모델의 뼈를 직접 돌리지 않고 이 손잡이를 돌린 뒤 apply() 를 부른다.
 * 손잡이의 축은 아이가 +z 를 보고 선 자세 기준이다 (x 왼쪽, y 위). 0 이면 다리는 곧게 아래로,
 * 팔은 45도로 비스듬히 벌린 자세다 (왼쪽이 +x).
 */
export interface KidRig {
  root: THREE.Object3D; spine: THREE.Object3D; head: THREE.Object3D
  legL: THREE.Object3D; legR: THREE.Object3D; kneeL: THREE.Object3D; kneeR: THREE.Object3D
  footL: THREE.Object3D; footR: THREE.Object3D
  armL: THREE.Object3D; armR: THREE.Object3D; elbowL: THREE.Object3D; elbowR: THREE.Object3D
  /** 허벅지 길이, 정강이 길이(무릎에서 발목), 발목 높이 */
  thigh: number; shin: number; ankle: number
  /** 손잡이의 값을 뼈에 옮긴다 */
  apply: () => void
}

/** 아이의 키 */
export const KID_H = 22

export interface KidColors { skin: string; shirt: string; shorts: string; shoe: string; hair: string; bun: boolean }

/** 내려받은 아이 (Bhushan, CC BY 4.0). 뼈대가 들어 있다. 재질 이름 → 어느 색을 입힐지 */
const NAME = 'kid/kid'
const PART: Record<string, keyof KidColors> = {
  'Material.001': 'skin', 'Material.003': 'shoe', 'Material.004': 'shorts', 'Material.005': 'shirt',
  'Material.006': 'hair', 'Material.012': 'hair', 'Material.013': 'hair',
}

const HAIR = 'Material.006', TIE = 'Material.013', BELT = 'Material.014'

interface Joint { o: THREE.Object3D; bones: { b: THREE.Bone; pinv: THREE.Quaternion; wc: THREE.Quaternion }[] }
const ID = new THREE.Quaternion(), d = new THREE.Quaternion(), v = new THREE.Vector3()

/** 서로 붙어 있는 덩어리 가운데 가장 큰 것만 남긴다 (머리카락에서 똥머리를 떼어 짧은 머리로) */
function biggest(g: THREE.BufferGeometry) {
  const pos = g.attributes.position, idx = g.index!, n = pos.count
  const par = Array.from({ length: n }, (_, i) => i), seen = new Map<string, number>()
  const find = (x: number) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x }
  for (let i = 0; i < n; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`, o = seen.get(k)
    if (o === undefined) seen.set(k, i); else par[i] = o
  }
  for (let t = 0; t < idx.count; t += 3) { const a = find(idx.getX(t)); par[find(idx.getX(t + 1))] = a; par[find(idx.getX(t + 2))] = a }
  const size = new Map<number, number>()
  for (let i = 0; i < n; i++) size.set(find(i), (size.get(find(i)) ?? 0) + 1)
  const keep = [...size].sort((p, q) => q[1] - p[1])[0][0], out: number[] = []
  for (let t = 0; t < idx.count; t += 3) if (find(idx.getX(t)) === keep) out.push(idx.getX(t), idx.getX(t + 1), idx.getX(t + 2))
  g.setIndex(out)
  // 얼굴 옆으로 길게 내려온 머리는 귀 위까지, 뒷머리는 목덜미까지 올린다
  for (let i = 0; i < n; i++) pos.setY(i, Math.max(pos.getY(i), pos.getZ(i) > -0.05 ? 2.03 : 1.92))
}

function build(scene: THREE.Object3D, pal: KidColors) {
  const src = cloneSkinned(scene)
  const meshes: THREE.SkinnedMesh[] = []
  src.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh) })
  // 조각마다 재질이 따로라 그리는 횟수가 많다: 색을 꼭짓점에 칠해 한 덩어리로 합친다
  const col = new THREE.Color()
  const geos = meshes.filter((m) => pal.bun || (m.material as THREE.Material).name !== TIE).map((m) => {
    const mat = m.material as THREE.MeshStandardMaterial, part = PART[mat.name]
    if (part) col.set(pal[part] as string); else if (!pal.bun && mat.name === BELT) col.set(pal.shirt); else col.copy(mat.color)
    const g = m.geometry.clone(), n = g.attributes.position.count, c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) col.toArray(c, i * 3)
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k)
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    if (!pal.bun && mat.name === HAIR) biggest(g)
    return g
  })
  const first = meshes[0]
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }))
  first.parent!.add(mesh)
  mesh.bind(first.skeleton, first.bindMatrix)
  for (const m of meshes) m.removeFromParent()
  mesh.castShadow = true
  mesh.frustumCulled = false

  // 뼈 이름 (점과 끝의 번호를 뗀다)
  const bones = new Map<string, THREE.Bone>()
  for (const b of first.skeleton.bones) bones.set(b.name.replace(/\./g, '').replace(/_\d+$/, ''), b)
  const B = (k: string) => { const b = bones.get(k); if (!b) throw new Error(`kid bone ${k}`); return b }

  // 키가 KID_H, 발이 y=0, 얼굴이 +z 가 되게 맞춘다
  const holder = new THREE.Group()
  holder.add(src)
  holder.updateMatrixWorld(true)
  mesh.computeBoundingBox()
  const box = mesh.boundingBox!.clone().applyMatrix4(mesh.matrixWorld), c = box.getCenter(new THREE.Vector3())
  const wp = (b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3())
  const turn = wp(B('toeL')).z > wp(B('footL')).z ? 0 : Math.PI, k = KID_H / (box.max.y - box.min.y)
  holder.scale.setScalar(k)
  holder.rotation.y = turn
  holder.position.set(-c.x, -box.min.y, -c.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn).multiplyScalar(k)
  holder.updateMatrixWorld(true)

  // 기준 자세: 다리는 곧게 아래, 팔은 45도. 모델이 서 있는 자세에서 그리로 가는 회전을 뼈마다 구해 둔다
  const wq = (b: THREE.Object3D) => b.getWorldQuaternion(new THREE.Quaternion())
  const canon = new Map<THREE.Object3D, THREE.Quaternion>()
  const straighten = (b: THREE.Bone, to: THREE.Vector3) => {
    const from = wp(b.children[0]).sub(wp(b)).normalize()
    canon.set(b, new THREE.Quaternion().setFromUnitVectors(from, to.normalize()).multiply(wq(b)))
  }
  const left = wp(B('thighL')).x > 0 ? 'L' : 'R', right = left === 'L' ? 'R' : 'L'
  for (const sd of [left, right]) {
    const x = sd === left ? 1 : -1
    straighten(B('thigh' + sd), new THREE.Vector3(0, -1, 0)); straighten(B('shin' + sd), new THREE.Vector3(0, -1, 0))
    straighten(B('upper_arm' + sd), new THREE.Vector3(x, -1, 0)); straighten(B('forearm' + sd), new THREE.Vector3(x, -1, 0))
  }
  const joints: Joint[] = []
  const joint = (...names: string[]) => {
    const o = new THREE.Object3D()
    joints.push({ o, bones: names.map((n) => { const b = B(n); return { b, pinv: (canon.get(b.parent!) ?? wq(b.parent!)).clone().invert(), wc: canon.get(b) ?? wq(b) } }) })
    return o
  }
  const root = joint('spine'), spine = joint('spine001', 'spine002', 'spine003'), head = joint('spine004', 'spine005')
  const legL = joint('thigh' + left), legR = joint('thigh' + right), kneeL = joint('shin' + left), kneeR = joint('shin' + right)
  const footL = joint('foot' + left), footR = joint('foot' + right)
  const armL = joint('upper_arm' + left), armR = joint('upper_arm' + right), elbowL = joint('forearm' + left), elbowR = joint('forearm' + right)

  // 골반: 손잡이의 위치는 엉덩관절의 높이(y)와 앞뒤(z)다
  const rb = B('spine'), rest = wp(rb), hipAt = wp(B('thigh' + left)), kneeAt = wp(B('shin' + left)), footAt = wp(B('foot' + left))
  const inv = rb.parent!.matrixWorld.clone().invert()
  const apply = () => {
    rb.position.set(rest.x, root.position.y + rest.y - hipAt.y, rest.z + root.position.z).applyMatrix4(inv)
    for (const j of joints) {
      const n = j.bones.length
      if (n > 1) d.copy(ID).slerp(j.o.quaternion, 1 / n); else d.copy(j.o.quaternion)
      for (const { b, pinv, wc } of j.bones) b.quaternion.copy(pinv).multiply(d).multiply(wc)
      j.bones[0].b.scale.copy(j.o.scale)
    }
  }
  root.position.set(0, hipAt.y, 0)
  apply()
  const rig: KidRig = { root, spine, head, legL, legR, kneeL, kneeR, footL, footR, armL, armR, elbowL, elbowR, thigh: v.copy(hipAt).distanceTo(kneeAt), shin: kneeAt.distanceTo(footAt), ankle: footAt.y, apply }
  return { holder, rig }
}

/** 아이 한 명. 색만 바꿔 여러 아이로 쓴다. ref 로 마디를 내준다 */
export const KidModel = forwardRef<KidRig, { colors: KidColors }>(({ colors }, ref) => {
  const { scene } = useGLTF(modelUrl(NAME))
  const made = useMemo(() => build(scene, colors), [scene, colors])
  useImperativeHandle(ref, () => made.rig, [made])
  return <primitive object={made.holder} />
})
useGLTF.preload(modelUrl(NAME))

import { forwardRef, useImperativeHandle, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { modelUrl } from '../../shared/models'
import { measure, type Skin } from './cling'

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
  /**
   * apply() 뒤에 부른다: 팔(0 오른팔, 1 왼팔)의 어깨·팔꿈치를 풀어 손목을 to(월드 좌표)로 보낸다.
   * grab 이면 손을 감추고(큰 손을 따로 그린다) 모자라는 만큼 팔을 늘인다. 아니면 손을 그대로 둔다(자루를 쥔 손).
   * 실제 손목 자리를 to 에 돌려준다.
   */
  reach: (arm: number, to: THREE.Vector3, grab: boolean) => void
  /** apply() 뒤에 부른다: 팔 arm 의 손가락을 말아 쥔다 (0 편 손 ~ 1 주먹) */
  grip: (arm: number, k: number) => void
  /** 오른팔(팔 0)이 붙은 쪽: 아이 기준 x 의 부호 */
  side: number
  /** 두 어깨의 가운데 (월드 좌표) */
  chest: (out: THREE.Vector3) => THREE.Vector3
  /** 몸의 겉면 (붙어 오르는 사마귀를 그 위에 그린다) */
  skin: Skin
}

/** 아이의 키 */
export const KID_H = 22

export interface KidColors { skin: string; shirt: string; shorts: string; shoe: string; hair: string; bun: boolean; /** 모자와 채집통 없이 (어른) */ plain?: boolean }

/** 내려받은 아이 (Bhushan, CC BY 4.0). 뼈대가 들어 있다. 재질 이름 → 어느 색을 입힐지 */
const NAME = 'kid/kid'
const PART: Record<string, keyof KidColors> = {
  'Material.001': 'skin', 'Material.003': 'shoe', 'Material.004': 'shorts', 'Material.005': 'shirt',
  'Material.006': 'hair', 'Material.012': 'hair', 'Material.013': 'hair',
}

const HAIR = 'Material.006', TIE = 'Material.013', BELT = 'Material.014', BODY = 'Material.001', SOCK = 'Material.002'
/** 남자아이 반바지가 내려오는 높이 (모델 단위, 무릎 바로 위) */
const SHORTS = 0.8

/** 손가락 한 마디가 다 말렸을 때의 각 */
const GRIP = 1.3

interface Joint { o: THREE.Object3D; bones: { b: THREE.Bone; pinv: THREE.Quaternion; wc: THREE.Quaternion }[] }
const ID = new THREE.Quaternion(), d = new THREE.Quaternion(), v = new THREE.Vector3()
const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), dir = new THREE.Vector3(), pole = new THREE.Vector3()
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion()

/** 뼈 b 가 자식 쪽으로 뻗은 방향을 to 쪽으로 돌린다 (월드 좌표) */
function aim(b: THREE.Object3D, child: THREE.Object3D, to: THREE.Vector3) {
  b.updateWorldMatrix(true, true)
  b.getWorldPosition(p0)
  child.getWorldPosition(p1).sub(p0).normalize()
  d.setFromUnitVectors(p1, p2.copy(to).sub(p0).normalize())
  // 지금의 월드 회전을 먼저 읽어 둔다 (quaternion 을 바꾼 뒤에 읽으면 바뀐 값이 섞인다)
  b.getWorldQuaternion(q1)
  b.quaternion.copy(b.parent!.getWorldQuaternion(q0).invert()).multiply(d).multiply(q1)
}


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

/** 남자아이 몸: 잘록한 허리를 펴고, 바지 통이 되는 허벅지를 조금 넓힌다 */
function boyish(g: THREE.BufferGeometry, body: boolean) {
  const pos = g.attributes.position, ss = THREE.MathUtils.smoothstep
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    if (Math.abs(x) > 0.4) continue
    const waist = ss(y, 1.1, 1.3) * (1 - ss(y, 1.4, 1.6))
    let kx = 1 + 0.14 * waist, kz = 1 + 0.08 * waist, cx = 0
    if (body && y > SHORTS - 0.03 && y < 1.05) { cx = Math.sign(x) * 0.17; kx = kz = 1.16 }
    pos.setXYZ(i, cx + (x - cx) * kx, y, z * kz)
  }
}

/** 겉면은 여자아이·남자아이 모양마다 한 번만 재고, 뼈만 바꿔 끼운다 */
const skins = new Map<boolean, Skin>()

function build(scene: THREE.Object3D, pal: KidColors) {
  const src = cloneSkinned(scene)
  const meshes: THREE.SkinnedMesh[] = []
  src.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(o as THREE.SkinnedMesh) })
  // 조각마다 재질이 따로라 그리는 횟수가 많다: 색을 꼭짓점에 칠해 한 덩어리로 합친다
  const col = new THREE.Color()
  const geos = meshes.filter((m) => pal.bun || (m.material as THREE.Material).name !== TIE).map((m) => {
    const mat = m.material as THREE.MeshStandardMaterial, part = PART[mat.name], boy = !pal.bun
    let g = m.geometry.clone()
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k)
    if (boy && mat.name === HAIR) biggest(g)
    if (boy) boyish(g, mat.name === BODY)
    // 면마다 색을 따로 칠할 수 있게 꼭짓점을 나눈다
    g = g.toNonIndexed()
    const pos = g.attributes.position, n = pos.count, c = new Float32Array(n * 3)
    for (let i = 0; i < n; i += 3) {
      if (part) col.set(pal[part] as string); else if (boy && mat.name === BELT) col.set(pal.shirt); else if (boy && mat.name === SOCK) col.set('#ffffff'); else col.copy(mat.color)
      // 남자아이: 허벅지를 무릎 위까지 바지 색으로 칠해 긴 반바지로 만든다
      const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, x = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
      if (boy && mat.name === BODY && y > SHORTS && y < 1.1 && Math.abs(x) < 0.4) col.set(pal.shorts)
      for (let k = 0; k < 3; k++) col.toArray(c, (i + k) * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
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

  // 겉면을 잰다: 발, 정강이, 허벅지, 몸통 다섯 토막, 머리
  const turnL = wp(B('thighL')).x > 0 ? 'L' : 'R', sides = [turnL, turnL === 'L' ? 'R' : 'L']
  const measured = () => {
    const mid = wp(B('thighL')).add(wp(B('thighR'))).multiplyScalar(0.5), hb = wp(B('spine005'))
    const pts = ['spine001', 'spine002', 'spine003', 'spine004', 'spine005'].map((n) => wp(B(n)))
    const trunk: [THREE.Object3D, THREE.Vector3, THREE.Vector3][] = []
    let lo = mid, bone = B('spine')
    pts.forEach((q, i) => { if (q.y > lo.y + 0.3) { trunk.push([bone, lo, q]); lo = q } bone = B(`spine00${i + 1}`) })
    trunk.push([bone, lo, new THREE.Vector3(hb.x, KID_H, hb.z)])
    const legs = sides.map((sd) => { const hip = wp(B('thigh' + sd)).setY(mid.y), knee = wp(B('shin' + sd)), ankle = wp(B('foot' + sd)); return [[B('foot' + sd), ankle.clone().setY(0), ankle], [B('shin' + sd), ankle, knee], [B('thigh' + sd), knee, hip]] as [THREE.Object3D, THREE.Vector3, THREE.Vector3][] })
    const arms = sides.flatMap((sd) => { const a = wp(B('upper_arm' + sd)), e = wp(B('forearm' + sd)), h = wp(B('hand' + sd)); return [[a, e], [e, h], [h, h.clone().multiplyScalar(2).sub(e)]] as [THREE.Vector3, THREE.Vector3][] })
    return measure(mesh.geometry.attributes.position.count, (i, out) => { mesh.getVertexPosition(i, out).applyMatrix4(mesh.matrixWorld) }, legs, trunk, arms, B('spine005'), new THREE.Vector3(hb.x, KID_H, hb.z), KID_H, mesh, holder)
  }
  if (!skins.has(pal.bun)) skins.set(pal.bun, measured())
  const sk = skins.get(pal.bun)!, own = <T extends { bone: THREE.Object3D }>(l: T) => ({ ...l, bone: B(l.bone.name.replace(/\./g, '').replace(/_\d+$/, '')) })
  const skin: Skin = { ...sk, legs: [sk.legs[0].map(own), sk.legs[1].map(own)], trunk: sk.trunk.map(own), head: B('spine005'), mesh, body: holder }

  // 여름방학 채집 차림: 밀짚모자(남자아이)와 어깨에 가로질러 멘 채집통. 뼈에 붙여 함께 움직인다
  const prop = (bone: THREE.Bone, o: THREE.Object3D) => { holder.parent?.remove(o); o.updateMatrixWorld(true); bone.attach(o) }
  const top = wp(B('spine005')), sh = wp(B('upper_armR')), sh2 = wp(B('upper_armL')), hipL = wp(B('thighL')), hipR = wp(B('thighR'))
  const lx = sh.x > sh2.x ? sh2 : sh, hp = hipL.x > hipR.x ? hipL : hipR
  if (!pal.bun && !pal.plain) {
    const hat = new THREE.Group(), straw = new THREE.MeshStandardMaterial({ color: '#f3d98b', roughness: 0.9 })
    const crown = new THREE.Mesh(new THREE.SphereGeometry(2.75, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), straw)
    crown.scale.y = 0.85
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 5.0, 0.22, 28), straw)
    const band = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.84, 0.55, 24, 1, true), new THREE.MeshStandardMaterial({ color: pal.shoe, roughness: 0.8 }))
    band.position.y = 0.38
    hat.add(crown, brim, band)
    hat.traverse((o) => { o.castShadow = true })
    hat.position.set(0, KID_H - 2.1, top.z - 0.35)
    hat.rotation.x = -0.14
    prop(B('spine005'), hat)
  }
  if (!pal.plain) {
    const bag = new THREE.Group(), green = new THREE.MeshStandardMaterial({ color: '#58b368', roughness: 0.6 })
    const mid = lx.clone().add(hp).multiplyScalar(0.5), len = lx.distanceTo(hp) / 2 + 0.9
    const tilt = new THREE.Group(), strap = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 28), new THREE.MeshStandardMaterial({ color: '#f4f1e8', roughness: 0.8 }))
    strap.rotation.y = Math.PI / 2
    strap.scale.set(1.5, len, 1.6)
    tilt.rotation.z = Math.atan2(hp.x - lx.x, lx.y - hp.y)
    tilt.position.set(mid.x, mid.y + 0.3, mid.z + 0.2)
    tilt.add(strap)
    bag.add(tilt)
    prop(B('spine003'), bag)
    // 채집통: 초록 뚜껑과 바닥, 속이 비치는 통
    const box = new THREE.Group()
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, 1.5), new THREE.MeshStandardMaterial({ color: '#dff5e4', roughness: 0.3, transparent: true, opacity: 0.75 }))
    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.4, 1.7), green), base = lid.clone()
    lid.position.y = 1.0; base.position.y = -1.0
    box.add(body, lid, base)
    box.traverse((o) => { o.castShadow = true })
    box.position.set(hp.x + 1.9, hp.y - 0.6, hp.z + 0.4)
    box.rotation.y = 0.3
    prop(B('spine'), box)
  }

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
    rb.position.set(rest.x + root.position.x, root.position.y + rest.y - hipAt.y, rest.z + root.position.z).applyMatrix4(inv)
    for (const j of joints) {
      const n = j.bones.length
      if (n > 1) d.copy(ID).slerp(j.o.quaternion, 1 / n); else d.copy(j.o.quaternion)
      for (const { b, pinv, wc } of j.bones) b.quaternion.copy(pinv).multiply(d).multiply(wc)
      j.bones[0].b.scale.copy(j.o.scale)
    }
    arms[0][2].scale.setScalar(1); arms[1][2].scale.setScalar(1)
    grip(0, 0.15); grip(1, 0.15)
  }
  const arms = [right, left].map((sd) => [B('upper_arm' + sd), B('forearm' + sd), B('hand' + sd)]), elbow = new THREE.Vector3(), S = new THREE.Vector3()
  const reach = (arm: number, to: THREE.Vector3, grab: boolean) => {
    const [ua, fa, hd] = arms[arm]
    ua.scale.setScalar(1)
    ua.updateWorldMatrix(true, true)
    ua.getWorldPosition(S)
    let l1 = S.distanceTo(fa.getWorldPosition(p1)), l2 = p1.distanceTo(hd.getWorldPosition(p2)), far = S.distanceTo(to)
    const st = THREE.MathUtils.clamp(far / ((l1 + l2) * 0.97), 1, grab ? 1.4 : 1.15)
    ua.scale.setScalar(st); l1 *= st; l2 *= st
    far = Math.min(far, (l1 + l2) * 0.999)
    dir.copy(to).sub(S).normalize()
    // 팔꿈치는 아래·바깥쪽으로 굽는다
    const along = (l1 * l1 + far * far - l2 * l2) / (2 * far), out = Math.sqrt(Math.max(0, l1 * l1 - along * along))
    pole.set(0, -1, 0).addScaledVector(v.copy(S).sub(arms[1 - arm][0].getWorldPosition(p0)).setY(0).normalize(), 0.7)
    pole.addScaledVector(dir, -pole.dot(dir)).normalize()
    elbow.copy(S).addScaledVector(dir, along).addScaledVector(pole, out)
    to.copy(S).addScaledVector(dir, far)
    aim(ua, fa, elbow)
    aim(fa, hd, to)
    hd.scale.setScalar(grab ? 0.01 : 1)
  }
  // 손가락: 마디마다 제 x축으로 말린다
  const fingers = [right, left].map((sd) => ['f_middle01', 'f_middle02', 'thumb02', 'thumb03'].map((n) => { const b = B(n + sd); return { b, rest: b.quaternion.clone(), k: n[0] === 't' ? 0.6 : 1 } }))
  const CURL = new THREE.Vector3(1, 0, 0)
  const grip = (arm: number, k: number) => { for (const f of fingers[arm]) f.b.quaternion.copy(f.rest).multiply(d.setFromAxisAngle(CURL, GRIP * k * f.k)) }
  const chest = (out: THREE.Vector3) => { arms[0][0].updateWorldMatrix(true, false); arms[1][0].updateWorldMatrix(true, false); return arms[0][0].getWorldPosition(out).add(arms[1][0].getWorldPosition(p0)).multiplyScalar(0.5) }
  root.position.set(0, hipAt.y, 0)
  apply()
  const rig: KidRig = { root, spine, head, legL, legR, kneeL, kneeR, footL, footR, armL, armR, elbowL, elbowR, thigh: v.copy(hipAt).distanceTo(kneeAt), shin: kneeAt.distanceTo(footAt), ankle: footAt.y, apply, reach, chest, grip, side: Math.sign(wp(arms[0][0]).x - wp(arms[1][0]).x), skin }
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

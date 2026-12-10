// 내려받은 GLB 모델을 게임에서 쓰기 좋게 손질하는 도구
import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'

export const modelUrl = (name: string) => `${import.meta.env.BASE_URL}models/${name}.glb`

export interface Baked { geo: THREE.BufferGeometry; mat: THREE.Material }

const floats = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, n: number) => {
  const out = new Float32Array(a.count * n)
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k)
  return new THREE.BufferAttribute(out, n)
}

/** 장면의 메시를 지금 자세 그대로 굳힌다 (노드 변환·뼈대 반영). 뼈대 없는 가벼운 지오메트리가 된다. */
export function bake(scene: THREE.Object3D): Baked[] {
  scene.updateMatrixWorld(true)
  const out: Baked[] = []
  const v = new THREE.Vector3()
  scene.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const src = m.geometry
    const pos = src.attributes.position
    const arr = new Float32Array(pos.count * 3)
    const skinned = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh) : null
    for (let i = 0; i < pos.count; i++) {
      if (skinned) skinned.getVertexPosition(i, v)
      else v.fromBufferAttribute(pos, i)
      v.applyMatrix4(m.matrixWorld).toArray(arr, i * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3))
    if (src.attributes.uv) geo.setAttribute('uv', floats(src.attributes.uv, 2))
    if (src.attributes.color) geo.setAttribute('color', floats(src.attributes.color, src.attributes.color.itemSize))
    if (src.index) geo.setIndex(Array.from(src.index.array))
    out.push({ geo, mat: m.material as THREE.Material })
  })
  return out
}

/** 머리 쪽을 알려 주는 기준점: 가장 작은 조각(눈·코)의 중심 */
export function smallest(parts: Baked[]) {
  const p = [...parts].sort((a, b) => a.geo.attributes.position.count - b.geo.attributes.position.count)[0]
  p.geo.computeBoundingBox()
  return p.geo.boundingBox!.getCenter(new THREE.Vector3())
}

/** 머리 쪽을 알려 주는 기준점: 가장 높은 부분(귀·뿔)의 중심 */
export function top(parts: Baked[]) {
  const box = bounds(parts)
  const line = box.max.y - (box.max.y - box.min.y) * 0.15
  const sum = new THREE.Vector3(), v = new THREE.Vector3()
  let n = 0
  for (const p of parts) {
    const pos = p.geo.attributes.position
    for (let i = 0; i < pos.count; i++) if (v.fromBufferAttribute(pos, i).y > line) { sum.add(v); n++ }
  }
  return sum.divideScalar(Math.max(1, n))
}

function bounds(parts: Baked[]) {
  const box = new THREE.Box3()
  for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!) }
  return box
}

/** 머리가 +z, 발이 y=0 (middle 이면 몸 가운데가 y=0), 키나 길이가 주어진 값이 되도록 맞추는 변환 */
export function fitMatrix(parts: Baked[], o: { height?: number; length?: number; head: (p: Baked[]) => THREE.Vector3; middle?: boolean }) {
  const box = bounds(parts)
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
  const h = o.head(parts)
  const move = new THREE.Matrix4().makeTranslation(-c.x, o.middle ? -c.y : -box.min.y, -c.z)
  // 길이로 맞추는 모델(헤엄치는 동물)이 세로로 서 있으면 눕힌다
  if (o.length && size.y > Math.max(size.x, size.z) * 1.2) {
    const k = o.length / size.y
    return new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeRotationX(h.y > c.y ? Math.PI / 2 : -Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z))
  }
  const alongX = size.x > size.z
  const turn = alongX ? (h.x > c.x ? -Math.PI / 2 : Math.PI / 2) : h.z > c.z ? 0 : Math.PI
  const k = o.height ? o.height / size.y : o.length! / (alongX ? size.x : size.z)
  return new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeRotationY(turn)).multiply(move)
}

/** 조각들을 변환해 하나로 합친다 (재질은 조각 순서대로 배열) */
export function fuse(parts: Baked[], m: THREE.Matrix4) {
  const geos = parts.map((p) => { p.geo.applyMatrix4(m); p.geo.computeVertexNormals(); return p.geo })
  return { geo: mergeGeometries(geos, true), mats: parts.map((p) => p.mat) }
}

/** 물고기 모델: "Fish - Low Poly" by kharalos (CC BY 4.0). 길이 1, 머리가 +z 인 지오메트리로 돌려준다. */
let fish: { geo: THREE.BufferGeometry; mats: THREE.Material[] } | null = null
export function useFish(color: string, glow = 0) {
  const { scene } = useGLTF(modelUrl('fish'), false)
  return useMemo(() => {
    if (!fish) {
      const parts = bake(scene)
      fish = fuse(parts, fitMatrix(parts, { length: 1, head: smallest, middle: true }))
    }
    // 가장 큰 조각이 몸이다: 몸 색만 바꾼다
    const mats = fish.mats.map((m, i) => {
      if (i > 0) return m
      const body = (m as THREE.MeshStandardMaterial).clone()
      body.color.set(color)
      body.emissive.set(color)
      body.emissiveIntensity = glow
      body.roughness = 0.4
      return body
    })
    return { geo: fish.geo, mats }
  }, [scene, color, glow])
}
useGLTF.preload(modelUrl('fish'), false)

/**
 * 뼈대와 애니메이션이 든 모델을 한 마리분 복제해서 돌려준다.
 * 길이 length, 머리가 +z, 몸 가운데가 원점이 되게 맞추고, 이름에 clip 이 든 애니메이션을 튼다.
 * 머리 방향은 이름이 head 로 시작하는 뼈로 찾는다.
 */
const fits = new Map<string, THREE.Matrix4>()
export function useAnimated(name: string, length: number, clip: string) {
  const { scene, animations } = useGLTF(modelUrl(name), false)
  return useMemo(() => {
    let fit = fits.get(name)
    if (!fit) {
      scene.updateMatrixWorld(true)
      let head: THREE.Object3D | undefined
      scene.traverse((o) => { if (!head && /^head/i.test(o.name)) head = o })
      // 머리 뼈가 없으면 꼬리 뼈의 반대쪽을 머리로 본다
      let tail: THREE.Object3D | undefined
      scene.traverse((o) => { if (!tail && /^tail/i.test(o.name)) tail = o })
      const parts = bake(scene)
      const mid = new THREE.Box3()
      for (const p of parts) { p.geo.computeBoundingBox(); mid.union(p.geo.boundingBox!) }
      const at = head
        ? head.getWorldPosition(new THREE.Vector3())
        : tail ? mid.getCenter(new THREE.Vector3()).multiplyScalar(2).sub(tail.getWorldPosition(new THREE.Vector3())) : null
      fit = fitMatrix(parts, { length: 1, head: at ? () => at : top, middle: true })
      fits.set(name, fit)
    }
    const model = cloneSkinned(scene)
    model.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) { m.castShadow = true; m.frustumCulled = false }
    })
    const holder = new THREE.Group()
    holder.matrixAutoUpdate = false
    holder.matrix.makeScale(length, length, length).multiply(fit)
    holder.add(model)
    const mixer = new THREE.AnimationMixer(model)
    const found = animations.find((c) => c.name.includes(clip)) ?? animations[0]
    if (found) mixer.clipAction(found).play()
    return { holder, mixer }
  }, [scene, animations, name, length, clip])
}

/**
 * 뼈대가 든 모델(Quirky Series 등)을 한 마리분 복제하고, 뼈를 "모델 기준 축"으로 돌릴 수 있게 해 준다.
 * 뼈마다 제멋대로인 축을 신경 쓰지 않고 pose('leg.F.L', 앞뒤로 흔들기, 좌우로 돌리기, 옆으로 기울이기) 처럼 쓴다.
 * 머리 방향은 뼈 위치로 찾는다: 앞다리가 있으면 앞다리 쪽, 없으면 꼬리(또는 촉수)의 반대쪽.
 */
export interface Rigged { holder: THREE.Group; has: (bone: string) => boolean; pose: (bone: string, pitch: number, yaw?: number, roll?: number) => void }
const rigFits = new Map<string, THREE.Matrix4>()
const bare = (n: string) => n.replace(/_\d+$/, '')
const qm = new THREE.Quaternion(), eu = new THREE.Euler()

const tinted = new Map<string, THREE.Material>()
export function useRigged(name: string, height: number, middle = false, tint?: string): Rigged {
  const { scene } = useGLTF(modelUrl(name), false)
  return useMemo(() => {
    scene.updateMatrixWorld(true)
    const find = (root: THREE.Object3D, re: RegExp) => { let hit: THREE.Object3D | undefined; root.traverse((o) => { if (!hit && re.test(bare(o.name))) hit = o }); return hit }
    let fit = rigFits.get(name)
    if (!fit) {
      const at = (re: RegExp) => find(scene, re)?.getWorldPosition(new THREE.Vector3())
      const body = at(/^body$/)!, front = at(/^leg\.F\./), back = at(/^(tail|tentacle)\./)
      const head = front ?? (back ? body.clone().multiplyScalar(2).sub(back) : body)
      const parts = bake(scene)
      fit = fitMatrix(parts, { height, head: () => head, middle })
      rigFits.set(name, fit)
    }
    const model = cloneSkinned(scene)
    model.updateMatrixWorld(true)
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(fit))
    const back = turn.clone().invert()
    const bones = new Map<string, { b: THREE.Object3D; rest: THREE.Quaternion; p: THREE.Quaternion; pi: THREE.Quaternion }>()
    model.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) {
        m.castShadow = true; m.frustumCulled = false
        // 색을 입힌다 (같은 종류끼리는 재질 하나를 나눠 쓴다)
        if (tint) {
          let mat = tinted.get(name + tint)
          if (!mat) { mat = (m.material as THREE.MeshStandardMaterial).clone(); (mat as THREE.MeshStandardMaterial).color.set(tint); tinted.set(name + tint, mat) }
          m.material = mat
        }
      }
      if ((o as THREE.Bone).isBone && o.parent) {
        const p = o.parent.getWorldQuaternion(new THREE.Quaternion())
        bones.set(bare(o.name), { b: o, rest: o.quaternion.clone(), p, pi: p.clone().invert() })
      }
    })
    const holder = new THREE.Group()
    holder.matrixAutoUpdate = false
    holder.matrix.copy(fit)
    holder.add(model)
    return {
      holder,
      has: (bone) => bones.has(bone),
      pose(bone, pitch, yaw = 0, roll = 0) {
        const e = bones.get(bone)
        if (!e) return
        // 모델 기준 회전 → 원본 장면 기준 → 부모 뼈 기준
        qm.setFromEuler(eu.set(pitch, yaw, roll)).premultiply(back).multiply(turn)
        e.b.quaternion.copy(e.pi).multiply(qm).multiply(e.p).multiply(e.rest)
      },
    }
  }, [scene, name, height, middle, tint])
}

/**
 * 애니메이션이 여러 개 든 모델(Quaternius 등)을 한 마리분 복제한다.
 * 키 height, 머리가 +z 가 되게 맞추고, play('Walk') 처럼 동작을 부드럽게 바꿔 튼다.
 */
const actorFits = new Map<string, THREE.Matrix4>()
export function useActor(name: string, height: number) {
  const { scene, animations } = useGLTF(modelUrl(name), false)
  return useMemo(() => {
    let fit = actorFits.get(name)
    if (!fit) {
      scene.updateMatrixWorld(true)
      let head: THREE.Object3D | undefined
      scene.traverse((o) => { if (!head && /^head/i.test(o.name)) head = o })
      const at = head ? head.getWorldPosition(new THREE.Vector3()) : null
      fit = fitMatrix(bake(scene), { height, head: at ? () => at : top })
      actorFits.set(name, fit)
    }
    const model = cloneSkinned(scene)
    model.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) { m.castShadow = true; m.frustumCulled = false }
    })
    const holder = new THREE.Group()
    holder.matrixAutoUpdate = false
    holder.matrix.copy(fit)
    holder.add(model)
    const mixer = new THREE.AnimationMixer(model)
    const actions = new Map(animations.map((c) => [c.name, mixer.clipAction(c)]))
    let now = ''
    return {
      holder,
      mixer,
      /** 동작을 바꾼다 (같은 동작이면 빠르기만 맞춘다) */
      play(clip: string, speed = 1) {
        const next = actions.get(clip)
        if (!next) return
        next.timeScale = speed
        if (clip === now) return
        actions.get(now)?.fadeOut(0.25)
        next.reset().fadeIn(0.25).play()
        now = clip
      },
    }
  }, [scene, animations, name, height])
}

/** 뼈대 없는 모델을 굳혀서 하나로 합친다 (인스턴싱용). flip 은 머리 방향이 반대로 잡혔을 때 뒤집는다. */
const statics = new Map<string, { geo: THREE.BufferGeometry; mats: THREE.Material[] }>()
export function useStaticModel(name: string, o: { height?: number; length?: number; middle?: boolean; flip?: boolean }) {
  const { scene } = useGLTF(modelUrl(name), false)
  return useMemo(() => {
    let m = statics.get(name)
    if (!m) {
      const parts = bake(scene)
      const fit = fitMatrix(parts, { ...o, head: top })
      if (o.flip) fit.premultiply(new THREE.Matrix4().makeRotationY(Math.PI))
      statics.set(name, (m = fuse(parts, fit)))
    }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, name])
}

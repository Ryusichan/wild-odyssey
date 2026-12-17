import * as THREE from 'three'
import { FIRST_PERSON, PLANTS, height } from '../game/level'
import { player as P } from '../game/world'

// 사람의 몸에 붙은 사마귀를 "보이는 몸"의 겉면에 그린다.
// 게임 계산에서 사람은 곧은 기둥이라(level.ts 의 PLANTS), 그대로 그리면 걷느라 흔들리는 다리 곁의 허공에 떠 있게 된다.
// 여기서 그 사람의 뼈와 겉면을 찾아 그 위로 옮기고, 다리가 기울면 같이 기울인다. 계산에는 손대지 않는다.

/** 몸의 한 토막: 뼈 b 에 붙은 축(a → b1)과, 축 둘레 겉면까지의 거리 표 */
export interface Limb { bone: THREE.Object3D; a: THREE.Vector3; ax: THREE.Vector3; e1: THREE.Vector3; e2: THREE.Vector3; len: number; y0: number; y1: number; r: Float32Array; /** 이 토막의 면들 (첫 꼭짓점의 번호) */ tris: number[] }
/** 발바닥에서 머리까지: legs[0] 은 +x 쪽 다리. top = 머리 꼭대기 (headBone 기준) */
export interface Skin { legs: [Limb[], Limb[]]; trunk: Limb[]; hip: number; head: THREE.Object3D; top: THREE.Vector3; h: number; mesh: THREE.SkinnedMesh; body: THREE.Object3D }
export const ROWS = 6, SECT = 10

/** PLANTS 의 사람 차례대로, 지금 그려지는 몸 */
export const bodies: (Skin | null)[] = []
/** 그릴 자리: P 에서 이만큼 옮기고 q 만큼 기울인다. cam 은 카메라가 따라갈 (느긋한) 값 */
export const cling = { off: new THREE.Vector3(), q: new THREE.Quaternion(), cam: new THREE.Vector3(), on: false }

const UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion(), QI = new THREE.Quaternion(), ID = new THREE.Quaternion(), S = new THREE.Vector3()
const nn = new THREE.Vector3(), loc = new THREE.Vector3(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), want = new THREE.Vector3(), axis = new THREE.Vector3(), best = new THREE.Vector3()
const last = new THREE.Vector3(), lag = new THREE.Vector3(), qTo = new THREE.Quaternion()
const st = { slot: -1, side: 0, s0: 0, f0: 0, fit: 0 }
const ray = new THREE.Ray(), t0 = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), hit = new THREE.Vector3(), out = new THREE.Vector3(), OUT = 1.2

/** 토막 l 의 높이 y(선 자세에서 잰 높이)에서, 가로 방향 (dx, dz) 쪽 겉면의 자리와 축의 방향 */
function onLimb(l: Limb, y: number, dx: number, dz: number, pos: THREE.Vector3, dir: THREE.Vector3) {
  const t = (y - l.y0) / (l.y1 - l.y0)
  l.bone.matrixWorld.decompose(p0, Q, S)
  dir.copy(l.ax).applyQuaternion(Q)
  // 몸이 기울면 붙은 쪽도 같이 기운다
  nn.set(dx, 0, dz).applyQuaternion(QI.setFromUnitVectors(UP, dir))
  loc.copy(nn).applyQuaternion(QI.copy(Q).invert())
  const a = ((Math.atan2(loc.dot(l.e2), loc.dot(l.e1)) / (Math.PI * 2)) * SECT + SECT) % SECT, i = Math.floor(a), fa = a - i
  const v = Math.max(0, Math.min(ROWS - 1.001, t * ROWS - 0.5)), j = Math.floor(v), fv = v - j
  const R = (jj: number, ii: number) => l.r[jj * SECT + (ii % SECT)]
  const r = (R(j, i) * (1 - fa) + R(j, i + 1) * fa) * (1 - fv) + (R(j + 1, i) * (1 - fa) + R(j + 1, i + 1) * fa) * fv
  pos.copy(l.a).addScaledVector(l.ax, l.len * t).applyMatrix4(l.bone.matrixWorld).addScaledVector(nn, r * S.x + 0.03)
}
/** 몸 전체: 높이 y, 다리면 side(0 = +x 쪽). 마디 가까이에서는 위아래 토막을 섞어 꺾이지 않게 한다 */
function onBody(b: Skin, side: number, y: number, dx: number, dz: number, pos: THREE.Vector3, dir: THREE.Vector3) {
  const list = y < b.hip + 0.6 ? b.legs[side] : b.trunk, all = y < b.hip + 0.6 ? [...list, b.trunk[0]] : [list === b.trunk ? b.legs[side][2] : list[0], ...list]
  let i = all.findIndex((l) => y < l.y1)
  if (i < 0) i = all.length - 1
  onLimb(all[i], y, dx, dz, pos, dir)
  out.copy(nn)
  const l = all[i], up = l.y1 - y, dn = y - l.y0, k = up < dn ? i + 1 : i - 1, d = Math.min(up, dn)
  if (d < 0.6 && d >= 0 && all[k]) { onLimb(all[k], y, dx, dz, p1, a1); const w = 0.5 - d / 1.2; pos.lerp(p1, w); dir.lerp(a1, w).normalize() }
}

/** 표로 짐작한 자리에서 실제 면까지 남은 거리 (바깥쪽이 +). 그 높이 둘레의 면만 살핀다. 면을 못 찾으면 null */
function fit(b: Skin, side: number, y: number, pos: THREE.Vector3) {
  ray.origin.copy(pos).addScaledVector(out, OUT); ray.direction.copy(out).negate()
  let m = OUT + 2.6
  for (const l of [...b.legs[side], ...b.trunk]) {
    if (y < l.y0 - 1.2 || y > l.y1 + 1.2) continue
    for (const i of l.tris) {
      b.mesh.getVertexPosition(i, t0).applyMatrix4(b.mesh.matrixWorld)
      if (t0.distanceToSquared(pos) > 60) continue
      b.mesh.getVertexPosition(i + 1, t1).applyMatrix4(b.mesh.matrixWorld); b.mesh.getVertexPosition(i + 2, t2).applyMatrix4(b.mesh.matrixWorld)
      if (ray.intersectTriangle(t0, t1, t2, false, hit)) m = Math.min(m, hit.distanceTo(ray.origin))
    }
  }
  return m < OUT + 2.6 ? OUT - m + 0.03 : null
}

/** 프레임마다 한 번, 사람들을 다 그린 뒤 사마귀를 그리기 앞에 부른다 */
export function updateCling(dt: number) {
  const climb = P.mode === 'climb' && P.plant >= FIRST_PERSON, head = !climb && P.grounded && P.on >= FIRST_PERSON
  const slot = P.caughtT > 0 || P.jar ? -1 : climb ? P.plant - FIRST_PERSON : head ? P.on - FIRST_PERSON : -1, b = slot >= 0 ? bodies[slot] : null
  want.set(0, 0, 0); qTo.copy(ID)
  const key = !b ? -1 : climb ? slot : 100 + slot
  let jump = key !== st.slot
  if (b) {
    const pl = PLANTS[FIRST_PERSON + slot]
    b.body.updateWorldMatrix(true, true)
    if (climb) {
      const dx = Math.cos(P.ang), dz = Math.sin(P.ang), base = height(pl.x, pl.z), f = Math.max(0, Math.min(1, (P.y - base) / (pl.h - base)))
      if (jump) {
        // 붙는 순간: 보이는 몸에서 사마귀와 가장 가까운 자리를 찾는다
        let m = 1e9
        st.f0 = Math.max(0.001, Math.min(0.97, f))
        for (let side = 0; side < 2; side++) for (let i = 0; i <= 24; i++) {
          const s = (i / 24) * 0.8
          onBody(b, side, s * b.h, dx, dz, best, axis)
          const d = (best.x - P.x) ** 2 + (best.y - P.y) ** 2 + (best.z - P.z) ** 2
          if (d < m) { m = d; st.side = side; st.s0 = Math.max(0.001, s) }
        }
      } else {
        // 옆으로 돌아 반대쪽으로 가면 다른 다리로 옮겨 탄다
        b.trunk[0].bone.getWorldPosition(p0)
        b.legs[0][2].bone.getWorldPosition(a0).sub(b.legs[1][2].bone.getWorldPosition(p1)).setY(0).normalize()
        const lat = a0.x * dx + a0.z * dz
        if ((st.side ? lat : -lat) > 0.6) { st.side = 1 - st.side; jump = true }
      }
      const s = f > st.f0 ? st.s0 + ((f - st.f0) / (1 - st.f0)) * (1 - st.s0) : (st.s0 * f) / st.f0
      onBody(b, st.side, s * b.h, dx, dz, want, axis)
      const gap = fit(b, st.side, s * b.h, want) ?? (jump ? 0 : st.fit)
      st.fit = jump ? gap : st.fit + (gap - st.fit) * (1 - Math.exp(-20 * dt))
      want.addScaledVector(out, st.fit)
      qTo.setFromUnitVectors(UP, axis)
      want.sub(a0.set(P.x, P.y, P.z))
    } else {
      // 머리 위: 걸으며 흔들리는 실제 머리 꼭대기에
      want.copy(b.top).applyMatrix4(b.head.matrixWorld).sub(a0.set(pl.x, pl.h, pl.z))
    }
  }
  // 갈아타는 순간에는 방금 그린 자리에서 미끄러지듯 옮겨 간다 (붙은 뒤에는 늦지 않게 딱 붙어 간다)
  if (jump) { lag.copy(last).sub(a0.set(P.x, P.y, P.z)).sub(want); if (lag.length() > 8) lag.set(0, 0, 0); st.slot = key }
  lag.multiplyScalar(Math.exp(-11 * dt))
  cling.off.copy(want).add(lag)
  cling.q.slerp(qTo, 1 - Math.exp(-18 * dt))
  cling.cam.lerp(cling.off, 1 - Math.exp(-6 * dt))
  cling.on = !!b
  last.set(P.x, P.y, P.z).add(cling.off)
}

const SAMPLES = [[1 / 3, 1 / 3], [0.8, 0.1], [0.1, 0.8], [0.1, 0.1], [0.45, 0.45], [0.1, 0.45], [0.45, 0.1]]
/**
 * 모델이 선 자세에서 몸의 겉면을 재 둔다. segs: 토막마다 [뼈, 아래 점, 위 점] (월드), arms: 팔(겉면을 잴 때 빼놓는다).
 * tri(i, out) 은 i 번째 꼭짓점의 월드 자리 (셋씩 한 면)
 */
export function measure(count: number, vert: (i: number, out: THREE.Vector3) => void, legs: [THREE.Object3D, THREE.Vector3, THREE.Vector3][][], trunk: [THREE.Object3D, THREE.Vector3, THREE.Vector3][], arms: [THREE.Vector3, THREE.Vector3][], head: THREE.Object3D, top: THREE.Vector3, h: number, mesh: THREE.SkinnedMesh, body: THREE.Object3D): Skin {
  const make = ([bone, lo, hi]: [THREE.Object3D, THREE.Vector3, THREE.Vector3]) => {
    const a = bone.worldToLocal(lo.clone()), u = bone.worldToLocal(hi.clone()).sub(a), len = u.length()
    u.normalize()
    const e1 = new THREE.Vector3(Math.abs(u.x) < 0.8 ? 1 : 0, Math.abs(u.x) < 0.8 ? 0 : 1, 0)
    e1.addScaledVector(u, -e1.dot(u)).normalize()
    const limb: Limb = { bone, a, ax: u, e1, e2: new THREE.Vector3().crossVectors(u, e1), len, y0: lo.y, y1: hi.y, r: new Float32Array(ROWS * SECT), tris: [] }
    return { limb, lo, hi, bins: Array.from({ length: ROWS * SECT }, () => [] as number[]) }
  }
  const L = legs.map((g) => g.map(make)), T = trunk.map(make), all = [...L[0], ...L[1], ...T]
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), d = new THREE.Vector3()
  const away = (lo: THREE.Vector3, hi: THREE.Vector3) => { d.copy(hi).sub(lo); const t = Math.max(0, Math.min(1, q.copy(p).sub(lo).dot(d) / d.lengthSq())); return q.addScaledVector(d, -t).length() }
  for (let i = 0; i < count; i += 3) {
    vert(i, A); vert(i + 1, B); vert(i + 2, C)
    for (const [u, v] of SAMPLES) {
      p.copy(A).multiplyScalar(1 - u - v).addScaledVector(B, u).addScaledVector(C, v)
      let m = 1e9, w = -1
      all.forEach((s, k) => { const x = away(s.lo, s.hi); if (x < m) { m = x; w = k } })
      if (arms.some(([a, b]) => away(a, b) < m)) continue
      const { limb: l, bins } = all[w]
      if (l.tris[l.tris.length - 1] !== i) l.tris.push(i)
      l.bone.worldToLocal(q.copy(p)).sub(l.a)
      const t = q.dot(l.ax); q.addScaledVector(l.ax, -t)
      const row = Math.max(0, Math.min(ROWS - 1, Math.floor((t / l.len) * ROWS))), sec = Math.round((Math.atan2(q.dot(l.e2), q.dot(l.e1)) / (Math.PI * 2)) * SECT + SECT) % SECT
      bins[row * SECT + sec].push(q.length())
    }
  }
  for (const { limb, bins } of all) {
    // 옷이 겹친 곳은 바깥 겉면 쪽 값을 쓰고, 빈 칸은 이웃에서 채운다
    const v = bins.map((b) => (b.length ? b.sort((x, y) => x - y)[Math.floor(b.length * 0.8)] : -1)), known = v.filter((x) => x >= 0), mean = known.reduce((x, y) => x + y, 0) / Math.max(1, known.length)
    v.forEach((x, i) => {
      if (x >= 0) { limb.r[i] = x; return }
      const j = Math.floor(i / SECT), s = i % SECT, near = [j * SECT + ((s + 1) % SECT), j * SECT + ((s + SECT - 1) % SECT), i + SECT, i - SECT].map((k) => v[k]).filter((k) => k >= 0)
      limb.r[i] = near.length ? near.reduce((a, b) => a + b, 0) / near.length : mean
    })
  }
  return { legs: L.map((g) => g.map((s) => s.limb)) as Skin['legs'], trunk: T.map((s) => s.limb), hip: legs[0][2][2].y, head, top: head.worldToLocal(top.clone()), h, mesh, body }
}

// 카메라가 사람의 몸속에 들어가지 않게 한다 (그림과 상관없는 계산이라 봇으로도 확인한다: tools/bot-mantis-cam.mts)
import { FIELD_THINGS, FIRST_PERSON, PEOPLE_MAX, PLANTS, height, land } from './level'
import { world } from './world'

interface Body { x: number; z: number; r: number; y0: number; y1: number }
const list: Body[] = []
/** 지금 보이는 사람들의 몸 (둥근 기둥). 부딪히는 기둥에 더해, 놀이 기구를 타는 아이와 사마귀를 붙잡은 아이도 센다 */
export function bodies(): Body[] {
  list.length = 0
  for (let i = 0; i < PEOPLE_MAX; i++) if (world.people[i].on) { const p = PLANTS[FIRST_PERSON + i]; list.push({ x: p.x, z: p.z, r: p.sr, y0: -99, y1: p.h }) }
  for (const r of world.runners) if (!r.off && (r.y > 0 || r.ph !== 0)) { const g = height(r.x, r.z) + r.y; list.push({ x: r.x, z: r.z, r: 1.9, y0: g - 0.5, y1: g + 22.4 }) }
  for (let i = 0; i < 2; i++) { const k = i ? world.kid2 : world.kid; if (k.on && !world.people[i].on) list.push({ x: k.x, z: k.z, r: 3, y0: -99, y1: height(k.x, k.z) + 22.4 }) }
  return list
}
/** 작은 맵의 큰 바위와 나무: 카메라가 그 속으로 들어가지 않고 앞에서 멈춘다 (wide 로 넓어질 만큼 미리 줄여 둔다) */
const hard: Body[] = []
let hardId = ''
function rocks(): Body[] {
  if (hardId !== land.id) {
    hardId = land.id; hard.length = 0
    for (const t of land.f ? FIELD_THINGS[land.id] : []) if (t.rock !== undefined && t.sr >= 1.3) hard.push({ x: t.x, z: t.z, r: (t.sr - 0.45) / 1.2, y0: -99, y1: t.h })
  }
  return hard
}
/** 팔과 걷는 다리까지 생각해서 몸보다 조금 넓게 본다 */
const wide = (r: number) => r * 1.2 + 0.7
/** 이만큼 가까이 있는 사람에게서는 카메라가 바깥쪽으로 돌아 나온다 */
const NEAR = 3

/** f 에서 d 쪽으로 사람에게 닿기 전까지 갈 수 있는 만큼 (0~1). 이미 그 사람의 둘레 안이면 몸 쪽으로 갈 때만 막힌다 */
function reach(all: Body[], fx: number, fy: number, fz: number, dx: number, dy: number, dz: number) {
  let t = 1
  for (const b of all) {
    const ox = fx - b.x, oz = fz - b.z, D = Math.hypot(ox, oz), R = Math.min(wide(b.r), Math.max(b.r * 1.06, D - 0.01)), A = dx * dx + dz * dz, B = ox * dx + oz * dz, C = D * D - R * R, q = B * B - A * C
    if (q <= 0 || B >= 0 || fy > b.y1 + 0.3) continue
    const u = Math.max(0, (-B - Math.sqrt(q)) / A)
    if (u < t && fy + dy * u < b.y1 + 0.4 && fy + dy * u > b.y0) t = u
  }
  return t
}
export const camOut = { x: 0, y: 0, z: 0, yaw: 0 }
/**
 * 보는 점(f)에서 카메라(c)까지 사이에 사람이 있으면 카메라를 옮긴다. 결과는 camOut.
 * 1) 사마귀 곁에 바짝 선 사람(붙어 오르는 중도): 카메라를 그 사람의 반대쪽으로 돌린다.
 * 2) 떨어져 있는 사람: 그 앞까지만 물러난다.
 */
export function clearCamera(fx: number, fy: number, fz: number, cx: number, cy: number, cz: number) {
  let dx = cx - fx, dy = cy - fy, dz = cz - fz
  const L = Math.hypot(dx, dz) || 0.001, all = bodies()
  for (let pass = 0; pass < 2; pass++) for (const b of all) {
    const D = Math.hypot(fx - b.x, fz - b.z), R = wide(b.r)
    if (D > R + NEAR || D < 0.05 || fy > b.y1 + 0.3 || fy + dy < b.y0) continue
    const nx = (fx - b.x) / D, nz = (fz - b.z) / D, w = Math.min(1, 1 - (D - R) / NEAR)
    // 바깥쪽을 1, 사람 쪽을 -1 로 볼 때 이보다는 바깥을 향해야 한다
    const least = -1 + 1.4 * w, now = (dx * nx + dz * nz) / L
    if (now >= least) continue
    const tx = -nz, tz = nx, side = dx * tx + dz * tz >= 0 ? 1 : -1, s = Math.sqrt(Math.max(0, 1 - least * least)) * side
    dx = (nx * least + tx * s) * L; dz = (nz * least + tz * s) * L
  }
  const least = Math.min(1, 2 / Math.hypot(L, dy))
  const solid = rocks().length ? [...all, ...hard.filter((b) => Math.hypot(b.x - fx, b.z - fz) < L + b.r * 1.2 + 2)] : all
  let t = reach(solid, fx, fy, fz, dx, dy, dz)
  // 여러 사람 사이에 끼어 물러날 자리가 없으면 트인 쪽을 찾아 돈다
  if (t < least) {
    const a0 = Math.atan2(dx, dz); let best = t, bx = dx, bz = dz
    for (let i = 1; i <= 12 && best < least; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.52, x = Math.sin(a) * L, z = Math.cos(a) * L, u = reach(solid, fx, fy, fz, x, dy, z); if (u > best) { best = u; bx = x; bz = z } }
    t = Math.max(best, least * 0.8); dx = bx; dz = bz
  }
  camOut.yaw = Math.atan2(dx, dz)
  camOut.x = fx + dx * t; camOut.y = fy + dy * t; camOut.z = fz + dz * t
  return t
}
/** 그 점이 사람의 몸속인가 (점검용) */
export const insideBody = (x: number, y: number, z: number) => bodies().some((b) => Math.hypot(x - b.x, z - b.z) < b.r * 1.05 && y < b.y1 && y > b.y0)

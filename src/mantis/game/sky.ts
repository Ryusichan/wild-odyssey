// 새가 사람, 나무와 기둥, 놀이 기구를 뚫고 지나가지 않게 한다
import { FIRST_PERSON, PG, PG_SOLID, PLANTS, SEESAW, SLIDE, SWING } from './level'
import { bodies } from './camera'

/** 새의 몸과 날개를 생각한 여유 */
const WIDE = 1.5
interface Post { x: number; z: number; r: number; y0: number; y1: number }
const posts: Post[] = []
/** 새가 부딪힐 만한 둥근 기둥들 (x 에서 far 안의 것만) */
function around(x: number, z: number, far: number) {
  posts.length = 0
  for (let i = 0; i < FIRST_PERSON; i++) { const p = PLANTS[i]; if ((p.kind === 'post' || (p.kind === 'flower' && p.tr >= 2)) && p.h > 6 && Math.abs(p.x - x) < far && Math.abs(p.z - z) < far) posts.push({ x: p.x, z: p.z, r: Math.max(p.sr, p.kind === 'flower' ? 0.6 : p.tr), y0: -99, y1: p.h }) }
  for (const b of bodies()) if (Math.abs(b.x - x) < far && Math.abs(b.z - z) < far) posts.push({ ...b, r: b.r * 1.15 })
  return posts
}
/** 놀이 기구의 상자: 미끄럼틀, 그네, 시소 */
const boxes = (x: number) => (x < PG.gate ? [] : [{ q: PG_SOLID[0], top: SLIDE.top + 3 }, { q: PG_SOLID[1], top: SWING.top + 1 }, { q: PG_SOLID[2], top: SEESAW_TOP }])
const SEESAW_TOP = SEESAW.y1 + 1

/** 막힌 자리에 들어온 새를 가장 가까운 바깥(옆이나 위)으로 밀어낸다. 둘이 겹친 자리에서는 하나에서 나오다 다른 것에 들어가므로 되풀이하고, 그래도 끼이면 위로 넘긴다 */
export function birdPush(b: { x: number; y: number; z: number }) {
  for (let i = 0; i < 4; i++) { const x = b.x, y = b.y, z = b.z; push(b); if (b.x === x && b.y === y && b.z === z) return }
  for (const o of around(b.x, b.z, 14)) if (Math.hypot(b.x - o.x, b.z - o.z) < o.r + WIDE && b.y > o.y0) b.y = Math.max(b.y, o.y1 + WIDE)
}
function push(b: { x: number; y: number; z: number }) {
  for (const o of around(b.x, b.z, 14)) {
    const dx = b.x - o.x, dz = b.z - o.z, D = Math.hypot(dx, dz), R = o.r + WIDE, up = o.y1 + WIDE - b.y
    if (D >= R || up <= 0 || b.y < o.y0) continue
    if (up < R - D) b.y += up
    else { const k = D > 0.01 ? R / D : 0; b.x = k ? o.x + dx * k : o.x + R; b.z = o.z + dz * k }
  }
  for (const { q, top } of boxes(b.x)) {
    const l = b.x - q.x0 + WIDE, r = q.x1 + WIDE - b.x, d = b.z - q.z0 + WIDE, u = q.z1 + WIDE - b.z, up = top + WIDE - b.y, m = Math.min(l, r, d, u, up)
    if (m <= 0) continue
    if (m === up) b.y += up; else if (m === l) b.x -= l; else if (m === r) b.x += r; else if (m === d) b.z -= d; else b.z += u
  }
}
/** 두 점 사이를 사람이나 기둥, 놀이 기구가 가리는가 */
export function skyBlocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, A = dx * dx + dz * dz || 1e-6
  for (const o of around((ax + bx) / 2, (az + bz) / 2, 12 + Math.sqrt(A) / 2)) {
    const u = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / A)), y = ay + dy * u
    if (Math.hypot(ax + dx * u - o.x, az + dz * u - o.z) < o.r && y < o.y1 && y > o.y0) return true
  }
  for (const { q, top } of boxes(bx)) for (let i = 1; i < 8; i++) { const u = i / 8, x = ax + dx * u, z = az + dz * u; if (x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && ay + dy * u < top) return true }
  return false
}
/** 새가 무엇인가의 속에 들어 있는가 (점검용: 여유 없이 잰다) */
export const birdInside = (x: number, y: number, z: number, why?: boolean) => why ? JSON.stringify(around(x, z, 14).filter((o) => Math.hypot(x - o.x, z - o.z) < o.r)) : around(x, z, 14).some((o) => Math.hypot(x - o.x, z - o.z) < o.r * 0.95 && y < o.y1 - 0.1 && y > o.y0)

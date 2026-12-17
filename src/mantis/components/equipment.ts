import { CASTLE, PG, PG_BENCH, PG_BUCKET, PG_G, PG_POSTS, SEESAW, SHOVEL, SLIDE, SWING } from '../game/level'
import * as THREE from 'three'
import { at, fillet, lathe, merge, rbox, trough, tube, type Pt } from './shapes'

// 놀이터 기구의 모양. 딛고 서는 면과 기둥의 자리는 level.ts 의 숫자를 그대로 쓴다 (여기서는 마감만 한다).
const G = PG_G
export type Tone = 'sand' | 'sand2' | 'shade' | 'red' | 'blue' | 'yellow' | 'green' | 'steel' | 'wood' | 'wood2' | 'pole' | 'white' | 'dirt' | 'conc'
type Parts = Partial<Record<Tone, THREE.BufferGeometry[]>>

/** 땅에 박은 자리: 콘크리트 받침과 조임쇠 */
const footing = (r: number) => lathe([[r * 2.3, -0.2], [r * 2.2, 0.16], [r * 1.9, 0.3], [r * 1.42, 0.34], [r * 1.42, 0.85], [r * 1.3, 0.98], [r * 0.9, 0.98]], 20)
/** 닳아서 흙이 드러난 자리 (가장자리가 울퉁불퉁한 원) */
function worn(x: number, z: number, rx: number, rz: number) {
  const s = new THREE.Shape()
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, k = 1 + 0.07 * Math.sin(a * 3 + x) + 0.05 * Math.sin(a * 7 + z); if (i) s.lineTo(Math.cos(a) * rx * k, Math.sin(a) * rz * k); else s.moveTo(rx * k, 0) }
  return at(new THREE.ShapeGeometry(s), x, G + 0.05, z, -Math.PI / 2)
}

function slide(add: (t: Tone, ...g: THREE.BufferGeometry[]) => void) {
  const { x0, x1, x2, top, low, z } = SLIDE, lx = x0 - 0.5, fx = x1 - 0.4, fz = 2.88, end = x2 + SLIDE.lip
  // 사다리: 세로대와 디딤대, 디딤대 끝의 이음쇠
  for (const s of [-1, 1]) {
    add('blue', tube([[lx, G, s * 2.4], [lx, top - 0.2, s * 2.4]], 0.4, 16), tube([[fx, G, s * fz], [fx, top - 0.8, s * fz]], 0.4, 16))
    add('conc', at(footing(0.4), lx, G, s * 2.4), at(footing(0.4), fx, G, s * fz))
    for (let y = 3; y <= 18; y += 3) add('steel', at(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 16), lx, G + y, s * 2.4))
    // 미끄럼대를 받치는 버팀대: 앞 기둥에서 비스듬히
    const ux = x1 + 6.5, uy = top - ((top - low) / (x2 - x1)) * 6.5 - 0.45
    add('blue', tube([[fx, top - 11, s * fz], [ux, uy, s * 2.1]], 0.24, 10))
    add('steel', at(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 16), fx, top - 11, s * fz), at(rbox(1.1, 0.24, 0.9, 0.1), ux, uy + 0.1, s * 2.1, 0, 0, -Math.atan2(top - low, x2 - x1)))
    // 끝을 받치는 짧은 다리
    add('blue', tube([[x2 - 0.5, G, s * 1.9], [x2 - 0.5, low - 0.25, s * 1.9]], 0.28, 12)); add('conc', at(footing(0.24), x2 - 0.5, G - 0.2, s * 1.9))
  }
  for (let y = 3; y <= 18; y += 3) add('yellow', tube([[lx, G + y, -2.4], [lx, G + y, 2.4]], 0.24, 12))
  // 마루: 테두리 보와 널
  for (const s of [-1, 1]) add('blue', at(rbox(x1 - x0 + 0.1, 0.5, 0.34, 0.12), (x0 + x1) / 2, top - 0.55, s * 2.78))
  for (const x of [x0 + 0.2, x1 - 0.2]) add('blue', at(rbox(0.34, 0.5, 5.5, 0.12), x, top - 0.55, 0))
  const N = 5, bw = (x1 - x0) / N
  for (let i = 0; i < N; i++) add(i % 2 ? 'wood2' : 'wood', at(rbox(bw - 0.1, 0.36, 6, 0.1), x0 + bw * (i + 0.5), top - 0.18, 0))
  // 미끄럼대: 한 번에 휘어 나온 홈. 위에서 둥글게 꺾이고 끝은 평평하게 펴진다
  const line = fillet([[x1 - 0.5, top + 0.02, 0], [x1, top + 0.02, 0], [x2, low, 0], [end - 0.7, low, 0], [end, low - 0.22, 0]], [0.45, 1.3, 0.35], 10).map(([x, y]) => [x, y] as [number, number])
  const inn: [number, number][] = [], out: [number, number][] = [], R = 0.55, T = 0.2, W = z + 0.12
  const half = [[W + 0.1, 1.45], [W, R]] as [number, number][]
  for (let k = 1; k <= 5; k++) { const a = (k / 5) * Math.PI / 2; half.push([W - R + R * Math.cos(a), R - R * Math.sin(a)]) }
  const oh = [[W + 0.1 + T, 1.45], [W + T, R]] as [number, number][]
  for (let k = 1; k <= 5; k++) { const a = (k / 5) * Math.PI / 2, q = R + T; oh.push([W - R + q * Math.cos(a), R - q * Math.sin(a)]) }
  const both = (h: [number, number][]) => [...h.map(([s, y]) => [-s, y] as [number, number]), ...[...h].reverse()]
  inn.push(...both(half)); out.push(...both(oh))
  add('red', trough(line, inn, out))
  // 손잡이에서 미끄럼대 끝까지 한 줄로 이어지는 난간
  const sl = (top - low) / (x2 - x1), rim = 1.5, k = rim * Math.hypot(1, sl)
  for (const s of [-1, 1]) {
    const w = s * (W + 0.2)
    const pts: Pt[] = [[lx, top - 0.3, s * 2.4], [lx, top + 4.4, s * 2.5], [x0 + 1.6, top + 4.4, w], [fx - 1.4, top + 4.4, w], [x1 + 1.3, top - sl * 1.3 + k, w], [x2 - 0.5, low + k + sl * 0.5, w], [x2 + 0.55, low + rim, w], [end - 0.35, low + rim - 0.1, w], [end - 0.1, low - 0.1, w]]
    add('yellow', tube(fillet(pts, [1.5, 1.2, 1.3, 1.6, 0.6, 0.6, 0.55], 8), 0.27, 12))
    // 마루 난간: 가운데 가로대와 살
    add('yellow', tube([[lx, top + 2.2, s * 2.44], [x0 + 1.2, top + 2.2, w], [x1 - 0.2, top + 2.2, w]], 0.18, 10))
    for (let i = 0; i < 4; i++) { const x = x0 + 1.4 + i * 1.35; add('yellow', tube([[x, top - 0.1, w], [x, top + 4.3, w]], 0.15, 10)) }
    add('steel', at(new THREE.CylinderGeometry(0.5, 0.5, 0.45, 16), lx, top - 0.35, s * 2.4))
  }
  add('dirt', worn(end + 2.2, 0, 4, 3), worn(lx - 2.2, 0, 2.6, 2.8))
}

function swing(add: (t: Tone, ...g: THREE.BufferGeometry[]) => void) {
  const { x, z, top } = SWING
  add('green', tube([[x, top, -z - 1.3], [x, top, z + 1.3]], 0.6, 18))
  for (const s of [-1, 1]) {
    add('green', tube([[x, G, s * z], [x, top, s * z]], 0.68, 18, 0.6)); add('conc', at(footing(0.66), x, G, s * z))
    for (const d of [-1, 1]) { add('green', tube([[x + d * 10, G, s * (z + 0.8)], [x, top, s * (z + 0.8)]], 0.42, 14)); add('conc', at(footing(0.45), x + d * 10, G, s * (z + 0.8))) }
    // 세 기둥이 만나는 이음매와 볼트
    add('yellow', tube([[x, top, s * (z - 0.7)], [x, top, s * (z + 1.6)]], 0.86, 18))
    add('steel', at(new THREE.CylinderGeometry(0.3, 0.3, 0.3, 6), x, top, s * (z + 2.45), Math.PI / 2))
    // 다리를 잇는 가로대
    add('green', tube([[x - 6.2, G + (top - G) * 0.38, s * (z + 0.8)], [x + 6.2, G + (top - G) * 0.38, s * (z + 0.8)]], 0.26, 10))
  }
  for (const sz of SWING.seats) for (const d of [-1.3, 1.3]) add('steel', at(new THREE.TorusGeometry(0.72, 0.14, 8, 20), x, top - 0.04, sz + d))
  for (const sz of SWING.seats) add('dirt', worn(x, sz, 6, 2.6))
}

function seesaw(add: (t: Tone, ...g: THREE.BufferGeometry[]) => void) {
  const x = (SEESAW.x0 + SEESAW.x1) / 2, y = (SEESAW.y0 + SEESAW.y1) / 2 - 0.85, z = (SEESAW.z0 + SEESAW.z1) / 2, w = (SEESAW.z1 - SEESAW.z0) / 2 + 0.35
  for (const s of [-1, 1]) {
    add('blue', tube(fillet([[x - 2.3, G, z + s * w], [x - 0.5, y + 0.05, z + s * w], [x + 0.5, y + 0.05, z + s * w], [x + 2.3, G, z + s * w]], 0.5, 6), 0.32, 14))
    for (const d of [-1, 1]) add('conc', at(footing(0.34), x + d * 2.3, G - 0.1, z + s * w))
    add('yellow', at(lathe([[0, 0.3], [0.34, 0.26], [0.5, 0.1], [0.5, -0.2]], 18), x, y, z + s * (w + 0.22), (s * Math.PI) / 2))
  }
  add('steel', tube([[x, y, z - w], [x, y, z + w]], 0.3, 14))
  // 양 끝이 닿는 자리
  add('dirt', worn(SEESAW.x0 - 0.4, z, 2.4, 2.4), worn(SEESAW.x1 + 0.4, z, 2.4, 2.4))
}

function bench(add: (t: Tone, ...g: THREE.BufferGeometry[]) => void) {
  const { x0, x1, z0 } = PG_BENCH, bx = (x0 + x1) / 2, len = x1 - x0 + 2.4
  for (let i = 0; i < 4; i++) add(i % 2 ? 'wood2' : 'wood', at(rbox(len, 0.6, 1.86, 0.2), bx, G + 9, -3 + i * 2))
  for (const [i, y] of [12.5, 15.1, 17.7].entries()) add(i % 2 ? 'wood2' : 'wood', at(rbox(len, 2.2, 0.6, 0.24), bx, G + y, z0 - 0.75 - i * 0.28, -0.1))
  for (const x of [x0 - 0.6, x1 + 0.6]) {
    // 뒷다리는 등받이로, 앞다리는 팔걸이로 이어진다
    add('pole', tube(fillet([[x, G, -3.6], [x, G + 9, -3.6], [x, G + 12, z0 - 0.3], [x, G + 18.8, z0 - 1.05]], 1.2), 0.48, 14, 0.36))
    add('pole', tube(fillet([[x, G, 3.6], [x, G + 13.2, 3.6], [x, G + 13.2, z0 - 0.2]], 1.4), 0.48, 14, 0.34))
    add('pole', tube([[x, G + 8.45, -3.6], [x, G + 8.45, 3.6]], 0.32, 10)); add('conc', at(footing(0.5), x, G - 0.1, -3.6), at(footing(0.5), x, G - 0.1, 3.6))
    for (let i = 0; i < 4; i++) add('steel', at(new THREE.SphereGeometry(0.2, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), x, G + 9.28, -3 + i * 2))
  }
}

function sandbox(add: (t: Tone, ...g: THREE.BufferGeometry[]) => void) {
  const s = PG.sand, w = s.x1 - s.x0, d = s.z1 - s.z0, cx = (s.x0 + s.x1) / 2
  // 둘레: 두 토막씩 이어 놓은 둥근 나무와 네 귀의 말뚝
  for (const z of [s.z0, s.z1]) for (const k of [-1, 1]) add(k * z > 0 ? 'wood' : 'wood2', at(rbox(w / 2 - 0.08, 0.95, 1, 0.3, 3), cx + (k * w) / 4, G + 0.16, z))
  for (const x of [s.x0, s.x1]) for (const k of [-1, 1]) add(k * (x - cx) > 0 ? 'wood2' : 'wood', at(rbox(1, 0.95, d / 2 - 0.08, 0.3, 3), x, G + 0.16, (k * d) / 4))
  const peg = () => lathe([[0.85, -0.4], [0.85, 0.82], [0.76, 1], [0.6, 1.08], [0, 1.1]], 20)
  for (const x of [s.x0, cx, s.x1]) for (const z of [s.z0, s.z1]) add('wood', at(peg(), x, G, z))
  for (const x of [s.x0, s.x1]) add('wood', at(peg(), x, G, 0))
  // 모래성: 양동이로 찍어 낸 탑. 층진 자국, 이가 빠진 벽 위, 흘러내린 모래
  const { x, z, r, h, th, tr } = CASTLE
  const merlons = (cx: number, cy: number, cz: number, rad: number, n: number, b: number) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + 0.2; add('sand', at(rbox(b * 0.75, b * 1.2, b, b * 0.2, 1), cx + Math.cos(a) * rad, cy + b * 0.35, cz + Math.sin(a) * rad, 0, -a)) } }
  add('sand', at(lathe([[r + 2.1, -0.05], [r + 1.4, 0.16], [r + 0.8, 0.55], [r + 0.5, 1.1], [r + 0.4, 1.9], [r + 0.28, 2], [r + 0.34, 2.12], [r + 0.2, 3.9], [r + 0.08, 4], [r + 0.2, 4.15], [r + 0.22, h - 0.15], [r + 0.1, h], [0, h]], 40), x, G, z))
  merlons(x, G + h, z, r - 0.12, 12, 0.66)
  for (const [dx, dz] of CASTLE.towers) {
    add('sand2', at(lathe([[tr + 1.1, -0.05], [tr + 0.66, 0.2], [tr + 0.36, 0.7], [tr + 0.22, 1.5], [tr + 0.1, th - 2.1]], 24), x + dx, G, z + dz))
    add('sand', at(lathe([[tr + 0.1, th - 2.15], [tr + 0.26, th - 1.95], [tr + 0.26, th - 1.7], [tr + 0.12, th - 1.5], [tr + 0.12, th - 0.5], [tr + 0.22, th - 0.2], [tr + 0.12, th], [0, th]], 24), x + dx, G, z + dz))
    merlons(x + dx, G + th, z + dz, tr - 0.1, 7, 0.4)
    const a = Math.atan2(dz, dx)
    for (const [b, y] of [[a, 4.6], [a + 2.2, 3.4], [a - 2.2, 5.4]]) add('shade', at(arch(0.5, 1.05, 0.2), x + dx + Math.cos(b) * tr, G + y, z + dz + Math.sin(b) * tr, 0, Math.PI / 2 - b))
  }
  for (const b of [1.1, 2.4, 3.9, 5.2]) add('shade', at(arch(0.7, 1.3, 0.2), x + Math.cos(b) * (r + 0.16), G + 2.6, z + Math.sin(b) * (r + 0.16), 0, Math.PI / 2 - b))
  // 성문: 널문과 둥근 문틀
  add('sand2', at(arch(2.1, 2.5, 0.3), x + r + 0.48, G + 0.15, z, 0, Math.PI / 2)); add('wood2', at(arch(1.5, 2.1, 0.3), x + r + 0.6, G + 0.15, z, 0, Math.PI / 2))
  for (const k of [-0.36, 0, 0.36]) add('shade', at(rbox(0.06, 1.7, 0.06, 0.02, 1), x + r + 0.92, G + 1, z + k))
  // 깃대와 물결치는 깃발
  add('wood', tube([[x, G + h - 0.2, z], [x, G + h + 3.2, z]], 0.09, 10)); add('yellow', at(new THREE.SphereGeometry(0.18, 12, 8), x, G + h + 3.36, z))
  const flag = new THREE.BoxGeometry(1.9, 1.15, 0.05, 12, 1, 1), p = flag.attributes.position
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 0.95) / 1.9; p.setY(i, p.getY(i) * (1 - u * 0.72)); p.setZ(i, p.getZ(i) + Math.sin(u * 5.2) * 0.14 * u) }
  flag.computeVertexNormals(); add('red', at(flag, x + 1.02, G + h + 2.5, z))
}

/** 위가 둥근 문 모양 (너비, 높이, 두께) */
function arch(w: number, h: number, d: number) {
  const s = new THREE.Shape(), r = w / 2
  s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0)
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -d / 2)
}

function tools(add: (t: Tone, ...g: THREE.BufferGeometry[]) => void) {
  // 양동이: 말린 테, 띠, 안에 담긴 모래, 옆으로 내려온 손잡이
  const { x, z, r } = PG_BUCKET
  add('blue', at(lathe([[0, 0.05], [2, 0.05], [2.2, 0.2], [2.36, 1.3], [2.48, 1.4], [2.5, 1.66], [2.42, 1.8], [2.74, 4.2], [2.84, 4.32], [r - 0.02, 5.1]], 36), x, G, z))
  add('yellow', at(new THREE.TorusGeometry(r - 0.02, 0.2, 12, 40), x, G + 5.2, z, Math.PI / 2))
  add('sand', at(lathe([[r - 0.1, 5.1], [2.2, 5.3], [1.2, 5.4], [0, 5.42]], 28), x, G, z))
  const hp: Pt[] = []
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI, d = Math.sin(a) * 4.1; hp.push([x - d * 0.8, G + 4.7 - d * 0.6, z + Math.cos(a) * 3.12]) }
  add('white', tube(hp, 0.15, 10)); for (const s of [-1, 1]) add('yellow', at(new THREE.CylinderGeometry(0.36, 0.36, 0.4, 16), x, G + 4.7, z + s * 3.02, Math.PI / 2))
  add('yellow', tube(hp.slice(8, 13), 0.26, 12))
  // 삽: 둥근 날(가장자리가 말려 있다), 등줄, 목, 자루와 고리 손잡이
  const sx = (SHOVEL.x0 + SHOVEL.x1) / 2, sz = (SHOVEL.z0 + SHOVEL.z1) / 2, l = (SHOVEL.x1 - SHOVEL.x0) / 2, w = (SHOVEL.z1 - SHOVEL.z0) / 2
  const edge = fillet([[0, 0, -w], [-l, 0, -w], [-l, 0, w], [l, 0, w], [l, 0, -w], [0, 0, -w]], [1.5, 1.5, 0.9, 0.9], 8), blade = new THREE.Shape()
  edge.forEach(([px, , pz], i) => (i ? blade.lineTo(px, -pz) : blade.moveTo(px, -pz)))
  add('red', at(new THREE.ExtrudeGeometry(blade, { depth: 0.26, bevelEnabled: false }), sx, G + 2.2, sz, -Math.PI / 2))
  add('red', tube(edge.map(([px, , pz]) => [sx + px * 0.975, G + 2.36, sz + pz * 0.95]), 0.2, 8))
  add('red', tube([[sx - 1.4, G + 2.4, sz], [sx + l + 0.5, G + 2.42, sz]], 0.16, 10, 0.42))
  add('yellow', tube([[sx + l - 0.3, G + 2.42, sz], [sx + l + 0.5, G + 2.4, sz], [sx + 10.6, G + 1.3, sz]], 0.5, 14, 0.36))
  add('yellow', tube(fillet([[sx + 10.4, G + 1.32, sz], [sx + 11, G + 1.24, sz - 1], [sx + 12.5, G + 1.05, sz - 1], [sx + 12.5, G + 1.05, sz + 1], [sx + 11, G + 1.24, sz + 1], [sx + 10.4, G + 1.32, sz]], 0.55, 5), 0.27, 10))
  for (const s of [-1, 1]) add('sand2', at(lathe([[2.1, -0.02], [1.6, 0.35], [1.1, 1.15], [0.6, 1.9], [0, 2.2]], 20, 1.2), sx + s * 2.6, G, sz + s * 0.5))
}

/** 움직이지 않는 기구 전부를 재질별로 하나씩 */
export function buildEquipment() {
  const parts: Parts = {}
  const add = (t: Tone, ...g: THREE.BufferGeometry[]) => { (parts[t] ??= []).push(...g) }
  slide(add); swing(add); seesaw(add); bench(add); sandbox(add); tools(add)
  add('conc', at(footing(0.85), PG_POSTS[1].x, G, PG_POSTS[1].z))
  return (Object.keys(parts) as Tone[]).map((tone) => ({ tone, geo: merge(parts[tone]!) }))
}

/** 움직이는 것: 시소 판과 그네 자리 (기준점은 저마다의 축) */
export function buildMovers() {
  const len = SEESAW.x1 - SEESAW.x0 + 2.4, w = SEESAW.z1 - SEESAW.z0, hx = (SEESAW.x1 - SEESAW.x0) / 2 - 2.9
  const pad: THREE.BufferGeometry[] = [], bar: THREE.BufferGeometry[] = []
  for (const s of [-1, 1]) {
    pad.push(at(rbox(2.3, 0.2, w - 0.7, 0.09), s * (hx + 2.2), 0.24, 0))
    bar.push(tube(fillet([[s * hx, 0.1, -1.1], [s * hx, 1.9, -1.1], [s * hx, 1.9, 1.1], [s * hx, 0.1, 1.1]], 0.7), 0.17, 10))
  }
  const clip: THREE.BufferGeometry[] = []
  for (const z of [-1.3, 1.3]) clip.push(at(rbox(0.7, 0.16, 0.34, 0.07), 0, 0.2, z), at(new THREE.TorusGeometry(0.2, 0.07, 8, 14), 0, 0.42, z))
  return { board: rbox(len, 0.5, w, 0.2), pad: merge(pad), bar: merge(bar), seat: rbox(4, 0.4, 3.2, 0.18, 3), clip: merge(clip) }
}

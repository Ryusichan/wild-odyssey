// 남극의 지형. 스테이지마다 맵이 따로 있다: 해안선·언덕·유빙이 모두 다르다. 물리와 화면이 같은 함수를 쓴다.

export const WATER = 0
export const BOUND = 128

/** 얼음 동굴과 안식처가 서는 자리 (그 맵에 있을 때만 보인다) */
export const CAVE = { x: 70, z: -76 }
export const HAVEN = { x: 25, z: 106 }

/** 맵 하나의 생김새 */
export interface MapDef {
  /** 남쪽 해안선 z = a + b·sin(x / c). 이보다 북쪽이 바다다 */
  south: [number, number, number]
  /** 북쪽 해안선 z = a + b·sin(x / c + 1). 140 이면 끝까지 바다 */
  north: [number, number, number]
  /** 언덕 [x, z, 높이, 퍼짐]: 걸어서 오르고 배를 깔고 내려온다 */
  hills: [number, number, number, number][]
  /** 유빙 [x, z, 반지름] — 표범물범이 올라오지 못하는 쉼터 */
  floes: [number, number, number][]
  cave?: boolean
  haven?: boolean
  /** 썰매 길: x0(꼭대기)에서 x1(끝)까지 동쪽으로 내려가는 U자 골짜기. 가운데 선은 z 를 중심으로 amp 만큼 굽이친다 */
  run?: Run
  /** 얼음벽 [x1, z1, x2, z2, 높이, 반 너비]: 넘지 못하는 벽. 미로·골짜기·빙산을 만든다 (땅과 바다 어디든) */
  walls?: Wall[]
  /** 얼음 지붕 [x1, z1, x2, z2, 높이, 반 너비]: 물 위를 덮은 얼음. 잠수하면 밑으로 지나간다 */
  shelves?: Wall[]
  /** 움직이는 유빙 [x, z, 반지름, 움직이는 폭 x, 폭 z, 한 번 오가는 시간(초)] */
  movers?: [number, number, number, number, number, number][]
  /** 얇은 얼음 [x, z, 반지름]: 올라서 있으면 금이 가다가 꺼지고, 얼마 뒤 다시 언다 */
  thin?: [number, number, number][]
  /** 물살 [x1, z1, x2, z2, 반 너비, 빠르기, 파도인가(1 = 수면에서만 밀린다)]: 1 에서 2 쪽으로 흐른다 */
  flows?: Flow[]
  /** 바위 [x, z, 반지름]: 땅 위의 장애물. 부딪히면 멈추고 옆으로 돌아가야 한다 (썰매 길의 장애물·갈림길) */
  rocks?: [number, number, number][]
  /** 점프대 [x, z, 반지름]: 배를 깔고 빠르게 지나가면 솟구친다 */
  ramps?: [number, number, number][]
  /** 물웅덩이 [x, z, 반지름, 깊이]: 땅을 파서 만든 물. 동굴 안의 수중 통로에 쓴다 */
  pools?: [number, number, number, number][]
  /** 물살이 멎는 자리 [x, z, 반지름]: 바위 뒤의 잔잔한 물 */
  lees?: [number, number, number][]
  /** 바다 깊이를 바꾼다 (기본 -9) */
  deep?: number
}
export type Wall = [number, number, number, number, number, number]
export type Flow = [number, number, number, number, number, number, number?]
export interface Run { x0: number; x1: number; z: number; amp: number; top: number; half: number }
/** 썰매 길의 가운데 선 (z 좌표) */
export const runZ = (r: Run, x: number) => r.z + r.amp * Math.sin(((x - r.x0) / (r.x1 - r.x0)) * Math.PI * 2)

let M: MapDef = { south: [-22, 9, 28], north: [72, 6, 22], hills: [], floes: [] }
/** 지금 맵의 유빙 */
export let FLOES: MapDef['floes'] = []
export const map = () => M
/** 맵을 바꾼다 (스테이지를 시작할 때) */
export function setMap(m: MapDef) {
  M = m; FLOES = m.floes
  DYN = [
    ...(m.movers ?? []).map(([x, z, r, ax, az, per], i): Dyn => ({ kind: 'move', x, z, r, up: 1, hx: x, hz: z, ax, az, per, ph: i * 1.9, dx: 0, dz: 0, stress: 0, down: 0 })),
    ...(m.thin ?? []).map(([x, z, r]): Dyn => ({ kind: 'thin', x, z, r, up: 1, hx: x, hz: z, ax: 0, az: 0, per: 1, ph: 0, dx: 0, dz: 0, stress: 0, down: 0 })),
  ]
}

/**
 * 움직이거나 꺼지는 유빙. 지형 메시에는 들어가지 않고 따로 그린다 (Scenery 의 DynFloes).
 * up = 1 이면 떠 있고 0 이면 물에 잠겼다. dx, dz = 이번 스텝에 움직인 거리 (위에 선 펭귄을 함께 옮긴다).
 */
export interface Dyn { kind: 'move' | 'thin'; x: number; z: number; r: number; up: number; hx: number; hz: number; ax: number; az: number; per: number; ph: number; dx: number; dz: number; stress: number; down: number }
export let DYN: Dyn[] = []
/** 얇은 얼음이 버티는 시간, 꺼져 있는 시간 */
export const THIN_HOLD = 2.6, THIN_GONE = 7

/** 유빙을 한 스텝 움직인다. on(d) = 그 유빙 위에 누가 서 있는가 */
export function tickFloes(time: number, dt: number, on: (d: Dyn) => boolean) {
  for (const d of DYN) {
    if (d.kind === 'move') {
      const a = (time / d.per) * Math.PI * 2 + d.ph
      const nx = d.hx + Math.sin(a) * d.ax, nz = d.hz + Math.sin(a) * d.az
      d.dx = nx - d.x; d.dz = nz - d.z; d.x = nx; d.z = nz
    } else if (d.down > 0) {
      // 꺼졌다가 다시 언다
      d.down -= dt
      d.up = d.down > 1 ? Math.max(0, d.up - dt * 2.5) : Math.min(1, d.up + dt)
      if (d.down <= 0) { d.up = 1; d.stress = 0 }
    } else {
      d.stress = on(d) ? d.stress + dt : Math.max(0, d.stress - dt * 0.5)
      if (d.stress > THIN_HOLD) d.down = THIN_GONE
    }
  }
}
/** 그 자리가 올라선 유빙 (없으면 null) */
export function dynAt(x: number, z: number) {
  for (const d of DYN) if (d.up > 0.5 && Math.hypot(x - d.x, z - d.z) < d.r - 0.6) return d
  return null
}

/** 점에서 선분까지의 거리와, 선분 위 위치(0~1) */
function seg(x: number, z: number, x1: number, z1: number, x2: number, z2: number): [number, number] {
  const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz || 1
  const t = Math.min(1, Math.max(0, ((x - x1) * dx + (z - z1) * dz) / l))
  return [Math.hypot(x - x1 - dx * t, z - z1 - dz * t), t]
}

/** 그 자리의 물살 [vx, vz]. y = 몸의 높이 (파도는 수면 가까이에서만 민다) */
export function flow(x: number, y: number, z: number, time: number): [number, number] {
  let vx = 0, vz = 0
  for (const [x1, z1, x2, z2, w, sp, wave] of M.flows ?? []) {
    const [d] = seg(x, z, x1, z1, x2, z2)
    if (d > w) continue
    let k = (1 - smooth(w * 0.55, w, d)) * sp
    if (wave) {
      if (y < -2) continue
      // 파도는 밀려왔다 잦아든다
      k *= (0.35 + 0.65 * Math.max(0, Math.sin(time * 0.9 + x1 * 0.1))) * (1 - smooth(0.8, 2, -y))
    }
    const l = Math.hypot(x2 - x1, z2 - z1) || 1
    vx += ((x2 - x1) / l) * k; vz += ((z2 - z1) / l) * k
  }
  // 바위 뒤에서는 물살이 멎는다
  if (vx || vz) for (const [lx, lz, r] of M.lees ?? []) {
    const k = smooth(r * 0.6, r, Math.hypot(x - lx, z - lz))
    vx *= k; vz *= k
  }
  return [vx, vz]
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const bump = (x: number, z: number, cx: number, cz: number, s: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s))

/** 남쪽·북쪽 해안선 (z 좌표) */
export const southShore = (x: number) => M.south[0] + M.south[1] * Math.sin(x / M.south[2])
export const northShore = (x: number) => M.north[0] + M.north[1] * Math.sin(x / M.north[2] + 1)

/** 움직이는 유빙까지 넣은 높이 (물리는 이것을 쓴다) */
export function height(x: number, z: number) {
  let h = ground(x, z)
  for (const d of DYN) {
    if (d.up <= 0) continue
    const dd = Math.hypot(x - d.x, z - d.z)
    if (dd > d.r) continue
    const t = (1 - smooth(d.r - 2, d.r, dd)) * d.up
    h = h * (1 - t) + 0.7 * t
  }
  return h
}

/** 움직이지 않는 지형의 높이 (지형 메시는 이것으로 만든다) */
export function ground(x: number, z: number) {
  // 눈 덮인 완만한 빙원
  let land = 2.2 + 0.7 * Math.sin(x * 0.07) * Math.cos(z * 0.06) + 0.4 * Math.sin(x * 0.15 + z * 0.12)
  for (const [hx, hz, hh, hs] of M.hills) land += hh * bump(x, z, hx, hz, hs)
  if (M.run) {
    const r = M.run, d = Math.abs(z - runZ(r, x))
    // 꼭대기에서 끝까지 한결같이 낮아진다. 길 밖으로는 완만하게 꺼지고, 길 양옆에는 둑이 솟아 밖으로 새지 않는다.
    const h = r.top * (1 - Math.min(1, Math.max(0, (x - r.x0) / (r.x1 - r.x0)))) * smooth(r.x0 - 30, r.x0 - 12, x)
    const wide = 1 - smooth(r.half + 14, r.half + 40, d)
    land += h * wide + 4.5 * smooth(r.half * 0.5, r.half + 4, d) * wide * smooth(0, 8, h)
  }
  land += 30 * smooth(120, 140, Math.hypot(x, z)) // 세상을 둘러싼 빙벽

  // 바다: 두 해안선 사이
  const s = smooth(-10, 10, z - southShore(x)) * (1 - smooth(-10, 10, z - northShore(x)))
  const sea = (M.deep ?? -9) - 2 * Math.sin(x * 0.05) * Math.cos(z * 0.07)
  let h = land * (1 - s) + sea * s

  for (const [fx, fz, r] of M.floes) {
    const d = Math.hypot(x - fx, z - fz)
    if (d > r) continue
    const t = 1 - smooth(r - 2.5, r, d)
    h = h * (1 - t) + 0.7 * t
  }
  // 물웅덩이: 가장자리는 걸어 나올 수 있게 완만하다
  for (const [px, pz, r, depth] of M.pools ?? []) {
    const d = Math.hypot(x - px, z - pz)
    if (d > r) continue
    const t = 1 - smooth(r - 9, r, d)
    h = h * (1 - t) + depth * t
  }
  // 얼음벽: 옆면이 가팔라 걸어서도 헤엄쳐서도 넘지 못한다
  for (const [x1, z1, x2, z2, top, w] of M.walls ?? []) {
    const [d] = seg(x, z, x1, z1, x2, z2)
    if (d > w) continue
    const t = 1 - smooth(w * 0.45, w, d)
    h = Math.max(h, h * (1 - t) + top * t)
  }
  return h
}
/** 넘지 못하는 벽인가 (헤엄칠 때와 동료가 길을 찾을 때 쓴다) */
export const WALL_Y = 1.3
export const blocked = (x: number, z: number) => iceWall(x, z) || rockAt(x, z)
/** 얼음벽만 (바위는 빼고) */
export const iceWall = (x: number, z: number) => ground(x, z) > WALL_Y && wallAt(x, z)
/** 바위에 막힌 자리인가 */
export function rockAt(x: number, z: number) {
  for (const [rx, rz, r] of M.rocks ?? []) if (Math.hypot(x - rx, z - rz) < r) return true
  return false
}
/** 그 자리의 점프대 (없으면 null) */
export function rampAt(x: number, z: number) {
  for (const p of M.ramps ?? []) if (Math.hypot(x - p[0], z - p[1]) < p[2]) return p
  return null
}
function wallAt(x: number, z: number) {
  for (const [x1, z1, x2, z2, , w] of M.walls ?? []) if (seg(x, z, x1, z1, x2, z2)[0] < w) return true
  return false
}

/** 얼음 지붕 밑인가. 지붕 밑에서는 이 깊이(ROOF)보다 위로 올라오지 못한다 */
export const ROOF = -2.3
export function shelfAt(x: number, z: number) {
  for (const [x1, z1, x2, z2, , w] of M.shelves ?? []) if (seg(x, z, x1, z1, x2, z2)[0] < w) return true
  return false
}

export function gradient(x: number, z: number): [number, number] {
  const e = 0.3
  return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]
}

/** 가장 가까운 얼음 위 지점 (유빙 또는 해안) */
export function nearestIce(x: number, z: number): [number, number] {
  let best: [number, number] = [x, southShore(x) - 10]
  let bd = Math.abs(z - best[1])
  const n = northShore(x) + 10
  if (n < 120 && Math.abs(z - n) < bd) { best = [x, n]; bd = Math.abs(z - n) }
  for (const [fx, fz] of M.floes) {
    const d = Math.hypot(x - fx, z - fz)
    if (d < bd) { best = [fx, fz]; bd = d }
  }
  for (const m of DYN) {
    if (m.kind !== 'move') continue
    const d = Math.hypot(x - m.x, z - m.z)
    if (d < bd) { best = [m.x, m.z]; bd = d }
  }
  // 물웅덩이 안이면 가까운 웅덩이 가장자리로
  for (const [px, pz, r] of M.pools ?? []) {
    const d = Math.hypot(x - px, z - pz)
    if (d < r) { const k = (r + 1.5) / Math.max(d, 0.1); return [px + (x - px) * k, pz + (z - pz) * k] }
  }
  return best
}

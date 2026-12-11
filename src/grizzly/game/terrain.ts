// 계곡의 지형. 높이를 수식으로 정의하므로 물리(충돌)와 화면(메시)이 같은 함수를 쓴다.

export const WATER = 0
/** 맵 반경 (이 밖으로는 나갈 수 없다) */
export const BOUND = 134

export const DEN = { x: -72, z: -42 }
export const HILL = { x: -30, z: 50 }
export const PEAK = { x: 82, z: -80 }

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const bump = (x: number, z: number, cx: number, cz: number, s: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s))

/** 강의 중심선: 북쪽 폭포에서 남쪽으로 굽이쳐 흐른다 */
export const riverX = (z: number) => 30 + 14 * Math.sin(z / 38)
/** 강이 흐르는 방향 (단위 벡터) */
export function riverFlow(z: number): [number, number] {
  const dx = (14 / 38) * Math.cos(z / 38)
  const l = Math.hypot(dx, 1)
  return [dx / l, 1 / l]
}

/** 고요한 호수 (남동쪽 숲 깊은 곳) */
export const LAKE = { x: 84, z: 79, r: 12 }
/** 폭포 뒤의 비밀 동굴: 절벽을 파낸 자리. 서쪽 기슭에서 얕은 물길로 이어진다 */
export const GROTTO = { x: riverX(-104) - 9, z: -107 }

export function height(x: number, z: number) {
  // 완만하게 굴곡진 숲 바닥
  let h = 3 + 0.9 * Math.sin(x * 0.06 + 0.5) * Math.cos(z * 0.05) + 0.5 * Math.sin(x * 0.13 - z * 0.11)
  h += 16 * bump(x, z, -100, -44, 16) // 동굴이 있는 서쪽 산자락
  h += 9 * bump(x, z, HILL.x, HILL.z, 16) // 꽃이 핀 언덕
  h += 46 * bump(x, z, PEAK.x, PEAK.z, 26) // 북동쪽 큰 산 (어린 곰은 못 오른다)
  h += 22 * (1 - smooth(-120, -100, z)) // 폭포가 떨어지는 북쪽 절벽
  h += 50 * smooth(122, 142, Math.hypot(x, z)) // 계곡을 둘러싼 산

  // 강: 가운데는 깊고 물살이 세다
  const d = x - riverX(z)
  const c = (1 - smooth(6, 18, Math.abs(d))) * smooth(-106, -98, z)
  h = h * (1 - c) - 2.4 * c
  // 폭포 아래 서쪽 기슭의 얕은 여울 — 연어가 뛰어오르는 곳
  const cs = smooth(-97, -91, z) * (1 - smooth(-70, -62, z)) * smooth(1, 4, -d) * (1 - smooth(14, 24, -d))
  h = h * (1 - cs) - 0.45 * cs
  // 호수: 가장자리는 얕고 가운데는 헤엄칠 만큼 깊다
  const lk = 1 - smooth(LAKE.r - 7, LAKE.r + 4, Math.hypot(x - LAKE.x, z - LAKE.z))
  h = h * (1 - lk) - 1.7 * lk
  // 폭포 뒤 동굴로 가는 얕은 물길, 그리고 절벽을 파낸 동굴 바닥
  const sh = 1 - smooth(3.5, 6.5, Math.hypot(x - GROTTO.x + 1, z + 99.5))
  h = h * (1 - sh) - 0.25 * sh
  const gr = 1 - smooth(4.5, 7, Math.hypot(x - GROTTO.x, z - GROTTO.z))
  h = h * (1 - gr) + 0.35 * gr
  return h
}

/** 경사(기울기) */
export function gradient(x: number, z: number): [number, number] {
  const e = 0.3
  return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]
}

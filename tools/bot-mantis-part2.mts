// 사마귀 PART 2 의 수집·별·해금·저장 검사 (docs/mantis-part2-spec.md 8.1). 길을 실제로 가 보는 것은 bot-mantis-adv.mts 가 한다.
// npx tsx tools/bot-mantis-part2.mts
const mem = new Map<string, string>()
;(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k) }
const R = new URL('../src/mantis/game/', import.meta.url).href
const W = await import(R + 'world.ts'), L = await import(R + 'level.ts'), S = await import(R + 'save.ts'), { STORY } = await import(R + 'story.ts'), { useGame } = await import(R + 'store.ts')
const { player: p, world, step, STEP } = W
let bad = 0, n = 0
const ok = (name: string, v: boolean, note = '') => { n++; if (!v) bad++; console.log(`${v ? 'OK  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`) }
const run = (secs: number) => { for (let t = 0; t < secs * 120; t++) step(STEP) }
const save = () => JSON.parse(mem.get('mantis-save') ?? 'null')
const put = (x: number, y: number, z: number) => Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false, on: -1, mode: 'ground', wings: false, caughtT: 0, jar: false })
const END = { v: 1, pgv: 2, mid: 'END', mission: STORY.length, level: 5, xp: 0, seen: ['aphid'], plays: ['husk'], caught: 4 }
const reset = (d: any) => { mem.clear(); if (d) mem.set('mantis-save', JSON.stringify(d)) }
/** 배지 i 의 자리로 가서 얻는다 */
const grab = (adv: number, i: number) => { const [x, y, z] = L.BADGES[adv][i].at(world.t); put(x, y - 0.6, z); step(STEP) }
/** 놀이터 4 의 도착 자리(울타리 문)에 선다 */
const arrive = () => { put(474, L.height(474, 0) + 0.2, 0); for (const k of [world.kid, world.kid2]) k.rest = 999; run(3) }
const PG4 = 9, PG5 = 0

// ── 데이터 ──
const ids = L.ADV_ORDER.flatMap((a: number) => L.BADGES[a].map((_: any, i: number) => L.badgeId(a, i)))
ok('스테이지마다 배지 3개, 전역 ID 가 겹치지 않는다', L.ADV_ORDER.every((a: number) => L.BADGES[a].length === 3) && new Set(ids).size === ids.length, `${L.REGIONS.length}개 지역, ${L.ADV_ORDER.length}개 스테이지, ${ids.length}개 배지`)
ok('스테이지 ID 가 모험마다 있고 겹치지 않는다', L.STAGE_IDS.length === L.ADVENTURES.length && new Set(L.STAGE_IDS).size === L.STAGE_IDS.length)
ok('지도의 스테이지가 모든 모험을 한 번씩 담는다', [...L.ADV_ORDER].sort().join() === L.ADVENTURES.map((_: any, i: number) => i).sort().join())
{ let min = 99, why = ''; for (const a of L.ADV_ORDER) { L.applyLayout(L.ADVENTURES[a].pg?.lay ?? 'A'); const at = L.BADGES[a].map((b: any) => b.at(0)); for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) { const d = Math.hypot(...at[i].map((v: number, k: number) => v - at[j][k])); if (d < min) { min = d; why = `${L.STAGE_IDS[a]} ${'abc'[j]}-${'abc'[i]}` } } } L.applyLayout('A')
  ok('한 스테이지의 배지 셋은 서로 떨어져 있다 (5 넘게)', min > 5, `가장 가까운 것 ${min.toFixed(1)} ${why}`) }
ok('모든 배지에 힌트가 있다', L.ADV_ORDER.every((a: number) => L.BADGES[a].every((b: any) => b.hint && b.hint !== b.name)))

// ── 별·완료·해금 ──
for (let k = 0; k <= 3; k++) { reset(END); W.startAdventure(PG4, undefined, false); for (let i = 0; i < k; i++) grab(PG4, i); arrive(); const c = useGame.getState().clear
  ok(`배지 ${k}개로 도착 → 별 ${k}, 완료, 다음 스테이지 열림`, useGame.getState().status === 'clear' && c?.stars === k && c?.found === k && world.done[PG4] && world.stars[PG4] === k && L.openAt(PG5, world.done), `별 ${c?.stars}`) }
{ reset(END); W.startAdventure(PG4, undefined, false); grab(PG4, 0); grab(PG4, 1); arrive(); const a = world.stars[PG4]
  W.startAdventure(PG4, undefined, false); const had = world.bugs[PG4]; grab(PG4, 2); const mid = save().prog['playground.s04']; const quit = { b: mid.b.length, s: mid.s }
  W.loadWorld(false); const re = { bugs: world.bugs[PG4], s: world.stars[PG4] }
  W.startAdventure(PG4, undefined, false); arrive(); const c = useGame.getState().clear
  ok('2개로 마친 뒤 재도전에서 1개만 찾아도 3별', a === 2 && had === 3 && c?.stars === 3)
  ok('도착 전에 끄면: 배지는 남고 별 기록은 마지막 도착의 2별', quit.b === 3 && quit.s === 2 && re.bugs === 7 && re.s === 2)
  W.startAdventure(PG4, undefined, false); arrive(); ok('배지를 새로 찾지 않고 다시 마쳐도 3별 유지', world.stars[PG4] === 3 && useGame.getState().clear?.found === 0) }
{ reset(END); W.startAdventure(PG4, undefined, false); grab(PG4, 0); const b = save().prog['playground.s04'].b.length; grab(PG4, 0); run(0.2); ok('같은 배지는 한 번만 센다', b === 1 && save().prog['playground.s04'].b.length === 1) }
{ reset(END); W.startAdventure(PG4, undefined, false); grab(PG4, 0); world.caught += 5; world.adv.wet += 2; W.startAdventure(PG4, undefined, false); ok('위기를 겪고 다시 시작해도 배지를 잃지 않는다', world.bugs[PG4] === 1 && world.adv.t === 0 && world.adv.wet === 0) }
{ reset(END); W.startAdventure(PG4, undefined, false); world.caught += 9; grab(PG4, 0); grab(PG4, 1); grab(PG4, 2); arrive(); ok('위기가 많아도 별은 배지로만 매긴다', useGame.getState().clear?.stars === 3 && useGame.getState().clear?.slips === 9) }
{ reset(END); W.loadWorld(false); for (let i = 0; i < 3; i++) grab(6, i); ok('자유 탐험에서는 배지를 얻지 않는다', world.bugs.every((v: number) => !v)) }

// ── 다른 층, 빠른 통과, 움직이는 발판 ──
{ reset(END); W.startAdventure(8, undefined, false); const [x, , z] = L.BADGES[8][2].at(0); put(x, L.PG_G + 9.4, z); run(0.3); ok('벤치 위에서 벤치 밑의 배지를 얻지 못한다', !(world.bugs[8] & 4), `높이 ${(p.y - L.height(p.x, p.z)).toFixed(1)}`) }
{ reset(END); W.startAdventure(2, undefined, false); put(92, L.MUSHROOMS[0].top + 0.1, -6); run(0.3); ok('버섯 갓 위에서 갓 밑의 배지를 얻지 못한다', !(world.bugs[2] & 1), `높이 ${(p.y - L.height(p.x, p.z)).toFixed(1)}`) }
{ reset(END); W.startAdventure(0, undefined, false); const [x, y, z] = L.BADGES[0][2].at(world.t); let got = false, vmax = 0; for (let i = 0; i < 240 && !got; i++) { put(x - 12 + i * (45 * STEP), y - 0.6, z); p.vx = 45; step(STEP); vmax = 45 * STEP; got = !!(world.bugs[0] & 4) } ok('초속 45 로 스쳐 지나가도 얻는다', got, `한 걸음 ${vmax.toFixed(2)} / 얻는 거리 2.3`) }
{ reset(END); W.startAdventure(PG4, undefined, false); const s0 = L.BADGES[PG4][1].at(0), s1 = L.BADGES[PG4][1].at(1.2); run(1); const s = world.seats[1], b = L.BADGES[PG4][1].at(world.t); ok('그네의 배지는 자리와 함께 움직인다', Math.abs(s0[0] - s1[0]) > 1 && Math.hypot(b[0] - s.x, b[2] - s.z) < 0.4, `자리와의 차 ${Math.hypot(b[0] - s.x, b[2] - s.z).toFixed(2)}`)
  W.startAdventure(3, undefined, false); run(1); const o = world.boats[1], q = L.BADGES[3][2].at(world.t); ok('나뭇잎 배의 배지는 배와 함께 움직인다', Math.hypot(q[0] - o.x, q[2] - o.z) < 0.4, `차 ${Math.hypot(q[0] - o.x, q[2] - o.z).toFixed(2)}`) }

// ── 저장 옮기기 ──
// 놀이터 1 부터 차례로 하기 전의 저장: 이야기는 그대로, 모험은 1번부터. 옛 기록은 보관만 한다
{ const { pgv: _, ...OLD } = END as any, old = { 'playground.s05': { c: true, b: ['playground.s05.a'], s: 1 } }
  reset({ ...OLD, stars: [1, 3, 0, 0, 0, 0, 3, 2, 1, 1], finds: ['castle'], adv: 0, advAt: [600, 0], advT: 30, prog: old }); const a = S.loadSave()!, done = S.fromProg(a).done
  ok('옛 저장은 놀이터 1 부터 시작한다 (5번이 먼저 열려 있지 않다)', a.adv === -1 && !a.advAt && L.nextUp(done) === 6 && L.openAt(6, done) && ![7, 8, 9, 0, 1].some((i) => L.openAt(i, done)) && S.told(a))
  W.startAdventure(6, undefined, false); grab(6, 0); const sv = save(); ok('옛 별, 숨은 곳, 옛 모험 기록은 지우지 않고 보관한다', sv.stars[6] === 3 && sv.finds[0] === 'castle' && sv.progOld['playground.s05'].s === 1 && sv.told === true)
  const b = S.loadSave()!; ok('옮기는 것은 한 번뿐이다 (새 기록은 그대로)', b.adv === 6 && S.fromProg(b).bugs[6] === 1)
  S.writeSave({ ...b, adv: 0, advAt: [600, 0] }); const d = S.loadSave()!; ok('새 저장에서 하던 놀이터 5 는 쉼터까지 이어진다', d.adv === 0 && d.advAt?.[0] === 600)
  reset({ v: 1, mid: STORY[10].id, mission: 10, level: 3, xp: 2, seen: [], stars: [2] }); const e = S.loadSave()!; ok('이야기 중에 놀이터를 하던 옛 저장도 놀이터 1 로 간다', e.tadv === 6 && e.mission === 10) }
{ reset({ ...END, prog: { 'playground.s01': { c: true, b: ['playground.s01.a', 'playground.s01.a', 'playground.s02.b', 'x', 'playground.s01.c'], s: 9 }, 'future.s01': { c: true, b: ['future.s01.a'], s: 1 }, 'playground.s02': { c: false, b: 'oops', s: -3 } } }); W.startAdventure(6, undefined, false); const r = save().prog
  ok('이상한 기록을 바로잡는다 (겹친 배지, 남의 배지, 넘친 별)', world.bugs[6] === 5 && world.stars[6] === 2 && world.bugs[7] === 0 && world.stars[7] === 0); ok('모르는 스테이지의 기록은 그대로 둔다', r['future.s01']?.b[0] === 'future.s01.a') }
{ reset(null); mem.set('mantis-save', '{broken'); W.loadWorld(false); ok('읽지 못한 저장은 따로 남겨 둔다', mem.get('mantis-save-backup') === '{broken') }
{ reset({ v: 1, mid: STORY[10].id, mission: 10, level: 3, xp: 2, seen: ['ant'], caught: 1 }); ok('이야기 중에는 1-1 이 잠겨 있다', !S.told(S.loadSave()) && !L.openAt(6, S.fromProg(S.loadSave()).done, false))
  W.startAdventure(6, undefined, true); grab(6, 0); const s = save(); ok('이야기 중에 (열려 있던) 모험을 해도 이야기 저장은 그대로다', s.mid === STORY[10].id && s.level === 3 && s.prog['playground.s01'].b.length === 1); world.trial = false }
{ reset(END); W.startAdventure(PG4, undefined, false); grab(PG4, 0); grab(PG4, 1); arrive(); S.resetStory(); const s = save(); { ok('미션 ID 가 없던 옛 저장도 이야기를 마친 것으로 안다', S.told({ v: 1, mission: 99, level: 5, xp: 0, seen: [] }) && !S.told({ v: 1, mission: 5, level: 2, xp: 0, seen: [] })) }
  ok('"이야기 다시 시작"은 이야기만 되돌린다', s.mission === 0 && s.level === 1 && s.told === true && s.prog['playground.s04'].s === 2 && S.told(s))
  W.loadWorld(false); ok('다시 시작한 이야기는 첫 미션부터', world.mission === 0 && world.stars[PG4] === 2) }
{ reset(END); W.startAdventure(0, undefined, false); world.caught += 2; run(5); Object.assign(world.adv, { cx: 586, cz: -13, ct: world.adv.t, cn: 2 }); grab(0, 0); const s = save(); W.startAdventure(s.adv, s.advAt, false, { t: s.advT, n: s.advN })
  ok('이어하기: 쉼터 자리, 시간, 위기, 배지를 잇는다', Math.hypot(p.x - 586, p.z + 13) < 0.5 && world.adv.t >= 5 && world.caught - world.adv.c0 === 2 && world.bugs[0] === 1, `${world.adv.t.toFixed(0)}초, 위기 ${world.caught - world.adv.c0}`) }
{ // 사슬: 하나씩 도착하면 끝까지 열린다
  const done: boolean[] = []; let chain = true; for (const i of L.ADV_ORDER) { if (!L.openAt(i, done, true) || L.nextUp(done) !== i) chain = false; done[i] = true } ok('첫 스테이지부터 마지막까지 차례로 열린다', chain && L.nextUp(done) === -1) }
console.log(bad ? `${n}개 가운데 ${bad}개 실패` : `${n}개 모두 OK`)
process.exit(bad ? 1 : 0)

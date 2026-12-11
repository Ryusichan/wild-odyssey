// 이야기는 코드가 아니라 데이터다. 엄마와 보낸 첫 봄부터, 자기 숲을 갖게 될 때까지 (기획: docs/grizzly-plan.md).

/** meat = 앞발로 잡은 들쥐·토끼 등, grub = 돌 밑의 애벌레 */
export type Food = 'berry' | 'salmon' | 'honey' | 'meat' | 'grub'

export type Goal =
  | { type: 'ZONE'; zone: string }
  /** 월드에서 일어나는 사건 (엄마가 도착함, 숨는 데 성공함, 늑대가 물러남 …) */
  | { type: 'EVENT'; event: string }
  | { type: 'EAT'; food: Food; count: number }
  /** 어떤 행동을 여러 번 한다 (물장구, 영역 표시, 추억의 장소 …). world.ts 의 tally(key) 가 센다 */
  | { type: 'COUNT'; key: string; count: number; icon: string }
  /** 서로 다른 먹이를 count 가지 먹는다 */
  | { type: 'KINDS'; count: number }
  /** 겨울을 날 만큼 살을 찌운다 */
  | { type: 'FAT' }

export interface Mission {
  id: string
  chapter: number
  title: string
  text: string
  goal: Goal
  /** 미션이 시작될 때 월드에 일어나는 일 (world.ts 의 runStart 참고) */
  start?: string
}

export const CHAPTERS = [
  'CHAPTER 1 · 엄마와 함께하는 첫 봄',
  'CHAPTER 2 · 작고 신비로운 세상',
  'CHAPTER 3 · 첫 번째 겨울잠',
  'CHAPTER 4 · 혼자서 살아가는 법',
  'CHAPTER 5 · 거친 야생의 시간',
  'CHAPTER 6 · 나의 숲, 나의 세상',
]
/** 미션 하나를 끝낼 때 얻는 경험 (챕터별). 뒤로 갈수록 이야기가 성장을 이끈다 */
export const CHAPTER_XP = [1, 1, 1, 3, 3, 2]

export const STORY: Mission[] = [
  // ── 1장: 엄마 곁에서 숲을 배운다 ──
  { id: 'out', chapter: 0, title: '세상 밖으로', text: '동굴 밖으로 나가 보자', goal: { type: 'ZONE', zone: 'outside' } },
  { id: 'follow', chapter: 0, title: '엄마를 따라', text: '엄마 곰을 따라 숲을 지나자', start: 'lead_meadow', goal: { type: 'EVENT', event: 'lead_done' } },
  { id: 'butterfly', chapter: 0, title: '첫 번째 친구', text: '나비를 쫓아 꽃 언덕을 오르자', start: 'butterfly', goal: { type: 'EVENT', event: 'butterfly_done' } },
  { id: 'berries', chapter: 0, title: '새로운 맛', text: '냄새를 맡아 열매를 찾고, 3개 먹어 보자', goal: { type: 'EAT', food: 'berry', count: 3 } },
  { id: 'findmom', chapter: 0, title: '엄마 어디 있어?', text: '엄마가 안 보인다. 냄새를 맡고, 울어서 엄마를 불러 보자', start: 'mom_hide', goal: { type: 'EVENT', event: 'mom_found' } },
  { id: 'splash', chapter: 0, title: '첨벙첨벙', text: '엄마를 따라 강으로. 얕은 물에서 뛰고 앞발로 물장구를 치자', start: 'lead_river', goal: { type: 'COUNT', key: 'splash', count: 5, icon: '💦' } },
  // ── 2장: 혼자 돌아다니며 맛보고, 놀고, 처음으로 무서운 것을 만난다 ──
  { id: 'fish', chapter: 1, title: '차가운 물', text: '여울에서 뛰어오르는 연어를 앞발로 잡자', goal: { type: 'EAT', food: 'salmon', count: 1 } },
  { id: 'honey', chapter: 1, title: '달콤한 유혹', text: '꽃 언덕 옆 벌집 나무를 앞발로 쳐서 꿀을 먹자', goal: { type: 'EAT', food: 'honey', count: 1 } },
  { id: 'bees', chapter: 1, title: '벌떼가 온다!', text: '화난 벌떼다! 서쪽 덤불 속이나 물속으로 달아나자', start: 'bees', goal: { type: 'EVENT', event: 'bees_lost' } },
  { id: 'perch', chapter: 1, title: '높은 곳에서', text: '그루터기나 바위, 통나무 위로 뛰어 올라가 보자', goal: { type: 'EVENT', event: 'perched' } },
  { id: 'seek', chapter: 1, title: '토끼와 숨바꼭질', text: '냄새를 맡아 숨어 있는 토끼를 찾아내자', goal: { type: 'EVENT', event: 'rabbit_found' } },
  { id: 'grotto', chapter: 1, title: '폭포 너머의 비밀', text: '폭포 뒤에 무언가 있다. 폭포 서쪽 기슭의 얕은 물을 따라 폭포 뒤로 들어가 보자', goal: { type: 'ZONE', zone: 'grotto' } },
  { id: 'hide', chapter: 1, title: '위험한 냄새', text: '낯선 큰 곰이다! 서쪽 덤불 속으로 달아나 숨자', start: 'rival', goal: { type: 'EVENT', event: 'hidden' } },
  // ── 3장: 가을, 겨울, 그리고 긴 잠 ──
  { id: 'golden', chapter: 2, title: '숲이 황금빛으로', text: '잎이 물들었다. 꽃 언덕에 올라 달라진 숲을 내려다보자', start: 'autumn', goal: { type: 'ZONE', zone: 'hill' } },
  { id: 'feast', chapter: 2, title: '풍성한 식사', text: '서로 다른 먹이를 세 가지 맛보자 (열매, 꿀, 연어, 들쥐, 돌 밑 애벌레)', goal: { type: 'KINDS', count: 3 } },
  { id: 'fatten', chapter: 2, title: '겨울이 오기 전에', text: '겨울이 오기 전에 배를 든든히 채우자. 들쥐도 앞발로 잡을 수 있다', goal: { type: 'FAT' } },
  { id: 'sleep', chapter: 2, title: '첫눈', text: '눈이 내린다. 동굴로 돌아가 잠들자', start: 'winter', goal: { type: 'ZONE', zone: 'den' } },
  { id: 'wake', chapter: 2, title: '달라진 세상', text: '봄이다. 기지개를 켜고 동굴 밖으로 나가 보자', start: 'grown', goal: { type: 'ZONE', zone: 'outside' } },
  // ── 4장: 자란 몸으로, 어릴 때 못 가던 곳에 간다 ──
  { id: 'swim', chapter: 3, title: '홀로 서기', text: '이제는 물살을 이길 수 있다. 강을 헤엄쳐 건너자', goal: { type: 'ZONE', zone: 'east' } },
  { id: 'ledge', chapter: 3, title: '높아진 시선', text: '어릴 땐 미끄러지던 큰 산의 비탈을 올라 보자', goal: { type: 'ZONE', zone: 'ledge' } },
  { id: 'wolves', chapter: 3, title: '늑대의 계곡', text: '늑대 무리 앞에서 포효해 물러나게 하자', goal: { type: 'EVENT', event: 'wolves_scared' } },
  { id: 'grubs', chapter: 3, title: '바위 아래에는?', text: '바위나 통나무를 앞발로 뒤집어 애벌레를 2번 찾아 먹자', goal: { type: 'EAT', food: 'grub', count: 2 } },
  { id: 'fox', chapter: 3, title: '영리한 여우', text: '냄새를 따라가 여우를 찾아내자. 잡지 않아도 된다', goal: { type: 'EVENT', event: 'fox_found' } },
  { id: 'run', chapter: 3, title: '연어가 돌아왔다', text: '연어 떼가 올라온다! 여울에서 3마리 잡자', start: 'run', goal: { type: 'EAT', food: 'salmon', count: 3 } },
  { id: 'summit', chapter: 3, title: '숲이 내려다보이는 곳', text: '어릴 땐 오르지 못한 북동쪽 산의 정상으로', goal: { type: 'ZONE', zone: 'summit' } },
  // ── 5장: 다른 곰, 사슴 떼, 가장 혹독한 겨울 ──
  { id: 'strange', chapter: 4, title: '낯선 영역', text: '동쪽 숲에서 다른 곰의 냄새가 난다. 냄새를 따라가 보자', start: 'rival_guard', goal: { type: 'ZONE', zone: 'rivalland' } },
  { id: 'standoff', chapter: 4, title: '야생의 경쟁자', text: '이제는 도망치지 않는다. 가까이 가서 포효로 3번 맞서자', start: 'rival_guard', goal: { type: 'COUNT', key: 'standoff', count: 3, icon: '🐻' } },
  { id: 'wind', chapter: 4, title: '바람을 읽는 법', text: '바람이 달콤한 냄새를 실어 온다. 냄새를 맡고, 냄새가 흘러오는 쪽으로 거슬러 올라가 꿀을 찾자', start: 'wind', goal: { type: 'EVENT', event: 'wind_honey' } },
  { id: 'storm', chapter: 4, title: '거센 폭우', text: '비가 쏟아져 강이 불어났다. 폭포 아래 얕은 여울을 찾아 강 서쪽으로 건너가자', start: 'storm', goal: { type: 'ZONE', zone: 'west' } },
  { id: 'deer', chapter: 4, title: '숲속의 거인', text: '냄새를 따라 사슴 떼를 찾아내자. 잡지 않아도 된다', goal: { type: 'EVENT', event: 'deer_found' } },
  { id: 'hardwinter', chapter: 4, title: '가장 혹독한 겨울', text: '열매가 없는 겨울이다. 눈 속에서 먹이를 3번 찾아 먹자', start: 'hardwinter', goal: { type: 'COUNT', key: 'food', count: 3, icon: '🍖' } },
  { id: 'icepass', chapter: 4, title: '얼음산을 넘어', text: '눈보라가 몰아친다. 큰 산의 남쪽 어깨를 넘어, 건너편 얼음 동굴에서 눈보라를 피하자', goal: { type: 'ZONE', zone: 'icecave' } },
  { id: 'shelter', chapter: 4, title: '따뜻한 동굴로', text: '눈보라가 거세다. 어릴 적 동굴로 돌아가 쉬자', goal: { type: 'ZONE', zone: 'den' } },
  // ── 6장: 이 숲이 내 숲이 된다 ──
  { id: 'mark', chapter: 5, title: '나만의 영역', text: '봄이 왔다. 큰 나무 세 그루를 앞발로 긁어 영역 표시를 남기자', start: 'thaw', goal: { type: 'COUNT', key: 'mark', count: 3, icon: '🌲' } },
  { id: 'lake', chapter: 5, title: '고요한 호수', text: '남동쪽 숲 깊은 곳에서 물 냄새가 난다. 냄새를 따라 호수를 찾아가 물에 들어가 보자', goal: { type: 'EVENT', event: 'lake_swim' } },
  { id: 'newden', chapter: 5, title: '새로운 보금자리', text: '호숫가 바위 아래에 아늑한 굴이 있다. 들어가 보자', goal: { type: 'ZONE', zone: 'newden' } },
  { id: 'nest', chapter: 5, title: '따뜻한 동굴', text: '굴 둘레의 마른 풀 더미를 물어다 굴 안에 깔자. 네 번이면 푹신한 잠자리가 된다', goal: { type: 'COUNT', key: 'bed', count: 4, icon: '🌾' } },
  { id: 'memory', chapter: 5, title: '추억의 오솔길', text: '엄마와 걸었던 풀밭, 꽃 언덕, 연어의 여울을 다시 찾아가자', goal: { type: 'COUNT', key: 'memory', count: 3, icon: '💛' } },
  { id: 'stars', chapter: 5, title: '별이 내려오는 산', text: '밤이 되었다. 별이 가장 가까운 산 정상에 올라 밤하늘을 보자', goal: { type: 'ZONE', zone: 'summit' } },
  { id: 'legend', chapter: 5, title: '야생의 전설', text: '아침 해가 떠오른다. 산 정상에서 숲을 내려다보며 포효하자', goal: { type: 'EVENT', event: 'legend' } },
]

const at = (id: string) => STORY.findIndex((m) => m.id === id)
/** 이 미션부터는 겨울잠에서 깨어난 젊은 곰이다 */
export const GROWN_AT = at('wake')

/** 그 미션에서의 계절 (이야기를 따라 바뀐다) */
export function seasonAt(i: number): 'spring' | 'autumn' | 'winter' {
  if (i >= at('mark')) return 'spring'
  if (i >= at('hardwinter')) return 'winter'
  if (i >= at('wake')) return 'spring'
  if (i >= at('sleep')) return 'winter'
  if (i >= at('golden')) return 'autumn'
  return 'spring'
}

/** 그 미션에서의 하늘 */
export function skyAt(i: number): 'day' | 'night' | 'storm' {
  const id = STORY[i]?.id
  // 폭우, 그리고 겨울의 눈보라(얼음산을 넘어, 따뜻한 동굴로)
  return id === 'storm' || id === 'icepass' || id === 'shelter' ? 'storm' : id === 'stars' ? 'night' : 'day'
}

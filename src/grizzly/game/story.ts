// 이야기는 코드가 아니라 데이터다. 탄생부터 첫 동면, 그리고 성장한 뒤의 첫 봄까지.

/** meat = 앞발로 잡은 들쥐·토끼 */
export type Food = 'berry' | 'salmon' | 'honey' | 'meat'

export type Goal =
  | { type: 'ZONE'; zone: string }
  /** 월드에서 일어나는 사건 (엄마가 도착함, 숨는 데 성공함, 늑대가 물러남 …) */
  | { type: 'EVENT'; event: string }
  | { type: 'EAT'; food: Food; count: number }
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

export const CHAPTERS = ['PROLOGUE · 세상에 눈을 뜨다', 'CHAPTER 1 · 작고 위험한 세상', 'CHAPTER 2 · 홀로 살아가는 법']

export const STORY: Mission[] = [
  { id: 'out', chapter: 0, title: '세상 밖으로', text: '동굴 밖으로 나가 보자', goal: { type: 'ZONE', zone: 'outside' } },
  { id: 'follow', chapter: 0, title: '엄마를 따라', text: '엄마 곰을 따라 숲을 지나자', start: 'lead_meadow', goal: { type: 'EVENT', event: 'lead_done' } },
  { id: 'butterfly', chapter: 0, title: '첫 번째 친구', text: '나비를 쫓아 꽃 언덕을 오르자', start: 'butterfly', goal: { type: 'EVENT', event: 'butterfly_done' } },
  { id: 'berries', chapter: 0, title: '새로운 맛', text: '냄새를 맡아 열매를 찾고, 3개 먹어 보자', goal: { type: 'EAT', food: 'berry', count: 3 } },
  { id: 'fish', chapter: 0, title: '차가운 물', text: '엄마를 따라 강으로. 뛰어오르는 연어를 앞발로 잡자', start: 'lead_river', goal: { type: 'EAT', food: 'salmon', count: 1 } },
  { id: 'honey', chapter: 1, title: '달콤한 유혹', text: '꽃 언덕 옆 벌집 나무를 앞발로 쳐서 꿀을 먹자', goal: { type: 'EAT', food: 'honey', count: 1 } },
  { id: 'hide', chapter: 1, title: '위험한 냄새', text: '낯선 큰 곰이다! 서쪽 덤불 속으로 달아나 숨자', start: 'rival', goal: { type: 'EVENT', event: 'hidden' } },
  { id: 'fatten', chapter: 1, title: '겨울 준비', text: '잎이 물든다. 겨울이 오기 전에 배를 든든히 채우자. 들쥐도 앞발로 잡을 수 있다', start: 'autumn', goal: { type: 'FAT' } },
  { id: 'sleep', chapter: 1, title: '첫 동면', text: '눈이 내린다. 동굴로 돌아가 잠들자', start: 'winter', goal: { type: 'ZONE', zone: 'den' } },
  { id: 'swim', chapter: 2, title: '홀로 서기', text: '이제는 물살을 이길 수 있다. 강을 헤엄쳐 건너자', start: 'grown', goal: { type: 'ZONE', zone: 'east' } },
  { id: 'wolves', chapter: 2, title: '늑대의 계곡', text: '늑대 무리 앞에서 포효해 물러나게 하자', goal: { type: 'EVENT', event: 'wolves_scared' } },
  { id: 'summit', chapter: 2, title: '숲이 내려다보이는 곳', text: '어릴 땐 오르지 못한 북동쪽 산의 정상으로', goal: { type: 'ZONE', zone: 'summit' } },
]

/** 이 미션부터는 다 자란 곰이다 */
export const GROWN_AT = STORY.findIndex((m) => m.id === 'swim')

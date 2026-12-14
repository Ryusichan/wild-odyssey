// 이야기는 데이터다. 프로토타입은 정원 → 꽃밭 → 공원까지 (기획: docs/mantis-plan.md).

export type Goal =
  /** 그 식물의 꼭대기에 선다 (level.ts 의 id) */
  | { type: 'TOP'; plant: string }
  /** 월드에서 일어나는 사건 */
  | { type: 'EVENT'; event: string }
  | { type: 'EAT'; bug: 'aphid' | 'fly' | 'hopper' | 'moth'; count: number }
  | { type: 'COUNT'; key: string; count: number; icon: string }
  /** 공원 너머의 풀숲에 닿는다 */
  | { type: 'THICKET' }
  /** 그 자리에 닿는다 */
  | { type: 'AT'; x: number; z: number; r: number }
  /** 날아서 그 자리까지 간다 (땅을 밟지 않고 15 넘게 날아와 공중에서 닿아야 한다) */
  | { type: 'FLYTO'; x: number; z: number; r: number }

export interface Mission { id: string; chapter: number; title: string; text: string; goal: Goal; start?: string; /** 이어할 때 서는 자리 */ at?: [number, number] }

export const CHAPTERS = ['CHAPTER 1 · 풀잎 위에서 태어나다', 'CHAPTER 2 · 꽃보다 작은 여행자', 'CHAPTER 3 · 거인들이 나타났다', 'CHAPTER 4 · 풀잎 정글', 'CHAPTER 5 · 해바라기 언덕', 'CHAPTER 6 · 물방울 계곡', 'CHAPTER 7 · 반딧불이의 숲', 'CHAPTER 8 · 비밀의 낙원']

export const STORY: Mission[] = [
  { id: 'hatch', chapter: 0, title: '작은 생명의 탄생', text: '알집에서 나왔다. 나뭇가지를 타고 땅으로 내려가 보자 (가장자리로 걸어가면 줄기를 붙잡는다)', goal: { type: 'EVENT', event: 'ground' } },
  { id: 'blade', chapter: 0, title: '첫 번째 풀잎', text: '빛나는 긴 풀줄기로 다가가 밀면 붙잡는다. 꼭대기까지 올라가자', goal: { type: 'TOP', plant: 'blade' } },
  { id: 'hungry', chapter: 0, title: '배가 고파요', text: '풀 사이의 진딧물에게 다가가 앞발로 3마리 잡아먹자', goal: { type: 'EAT', bug: 'aphid', count: 3 } },
  { id: 'dew', chapter: 0, title: '반짝이는 물방울', text: '넓은 잎 위에 이슬이 맺혔다. 잎에 올라 이슬을 마시자', goal: { type: 'EVENT', event: 'dew' } },
  { id: 'view', chapter: 0, title: '처음 보는 세상', text: '커다란 화분의 벽을 타고 꼭대기에 올라 정원을 내려다보자', goal: { type: 'TOP', plant: 'pot' } },
  { id: 'tower', chapter: 1, title: '꽃 위의 전망대', text: '꽃밭에서 가장 키 큰 빨간 꽃 위에 올라가자', goal: { type: 'TOP', plant: 'tall' } },
  { id: 'hop', chapter: 1, title: '꽃에서 꽃으로', text: '땅을 밟지 않고 꽃 세 송이 위를 건너뛰자. 꽃이 가까워질 때 뛰면 쉽다', goal: { type: 'COUNT', key: 'hop', count: 3, icon: '🌸' } },
  { id: 'butterfly', chapter: 1, title: '날아가는 친구', text: '나비가 꽃밭을 구경시켜 준다. 화살표가 가리키는 나비에게 다가가면 다음 자리로 날아간다. 끝까지 따라가자', start: 'guide', goal: { type: 'EVENT', event: 'guide' } },
  { id: 'fly', chapter: 1, title: '날아가는 먹이', text: '파리는 다가가면 달아난다. 은밀 자세로 몸을 낮춰 살금살금 다가가거나 곁에서 기다리다가, 앞발로 낚아채자', goal: { type: 'EAT', bug: 'fly', count: 1 } },
  { id: 'bees', chapter: 1, title: '꿀벌의 정원', text: '꽃 위에 올라 꽃가루를 3번 묻히자. 꿀벌이 앉은 꽃은 피하자. 벌은 꽃을 옮겨 다닌다', start: 'bees', goal: { type: 'COUNT', key: 'pollen', count: 3, icon: '🌼' } },
  { id: 'newbody', chapter: 1, at: [-24, 0], title: '새로운 몸', text: '몸이 꽉 낀다. 허물을 벗을 때는 숨어야 한다. 넓은 잎에 올라 E 로 잎 뒷면에 매달리자', goal: { type: 'EVENT', event: 'hang' } },
  { id: 'steps', chapter: 2, title: '거대한 발소리', text: '쿵, 쿵. 아이가 온다! 짙은 풀숲으로 들어가 은밀 자세로 몸을 낮추고, 지나갈 때까지 숨어 있자', start: 'steps', goal: { type: 'EVENT', event: 'kid_lost' } },
  { id: 'hand', chapter: 2, title: '조심해, 손이 온다!', text: '공원으로 나가자. 손 그림자가 멈추면 옆으로 뛰어 피하자', start: 'chase', goal: { type: 'COUNT', key: 'hand', count: 1, icon: '✋' } },
  { id: 'net', chapter: 2, title: '채집망의 습격', text: '채집망은 넓게 덮는다. 둥근 그림자 밖으로 달려서 2번 피하자', start: 'chase', goal: { type: 'COUNT', key: 'net', count: 2, icon: '🥅' } },
  { id: 'jar', chapter: 2, title: '투명한 감옥', text: '채집통에 갇혔다! 점프를 여러 번 눌러 뚜껑을 밀어 올리자', start: 'jar', goal: { type: 'EVENT', event: 'jar_out' } },
  { id: 'escape', chapter: 2, title: '공원을 벗어나', text: '벤치 아래를 지나 공원 동쪽 끝의 풀숲까지 가자. 벤치 밑에는 손이 닿지 않는다', goal: { type: 'THICKET' } },
  { id: 'maze', chapter: 3, title: '초록빛 미로', text: '키 큰 풀이 하늘을 가린다. 흙길을 따라 큰 빨간 버섯까지 가자', goal: { type: 'AT', x: 92, z: -6, r: 2.2 } },
  { id: 'rain', chapter: 3, title: '하늘에서 떨어지는 물', text: '비다! 빗방울 하나가 내 몸만 하다. 바닥에 그림자가 생기면 비키자. 다음 큰 버섯까지 가자', goal: { type: 'AT', x: 104, z: 8, r: 2.4 } },
  { id: 'shelter', chapter: 3, title: '비를 피하는 법', text: '비가 거세졌다. 버섯 아래는 젖지 않는다. 버섯에서 버섯으로 옮겨 다니며 버섯 4곳에서 비를 피하자', goal: { type: 'COUNT', key: 'dry', count: 4, icon: '🍄' } },
  { id: 'frog', chapter: 3, title: '개구리의 영역', text: '연못 한가운데 개구리가 있다. 입을 벌리면 곧 혀가 날아온다. 연못가를 멈추지 말고 달려서 혀를 2번 피하자', goal: { type: 'COUNT', key: 'tongue', count: 2, icon: '🐸' } },
  { id: 'grow', chapter: 3, title: '날개를 준비하다', text: '다 자라려면 든든히 먹어야 한다. 메뚜기는 다가가면 뛴다. 살금살금(천천히) 다가가 2마리 잡자', goal: { type: 'EAT', bug: 'hopper', count: 2 } },
  { id: 'glide', chapter: 4, at: [124, 1], title: '첫 번째 비행', text: '날개가 돋았다! 뛰어오른 뒤 공중에서 점프를 누르고 있으면 난다. 5초 동안 날아 보자', goal: { type: 'COUNT', key: 'air', count: 5, icon: '🍃' } },
  { id: 'sunflower', chapter: 4, at: [132, 0], title: '하늘이 가까워졌다', text: '언덕에 하늘만큼 큰 해바라기가 서 있다. 날아올라 첫 번째 해바라기 꼭대기에 내려앉자', goal: { type: 'TOP', plant: 'sun1' } },
  { id: 'wind', chapter: 4, at: [142, -8], title: '바람의 길', text: '해바라기 사이로 바람이 흐른다. 빛나는 고리 4개를 날아서 지나가자', start: 'rings', goal: { type: 'COUNT', key: 'ring', count: 4, icon: '⭕' } },
  { id: 'sky', chapter: 4, at: [160, 0], title: '하늘에서 내려다본 세상', text: '언덕 꼭대기의 가장 큰 해바라기에 올라, 지나온 길을 내려다보자', goal: { type: 'TOP', plant: 'crown' } },
  { id: 'long', chapter: 4, at: [171, 1], title: '바람을 타고 멀리', text: '높은 데서 날아올라 서쪽으로, 땅에 닿지 않고 한 번에 50만큼 날아 보자. 점프를 떼면 힘을 아끼며 미끄러진다', goal: { type: 'COUNT', key: 'far', count: 50, icon: '🍃' } },
  { id: 'perch', chapter: 4, at: [150, 0], title: '해바라기 징검다리', text: '땅을 밟지 않고, 날아서 해바라기 3송이 꼭대기에 차례로 내려앉자', goal: { type: 'COUNT', key: 'hop', count: 3, icon: '🌻' } },
  { id: 'hillend', chapter: 4, at: [150, 0], title: '언덕 끝까지 한 번에', text: '화살표가 가리키는 언덕 동쪽 끝까지 날아서 가자. 중간에 내려앉지 말고 공중에서 닿아야 한다', goal: { type: 'FLYTO', x: 186, z: 2, r: 4 } },
  { id: 'river', chapter: 5, at: [188, 0], title: '너무나 넓은 강', text: '언덕 아래에 물소리가 들린다. 물안개에 날개가 젖어 여기서는 날 수 없다. 걸어서 개울가까지 가자', goal: { type: 'AT', x: 202, z: -4, r: 2.6 } },
  { id: 'stones', chapter: 5, at: [202, -4], title: '돌에서 돌로', text: '물에 빠지면 떠내려간다. 징검돌 4개를 차례로 뛰어 건너자', goal: { type: 'COUNT', key: 'stone', count: 4, icon: '⚪' } },
  { id: 'danger', chapter: 5, at: [224, 8], title: '물 위의 위험', text: '두 번째 개울에는 돌이 없다. 물가로 다가오는 나뭇잎 배에 뛰어오르자. 물결이 동그랗게 일면 물고기가 뛰어오른다. 배 위에서 비켜서 2번 피하자', goal: { type: 'COUNT', key: 'fish', count: 2, icon: '🐟' } },
  { id: 'boat', chapter: 5, at: [224, 8], title: '나뭇잎 배', text: '배가 건너편에 닿으면 뛰어내리자', goal: { type: 'AT', x: 243, z: 10, r: 2.6 } },
  { id: 'forestway', chapter: 5, at: [243, 8], title: '숲으로 가는 길', text: '물안개가 걷히고 어두운 숲이 보인다. 풀숲 사이의 길을 따라 숲 어귀까지 가자', goal: { type: 'AT', x: 251, z: -2, r: 2.6 } },
  { id: 'firefly', chapter: 6, at: [248, 0], title: '별처럼 빛나는 친구', text: '숲은 벌써 밤이다. 반딧불이가 길을 밝혀 준다. 빛을 따라가자', start: 'guide2', goal: { type: 'EVENT', event: 'guide' } },
  { id: 'web', chapter: 6, at: [272, 1], title: '보이지 않는 함정', text: '거미줄은 가까이 가야 보인다. 두 줄로 쳐진 거미줄의 틈을 찾아 지나가자 (날아도 걸린다)', goal: { type: 'AT', x: 288, z: 0, r: 2.6 } },
  { id: 'tree', chapter: 6, at: [288, 0], title: '나무 위의 세계', text: '숲에서 가장 큰 나무다. 줄기를 타거나 날아서 꼭대기까지 오르자', goal: { type: 'TOP', plant: 'tree' } },
  { id: 'canopy', chapter: 6, at: [292, 4], title: '밤하늘을 가르며', text: '큰 나무 꼭대기에서 날아올라, 숲 위에 뜬 빛의 고리 5개를 지나 돌아오자. 낮게 날면 거미줄에 걸린다', start: 'rings', goal: { type: 'COUNT', key: 'ring', count: 5, icon: '⭕' } },
  { id: 'moth', chapter: 6, at: [292, -2], title: '밤의 사냥꾼', text: '빛나는 버섯 둘레에 나방이 내려앉는다. 은밀 자세로 다가가거나 곁에서 기다리다 2마리 잡자', goal: { type: 'EAT', bug: 'moth', count: 2 } },
  { id: 'dawn', chapter: 6, at: [300, 0], title: '아침이 오기 전에', text: '동쪽 하늘이 밝아 온다. 숲을 빠져나가자', goal: { type: 'AT', x: 314, z: 0, r: 3 } },
  { id: 'secret', chapter: 7, at: [314, 0], title: '아무도 찾지 않는 숲', text: '사람도 개구리도 없는 조용한 풀밭이다. 안쪽으로 들어가 보자', goal: { type: 'AT', x: 332, z: 0, r: 3 } },
  { id: 'tour', chapter: 7, at: [332, 0], title: '낙원 한 바퀴', text: '아무도 없는 풀밭 위를 마음껏 날아 보자. 빛의 고리 6개를 차례로 지나가자', start: 'rings', goal: { type: 'COUNT', key: 'ring', count: 6, icon: '⭕' } },
  { id: 'place', chapter: 7, at: [332, 0], title: '나만의 장소', text: '햇볕이 잘 드는 나뭇가지가 있다. 꼭대기에 올라가 보자', goal: { type: 'TOP', plant: 'nest' } },
  { id: 'hunter', chapter: 7, at: [344, 2], title: '작은 숲의 사냥꾼', text: '알을 낳으려면 든든히 먹어야 한다. 풀 사이의 진딧물을 3마리 잡자', goal: { type: 'EAT', bug: 'aphid', count: 3 } },
  { id: 'egg', chapter: 7, at: [344, 2], title: '새로운 생명을 위해', text: '나뭇가지 꼭대기로 돌아가 알집을 만들자', goal: { type: 'EVENT', event: 'egg' } },
  { id: 'spring', chapter: 7, at: [346, 2], title: '다시 찾아온 봄', text: '겨울이 지나고… 알집을 지켜보자', start: 'spring', goal: { type: 'EVENT', event: 'spring' } },
]
export const missionOf = (id: string) => STORY.findIndex((m) => m.id === id)
/** 비행 미션을 더하기 전(저장 v1)의 미션 순서: 옛 저장의 번호를 지금 번호로 옮길 때 쓴다 */
export const OLD_ORDER = STORY.map((m) => m.id).filter((id) => !['long', 'perch', 'hillend', 'canopy', 'tour'].includes(id))

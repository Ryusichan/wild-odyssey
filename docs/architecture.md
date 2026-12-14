# 공통 구조

## 기술 선택

| 항목 | 선택 | 이유 |
| --- | --- | --- |
| 언어 | TypeScript | 게임 수치·상태가 많아 타입 검사가 실수를 가장 많이 잡아 준다 |
| 화면 | React 18 + three.js (react-three-fiber, drei) | 참고 프로젝트(car-action)와 같은 웹 기술. 설치 없이 링크로 실행 |
| 상태 | zustand | HUD에 보여 줄 값만 담는다 |
| 빌드 | Vite (`base: './'`) | 결과물이 정적 파일이라 어디에나 올릴 수 있다 |
| 물리 | 직접 구현 (엔진 없음) | 지형이 수식 하나라 충돌이 단순하고, 용량이 가볍다 |
| 에셋 | 주인공 모델 2개뿐 | 곰·펭귄은 glb 모델(CC BY 4.0, 합쳐 약 410 kB), 나머지는 기본 도형 조합. 소리는 WebAudio 로 합성 |

용량(gzip): 첫 화면 약 48 kB. 게임을 고르면 three.js 묶음 약 242 kB, 게임 코드 약 17 kB, 주인공 모델(곰 242 kB · 펭귄 171 kB)을 추가로 받는다.

## 폴더

```
src/
  App.tsx            게임 선택 화면. 고른 게임만 내려받는다 (lazy import)
  styles.css         HUD·터치 버튼·카드 등 두 게임 공용 스타일
  shared/ui.tsx      터치 조이스틱, 알림(Toast), 터치 기기 감지, 화면 끌기
  grizzly/           ① GRIZZLY
  penguin/           ② PENGUIN ODYSSEY
tools/               완주 확인용 봇 (Node 에서 실행)
archive/mallang-block/   이전에 만든 블럭 쌓기 게임 (빌드에 포함되지 않음)
docs/                이 문서들
```

두 게임은 같은 모양으로 나뉜다.

```
<game>/
  Game.tsx           <Canvas> 와 HUD 를 묶는 뿌리
  game/              React 와 무관한 순수 로직
    terrain.ts       지형 높이 함수 height(x, z)
    level.ts|story.ts  배치와 미션 (데이터)
    world.ts         시뮬레이션: step(dt) 한 번이 1/120초
    input.ts         키보드 + 터치 입력, 카메라 방향
    store.ts         HUD 가 구독하는 상태
    save.ts          localStorage 저장
    audio.ts         효과음
  components/        world 를 매 프레임 읽어서 그리기만 한다
    Rig.tsx          게임 루프(고정 간격) + 카메라 + 조명
    Scenery.tsx      지형·물·배경
    Animals.tsx|Creatures.tsx  동물 모델
    Hud.tsx          미션 패널, 타이틀/엔딩, 터치 버튼
```

## 핵심 원칙

1. **로직과 화면을 나눈다.** `world.ts` 는 three.js 도 React 도 모른다. 그래서 브라우저 없이 Node 에서 돌려 볼 수 있고, 봇이 게임을 끝까지 깨는지 자동으로 확인한다.
2. **지형은 수식이다.** `height(x, z)` 하나를 물리(충돌)와 메시(화면)가 함께 쓴다. 둘이 어긋날 수 없다.
3. **이야기는 데이터다.** 미션은 `{ id, title, text, goal }` 목록이고, 목표 종류(장소 도착 / 사건 / 먹기 …)만 코드가 안다.
4. **고정 간격 물리.** 화면 프레임이 흔들려도 `step(1/120)` 을 필요한 횟수만큼 돌린다. 기기 성능과 무관하게 점프 높이·속도가 같다.
5. **입력은 카메라 기준.** 위쪽 입력은 항상 "화면 안쪽"이다. 카메라는 끌어서(또는 방향키) 돌리고, 가만두면 진행 방향 뒤로 천천히 돌아온다.
6. **터치가 기본 지원.** 터치 기기에서는 조이스틱과 버튼이 나오고, 조이스틱을 끝까지 밀면 달린다.

## 검증 방법

| 단계 | 방법 | 확인하는 것 |
| --- | --- | --- |
| 타입 | `npm run build` (`tsc --noEmit` 포함) | 오타, 빠진 값 |
| 완주 | Node 에서 `world.ts` 를 불러 봇이 입력을 넣는다 (`npx tsx bot.mts`) | 미션이 처음부터 끝까지 깨지는가, 막히는 지형이 없는가 |
| 화면 | 헤드리스 브라우저로 스크린샷 | 모델·카메라·HUD 가 제대로 보이는가 |

봇은 `tools/` 에 있다. 조이스틱 값(`touch.x / touch.z`)에 방향을 넣고 `step(STEP)` 을 반복하는 방식이다.

```bash
npx tsx tools/bot-grizzly.mts          # 40개 미션 완주
npx tsx tools/bot-grizzly-gates.mts    # 새끼 곰은 강·산을 못 넘고, 젊은 곰은 넘는지
npx tsx tools/bot-grizzly-play.mts     # 놀이, 동물별 행동, 연어 기록, 폭우의 강, 엔딩 뒤 순환, 저장 옮기기 (34항목)
npx tsx tools/bot-penguin.mts careful  # 유빙에서 쉬어 가며 건너는 봇
npx tsx tools/bot-penguin.mts rush     # 무리를 기다리지 않고 돌진하는 봇
npx tsx tools/bot-mantis.mts           # 사마귀 프로토타입 40개 미션 완주
npx tsx tools/bot-mantis-rules.mts     # 사마귀: 잡히기·피하기·숨기·파리·가장자리 (10항목)
```

### 점검용 주소 옵션

| 주소 | 효과 |
| --- | --- |
| `?at=x,z#grizzly-play` | 그 좌표에서 시작 |
| `?at=x,z#penguin-play` | 그 좌표에서 시작 |
| `?flock&at=x,z#penguin-play` | 동료 15마리를 모두 데리고 시작 |
| `?m=8&at=x,z#mantis-play` | 사마귀: 그 미션(0부터), 그 좌표에서 시작. `?kid=hand` · `?kid=net` 은 아이가 곁에서 계속 손·채집망을 내린다 |
| `?touch` | PC 에서도 터치 버튼 표시 |

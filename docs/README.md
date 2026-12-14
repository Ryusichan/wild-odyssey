# WILD ODYSSEY 문서

동물이 되어 살아 보는 3D 웹 게임 두 편(그리고 세 번째 게임의 프로토타입)을 한 프로젝트에서 만든다.

| 문서 | 내용 |
| --- | --- |
| [architecture.md](architecture.md) | 두 게임이 함께 쓰는 기술·구조·검증 방법 |
| [grizzly.md](grizzly.md) | ① GRIZZLY — 기획 요약, 구현된 범위, 수치, 남은 일 |
| [penguin-odyssey.md](penguin-odyssey.md) | ② PENGUIN ODYSSEY — 기획 요약, 구현된 범위, 수치, 남은 일 |
| [mantis.md](mantis.md) | ③ MANTIS ODYSSEY (프로토타입) — 지금 들어 있는 것, 수치, 확인한 것 |
| [mantis-plan.md](mantis-plan.md) | ③ MANTIS ODYSSEY — 전체 기획과 항목별 진행 |
| [progress.md](progress.md) | 작업 기록: 무엇을 했고, 무엇을 확인했고, 무엇을 아직 확인하지 못했는지 |

## 한눈에 보기

| | GRIZZLY | PENGUIN ODYSSEY |
| --- | --- | --- |
| 한 줄 | 새끼 곰이 자라 숲의 주인이 되어 간다 | 혼자 남은 펭귄이 무리를 모아 바다를 건넌다 |
| 핵심 재미 | 몸이 자라면 **같은 숲이 다르게** 느껴진다 | **무리를 이끄는** 책임 (뒤처지면 잃는다) |
| 고유 조작 | 냄새 맡기 · 앞발 · 포효 | 배 미끄럼 · 수영/잠수 · 울음소리 |
| 현재 범위 | 탄생 → 첫 동면 → 성장 → 자기 숲을 갖기까지 (미션 40개) | 혼자 → 15마리 → 바다 횡단 → 안식처 (미션 9개) |
| 코드 | `src/grizzly/` | `src/penguin/` |

## 실행

```bash
npm install
npm run dev      # http://localhost:5173  (같은 와이파이의 휴대폰은 --host 로 띄운 뒤 PC의 IP로 접속)
npm run build    # 타입 검사 + dist/ 생성 (정적 파일이라 아무 호스팅에나 올리면 된다)
```

주소로 바로 들어가기: `#grizzly`, `#penguin` (타이틀), `#grizzly-play`, `#penguin-play` (타이틀 건너뛰기).

세 번째 게임 MANTIS ODYSSEY 는 첫 화면의 세 번째 카드로 들어간다(카드 그림은 게임 모델을 찍은 임시 그림: `?card#mantis-model` 화면을 캡처해 `public/home/mantis.webp` 로 줄였다). 주소는 `#mantis` (타이틀), `#mantis-play`, `#mantis-model`(모델 보기). 코드는 `src/mantis/`.

# WILD ODYSSEY

**바로 해 보기**: https://ryusichan.github.io/wild-odyssey/

동물이 되어 살아 보는 3D 웹 게임 두 편. 설치 없이 브라우저에서, PC(키보드)와 휴대폰·태블릿(터치) 모두에서 돌아간다.

| | 게임 | 내용 |
| --- | --- | --- |
| 🐻 | **GRIZZLY** | 새끼 곰으로 태어나 엄마에게 숲을 배우고, 첫 겨울잠을 지나 몸이 자란다. 같은 숲이 다르게 느껴진다. |
| 🐧 | **PENGUIN ODYSSEY** | 혼자 남은 어린 펭귄이 울음소리로 동료 15마리를 모으고, 표범물범이 도는 바다를 건너 안식처로 이끈다. |

## 실행

```bash
npm install
npm run dev            # http://localhost:5173
npm run dev -- --host  # 같은 와이파이의 휴대폰·태블릿에서 PC의 IP로 접속
npm run build          # 타입 검사 + dist/ (정적 파일)
```

## 조작

| | GRIZZLY | PENGUIN ODYSSEY |
| --- | --- | --- |
| 이동 / 달리기 | WASD / Shift | WASD / Shift |
| 점프 | Space | Space (물속에서는 떠오르기) |
| 고유 동작 | Q 냄새 · E 먹기 · F 앞발 · R 포효 | C 배 미끄럼·잠수 · E 울음소리 |
| 카메라 | 마우스 드래그 · 방향키 | 마우스 드래그 · 방향키 |

터치 기기에서는 조이스틱과 버튼이 자동으로 나온다.

## 기술

TypeScript · React · three.js (react-three-fiber) · zustand · Vite. 물리 엔진 없이 만들었고, 에셋은 동물 모델 22개(합쳐 약 2MB)뿐이다.

## 사용한 모델

곰은 내려받은 모델이 아니라 코드로 직접 빚는다 (`src/grizzly/components/Bear.tsx`). 나머지는 아래 모델을 손질해서 쓴다 (용량 축소, 일부 제거, 필요한 애니메이션만 남김). 원본은 `assets-src/` 에 있다.

| 쓰는 곳 | 모델 | 만든 이 | 라이선스 |
|---|---|---|---|
| 펭귄 | Penguin | hirairmak | CC BY 4.0 |
| 물고기 떼, 연어 | Fish - Low Poly - Rigged - Animated | kharalos | CC BY 4.0 |
| 표범물범 (적) | Seal - Animated Low Poly | WildPoly3D | **CC BY-NC 4.0** |
| 범고래 (배경) | Orca - Animated Low Poly | WildPoly3D | **CC BY-NC 4.0** |
| 물범 (먹이 경쟁자) | Swimming Seal | Google Data Arts Team | CC BY |
| 쥐가오리 | Manta ray | Quaternius | CC0 |
| 상어 | Shark | Poly by Google | CC BY |
| 게 | Crab | jeremy | CC BY (받은 곳에서 확인 필요) |
| 오징어, 푸두, 사향쥐, 참새, 도마뱀붙이 | Quirky Series - FREE Animals Pack | Omabuarts Studio | CC BY 4.0 |
| 늑대, 수사슴, 암사슴 | Wolf / Stag / Deer | Quaternius | CC0 |
| 여우 | Low poly fox | Pandaaaaaaaa | CC BY 4.0 |
| 토끼 | Rabbit | Abdisabiruk | CC BY 4.0 |
| 오리 | Duck | Poly by Google | CC BY |
| 닭 | Chicken | jeremy | CC BY (받은 곳에서 확인 필요) |
| 개구리 | Animal Kit 의 Frog | 출처 미확인 | **미확인** |

주의할 것:
- 표범물범·범고래는 **비영리(NC)** 라이선스다. 상업적으로 쓰려면 바꿔야 한다.
- 개구리는 파일에 제작자·라이선스 정보가 없다. 공개 배포 전에 받은 곳에서 확인해야 한다.

## 문서

자세한 내용은 [docs/](docs/README.md) 에 있다: [구조](docs/architecture.md) · [GRIZZLY](docs/grizzly.md) · [PENGUIN ODYSSEY](docs/penguin-odyssey.md) · [작업 기록](docs/progress.md)

## 확인

```bash
npx tsx tools/bot-grizzly.mts          # 봇이 곰 이야기를 끝까지 깬다
npx tsx tools/bot-grizzly-gates.mts    # 성장해야 열리는 길 확인
npx tsx tools/bot-penguin.mts careful  # 봇이 펭귄 이야기를 끝까지 깬다
```

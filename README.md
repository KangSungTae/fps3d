<div align="center">

# 🔫 FPS 로우폴리

**브라우저에서 실행하는 로우폴리 3D 웨이브 FPS**
게임 개발 경험 없이 AI로 어디까지 구현할 수 있는지 확인한 프로젝트입니다.

![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![WebAudio](https://img.shields.io/badge/Sound-WebAudio%20synth-8A2BE2?style=flat-square)
![Single file](https://img.shields.io/badge/build-single%20index.html-success?style=flat-square)
![Built with Claude](https://img.shields.io/badge/Built%20with-Claude%20Code-D97757?style=flat-square&logo=anthropic&logoColor=white)

<br/>

[![▶ 브라우저에서 바로 플레이](https://img.shields.io/badge/%E2%96%B6%20%EB%B8%8C%EB%9D%BC%EC%9A%B0%EC%A0%80%EC%97%90%EC%84%9C%20%EB%B0%94%EB%A1%9C%20%ED%94%8C%EB%A0%88%EC%9D%B4-kangsungtae.github.io%2Ffps3d-FF5722?style=for-the-badge)](https://kangsungtae.github.io/fps3d/)

<sub>PC 브라우저(Chrome·Edge) 권장 · 클릭하면 마우스가 고정됩니다 · ESC로 해제</sub>

</div>

| 메뉴 | 훈련소 |
|---|---|
| ![menu](docs/01-menu.png) | ![stage1](docs/02-stage1.png) |

| 보스 아레나 | 단상 위에서 (높이 1.9m) |
|---|---|
| ![boss](docs/03-boss.png) | ![highground](docs/04-highground.png) |

## 만든 이유

[claude-orchestrator](https://github.com/KangSungTae/claude-orchestrator)를 활용해 어느 수준의 게임까지 개발할 수 있는지 시험한 프로젝트입니다.

게임 개발을 잘 모르는 상태에서 FPS의 기본 요소와 재미 요소를 어디까지 구현할 수 있는지에 중점을 두었습니다.

- **기본 요소**: 조준·사격, 재장전, 헤드샷, 엄폐, 앉기·엎드리기, 벽 오르기, 저격 스코프
- **재미 요소**: 특성이 다른 무기 5종과 적 4종, 스테이지 5개, 보스전

계획한 요소가 모두 동작하고 처음부터 끝까지 플레이할 수 있어, 결과는 성공으로 판단했습니다.

## 실행

- **가장 간단**: `index.html`을 더블클릭해서 브라우저로 엽니다.
- **exe 한 파일**: `node build-exe.js`로 `dist/FPS3D.exe`를 만든 뒤 실행하면 브라우저가 자동으로 열립니다. (Node.js 없이도 동작하는 단일 실행 파일)

```bash
npm install
node build.js        # src/ → index.html (단일 파일)
node build-exe.js    # dist/FPS3D.exe (단일 실행 파일)
```

## 조작

| 입력 | 동작 |
|---|---|
| WASD / Shift | 이동 / 달리기 |
| 마우스 | 조준 (상하 가능) · 클릭하면 마우스 고정 |
| 좌클릭 | 사격 (연사 무기는 누르고 있기) |
| 우클릭 | 스코프 (저격총) |
| R | 재장전 |
| 1~5 / 휠 | 무기 교체 |
| SPACE | 점프 · 앞에 오를 수 있는 지형이 있으면 **벽 오르기** |
| C (누르는 동안) | 앉기 |
| Z | 엎드리기 (토글) |
| Q / E | 좌우로 기울여 보기 |
| ESC | 일시정지 |

## 게임 내용

- **무기 5종**: 권총, 돌격소총, 기관단총, 샷건(산탄·거리 감쇠), 저격총(스코프·2명 관통). 머리를 맞히면 1.5배 데미지.
- **적 4종**: 병사, 돌격병(근접), 중장갑(2연사), 보스(4연사).
- **스테이지 5개**: 훈련소 · 지하 공장 · 폐허가 된 도시 · 요새 · 보스 아레나. 맵마다 조명, 안개, 벽 재질이 다릅니다.
- **지형**: 상자(0.9m) · 바리케이드(1.15m) · 단상(1.9m, 상자를 딛고 올라야 함). 낮은 엄폐물 뒤에서 앉거나 엎드리면 적 시야와 총알을 피할 수 있습니다.
- 모델은 전부 기본 도형을 조합한 로우폴리이며, 효과음은 WebAudio로 합성합니다. 외부 에셋이 없습니다.

## 구조

```
src/data.js      무기 / 적 / 스테이지(맵) 데이터 — 밸런스와 맵은 여기서 수정
src/models.js    3D 모델 (스테이지, 적, 총, 아이템)
src/main.js      게임 로직, 렌더링, HUD
src/template.html
build.js         → index.html
build-exe.js     → dist/FPS3D.exe  (launcher.js 를 Node 단일 실행 파일로 묶음)
```

맵은 `[x, y, 폭, 높이, 종류]` 목록으로 정의합니다. 종류 1~6은 풀 높이 벽, 7 상자, 8 바리케이드, 9 단상입니다.

## 구현 특징

- **단일 파일 빌드**: `index.html` 하나로 빌드해 설치 없이 링크로 실행할 수 있습니다.
- **외부 에셋 없음**: 모델은 기본 도형으로 만들고, 스테이지는 조명·안개·벽 재질로 구분했습니다.
- **데이터 분리**: 무기·적·맵 수치를 `src/data.js`에 모아 밸런스를 따로 조정할 수 있습니다.

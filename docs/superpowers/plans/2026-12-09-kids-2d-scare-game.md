# 2D 어린이용 탈출 공포게임 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 만 8세 아이용 탑다운 2D 탈출 공포게임(`kids2d/`)을 브라우저에서 링크 하나로 실행되게 만든다.

**Architecture:** 순수 로직(맵, 플레이어, 추적자, 깜짝 연출, 게임 상태, 볼륨 상한)은 DOM 없는 ES 모듈로 만들어 `node:test`로 검증한다. 렌더러/오디오/입력/UI는 브라우저 전용 모듈이며 Playwright 스크린샷과 콘솔 에러 확인으로 검증한다. 고정 시간 간격(1/60초) 업데이트 + `requestAnimationFrame` 렌더.

**Tech Stack:** HTML5 Canvas 2D, Web Audio, 바닐라 ES 모듈, `node:test`(Node 22). 빌드 없음, 외부 에셋 없음. 기존 `horror/` 규칙(폴더 `js/`, `test/`)을 따른다.

**Spec:** `docs/superpowers/specs/2026-12-09-kids-2d-scare-game-design.md`

## Global Constraints

- 위치는 `kids2d/` 폴더. 기존 `horror/`, 루트 `index.html`은 수정하지 않는다.
- 화면 글씨는 모두 한국어. 피, 시체, 잔혹 표현 금지(추적자는 낡은 인형).
- 캔버스는 `devicePixelRatio`를 반영해 선명하게 그린다.
- 오디오 마스터 게인 상한 `MAX_GAIN = 0.35`. 시작 화면 볼륨 슬라이더도 이 상한을 넘기지 못한다.
- 열쇠 3개를 모으면 현관 탈출. 맵은 방 4개 + 복도. 깜짝 연출 6곳, 각 1회.
- 잡히면 열쇠를 유지한 채 가장 가까운 안전 지점에서 재시작. 일시정지 버튼은 항상 표시.
- 난이도: `easy`(순한 맛: 깜짝 연출 3곳, 추적 속도 ×0.8), `normal`(보통: 6곳, ×1.0).
- 조작: PC는 방향키/WASD + E, 모바일/태블릿은 가상 조이스틱 + 버튼.

## Review Focus

- 창 크기 변경/기기 회전 시 캔버스가 늘어나거나 흐려지지 않는다.
- 일시정지 중에는 추적자, 타이머, 소리가 모두 멈추고 재개하면 이어진다.
- 탭이 백그라운드로 갔다 돌아와도 큰 시간 점프로 플레이어가 벽을 통과하지 않는다(dt 상한 0.05초).
- 숨은 상태에서 이동 입력이 들어와도 숨기 해제 전에는 움직이지 않는다.
- 잡힌 직후 연타하는 입력에도 재시작이 한 번만 일어난다.

---

### Task 1: 맵과 충돌/시야/길찾기

**Files:**
- Create: `kids2d/js/map.js`
- Test: `kids2d/test/map.test.js`

**Interfaces:**
- Produces: `CELL = 32`, `MAP_ROWS: string[]`(범례: `#` 벽, `.` 바닥, `K` 열쇠, `H` 숨는 곳, `S` 플레이어 시작, `E` 추적자 시작, `X` 현관, `C` 깜짝 지점),
  `parseMap(rows): {w,h,solid:boolean[][],keys:Pt[],hides:Pt[],start:Pt,enemyStart:Pt,exit:Pt,scares:Pt[]}`,
  `isSolidAt(map, x, y): boolean`(월드 좌표), `lineOfSight(map, a:Pt, b:Pt): boolean`,
  `findPath(map, from:Pt, to:Pt): Pt[]`(월드 좌표 경로, 없으면 `[]`), `worldToCell(v)`, `cellToWorld(c)`. `Pt = {x,y}`.

- [ ] **Step 1: 테스트 작성** (`map.test.js`): 모든 행 길이가 같다. `keys.length===3`, `hides.length>=4`, `scares.length===6`, start/enemyStart/exit 존재. 시작점에서 모든 열쇠·출구·숨는 곳까지 `findPath` 결과가 비어 있지 않다. 벽 너머 두 점은 `lineOfSight===false`, 뚫린 두 점은 `true`.
- [ ] **Step 2: 실행해 실패 확인** — `node --test kids2d/test/map.test.js` → 모듈 없음으로 FAIL
- [ ] **Step 3: `map.js` 구현.** 방 4개(침실, 부엌, 서재, 지하실 느낌) + 복도 + 현관을 직접 설계한 약 30×22 격자. 길찾기는 셀 단위 BFS 후 월드 좌표로 변환.
- [ ] **Step 4: 통과 확인** — 같은 명령, 전부 PASS
- [ ] **Step 5: 커밋** — `git add kids2d/js/map.js kids2d/test/map.test.js && git commit -m "feat(kids2d): 맵과 충돌/시야/길찾기"`

### Task 2: 플레이어 이동과 소음

**Files:**
- Create: `kids2d/js/player.js`
- Test: `kids2d/test/player.test.js`

**Interfaces:**
- Consumes: Task 1의 `isSolidAt`, `CELL`.
- Produces: `createPlayer(start:Pt): Player`(`{x,y,r:9,hiding:false,facing:number}`),
  `stepPlayer(player, map, input:{dx:number,dy:number}, dt:number): {moved:boolean, noise:number}`.
  속도 `110 px/s`, 대각선 정규화, 축별 충돌 처리(벽에 슬라이딩). `hiding`이면 이동하지 않고 `noise=0`. `dt`는 호출 전 `Math.min(dt,0.05)`로 제한되어 들어온다.

- [ ] **Step 1: 테스트 작성**: 벽을 향해 1초 이동해도 벽 안으로 들어가지 않는다. 대각선 속도가 직선과 같다(길이 비교, 오차 1e-6). `hiding=true`면 위치가 변하지 않는다. 입력 없으면 `moved===false, noise===0`. 이동하면 `noise>0`.
- [ ] **Step 2: 실패 확인** — `node --test kids2d/test/player.test.js`
- [ ] **Step 3: `player.js` 구현.**
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat(kids2d): 플레이어 이동과 충돌`

### Task 3: 추적자 AI

**Files:**
- Create: `kids2d/js/enemy.js`
- Test: `kids2d/test/enemy.test.js`

**Interfaces:**
- Consumes: Task 1 `lineOfSight`, `findPath`, `parseMap`, `MAP_ROWS`.
- Produces: `createEnemy(start:Pt, speedScale:number): Enemy`(`{x,y,state:'wander'|'chase'|'search'|'check_hide', ...}`),
  `stepEnemy(enemy, map, player, noise:number, dt:number, rng:()=>number): {caught:boolean, sawPlayer:boolean}`.
  규칙: 평소 배회 속도 `60`, 추적 속도 `95 * speedScale`. 플레이어가 숨지 않았고 시야가 통하며 거리 `< 140`이면 추적. 소음(`noise`)이 있고 거리 `< 소음 반경`이면 소리 난 곳으로 `search`. 추적 중 시야를 잃으면 마지막 위치까지 간 뒤 4초 수색 후 배회. 플레이어가 숨은 상태면 시야가 있어도 추적하지 않고, 숨는 곳 반경 24px 안에 오면 2.5초 `check_hide` 후 떠난다. 거리 `< 14`이고 숨지 않았으면 `caught=true`.

- [ ] **Step 1: 테스트 작성**: 가까이 시야가 통하면 `chase` 상태가 된다. 벽 너머 먼 거리면 배회를 유지한다. 숨은 플레이어는 시야가 있어도 `caught`되지 않고, `check_hide` 2.5초 후 멀어진다. 소음이 나면 `search`로 바뀐다. `speedScale=0.8`이면 추적 속도가 0.8배(이동 거리 비교).
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: `enemy.js` 구현.** 경로는 `findPath`를 0.5초마다 재계산. `rng`로 배회 목적지를 고른다(테스트에서 고정 주입).
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat(kids2d): 추적자 AI`

### Task 4: 깜짝 연출 트리거와 게임 상태

**Files:**
- Create: `kids2d/js/game.js`
- Test: `kids2d/test/game.test.js`

**Interfaces:**
- Consumes: Tasks 1–3 전부.
- Produces: `createGame(difficulty:'easy'|'normal', rng): Game`,
  `updateGame(game, input:{dx,dy}, dt): void` (내부에서 dt를 0.05로 제한),
  `interact(game): void`(E키: 가까운 열쇠 줍기 / 숨는 곳 들어가기·나오기 / 열쇠 3개 후 출구 열기),
  `setPaused(game, paused:boolean): void`,
  `game.events: {type:'scare'|'key'|'caught'|'win'|'hide'|'unhide', ...}[]`(렌더/오디오가 매 프레임 소비 후 비움),
  `game.state: 'playing'|'caught'|'won'`, `game.keys: number`, `game.paused: boolean`, `game.fired: Set<number>`.
  깜짝 지점은 플레이어가 반경 40px에 들어올 때 지점당 1회만 `scare` 이벤트. `easy`는 6곳 중 3곳만 활성. 잡히면 `state='caught'`, `restartAfterCaught(game)` 호출 시 가장 가까운 숨는 곳 근처로 이동, 열쇠 유지, 추적자는 시작 위치로 이동. 일시정지 중 `updateGame`은 아무것도 바꾸지 않는다.

- [ ] **Step 1: 테스트 작성**: 열쇠 근처에서 `interact` 하면 `keys`가 1 늘고 `key` 이벤트. 열쇠 3개 전에는 출구에서 `interact` 해도 `won`이 안 된다, 3개 후에는 된다. 같은 깜짝 지점을 두 번 지나도 `scare`는 1회. `easy`는 `scare` 최대 3회. `paused`면 `updateGame` 후 플레이어/추적자 위치 불변. 매우 큰 `dt`(5초)를 넣어도 플레이어가 벽을 통과하지 않는다. `caught` 후 `restartAfterCaught`를 두 번 호출해도 결과가 같고 `keys` 유지. 숨은 상태에서 이동 입력은 위치를 바꾸지 않는다.
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: `game.js` 구현.**
- [ ] **Step 4: 통과 확인** — `node --test kids2d/test/` 전체 PASS
- [ ] **Step 5: 커밋** — `feat(kids2d): 게임 상태와 깜짝 연출`

### Task 5: 오디오와 볼륨 상한

**Files:**
- Create: `kids2d/js/audio.js`
- Test: `kids2d/test/audio.test.js`

**Interfaces:**
- Produces: `MAX_GAIN = 0.35`, `clampVolume(v:number): number`(NaN/음수는 0, 최대 `MAX_GAIN`; 순수 함수, 테스트 대상),
  `createAudio(): Audio`(`start()`, `setVolume(v)`, `pause()`, `resume()`, `play(type:'ambient'|'step'|'creak'|'scare'|'key'|'heartbeat'|'win'|'caught')`). 모든 소리는 Web Audio 합성. 마스터 게인은 항상 `clampVolume` 통과. `scare` 음은 짧은 노이즈+저음 스팅어이며 피크 게인이 마스터 상한 안에 있다.

- [ ] **Step 1: 테스트 작성**: `clampVolume(10)===0.35`, `clampVolume(-1)===0`, `clampVolume(NaN)===0`, `clampVolume(0.2)===0.2`.
- [ ] **Step 2: 실패 확인**
- [ ] **Step 3: 구현.** 브라우저 부분은 사용자 클릭 후에만 `AudioContext` 생성.
- [ ] **Step 4: 통과 확인**
- [ ] **Step 5: 커밋** — `feat(kids2d): 합성 오디오와 볼륨 상한`

### Task 6: 렌더러 (선명한 해상도와 조명)

**Files:**
- Create: `kids2d/js/render.js`

**Interfaces:**
- Consumes: Task 1 `CELL`, `lineOfSight`; Task 4 `Game`.
- Produces: `createRenderer(canvas): Renderer`(`resize()`, `draw(game, time)`).
  `resize()`는 CSS 크기 × `devicePixelRatio`로 백버퍼를 설정하고 `ctx.setTransform`으로 보정한다(`resize` 이벤트와 회전 모두에서 호출). 화면은 플레이어 중심 카메라, 정수 배율로 타일 번짐 없이 그린다.
  그리기: 바닥/벽 질감(코드로 생성한 패턴), 가구, 숨는 곳, 열쇠 반짝임, 인형 추적자(실루엣+눈 빛), 어둠 오버레이 + 손전등 원뿔(레이캐스트로 벽에 가려지는 시야 다각형), 비네팅, 필름 노이즈, 먼지 입자. 숨은 동안은 옷장 틈으로 보는 연출.

- [ ] **Step 1: 임시 하니스 없이 `main.js`(Task 7) 이후에 함께 검증**한다. 이 태스크 단독으로는 문법 오류만 `node --check kids2d/js/render.js`로 확인한다. (DOM 의존이라 단위 테스트 없음)
- [ ] **Step 2: `render.js` 구현.**
- [ ] **Step 3: 커밋** — `feat(kids2d): 캔버스 렌더러`

### Task 7: 입력, UI, 진입점

**Files:**
- Create: `kids2d/index.html`, `kids2d/js/input.js`, `kids2d/js/main.js`, `kids2d/style.css`

**Interfaces:**
- Consumes: Tasks 4–6.
- Produces: `createInput(canvas, ui): {read():{dx:number,dy:number}, onInteract(fn)}`. 키보드(WASD/방향키/E)와 터치 가상 조이스틱 + 상호작용 버튼.
  `index.html`: 시작 화면(제목, 난이도 "순한 맛/보통", 볼륨 슬라이더, 시작 버튼), 게임 화면(캔버스, 열쇠 `🔑 0/3` 표시, 항상 보이는 일시정지 버튼), 일시정지/잡힘/클리어 화면. 모두 한국어. `main.js`는 `requestAnimationFrame` 루프에서 `Math.min(dt,0.05)`로 `updateGame`을 호출하고, 매 프레임 `game.events`를 소비해 오디오를 재생·비운다. 탭 비활성화(`visibilitychange`) 시 자동 일시정지.

- [ ] **Step 1: 구현.**
- [ ] **Step 2: 브라우저 검증.** `python3 -m http.server 8000`을 `kids2d` 상위에서 실행하고 Playwright(chromium)로 `/kids2d/` 열기. 확인: 콘솔 에러 0건, 시작 버튼 클릭 후 화면 캡처 2장(`deviceScaleFactor: 2`)에서 캔버스가 흐리지 않고 손전등 밖이 어둡다, 방향키 입력 후 플레이어 위치가 변한다, 일시정지 버튼 후 화면이 멈춘다, 뷰포트 크기를 바꿔도 캔버스 백버퍼가 `CSS크기×DPR`과 일치한다.
- [ ] **Step 3: 전체 단위 테스트** — `node --test kids2d/test/` 전부 PASS
- [ ] **Step 4: 커밋** — `feat(kids2d): 입력/UI/진입점`

### Task 8: 마무리

**Files:**
- Create: `kids2d/README.md` (실행 방법과 조작법 한국어 5줄 이내)

- [ ] **Step 1: README 작성 후 전체 테스트 재실행, 브라우저 스모크 재확인.**
- [ ] **Step 2: 커밋 후 `git push -u origin claude/keen-ritchie-wlrolp`**

---

## Self-Review 결과

- 스펙 커버리지: 탑다운 맵/열쇠/출구(T1,T4), 인형 추적자와 숨기(T3), 깜짝 6곳·순한 맛(T4), 손전등·그림자·노이즈·고해상도(T6), 오디오 상한·볼륨(T5), 일시정지·한국어 UI·조작(T7), 잡힘 재시작(T4). 누락 없음.
- 타입 일관성: `Pt`, `Game.events`, `clampVolume`, `restartAfterCaught` 이름을 전 태스크에서 동일하게 사용.
- 분량: 스펙 대비 과하지 않게 시그니처와 테스트 단언 위주로 작성.

# 소리 숨바꼭질 공포게임 Implementation Plan

> **For agentic workers:** 사용자가 "바로 제작"을 지시해 이 세션에서 직접(native) 구현한다.

**Goal:** 소리에 반응하는 추격자를 피해 열쇠 3개를 모아 탈출하는 PC+모바일 브라우저 1인칭 공포게임.

**Architecture:** 빌드 없는 정적 ES 모듈. 순수 로직(map/noise/enemy)은 three.js와 분리해 `node --test`로 검증하고, 렌더·입력·오디오는 얇은 계층으로 연결한다.

**Tech Stack:** three.js r160(`horror/vendor/`에 로컬 포함), Web Audio 합성, node:test.

**Spec:** `docs/superpowers/specs/2026-12-09-sound-hide-seek-horror-design.md`

## Global Constraints
- 위치 `horror/`, 외부 에셋·CDN 없음(오프라인/링크 공유 가능).
- 조작: PC WASD+마우스(포인터락)·Shift 달리기·C 웅크리기·E 상호작용 / 모바일 조이스틱+드래그 시점+버튼.
- 열쇠 3개 → 출구 `X` 열림. 잡히면 시작 방에서 재시작.

## Review Focus
- 숨은 상태에서 추격자가 바로 앞을 지나도 즉시 발각되지 않는다(오래 머물면 발각).
- 벽 너머 소리도 반응하되 길찾기로 접근한다.
- 맵 모든 열쇠·출구는 시작점에서 도달 가능하다.
- 창 비활성/탭 전환 시 dt 폭주로 추격자가 순간이동하지 않는다.
- 모바일에서 화면 회전/멀티터치 시 조이스틱과 시점이 서로 간섭하지 않는다.

## Tasks
1. `js/map.js` + `test/map.test.js` — 그리드 파싱, 충돌 판정, 시야선, 길찾기, 도달성.
2. `js/noise.js` + `js/enemy.js` + `test/enemy.test.js` — 소음 반경, AI 상태기계(배회/조사/수색/추격), 숨은 플레이어 발각 규칙.
3. `js/audio.js` — 앰비언스·발소리·심장박동·문·열쇠·추격 효과음 합성.
4. `js/input.js` — 키보드·마우스·터치 통합 입력.
5. `js/world.js`, `js/main.js`, `index.html` — 렌더, 손전등/안개, 열쇠·문·숨기·탈출, HUD, 화면 전환.
6. Playwright로 PC/모바일 스모크 테스트, 커밋·푸시.

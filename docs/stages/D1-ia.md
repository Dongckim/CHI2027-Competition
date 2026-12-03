# D1 정보 구조 개편 (2026-12-03, stage/D1-ia)
결정은 docs/handoff/designer.md §42. main에는 아직 안 들어감(사용자 「main 머지는 제출 뒤 내가 OK할 때」).

## ① 만든 것
- PR #180: 발표 줄 + Add / ✓ Added와 ⋯ 시트(Save for later · Open talk · Not relevant · My picks), `overlap.js`(실제 시간 구간, 같은 방은 겹침 아님), 폰 키 hidden·origin·view·recent·me·mine·paperOf, 저자의 모든 발표 → 내 일정
- PR #181: Home = 발표 당일 배너 · 질문 칩(최근 순, friend, All (N)) · + New 시트 · 제목 아래 From a friend / Your talk · N of M in your day · By mix | By day(`screens/byday.tsx`, Choose one → Saved + Undo). My CHI = Questions N/M 시트 · Today / This week / After CHI · 질문 칩 · 내 발표 진한 테두리 · ♡ Saved N ›
- PR 4(고침): Answered 추정 제거, "You're presenting" → "Your talk"(07r에서 고른 논문만 자동 추가), Your other papers (N) + Add, 금요일 ⚠ 칸 여백, WebKit 200% 검사에 D1 화면 5개
- PR 3: After CHI(`screens/after.tsx`) 숫자 카드(0 숨김) · What you explored · Heard · Saved(+ Copy reading list) · Asked at talks(`askedOn` 키), Got a link? 카드·From friends 칸·Home Read later 삭제, 옮기기 링크가 새 키도 합침

## ② 통과 기준 결과
- `npm test` 201 pass / 0 fail(overlap 단위 테스트 포함), typecheck·contracts:check 통과, qa:auto 10/10
- v7-check 216/216: By day, 실제 겹치는 두 발표 → Choose one → Keep(Saved +1) → Undo, 질문 전부 숨겨도 겹침 카드, After CHI 순서·0 숨김·+ Add 없음·Asked at talks, axe·대비·390×664·44px
- 전후 스크린샷 390×844: `docs/stages/D1-shots/`(before = arc2027.com 프로덕션, after = 이 브랜치)

## ③ 결정과 이유
- 겹침은 `overlap.js` 하나(JS + JSDoc, Node 테스트가 바로 읽음). 예전 "30분 이하 발표만" 규칙은 지움 → 포스터도 다른 방이면 겹침
- 숨긴 질문은 줄만 숨기고 겹침은 늘 셈(사용자 「Overlaps are always checked across every question.」)

## ④ 남은 문제
- Asked at talks는 사실만(Waiting / Talk ended · ▲ 표 수). 진짜 Answered는 결선에서 발표자 화면이 표시(designer.md §42)
- 실기기·VoiceOver 확인 안 함, 200% 글자는 v7-webkit 검사 범위만

## ⑤ 다음 단계가 알아야 할 것
- 새 상태는 모두 DeviceState v7(폰만), Arc 계약·공유 링크 형식은 그대로
- 질문의 대표 시점: `origin[talk]`(추가한 질문), 없으면 그 발표가 든 첫 질문

## ⑥ 비용·토큰
- 확인 안 함(/api/why는 검사에서 막음)

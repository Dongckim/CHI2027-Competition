# B1 v7 리디자인 계획 (2026-12-01)

기준: Figma 페이지 **v7** (`1115:2272`), 부품 `ARC v7 · Components` (`1119:446`), 화면 37개(01–37, 섹션 1·1a·2·3·4·5·6·6a·7).
사용자 「이 디자인대로 가고, feature이나 이런것들은 그대로 진행시켜줘」「기능적인건 가져올 수 있는건 가져오고」.

## 1. 무엇이 바뀌나 (Arc → Mix)
| v6 (지금) | v7 | 비고 |
|---|---|---|
| Arc 하나 = 지도 위 노드, 관점 S/R/T | 질문 하나 = **믹스 4개** 타일(Agrees / It depends / New angle / Wildcard) + All talks 목록 | 지도 화면 없음 |
| 다크 테마, `--arc-*`, Inter | 라이트, `ARC v7 · Color`(Light/Dark 변수, 지금 받은 것은 Light만), Google Sans Flex | |
| 관점은 흰 기호 + 위치, 색은 종족 전용 | 관점마다 색(tag/agree #1c7454, depends #9a5b00, angle #4652b8, wild #a23472) + 기호(✓ ⚖ ↻ ★) + 이름 | CLAUDE.md 규칙 바꿔야 함(아래 4) |
| 홈 = My Arcs 목록 | 탭 3개: **Home**(Today / This week / After CHI) · **Search** · **My CHI**, 아래 Mini player(Up next / LIVE NOW) | |
| 종족 8개(tribe) | "neighbourhood" 모양(11 "Your neighbourhood", Explainable AI 등) | 이름이 tribes.js와 다름 → 확인 필요 |

## 2. 계약 대조 (지금 Arc 0.2.0이 v7 칸을 채우나)
`node tests/engine/try.mjs "Do AI explanations increase user trust?"` (mock): ↑4 ↻3 ⊣1, evidence 8/8.

| v7 칸 | 지금 있는 것 | 처리 |
|---|---|---|
| Agrees / It depends / New angle 믹스 | node.angle S / T / R | 그대로 |
| Wildcard 믹스 (3개) | `engine.wildcard()`는 있지만 Arc에 저장할 자리 없음 | **계약 변경 필요**: node에 `wildcard: true` 또는 angle `W`. 묻고 진행, 원준 확인 필요 |
| "3 say yes · 3 say it depends" 개수 | 노드 수 | 그대로. 주제 질문은 It depends 0이 흔함(wonjune.md) → 빈 상태 필요 |
| 믹스 제목("Explanations that build trust") | 없음 | Claude 전까지: 각도 이름 + 기본 설명 문장(Figma 부제 "Results that support your question")만. 예시 제목을 지어 넣지 않음 |
| "Why it's here" 한 줄 | ondevice `why.sentence`(결과 문장) → evidence | evidence 인용으로 대신. 요약 한 줄은 Claude |
| From the abstract 인용 | evidence | 그대로 |
| 13b 주제 → Themes, "What CHI talks study about this" 질문 | `topicQuestions`, `angleTopics`(세션 묶음) | 질문은 있음. Themes = 세션 묶음으로 대신(Claude 전) |
| 시간·방·걷는 시간 | data/build + venue 그래프 | 그대로 |
| People near your question | 노드의 제1저자 | 그대로 |
| ♡ Saved, Add to my day, My day | 없음 | **새 기기 상태**(DeviceState, IndexedDB). 서버 없음 |
| This week 겹침·빈 시간 | 없음 | My day + 시각으로 계산(규칙). "Both sides, one day" 문장은 규칙 문장, 다듬기는 Claude |
| 31 "12 people asked something close", Me too | Q&A 추천 수 있음, 비슷한 질문 묶기 없음 | 추천 = Me too. "close" 묶기는 Claude(서버) |
| 32 Find each other / 33·34 통역 | Meet.tsx / Interpret(14g, Soniox) | 화면만 새로 |
| 35·36 발표자: 질문 테마 묶기, "4 people want to talk more" | 없음 | Claude + 새 서버 카운트 → 결정 필요 |
| 37 After CHI 요약 문장 | AfterChi.tsx(개수) | 개수는 그대로, 문장은 Claude |
| 06–08 논문으로 시작 | 07p·07r | 화면만 새로 |
| 17–22 공유·QR·받기 | Share·Received·/s/·#/r/ | 화면만 새로. 이미 나간 링크는 계속 열림 |

## 3. 만드는 방식 (strangler)
1. **토큰** `app/src/v7/tokens.css`: Figma 변수 그대로(이름 `--v7-*`), 텍스트 스타일 → 클래스
2. **부품** `app/src/v7/ui/`: Components 프레임의 Chrome(Tab bar·Mini player) · Actions(Button 4종·Back·Link·Chip·Segment·Icon button·Checkbox) · Content(Glyph·Tag·Live badge·Toast·Input) · Lists(Talk row·Mix tile·Option). `#/v7/ui` 갤러리 화면에 전부 → 스크린샷·axe 대상
3. **셸** 탭 3개 + Mini player, 라우터 `#/v7/...`
4. **화면** 세로 조각 순서: 05 → 09 → 10 → 13 → 15 → 16 → 14 → 17–22 → 25–28 → 23 → 01–04·06–08·11·12·24 → 29–37
5. **스위치**: `?ui=v7`(localStorage 기억)일 때만 v7. 기본은 지금 UI. 마지막에 기본을 바꾸는 PR 하나에서 화면 검사(flow·create·arc·share·swap·yours·cards·press·orb)도 같이 바꿈
6. 로직은 `app/src/arc/*`, `engine/`, `data/`를 그대로 import. 화면 파일만 새로

**마감 12-04.** main은 언제나 제출 가능한 상태(지금 UI 기본)로 둔다. 12-03 저녁에 v7이 01→13→15→16→공유까지 돌지 않으면 기본 전환은 하지 않고 v7은 `?ui=v7` 미리보기로 남긴다(해석(확인 전)).

## 4. 지켜야 할 기준과 Figma가 부딪히는 것
| 무엇 | Figma | 기준 | 처리 |
|---|---|---|---|
| 글자 크기 | Label/Tab·Tag·Meta 11px, Micro 10px, Avatar 8px | 12px 이상 | 12px로 올림(모양 유지), Avatar 이니셜은 12px로 원 키움 |
| 터치 | Chip·Icon button·Back이 44px 미만 | 44px | 누르는 영역만 44px |
| 대비 | 타일 위 흰 55% 글자 | 4.5:1 | a11y-check로 재고 미달이면 불투명도 올림 |
| 관점 색 | 관점마다 색 | "색은 종족 전용" | 해석(확인 전): 사용자 「이 디자인대로 가고」를 규칙 변경으로 읽음. 색만으로 구분하지 않음(기호+이름 같이)은 유지 |
| 글꼴 | Google Sans Flex | 바깥 요청 금지·오프라인·첫 화면 크기 | 자체 호스팅·서브셋. 라이선스 확인 전에는 Inter로 |
| 09 문구 "Your question goes to our server and Claude" | | 지금은 사실이 아님 | Claude 붙기 전에는 이 문장을 숨김(화면 문구를 지어내지 않음) — 확인 필요 |

## 5. 확인 필요 (사용자)
1. Wildcard를 Arc에 저장하는 계약 변경(0.3.0: node `wildcard: true`) — 원준 확인 필요
2. 기본 전환 기준·시점(위 3의 12-03 저녁 안)
3. neighbourhood 이름: tribes.js 8개 이름을 쓸지, v7 이름("Explainable AI")으로 바꿀지
4. 35·36·31의 질문 묶기와 "want to talk more" 카운트는 결정 007(Q&A 예외)을 넓혀야 함 → docs/handoff/claude-api-plan.md
5. Dark 변수는 아직 못 받음(Light만) → 라이트만 구현
6. 관점 색 규칙 변경(위 4) — 해석(확인 전), CLAUDE.md는 확인 뒤 고침
7. Back·Link·Checkbox·Live badge·페이지 제목(26px)은 Figma 설계 맥락을 받지 않고 스크린샷만 보고 만듦 — 해석(확인 전), 다음 조각에서 노드(1119:573·577·612·613·681)로 맞춤

## 6. 진행 (2026-12-01)
- 토큰·부품 17종·`#/v7/ui` 갤러리 (b4f98a9, f301bc1). 아이콘은 Figma SVG를 currentColor로, Theme 태그는 accent 파랑(Figma 1119:632)
- 확인 안 함: 390 폭에서 넘침(헤드리스 창이 더 넓었음), `#/v7/ui` a11y-check, 첫 화면 CSS 크기(v7 유틸리티가 공용 CSS로 들어감)
- 다음 조각: 05 → 09 → 10 → 13 → 15 → 16. Wildcard 타일은 계약 답이 오기 전까지 빼고 믹스 3개로

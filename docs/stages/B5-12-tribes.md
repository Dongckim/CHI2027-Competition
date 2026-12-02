# B5 · 모델 12/02d 붙이기 · 12종족 · UX 검토 (2026-12-02, stage/B5-12-tribes)

사용자 「이제 모델 붙일껀데 PR 마지막꺼만 하면 될꺼 같은데」, 종족 방식 선택 「Full 12 tribes now」, 「모델 붙인다음에 … 주제, 분류, mix, 공유 … 유저 입장에서 교차 검증 및 검토」, 「Share의 기능에 대해서도 좀 더 눈에 확띄게 … share 이후의 유저 화면도 한 번더 검토」.

## ① 만든 것
**모델 붙이기**
- 원준 PR #147(#137–#142 포함, recsys/만)을 이 브랜치에 merge. #147의 base가 원준 브랜치라 `gh pr merge 147`은 main에 안 들어감 → 이 PR이 6개 커밋을 함께 가져옴
- 모델 zip 맨 위에 폴더가 한 겹 더 있음(`chi2026-retriever/`) → `fetch-model.mjs`가 맨 위 폴더 하나를 벗김(테스트 추가)

**12종족 (Arc 0.3.0, 원준 확인 필요)**
- `tribes.js` 12개: id·이름은 엔진 그대로. 키워드(모의 엔진·37 Browse·32 Find each other용)도 12개로 나눔
- 엔진 연결은 `tribe.id`로(전에는 이름 완전 일치 → 새 모델에선 모든 Arc가 "no tribe"로 실패했을 것)
- `design` → `creativity`: 저장된 Arc(IndexedDB)와 예전 공유 링크는 읽을 때 바꿈. 계약 enum에 `design`은 읽기용으로 남김
- 새 모양 SVG 4개, 색 토큰 5개, 예전 화면(`?ui=v6`) 리터럴

**주제(단어) 모드를 라이브러리로**
- 전: 단어로 탐색하면 질문용 Arc를 CHI 세션 이름으로 묶음("Posters (Tuesday)" 같은 테마, 'trust'에 7개)
- 후: 엔진 `topic` 화면의 라이브러리 코너 3개 + Off your map. 이름·설명은 원준 Opus 패스("Deepfakes, AI labels and trust signals"). 발표마다 관점은 엔진 판정(`judgeKeys`). 테마·wildcard는 폰에(v7 `themes`, Arc 밖)
- 주제 모드 발표 태그는 "Theme"(단어에는 yes/no가 없음). 타일 설명 3줄까지
- CHI에 없는 말(검색 0): "No talk at CHI uses “pizza”. These are the nearest themes ARC found."

**질문 모드**
- 노드 관점을 엔진 v7 `mix.tag`로(조건 붙은 Support → It depends, 원준 #142 의도)
- 답 문장: 1개 이하면 "mostly yes" 대신 "One talk says yes. Too few to call it, so read the new angles too." / 0개면 "No talk here answers it head-on. The new angles come closest."
- 개수 문장 "A count of the 10 talks · 3 wildcards ARC picked" → "A count of the 7 talks ARC sorted (wildcards aside), not a verdict."

**공유**
- 13 답 카드·13b 주제 카드 아래 "Send to a colleague"(윤곽 버튼, 공유 아이콘)
- 17 시트 안에 채팅 미리보기를 바로(19가 시트 안으로). 폰은 주 버튼 "Send link"(시스템 공유창) + "Copy link" 링크, 노트북은 "Copy link"
- 20 받은 화면에 "2 agree · 2 it depends · 3 new angles"

**검사 도구**: v7-check 픽셀 대비가 가로 스크롤 줄의 이름을 가운데로 옮기고 멈춘 뒤 잼(전에는 끝에 걸린 이름을 0으로 잼)

## ② 통과 기준 결과
| 검사 | 결과 |
|---|---|
| `npm test` (모델 있음: ondevice 테스트 포함) | 188/188 |
| typecheck / contracts:check | 통과 / 통과 |
| v7-check `--url` 로컬 ondevice 빌드 + 모델 12/02d | 176/176 |
| qa:auto (mock) | 10/10 (한 번 v7-motion 실패 → 같은 빌드로 다시 돌려 통과, 다시 전체 10/10) |

**UX 둘러보기(실제 모델, WebKit iPhone 14)**: 단어 13개, 연구 질문 10개
| 입력 | 동네 | 결과 |
|---|---|---|
| VR / accessibility / privacy / data visualization / sustainability / children / sleep / robots / music / mental health | 모두 맞는 종족 | 테마 3개 이름 자연스러움, 선반 질문 3개 |
| pizza / 블록체인 | Haptics / Devices (말이 안 됨) | 안내 줄 추가 |
| asdf | Accessibility ("asd"로 고쳐 읽음) | 원준에게 |
| RQ 10개 | 모두 맞는 종족 | yes 0개 3 · 1개 5 · 2개 2, 나머지 대부분 new angle → 답 문장 고침, 원준에게 |

## ③ 결정과 이유
- 12종족: 사용자 결정 「Full 12 tribes now」. 모양·색·키워드는 해석(확인 전), 디자이너 확인 전(designer.md §41)
- 주제 모드를 라이브러리로, 공유 버튼 위치, 미리보기를 시트 안으로, 답 문장: 해석(확인 전) — 사용자 요청 「유저 입장에서 … 깔끔하게」에서
- 계약 0.3.0: 종족 값이 늘어나 0.2.0 앱이 못 읽으므로 버전 올림

## ④ 남은 문제 / 확인 필요
- **배포 순서**: Vercel `MODEL_URL`·`MODEL_SHA256`(Production·Preview)을 12/02d로 바꾼 뒤 머지. 새 코드 + 옛 모델이면 주제 탐색이 실패
- 모델 약점은 원준(docs/handoff/wonjune.md 끝): 자유 질문 yes 부족, 0/0 answer.line, asdf 교정, 없는 말의 동네
- 실기기: 뒤로 스와이프, 키보드 위 버튼, "Send link" 공유창

## ⑤ 다음 단계가 알아야 할 것
- 종족은 `TRIBES`(app/src/arc/tribes.js) 하나. 예전 id는 `OLD_TRIBE`·`tribeNow`
- 주제 Arc는 `buildArc`가 `{ ...arc, themes, wild }`를 돌려줌 → start.tsx가 `setThemes`·`setWild`. `mixesOf(arc, wild, p, themes)`

## ⑥ 비용·토큰
- 메인 작업만(서브에이전트 없음)

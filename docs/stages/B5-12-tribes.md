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

## ⑦ 머지 뒤 프로덕션 검사와 고친 것 (12/02, fix/b6-share-and-bounce)
사용자 「환경변수 바꿨는데 다시 한번 검사해볼래? 유저테스트 전반적으로 다」, 「질문 등록할때도 한번 튕기는 형상이 있어 … delete, 질문 등록 등등 모두 포함해서」.
- 프로덕션(모델 c5886d53): preview-check --public --expect-ondevice 6/6, v7-check --url 176/176. WebKit iPhone 14로 단어 7개(VR·privacy·sleep·trust·older adults·pizza·asdf) 만들기 → 공유 시트 → 받은 화면까지 모두 열림
- 받은 링크가 처음 여는 폰에서 6–8초 빈 화면("Opening the shared question…"): 인용을 다시 찾느라 모델(29 MB)을 최대 4초 기다림 → 화면은 바로, 인용은 준비되면 채움. "Add to my library"만 예전처럼 인용을 최대 4초 기다리고 도착하면 한 번 더 저장
- 주제(단어) 공유 미리보기·링크 설명·og 그림이 "0 agree · 0 it depends · 9 new angles" → 주제는 개수 대신 "9 CHI talks on this topic"(받은 화면과 같게)
- 튕김: (1) 새 질문 홈 공개가 끝날 때 답 카드가 약 75px 자라 타일을 밀어냄 → 판정 줄·개수 문장·공유 버튼 자리를 처음부터 잡아 두고 페이드 (2) 공개가 끝날 때 타일 격자가 새로 붙어 다시 떠오름 → 같은 격자·같은 키 유지 (3) 발표 Q&A 질문 올린 뒤 "Loading questions…" → 목록으로 바뀌며 밀림 → 발표별 목록을 기억, 올린 질문·Me too는 바로 반영 (4) Delete가 브라우저 confirm() → 바로 사라지고 Undo 토스트(4.5초 뒤 서버 삭제, 창을 닫으면 pagehide에 보냄), Report는 앱 시트로 확인(되돌릴 수 없어서)
- 검사 추가(v7-check 179): 31 → 16 로딩 단계 없음, Delete·Undo·confirm 없음, 13 공개 중 답 카드 높이 그대로. 해석(확인 전): Delete를 확인 없이 Undo로, Report만 시트 — 디자이너 확인 전

## ⑧ 두 번째 유저 검토: 연구 질문·받는 화면·OG 그림 (12/02, fix/b7-og-and-receiver)
사용자 「share 이후의 유저 화면도 한 번더 검토 , OG-Image도 빅테크 스타일로 좀 디자인 해주고, 주제나 RQ, 단어 여러가지를 QA」.
- 프로덕션에서 연구 질문 10개 만들기 → 공유 → 받기 모두 열림. 그중 4개는 yes 0·it depends 0(모델 약점, 답 문장이 그대로 말함)
- "How do blind people …?"처럼 예/아니오가 없는 질문에 "One talk says yes" → how·what·why…로 시작하면 "answers it head-on", 개수 줄 "answer it"
- 받는 화면: 맨 위가 ARC 설명 상자였음 → 보낸 질문이 맨 위, 설명은 버튼 아래 "New to ARC?"
- OG 그림(해석(확인 전), 디자이너 확인 전): 파란 면 아래쪽 글자(위 절반이 빔) → 흰 카드 + 위 파란 띠, ARC·동네 모양 배지·CHI 2026, QUESTION/TOPIC 라벨, 큰 질문, 앱의 세 색 막대 + 개수, 아래 발표·방·날짜와 arc2027.com. 주제는 막대 없이 "N CHI talks on this topic". 앱 안 "How it looks in a chat"도 같은 모양(다크 모드에서도 그림 색 그대로)

## ⑨ 독립 검토(교차검증)에서 고친 것 (12/02, fix/b8-review)
독립 검토 에이전트 1명이 프로덕션을 처음 쓰는 사람으로 돌아봄(질문 3·주제 3·믹스·발표·공유·받기·OG). 제품 쪽은 고치고 모델 쪽은 원준에게.
- 공유 시트 미리보기의 세 색 막대가 회색만 나옴(내 실수: 색 값을 문자열로 넣음) → 고침
- "2 of 7"이 "By count, mostly yes" → 바로 답한 발표가 정리한 것의 절반 미만이면 "Only 2 of 7 talks say yes. The rest look at it from a new angle."
- how·what·why 질문: 믹스 제목도 "Findings that answer it"(답 문장·개수 줄은 ⑧)
- 주제가 프로그램에 1–2번만 나오면("phenomenology", "about 1 at CHI") "Only 1 talk at CHI uses …. Most themes below are the nearest ARC found."
- Live now 카드에 wildcard(일부러 질문 밖) 올리지 않음(내 하루에 넣은 것은 예외)
- 만들기 단계 체크: 모델 받는 동안("Getting ARC ready… 79%")에는 단계가 "done"으로 넘어가지 않음
- 공유 날짜: 첫 발표 요일만("Mon 13", 대부분 화요일인데) → 기간 "Mon 13–Thu 16". "1 rooms"·"1 talks"·"1 wildcards" 단수. OG 주소 v=3
- 받는 화면: 세 버튼 차이 한 줄(Add·Pick some·Make it mine), 발표 화면 "Why it's here" → "About this mix"(믹스 설명이지 이 발표만의 이유가 아님), 주제 모드 "People near this topic"
- 남김: 받는 화면의 세 버튼 자체(디자인), 발표 화면에서 3초 늦게 붙는 Starting soon 블록(아래로만 자람, 10px 이동)

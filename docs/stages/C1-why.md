# C1 "Why go": Claude가 근거를 고르고 이유를 쓴다 (2026-12-02, stage/C1-why, 머지 안 함)

사용자 「방향 정정: 평가가 목적이 아니라 기능이야. Sonnet으로 (1) 질문에 딱 맞는 근거와 (2) "왜 들어야 하나" 이유를 만들기. 제출본은
그대로, 별도 브랜치. 앱 연결은 제출 뒤.」 · 결정 009. 이 브랜치는 제출본(main)에 머지하지 않는다.

## ① 만든 것
| 파일 | 하는 일 |
|---|---|
| `app/src/arc/why.js` | 하나뿐인 스키마(`WHY_SCHEMA`), 앱 검사 `checkWhy`, 목록 한 줄 `whyLine`(why_type 틀 + slots), 하이라이트 위치 `highlightAt`, 세션 이유 `sessionReason`(LLM 없이). SDK 없음 |
| `app/src/engine/why-input.js` | 엔진 → 후보 하나(제목·초록·세션·시각·방·카드[번호=엔진 카드 순서+1, factor, outcome, direction, population, 문장]). 문장은 코드포인트로 자름 |
| `functions/why.mjs` + `api/why.mjs` | POST /api/why. 발표마다 Claude 한 번(동시 6), 끝나는 대로 NDJSON 한 줄. 서버도 같은 검사 |
| `app/scripts/why-corners.mjs` | 코너 질문 쪽지(494개)를 같은 함수로 미리 돌려 `data/curated/why/<edition>.json`에. `--limit`/`--all`, 이어 하기 |
| `tests/why/sample.mjs` | 질문 5개 실제 호출: 화면 문구·발표별 시간·토큰, 통과한 답을 `tests/fixtures/why/`에 |
| `tests/app/why.test.mjs` | 검사 규칙·서버(꺼짐·상한·스트림·로그)·실제 답 fixture 재검사. 키·네트워크 없이 |
| `vite.config.ts` | dev·preview에서 /api/why, 응답을 받는 대로 흘려보냄(스트림) |

요청과 응답:
```
POST /api/why   X-ARC-Device: <폰 토큰>   { question, talks: [후보 ≤20] }
→ {"meta":{"model":"claude-sonnet-5-5","version":"why-2026-12-02"}}
  {"id":222304,"ok":true,"verdict":"agrees","card":3,"highlight":"…","why_type":"tests_your_question","why_slots":["…"],"ask_them":"…?"}
  {"id":229761,"ok":false,"reason":"no_result_cards"}
  {"done":true}
```
- JSON 고정: 사용자 「도구 스키마로 JSON 고정」 → Sonnet 5.5는 강제 tool_choice가 400이라 **구조화 출력 `output_config.format`(JSON 스키마)** 으로 같은 효과. 스키마는 길이 제한을 못 받아서 120자 등은 코드에서 검사
- 앱 검사(사용자 4개 + 해석(확인 전) 2개): card가 그 발표의 result 카드 / highlight가 그 문장 안에 글자 그대로 / why_slots가 초록에 글자 그대로(말·숫자) / ask_them이 질문 하나 ≤120자 / + 줄이 판정과 맞음(agrees에 "Found the opposite" 금지) / + ask_them의 숫자도 초록에 있음
- 결과 카드가 없는 발표(데모·패널 등)는 부르지 않고 바로 실패(엔진 결과)

## ② 통과 기준 결과
- `node --test tests/app/why.test.mjs` 8/8 (키 없이)
- 엔진 데이터로 입력 확인(호출 없음): 질문 5개 → 발표 35개 중 결과 카드 있는 것 29개, result 카드 118개 모두 문장이 **우리 초록**에서 그대로 찾아짐. 시스템 프롬프트 약 620토큰, 발표 하나 입력 약 600토큰
- 실제 호출 샘플(12/02, `tests/why/sample.mjs`, effort medium, 질문 5개·호출 29번씩 두 번):
  | 프롬프트 | 통과 | 빠짐 | 발표당 p50 / p95 | 3초 안 |
  |---|---|---|---|---|
  | why-2026-12-02 | 19/29 | 결과 카드 없음 6(호출 안 함), 빈칸이 초록에 없음 4, 질문 형식 4 | 1,994 / 3,356 ms | 23/29 |
  | why-2026-12-02b | 28/29 | 결과 카드 없음 6(호출 안 함), 질문 형식 1 | 2,054 / 2,453 ms | 28/29 |
  - b에서 고친 것: 빈칸 종류를 예로 못박음(사람 집단·시스템·조건, 연구 설계·숫자만은 금지), ask_them 100자 안쪽 한 문장, unrelated는 이유 줄 없음(`whyLine` → null)
  - 통과한 실제 답은 `tests/fixtures/why/`에(npm test가 키 없이 다시 검사)
  - 아직 약한 것: 빈칸이 뭉뚱그려지는 경우("Shows where it stops: initial evidence.", "Same question, asked of users."), LLM 튜터 도구를 여전히 new_angle로 보는 경우

## ③ 결정과 이유 (운영 설계: 큰 서비스들이 LLM 기능을 두는 방식대로, 필요한 만큼만)
| 원칙 | 여기서 |
|---|---|
| 모델·프롬프트·스키마를 버전으로 고정 | `MODEL`, `PROMPT_VERSION`, `WHY_SCHEMA` 상수. 응답 첫 줄 `meta`에 실림. 바꾸면 fixture 다시 녹화 |
| 기본 꺼짐 + 즉시 끄는 스위치 | `WHY_ENABLED=1`일 때만. 끄면 503 `{off:true}` → 앱은 엔진 화면 그대로 |
| 실패하면 닫힘(fail closed) | 프로덕션에서 Upstash가 없으면 꺼짐(인스턴스 메모리 카운터는 아무것도 못 막음) |
| 예산 | 그날 전체 호출 `WHY_CALLS_PER_DAY`(기본 3000), 기기별 `WHY_PER_DEVICE_DAY`(기본 200). 요청 수가 아니라 **호출 수**로 셈. 기기 토큰은 폰이 만드니 진짜 상한은 그날 전체 |
| 부분 실패는 부분만 | 발표 하나가 실패하면 그 발표만 엔진 결과. 순서 아니라 끝나는 대로 |
| 시간 제한·취소 | 호출당 20초, 재시도 0(실시간), 폰이 떠나면 남은 호출 취소. 빌드 스크립트만 재시도 3 |
| 출력은 믿지 않고 검사 | 서버와 앱 둘 다 `checkWhy`. 화면 말은 틀 + 초록 원문뿐 |
| 개인정보: 남기지 않기 | 질문은 POST 본문으로만(주소·로그 X), 로그는 `{event, version, effort, ms, talks, calls, ok, failed, in, out, cache_read, reasons}`뿐, SDK 오류 메시지 안 남김(요청을 되울릴 수 있음). 답 캐시 서버에 없음 |
| 회귀 검사 | 실제 답을 fixture로 저장 → `npm test`가 키 없이 계속 검사. 규칙을 바꿨는데 옛 실제 답이 깨지면 바로 보임 |
| 오프라인 일괄 | 코너 질문은 미리(같은 함수, 이어 하기). 나중에 Batches API로 바꾸면 비용이 줄어듦(아직 안 함) |
| 지연·품질 조절 | `WHY_EFFORT`(low·medium·high, 기본 medium)는 환경 변수로. 모델은 고정 |

## ④ 남은 문제 / 확인 필요
- **실제 호출 샘플 아직 안 함**: 키가 이 셸에 없음. 사용자가 넣으면 5개 돌려 문구·시간·토큰을 여기와 ⑥에 적음
- 3초 규칙(사용자 「3초 넘거나 실패하면 엔진 결과 유지」): 앱 쪽 상수 `WHY_WAIT_MS = 3000`으로 둘 예정(앱 연결 때). Sonnet 5.5는 생각을 끌 수 없어 발표 하나가 3초를 넘을 수 있음 → 샘플에서 3초 안 비율을 재서 effort와 같이 정함
- 결정 009 확인 필요 3개(기기별 카운터, 09 안내 문구, 판정이 다를 때 믹스 옮기기)
- 프롬프트 캐시: 시스템 프롬프트가 약 620토큰이라 모델 최소 길이에 못 미치면 캐시가 안 됨 → 샘플의 `cache_read`로 확인
- 엔진 쪽 내부 함수 사용(`eng.info`·`eng.phrases`·`eng.arc._card`)은 원준 확인 필요(why-input.js 한 곳에 모음)

## ⑤ 다음 단계가 알아야 할 것: 앱에 어디에 어떻게 붙이나 (제출 뒤)
1. **후보 만들기 = worker**: `ondevice.worker.js`에 op 하나(`whyInput({ query, keys })` → `whyCandidate(eng, id)` 목록). 엔진이 worker에 있으니 여기서만 만들 수 있음
2. **부르기 = 작은 클라이언트**(`app/src/arc/why-client.js`, 새로): `fetch('/api/why', { method: 'POST', headers: { 'X-ARC-Device': <Q&A와 같은 기기 토큰> } })` → `response.body`를 줄 단위로 읽어 한 줄마다 `checkWhy(out, cand, 우리 초록)`(loadAbstracts) → 통과한 것만 콜백. 503 `off`·429·오프라인이면 조용히 엔진 화면
3. **저장 = 폰**: DeviceState v7에 `why: { [arcId]: { [talkKey]: out } }`(themes·also처럼, 계약 안 바꿈). 다시 열 때는 저장된 것 바로, 질문이 바뀌면 지움
4. **화면** (사용자 「이유 줄·하이라이트는 제자리 교체(레이아웃 안 흔들리게)」)
   - 목록 한 줄 이유: `TalkItem`의 `why` 자리를 `whyLine(out)`으로 교체. 자리는 처음부터 두 줄 높이로 잡아 둠
   - 14 맨 위 "Why go" 상자 → "From the abstract" 인용(`highlightAt`으로 `<mark>`) → "Ask them" + [Post this question](기존 Q&A `useQA`의 ask에 `ask_them` 그대로)
   - 세션 이유: `sessionReason(같은 세션 발표들의 verdict)` — LLM 없음
   - 코너 질문(05b·13b)을 열면 `data/curated/why/chi2026.json`에 미리 만든 답을 먼저 씀(호출 없음)
5. **3초**: 요청 시작 3초 안에 온 줄만 지금 화면에 바꿔 끼우고, 늦게 온 줄은 저장만 해서 다음에 열 때 보임(해석(확인 전))

## 운영 매뉴얼
- **켜기**: Vercel 환경 변수 `ANTHROPIC_API_KEY`, `WHY_ENABLED=1`(+ Upstash 값은 이미 있음). preview에서 먼저
- **끄기**: `WHY_ENABLED` 지우거나 0 → 다시 배포 없이 다음 요청부터 503(환경 변수 바꾼 뒤 재배포가 필요한 호스팅이면 재배포)
- **상한 바꾸기**: `WHY_CALLS_PER_DAY`, `WHY_PER_DEVICE_DAY`
- **지연이 길 때**: `WHY_EFFORT=low`
- **모델·프롬프트 바꾸기**: `functions/why.mjs`의 `MODEL`/`PROMPT_VERSION`/`SYSTEM` 같이 바꾸고 → `tests/why/sample.mjs`로 fixture 다시 녹화 → `npm test` → 코너 답은 버전이 바뀌면 스크립트가 처음부터 다시 만듦
- **보기**: Vercel 로그의 `"event":"why"` 줄(개수·ms·토큰·실패 이유). 질문 글은 없음

## ⑥ 비용·토큰
- 샘플 한 번(29호출): 입력 24,831 + 캐시 읽기 31,834(시스템 프롬프트가 캐시됨) + 출력 3,548 토큰. Sonnet 5.5 값($2 입력·$10 출력·$0.10 캐시 읽기 / 100만 토큰)으로 약 $0.09 → 호출당 약 $0.003, 질문 하나(발표 7개) 약 $0.02. 두 번 돌려 약 $0.18
- 하루 상한 기본 3,000호출이면 하루 최대 약 $9
- 코너 질문 전체(`--all`)는 약 2,000호출 — 샘플로 호출당 토큰을 잰 뒤 사용자 승인 받고 돌림

## ⑦ 바뀐 방향: Claude가 자세히 쓰고, 흘러나오게, "Generated by AI" (12/02, why-2026-12-02c)
사용자 「모두 다 클로드 sonnet이 상세하게 서술하게 해주고, 스트리밍 방식으로, 제목에서 generated by AI 이런식으로 표기해주고」
- **틀 + 빈칸(why_type·why_slots)을 없앰** → `explanation`: Claude가 쓰는 3–5문장(무엇을 누구와 했나, 질문에 닿는 결과, yes/조건부/다른 각도, 질문에 중요한 한계). 원칙 「논문 내용을 지어내지 않음」과 부딪히는 부분이라: 화면에 **"✦ Generated by AI"** 를 붙이고, 설명 속 숫자는 초록에 있어야 하며(없으면 버림), 인용·밑줄은 계속 초록 원문 글자 그대로
- **스트리밍**: 서버가 `messages.stream`으로 JSON을 받으며 `explanation`만 꺼내(`partialField`) `{id, delta}` 줄로 보냄 → 앱이 글자가 오는 대로 카드에 씀(커서 깜박임). 끝에 검사를 통과하지 못하면 쓴 글을 지우고 엔진 문장으로
- **앱 연결 (이 브랜치에서, main은 그대로)**: 14 "Why it's here" 카드 = [제목 + ✦ Generated by AI] → Claude 설명(흐름, 자리 미리 잡음) → 인용(밑줄) → "Ask them" + [Post this question](기존 Q&A). ondevice로 만든 Arc의 발표만, 온라인일 때만. 끝난 답은 폰(DeviceState v7 `why`)에 저장 → 다시 열면 호출 없이 바로
  - 코드: `app/src/arc/why-client.js`(스트림 읽기 + 앱 쪽 검사), worker op `whyInput`, `engine.whyInput`, `talk.tsx`의 `useWhy`
- **잰 것** (실제 모델, 질문 5개·발표 35개, effort medium): 결과 카드 있는 29개 모두 통과(6개는 결과 카드가 없어 부르지 않음). **첫 글자 p50 1.3초 / p95 1.8초(29/29가 3초 안)**, 다 쓰기 p50 2.9초 / p95 3.3초. 로컬 화면에서 발표를 열고 2.1초에 글이 흐르는 중, 3.4초에 끝, 다시 열면 /api/why 호출 0
- **비용**: 29호출에 입력 24,831 + 캐시 읽기 31,088 + 출력 7,396 토큰 ≈ $0.13(호출당 약 $0.004, 설명이 길어 출력이 2배). 하루 3,000호출이면 최대 약 $13
- 확인 필요: 배지 문구·위치(디자이너 확인 전), 09 안내 문구(결정 009), preview에서 켜려면 Vercel Preview 환경에 `WHY_ENABLED=1`

## ⑧ 기다리는 동안의 움직임·09 안내 (12/03, fix/why-motion)
사용자 「애니메이션이 좀더 빅테크프로덕트 스럽게 … 유저가 기다리는 동안 유저경험이 잘되도록 … 뚝뚝끊겨서 별로야」, 09 문구 「When you write your own question, it's sent to Claude (Anthropic)… It isn't stored.」
- 첫 글자 전: 회색 줄 3개가 반짝이는 자리(shimmer), ✦ 배지가 천천히 숨 쉼 / 글자: 서버 조각을 그대로 붙이지 않고 일정한 속도로 풀어 냄(밀리면 빨라짐, 약 400자/초), 새 단어는 살짝 흐림에서 또렷하게(0.45초) / 끝: 인용·Ask them이 떠오름. 움직임 줄이기 설정이면 모두 바로. 다시 열 때(폰에 저장된 답)는 움직임 없이 바로
- 09: "ARC builds your mixes on this phone. When you write your own question, it's sent to Claude (Anthropic) to explain why each talk fits. It isn't stored." (가운데 "to explain why each talk fits"는 해석(확인 전))
- 프롬프트 why-2026-12-03d: 설명 90단어 안, "result cards" 같은 내부 말 금지(실제 답에 "The result cards only cover…"가 나왔음). fixture는 c로 녹화된 그대로(검사 규칙은 같음)

## ⑨ 저자 페이지 + 인사말 (12/03, stage/C2-person)
사용자 「하단에 저자 near 도 똑같이 디테일 페이지 어디 소속이고 … 공식 피드에서 가져오고 … 어떤 세션, 언제언제 뭐하는데 논문 뭐있는지 써주고, 이 사람이 왜 맞는지도 Generated by AI」, 「Good Morning 도 시간 맞춰서 바꿔뜨게」
- `#/v7/person/<edition:id>`: 이름·소속(기관, 나라; people.json = 공식 피드에서 빌드), 그 사람이 저자인 모든 발표(시간·방·역할 First author/Co-author·세션), "Why they're near your question ✦ Generated by AI" — 그 사람의 발표(질문 믹스에 있는 것 먼저, 6개까지)를 한 번의 Claude 호출로, 같은 스트리밍·움직임·검사(발표가 그 사람 것, 결과 카드·밑줄 글자 그대로, 숫자는 그 사람 초록들에 있어야 함), Ask them → 그 발표의 Q&A에 올림. 폰에 저장(v7.why[arc]['person:<id>'])
- 홈 "People near …"를 누르면 토스트 대신 이 페이지로
- 서버: `/api/why`에 `person` 모드(호출 1번으로 셈), PERSON_SYSTEM 프롬프트(지위·역할·의견 추측 금지, 80단어 안)
- 인사말: 데모 시계(학회 밖이면 Tue 10:00 고정이라 늘 morning) 대신 폰의 실제 시각
- 확인: 모델+키 로컬에서 홈 → 사람 → 0.8초 자리 표시, 4.4초 끝(밑줄·From·Ask them), 폰 22시 → Good evening

## ⑩ 통합 검색 + My picks (12/03, stage/C2-person에 이어 stage/C3-search)
사용자 「Search 는 지금 뭘 search 하는거야? 그냥 전체 다 서칭할 수 있게 … 저자이름 … 논문 제목 … 기관 … 통합 서칭 공간 … 여기서 add하면 홈에서 열려있는 Arc 안에서 "개인공간" 느낌 mix 폴더 하나 생성 … 처음엔 없다가 검색에서 추가하면 바로 앞에 새로운 폴더가 딱 나타나는 인터렉션」
- 전에는 발표만(제목·제1저자·초록). 이제 People(모든 저자, people.json) · Talks(제목, 그다음 초록) · Institutions(이름과 약칭 lookup: "kaist", "cmu") · Sessions(세션 이름) — 단어 시작에서만 맞춤("lee"가 sleep에 안 걸림), 가장 잘 맞는 결과의 묶음이 맨 위, 묶음마다 3–5개 + Show all
- 사람 → 저자 페이지(⑨), 기관 → `#/v7/org/<key>`(그 기관 저자들의 발표), 세션 → `#/v7/session/<key>`(시간·방·Chair, 발표)
- 발표 줄의 **+** → 열린 질문의 **My picks**(kind `pick`, 잉크색 폴더, 라벨 "Yours"). 첫 + 때 홈 믹스 맨 앞에 생기며 튀어나오고 고리가 두 번 퍼짐(`.pick-new`), 토스트 "Added to My picks · Undo". 폴더 안 ⋯ = 빼기. 질문이 없으면 + = Saved. 폰에만(v7.picks), 질문의 개수·막대에는 안 셈
- 해석(확인 전), 디자이너 확인 전: 이름 "My picks"/"Yours", 잉크색, 하트(Saved)와 +(My picks)가 한 줄에 같이 있음
- v7-check에 4개: 사람·발표 묶음, 약칭 기관, + → My picks, 홈 맨 앞 폴더 (184/184)

## ⑪ 뒤로 스크롤·막대 하나·믹스 안 추가 (12/03, fix/back-scroll)
사용자 「다시 백하면 스크롤이 초기화 … 모든 페이지」, 「Share랑 yourQuestion bar … 통일」, 「agrees 안에 들어와서 add Talk 한 이유가 없어서」
- 스크롤: (1) 탭 바 같은 평범한 링크로 연 화면에 깊이를 기록(`replaceState v7:0`) — 전에는 거기로 돌아오는 Back이 "탭 전환"으로 읽혀 맨 위로 감(Search → 발표 → Back 700 → 0) (2) 복원은 1초 고정이 아니라 높이가 찰 때까지 또는 사람이 직접 스크롤할 때까지(5초 안) (3) Search의 검색어·펼친 묶음·동네 선택을 기억. 홈은 이미 기억함(세그먼트·요일)
- 막대: 홈도 공유 미리보기·OG처럼 세 각도만(`BAR_KINDS`). 와일드카드는 링크에 없어 공유 쪽이 그릴 수 없음. 범례의 "3 wildcards"는 그대로
- 믹스 안 + Add talks: ARC가 "질문과 관련 없음"으로 읽은 발표에도 "Add anyway" → 그 믹스 안에 "You added this…" 줄로(폰에만 v7.added, 개수·막대·링크에는 안 셈 — 계약은 근거 문장이 있어야 해서 Arc에 넣지 않음). ⋯로 빼기
- v7-check +2: 공유 막대 = 홈 막대, Search → 발표 → Back 스크롤·결과 유지 (187/187)

## ⑬ + 가 어디로 가는지 (12/03, fix/add-destination)
사용자 결정 「♡ = My CHI, + = 질문 고르는 창(질문 하나면 바로 넣고 토스트에 질문 이름)」, 「저자로 찾거나 기관으로 찾거나 그래도 되어야하는데 다른건 다 지금 어디로 가는지 모르겠어서」
- 발표 줄 하나(`PickRow`)를 Search·저자 페이지(전에는 + 없음)·기관·세션 모두에서 씀
- + : 질문이 하나면 바로 그 질문의 My picks, 토스트 "Added to My picks · <질문>". 둘 이상이면 "Add to My picks" 시트(홈에 열린 질문이 위, 질문마다 My picks 수, 다시 누르면 뺌). 질문이 없으면 + 없음(♡만)
- Search 빈 화면 안내: "♡ keeps a talk in My CHI; + puts it in a question's My picks."

## ⑭ 인앱 브라우저에서 빠져나가기 + 넘겨주기 (12/03, stage/C5-handoff)
사용자 「카톡 브라우저와 safari … 메인 브라우저에 저장이 안되는 문제」 → 「계정이 없는 서비스는 보통 3번(빠져나가기) + 4번(넘겨주기) 조합 이거로 진행」
- 감지(`app/src/arc/handoff.js`): KakaoTalk·Instagram·Facebook·LINE·NAVER·Daum 인앱 브라우저(User-Agent)
- 빠져나가기: 카카오톡이면 방문마다 한 번 `kakaotalk://web/openExternal?url=<move 링크>`로 폰 브라우저에 넘김. 그 밖의 인앱이면 맨 위 안내 "Open ARC in Safari/Chrome": Android는 Chrome intent로 바로, iPhone은 주소를 move 링크로 바꾸고 "⋯ → Open in Safari" 안내(앱이 Safari를 강제로 열 수 없음), Copy link
- 넘겨주기: `#/v7/move/<data>` = 질문(Arc 전체)·v7 목록(Saved·My day·My picks 등, Claude 캐시는 뺌)·들은 발표를 JSON → deflate → base64url. #뒤라 서버로 안 감. 받는 쪽 "Bring your ARC here?"에서 확인 후 합침(있던 것은 안 지움, 옮겨 온 질문이 열림). My CHI 맨 아래 "Move ARC to another browser"(다른 폰에도 됨)
- 확인: Instagram(iPhone) UA → 안내 → 주소가 move 링크(1,825자) → 새 브라우저에서 열기 → Bring it here → 질문이 홈에. 카카오톡 UA → 한 번 시도(플래그). 실제 카카오톡·인스타그램 앱에서는 확인 안 함(실기기 필요)
- 고침(12/03, fix/handoff-friends): 사용자 「메인 브라우저에 from friends 에만 추가되는게 아니라 그 친구 내용으로 다 바뀌어버려」 — 카톡 자동 전환이 친구 링크 대신 카톡 브라우저 저장분을 move 링크로 싸서 넘겼고, 가져오면 열린 질문을 바꿨음. 이제 자동 전환은 지금 주소 그대로(친구 링크는 친구 링크), 받기 화면(#/v7/r/…)의 안내 버튼도 그 링크 그대로, move는 안내 버튼(받기 화면 밖)·My CHI에서만. 가져올 때 이 브라우저에 열린 질문이 있으면 그대로 둠

## ⑮ 막대 다섯 칸·질문 삭제·New question·인앱 주소에 ARC (12/03, stage/C6-bar-delete)
사용자 「질문 삭제 기능도 추가해줘, 그리고 WildCard랑 mypick도 그래프바에 같이 그려지고, 계속 실시간 반영되는 느낌으로 수정 - OG Image도 마찬가지」, 「Another Question 추가하는 버튼이 눈에 확 안띄어서」, 「링드인이랑 인스타그램은 바로 이동이 안된다. Open external browser 하면 … 아예 새로 시작되는 느낌」
- 막대: Agrees · It depends · New angles · Wildcards · My picks(잉크) 다섯 칸, 홈·공유 미리보기·받는 화면·OG 그림이 같은 막대(`BAR`, `countsText`). 링크 v2가 W(와일드카드)·P(내 픽)를 같이 실음(Arc 노드가 아니라 곁에; 받은 쪽은 그 질문의 wild·"Their picks"로 보관). 예전 링크는 그대로 열림. 홈 막대는 0.9초 전환이라 + 하거나 와일드카드가 들어오면 그 자리에서 자람. OG 그림 주소 v=5
- 질문 삭제: 질문 카드 ⋯ → Edit this question / Delete this question(빨강) → 바로 지우고 토스트 Undo(Q&A 삭제와 같은 방식). 다음 질문이 열림, 없으면 빈 홈. Saved·My day는 그대로
- + New question: 홈 세그먼트 아래 질문 줄 맨 앞, 파란 알약, 질문이 하나여도 늘 보임
- 인앱 주소: 인앱 브라우저(LinkedIn 추가)에서는 주소가 늘 `#/v7/<화면>~arc=<data>`를 달고 있음(바뀐 뒤 0.8초) → 앱의 ⋯ → 외부 브라우저로 열기만 해도 따라감. 폰 브라우저에서 ~arc=가 오면 "Bring your ARC here?". 받기 링크(#/v7/r/…)에는 안 붙임. iPhone에서 앱이 Safari를 바로 열게 할 수는 없음(⋯ 한 번은 필요)
- 확인: 흉내 Instagram·LinkedIn(iPhone) → 질문 만들기 → 주소에 ~arc=(약 0.9–1 KB) → 새 브라우저로 그 주소 → Bring → 홈에 질문, 주소 정리. v7-check 190/190(막대 = 공유 막대 다섯 칸, + New question, 삭제 → Undo)
- 새 탭(12/03, fix/tabs-sync): 사용자 「safari로 잘 넘어가는데 그게 기존 메인탭에서 열리지 않고 새로운탭에서 열리니까 … 새로운 arc를 만드는 느낌」 — 폰 브라우저는 외부에서 연 주소를 새 탭으로 엶(막을 수 없음). 이제 새 탭에서 가져오면 같은 브라우저의 ARC 탭에 "Added from your other browser · …" 토스트와 함께 바로 나타나고, 새 탭은 "It's in your ARC … you can close this one". 함께 고친 버그: Arc 저장소가 IndexedDB를 연 뒤에도 3초 타이머가 돌아 모든 탭이 "메모리만"으로 바뀌어 다른 탭의 저장을 다시 읽지 않았음(audit 11/27부터) → 열렸으면 타이머 무시
- ⋯·+ New·공유 문구(12/03, fix/more-menu): 사용자 「... 논문 목록에 이게 왜 remove가 되는거지」 → 믹스 목록의 ⋯가 누르는 즉시 바꾸거나(엔진 믹스) 빼던(My picks·You added) 것을 시트로: Open the talk / Swap for the next best talk(설명 한 줄) / Remove from My picks·this mix. 사용자 「+ new question 말고 + new 정도로」 → "+ New"(스크린리더는 "New question"). 사용자 「공유할때 … 한줄 … 빅테크 식으로」 → 메시지 줄 `What CHI 2026 says about "…"`(주제는 `CHI 2026 on "…"`), 숫자는 아래 미리보기 카드가 보여 줌
- 붙여넣기(12/03, fix/paste-link): 사용자 「링크를 붙여넣는 곳을 만들어서 안전하게 그 탭에서 바로 뜨게 할까?」, 「From friends 칸을 계속 보이게」 → My CHI "From friends"를 늘 보이게, 그 위 "Paste a link" 칸 + Open here / Paste and open. 친구 공유 링크(…/s/…, #/v7/r/…)는 받기 화면, 다른 브라우저의 내 ARC(~arc=, #/v7/move/)는 가져오기 화면 — 새 탭 없이 지금 탭에서. 인앱 안내 Copy link 토스트도 "In Safari, open ARC → My CHI → Paste a link."
- 묶음(12/03, fix/authors-batch): 사용자 「Move ARC to another browser 이건 필요없을꺼 같아」 → My CHI 버튼 뺌(옮기기는 인앱 안내·주소 ~arc=·붙여넣기로). 사용자 「논문 페이지에 모든 저자들 다 보이게 해줘」 → 발표 화면 제목·시간 아래 "N AUTHORS" 목록(논문 순서, 이름·소속, 첫 저자 표시·✦, 누르면 저자 페이지). 사용자 「작은 건 모아서 한 번에 검사」 → 이 묶음부터 검사 한 번
- 같은 묶음: 사용자 「링크 받을떄 이게 어느 날짜에 해당되는 ARC인지까지 From Friend 등등 다 보이게」, 「already have it도 이미 있으면 팝업으로」, 「정상 bring되면 MY CHI 에 추가된거 보이는거로」, 「From Friends에 paste and open이랑 링크 넣는거가 눈에 확 안띄어서 MYCHI 부분도 UI적으로」, 「빅테크에서 어떻게 하는지 참고」 → 받는 화면·From friends 카드에 날짜 칩("Tue 14 · 4 talks", 초대장·여행 카드처럼 날짜 먼저), 같은 링크면 "Already in your ARC" 시트(Open in My CHI / Look again), Add·Bring 뒤 My CHI로 가서 맨 위 "✓ Added …" 띠와 "Just added" 표시(Spotify·Wallet처럼 들어간 자리에서 보여 줌), From friends를 Your day 바로 아래로 올리고 "Got a link?" 카드 + 큰 Paste link 버튼(직접 입력은 그 아래 링크). 해석(확인 전)·디자이너 확인 전

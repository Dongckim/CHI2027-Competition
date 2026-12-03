# Claude API를 어디에 붙이나 (계획만, 2026-12-01)

> **12/02 갱신**: 첫 기능 "Why go"는 이 계획의 `functions/ai.mjs`·Opus 대신 사용자 결정대로 **`/api/why`·Sonnet 5.5**로 만들었다(stage/C1-why, docs/stages/C1-why.md, 결정 009). 아래 표의 "Why it's here"·"판정 다듬기"가 그것. 나머지 기능은 같은 틀(버전 고정 상수·스키마 검사·끄는 스위치·호출 수 상한)을 따른다.

사용자 「AI나 모델이 필요한부분은 이제 Claude API 달기로해서 … 정리해서 알려주고 이후에 LLM API 붙이는건 그때 하자」.
지금은 API 호출 코드를 쓰지 않는다. 이 문서는 붙일 때의 설계다.

## 원칙 (설계 전체에 공통)
1. **하나의 서버 함수 `functions/ai.mjs` → `api/ai.mjs`**. 기능마다 `task` 이름으로 나눔(`mix`, `why`, `themes`, `similar`, `presenter`, `recap`). 키는 서버 환경변수 `ANTHROPIC_API_KEY`만, 브라우저에 절대 안 감
2. **엔진 하나 더**: `app/src/engine/claude.ts`가 `Engine` 인터페이스를 구현(지금 mock·ondevice 옆). `engine/index.ts`가 고름. **후보 찾기는 지금 엔진(ondevice) 그대로**, Claude는 후보 안에서 고르고·이름 붙이고·설명만 함 → 없는 논문을 지어낼 수 없음
3. **근거 검증은 앱이 한다**: Claude가 돌려준 인용 문장은 우리 초록에서 다시 찾음(지금 evidence 규칙과 같음, `abstract.slice(start,end) === sentence`). 못 찾으면 버리고 인용 없이 보여줌. 돌려준 paper key가 후보 목록에 없으면 버림
4. **오프라인·실패 시 ondevice로**: 3초 안에 첫 응답이 없거나 오프라인이면 지금 엔진 결과를 그대로 보여주고, 도착하면 제목·설명만 덧씌움(믹스 구성은 안 바꿈)
5. **출력은 구조화**: `output_config.format`(JSON 스키마)로 받고 서버에서 한 번 더 검사. 모델 `claude-opus-5-5`, 짧은 작업은 `effort: "low"`, 프롬프트 앞부분(시스템 + 그 날 프로그램 요약)은 prompt caching
6. **저장·로그 없음**: 요청 본문 로그 금지(지금 서버 원칙 그대로), 응답도 서버에 저장 안 함. 로그인 없는 공개 엔드포인트라 남용 방지가 필요: IP를 저장하지 않는 방식으로 — Vercel Firewall rate limit(플랫폼 쪽, 우리 저장소 아님) + 요청 크기 상한(질문 200자, 후보 40개) + 하루 전체 호출 상한(Upstash 카운터 하나, 개인 식별 없음)
7. **결정 문서 필요**: 사용자 질문이 Anthropic으로 나감 → 지금 원칙 "AI는 공개 프로그램 데이터만 사용", "서버는 무상태"와 부딪힘. 붙이기 전에 `docs/decisions/008-claude-api.md`(무엇이 나가는지, Anthropic 보존 정책, 09 화면 문구)와 개인정보 문서 고침

## 기능별
| v7 화면 | 기능 | 보내는 것 | 받는 것 | Claude 전 대체 | 우선 |
|---|---|---|---|---|---|
| 10·12·13·15 | **믹스 이름·한 줄 설명** ("Explanations that build trust") | 질문, 각도별 후보(key·제목·결과 문장) | 각도별 제목(≤40자)·부제(≤80자) | 각도 이름 + 고정 부제 | 1 |
| 15·16 | **Why it's here** 한 줄 ("Tests your exact question with 240 clinicians.") | 질문, 그 발표의 초록 | 한 줄(≤90자) + 근거 문장(초록 그대로) | evidence 인용만 | 1 |
| 15 | **판정 다듬기** (Agrees인지 It depends인지) | 질문, 후보 12–20개 초록 | key별 angle + 근거 문장 | ondevice 판정 | 2 (원준 모델과 비교 평가 먼저) |
| 05b·13b | **주제 → Themes, CHI가 묻는 질문 3개** | 주제어, 관련 발표 30–50개 제목·결과 문장 | 테마 3–5개(이름, key 목록), 질문 3개 + 질문별 yes/depends 개수 | `topicQuestions` + 세션 묶음 | 2 |
| 22 | **Make it yours**(질문 조금 바꾸기) | 원래 질문, 새 질문 | 믹스 다시(위 1과 같음) | 지금 엔진 | 3 |
| 23 | **"Both sides, one day" 문장** | 그날 My day 발표 제목·각도 | 한 문장 | 규칙 문장("2 agree, 1 shows where it depends") | 3 |
| 31 | **비슷한 질문 묶기** ("12 people asked something close") | 새 질문, 그 발표의 기존 질문(익명) | 가장 가까운 기존 질문 id 또는 없음 | 묶지 않음(Me too만) | 3, 결정 007 넓혀야 |
| 35·36 | **발표자: 질문 테마 묶기** | 그 발표의 익명 질문 전부 | 테마 2–4개(이름, 질문 id) | 추천 수 순 목록 | 3, 결정 007 넓혀야 |
| 37 | **After CHI 요약 한 문장** | 질문, 들은 발표(I heard it)의 각도·결과 문장 | 한 문장 | 개수만 | 3, 개인 기록이 나감 → 기기에서 규칙 문장도 가능 |
| 34 | 통역 | — | — | Soniox 그대로(Claude 아님) | — |

## 평가 (붙이기 전에)
- 지금 질문 54개(`tests/qa/questions.mjs`) + 원준 38문항으로 작은 평가 세트: 인용 재발견률 100%, 후보 밖 key 0개, 제목 길이 상한, 각도 판정은 원준 정답과 일치율
- 호출당 토큰·비용을 재서 하루 상한을 정함(실제 호출은 사용자 승인 뒤)

## v7 화면에서 지금 비워 둔 자리 (2026-12-01 구현 뒤, 화면별)
Claude가 붙기 전까지 아래 자리는 실제 데이터나 규칙 문장으로 채웠거나 비워 두었다. 지어낸 문장은 없다.

| 화면 | Figma/프로토타입 | 지금 | Claude가 붙으면 |
|---|---|---|---|
| 09 안내 문구 | "Your question goes to our server and Claude…" | "ARC builds your mixes on this phone…" (사실대로) | Figma 문구로 |
| 13·14·15 믹스 제목 | "Explanations that build trust" | 종류별 고정: Findings that line up · Where it holds, and where not · Seen differently · Off your map | 질문마다 제목(우선 1) |
| 15·16 한 줄 이유 | "Tests your exact question with 240 clinicians." | 줄: 엔진 근거 문장(초록 원문), 16: 종류 설명 문장 | 한 줄 요약 + 근거 문장(우선 1) |
| 05b 주제 → 테마 | "grouped into themes" | CHI 세션 이름으로 묶음 | 테마 이름 붙이기(우선 2) |
| 05b·13b CHI가 묻는 질문 | 초록에서 만든 질문 | 엔진/제목에서 만든 질문, 개수는 그 질문 Arc의 실제 개수 | 질문 만들기(우선 2) |
| 08 내 논문에서 질문 | 초록에서 질문 3개 | `paperQuestions`(mock은 제목 질문 1개) | 질문 3개 |
| 10b 단계 이름 | "Grouping them into themes", "Finding the questions CHI is asking" | 진행 표시로만 | 실제 작업과 맞춤 |
| 23 "Both sides, one day" | 사람이 쓴 문장 | 규칙 문장 | 다듬기(우선 3) |
| 23b 빈 날 제목 | "Closing day: keynote and awards" | "Your mixes have no talks on <Day>." | 그날 프로그램 요약 |
| 31 비슷한 질문 | "12 people asked something close." | 기존 단어 겹침 규칙(closeQuestion) | 뜻으로 묶기(우선 3) |
| 36 발표자: 테마·말 걸 사람·언어 | "14 questions, 3 themes", "4 people want to talk more", "Languages: KO · EN · 中文" | "N questions" + 인기순 목록만 | 테마 묶기 + **새 서버 데이터(결정 007 넓혀야)** |
| 37 After CHI 한 문장 | "Most of what you heard agreed. One talk showed where it breaks…" | 들은 발표 종류로 만든 규칙 문장 | 요약(개인 기록이 나감 → 동의 필요) |
| 34 통역 상대 쪽 안내 | 상대 언어로 된 안내 | 상대 언어 이름만 | 안내 문장 번역 |

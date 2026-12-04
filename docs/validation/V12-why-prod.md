# V12 /api/why on production after #213 and #215 (2026-12-04)

사용자 붙여넣기 「프로덕션에서 발표 3개의 Why it's here 응답을 앱이 평소 부르는 방식대로 받아서 원문 보고 (Q&A 쓰기 금지, 하루 한도 안에서, 키 출력 금지)」.

- 방법: arc2027.com을 헤드리스 Chromium(390×844, 새 기기 토큰)으로 열고 질문 "How do AI explanations affect user trust?"를 앱 흐름대로 만든 뒤 Closest 믹스의 발표 3개를 차례로 엶. 앱이 보내는 `POST /api/why` 그대로, 응답 스트림은 통째로 읽어 앱에 넘김(원문 기록용). `/api/qa`는 GET 외 차단. 키는 다루지 않음.
- 호출: 처음 3번(스트림 원문 못 받음, 화면 글만) + 원문용 3번 = 6번.
- 받은 시각: 2026-12-04T21:05:41.600Z

| # | 발표 | 상태 | verdict | 판정 문장 |
|---|---|---|---|---|
| 1 | Design and Multi-level Evaluation of MAP-X: a Medically Aligned, Patie… | 200, 37줄, done 있음 | agrees | 없음 |
| 2 | Seeing the Reasoning: How LLM Rationales Influence User Trust and Deci… | 200, 36줄, done 있음 | depends | 없음 |
| 3 | From Explanation to Action: A Case Study of Agronomist Workflows… | 200, 36줄, done 있음 | new_angle | 없음 |

판정: 판정 문장 없음. 형식 정상(NDJSON 전부 파싱, 스트림 글 = 최종 explanation, 끝 줄 done). 2번의 "correct"는 근거가 맞았는지(조건), "no significant difference"는 결과 서술.

## 원문

### 1. Design and Multi-level Evaluation of MAP-X: a Medically Aligned, Patient-Centered AI Explanation System

- meta: `{'model': 'claude-sonnet-5-5', 'version': 'why-2026-12-04b'}`
- card 1, highlight: “MAP-X showed higher reported trust”

> For your question, this talk tests one AI explanation system, MAP-X, which uses an LLM with retrieval-augmented generation to turn clinical assessments into an understandable interface. In its patient study, patients reported higher trust with MAP-X, alongside a positive trend in explanation satisfaction. The abstract frames this as one system in a health setting with patients, so it speaks to a specific explanation design rather than AI explanations in general. It also states that clinician oversight remains necessary.

- ask_them: “What was the trust comparison in the patient study, and how was trust measured?”

### 2. Seeing the Reasoning: How LLM Rationales Influence User Trust and Decision-Making in Factual Verification Tasks

- meta: `{'model': 'claude-sonnet-5-5', 'version': 'why-2026-12-04b'}`
- card 1, highlight: “correct rationales and certainty cues increased trust”

> This online study (N=68) varied how LLM reasoning rationales were shown, whether they were correct, and how certain they sounded, in factual verification tasks. Trust went up with correct rationales and certainty cues and went down with uncertainty cues. Presentation format (instant, delayed or on-demand) made no significant difference. For your question, the effect depends on rationale correctness and certainty framing, and the setting is limited to factual verification with a small sample. The authors also note that poorly designed rationales can miscalibrate trust.

- ask_them: “Did certainty cues raise trust even when the rationale was incorrect?”

### 3. From Explanation to Action: A Case Study of Agronomist Workflows

- meta: `{'model': 'claude-sonnet-5-5', 'version': 'why-2026-12-04b'}`
- card 1, highlight: “abstract heatmaps risk reinforcing automation bias by obscuring the biological ground truth”

> This qualitative case study with nine professional agronomists looked at how feature-attribution and example-based explanations fit into diagnosis verification. It does not measure trust. Instead it reports that heatmaps may reinforce automation bias, while example-based explanations seemed to support situated seeing. For your question, this is a nearby outcome, reliance on AI, studied in one expert group and with a small sample, so the findings are observational suggestions rather than trust effects.

- ask_them: “Did agronomists say or show that they trusted the AI more or less after seeing each explanation type?”


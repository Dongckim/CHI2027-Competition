# 원준에게: 모델 쪽에서 고칠 것 (2026-11-25, 모델 `model-2026-11-25` 반영 뒤)

`model-2026-11-22`(sha256 6388932f…, PR #80)을 앱에 붙여 검사한 결과다. 숫자는 docs/validation/V9-ondevice.md "새 모델" 절에 있다.
앱은 어댑터(`app/src/engine/ondevice-map.js`)에서 임시로 막아 둔 것이 있다. 모델이 고쳐지면 어댑터의 임시 코드를 지운다.

## 11/25 모델 (#94) 확인
- 패키지 sha·버전 맞음, 계약 오류 0, 엔진 Challenge가 앱 지도에 그대로 다 올라감(38문항 10 → 10).
- 남은 것: 주제만 적은 질문(우리 14개 중 12개)은 여전히 Challenge 0. 좁히는 질문이 방향 있는 꼴("Does X improve Y?")이면 나온다. 3번 부탁 그대로.
- 디자인 결정 대기(사용자·디자이너): `cost`(Trade-off)를 22 도움말 "Same question, a different finding."에 맞출지, `mine`(Did you submit a paper?) 화면은 Figma에 없어 앱에 아직 안 붙임.

## 고쳐진 것 (11/22 모델)
- Challenge 목표 문장: 222623은 엔진이 직접 Reframe(factor)으로 낸다. 앱의 `resultQuote`는 그대로 둔다(이중 안전장치).
- 어색한 종족 3개: indoor navigation → Accessibility & aging, smart home privacy → Society & communities, Robotics … daily life → Health & wellbeing.
- 라이선스: README "Models and licences"에 채움(인코더 MIT, 카드 CC BY-NC-SA 4.0, tokenizers.min.mjs Apache 2.0).
- 초록 공백: 엔진은 그대로, 앱의 재검색(`onOurAbstract`)이 맞다는 답. 그대로 둔다.

## 아직 고칠 것

1. **시각이 2시간 늦다** (11/22 모델에도 그대로).
   - 원인: 패키지가 피드의 epoch ms를 진짜 UTC로 읽는다. 세션 225080: 원본 09:00Z → 패키지 `2026-04-14T11:00:00+02:00`. 결정 001은 피드 값을 개최지 벽시계로 본다(실제 시작 바르셀로나 09:00).
   - 영향: "지금 이후 발표", 12b 앞뒤 90분, 걷는 시간 계산이 2시간 밀린다.
   - 앱의 임시 처리: 엔진에 주는 `now`를 같은 만큼 민다(`engineNow`). 고치면 `tests/engine/ondevice.test.mjs`가 실패하면서 알려 준다.

2. **방법 문장이 여전히 `result`로 들어 있다.**
   - 예: 230223 (mental health apps) "We assessed changes in subjective distress (SUDS), measured trust across five dimensions, and analyzed open-ended responses …" → status `result`, effect `no_effect`. 방법(We assessed / measured / analyzed) 문장이다.
   - 같은 발표의 진짜 결과 문장 "Overall, the human counselor condition received higher trust ratings, …"는 11-21 모델에서 Challenge였는데 11-22에서 빠졌다.
   - 부탁: `aim` 분류에 "We assessed/measured/analyzed …" 같은 방법 문장도 넣고, 결과 문장이 빠지지 않았는지 확인.

3. **Challenge가 거의 안 나온다.** 같은 질문 14개(V9)에서 ↑ 10 → 7, ⊣ 1 → 0. 화면 23 "No clear challenge"가 사실상 늘 나온다.
   - 11-21 모델도 Challenge는 2개뿐이었다. haptic(222623)은 목표 문장이라 앱이 Reframe으로 옮겼고, 진짜는 mental health 1개였다.
   - 그 1개가 사라진 이유: 엔진이 고른 좁힌 질문이 바뀌었다. "mental health apps" → 11-21 "Does large language models (LLMs) improve mental health support?"(230223이 반대 결과), 11-22 "How does mental health affect overall wellbeing?"(반대할 방향이 없음).
   - 14개 중 10개가 "How does X affect Y?"로 좁혀진다. 방향이 없는 질문에는 Support·Challenge가 거의 붙지 않는다. 좁힌 질문도 어색한 것이 많다("How does ta agent performance affect design implications?", "How do AI explanations affect daily life insights?").
   - 부탁: 좁힐 때 방향이 있는 질문("Does X improve Y?")과 반대 결과 카드가 있는 질문을 우선해 줄 수 있는지.

## 확인해 줄 것

4. **07b 조합 문장**: 문법 필터(`brokenQuestion`)에 걸린 문장 0/24(주제 8개). 다만 뜻이 어색한 것이 있다.
   - "How does device complexity affect effects?", "Does multi-agent system improve presence?"(관사), "Does presence reduce privacy concern?"
5. **계약과 인터페이스 추가분** (원준 확인 필요)
   - Arc 0.2.0: 노드의 선택 필드 `kind`(subject · factor · measure · people). Reframe subtype(related → subject)에서 온다.
   - `tribeOf`의 선택 필드 `runnerUp`: 엔진의 2위 종족. 11 Change 목록 맨 위에 쓴다.
   - `wildcard`: 15의 Wildcard 칩. `edit` + `filter: "wildcard"`로 연결했다.
6. **버전 이름**: 엔진 버전 `2026-11-22`, Release `model-2026-11-22`로 이제 같다. 앱의 Arc는 `ondevice@2026-11-22`로 저장된다.

## 참고: 엔진 모양
- 결과 문장이 없는 Reframe(Same subject)은 인용이 없다.
- 14 Q&A 시드 질문(`seed: true`)은 쓰지 않는다(사용자 결정 「14 시드 질문: 계속 뺌」).

## 12/02 모델 12/02d를 앱에 붙이며 (stage/B5-12-tribes)
앱이 한 것: 12종족(Arc 0.3.0, `design` → `creativity`), 종족은 `tribe.id`로 연결(이름은 `runner_up`만), 주제(단어)는 `topic` 화면의 라이브러리 테마·Off your map을 씀(테마 발표의 관점은 `judgeKeys`), 질문은 노드의 `mix.tag`(agree/depends/angle)를 관점으로 씀(조건 붙은 Support → It depends).

확인해 줄 것 (원준 확인 필요)
1. **zip 맨 위에 폴더가 하나 더 있다**(`chi2026-retriever/angles.json`). 앱은 `/model/angles.json`을 읽어서 그대로면 모델을 못 찾는다. 앱의 `fetch-model.mjs`가 맨 위 폴더 하나를 벗기도록 고침. 다음 패키지도 이 모양이면 그대로 됨
2. **자유 질문에서 "yes"가 거의 없다.** 질문 10개 중 yes 0개 3, 1개 5, 2개 2. 나머지는 대부분 new angle(6–7개). 예: "Do older adults trust voice assistants?" → angle 7, "Do dark patterns harm user privacy?" → angle 7. 같은 주제의 선반 질문("Does an agent's warmth or empathy make older adults trust and engage with it more?")은 yes 2 · depends 2라서, 자유 질문을 선반 질문에 가깝게 붙이는 방법이 있으면 좋겠음
3. **`answer.line`이 0/0일 때 "split between yes and it depends"** ("Do older adults trust voice assistants?"). 앱은 이 줄을 쓰지 않고 자기 문장을 씀
4. **"asdf" → corrected "asd"** 로 읽어 자폐 관련 질문 3개를 냄. 짧은 무의미 문자열은 고치지 않는 편이 나아 보임
5. **CHI에 없는 말도 동네가 생긴다**: "pizza" → Haptics & the Body, "블록체인" → Devices, Robots & Making. warning은 나옴. 앱은 주제 화면에 "No talk at CHI uses “pizza”. These are the nearest themes ARC found."를 붙임
6. 계약: Arc 0.3.0 `tribe` 12개(+예전 `design`은 읽기만), 엔진 인터페이스 `buildArc`가 주제일 때 `themes`·`wild`를 같이 돌려줌(Arc 밖, 폰에만)

### 12/02 독립 검토에서 본 모델 쪽 (프로덕션, 한 번씩 돌림)
1. how 질문("How do blind people navigate indoor spaces with smartphones?")의 New angle 6개 중 관련 1개(CoBRA, Social VR 아바타 등). 비슷함 하한 아래는 채우지 말고 빼는 쪽이 나음
2. Agrees 방향: "Do avatars increase presence in VR?"의 Agrees 인용이 "presence … enhanced perspective-taking"(presence가 원인, 결과가 아님)
3. 드문 주제("phenomenology")에 무관한 라이브러리 테마(Social robots, AI agents oversight). 앱은 1–2개면 안내 줄을 붙임
4. 낱말로 맞춤: "Do beekeepers benefit from haptic smart hives?" → smart garments·car cabins("benefit", "smart")
5. Agrees 인용이 방법 문장("serves as a technology probe to explore…", SocialCue)

## 12/02 원준에게 부탁 (제출본 a6c7484 기준, 모델 c5886d53)
근거: 로컬에서 같은 모델로 질문 16개(발표 112개)·단어 11개를 돌린 결과(사용자 「모델쪽이 어떤 문제가 있는지 봐줄래?」). 계약(Arc 0.3.0)은 안 바꿨음.

### A. 먼저 확인해 줄 것: 앱이 엔진에 기대는 부분 (#156·#157)
1. 앱이 엔진 **내부 함수**를 씀: `eng._shared(i, text)`(단어가 제목·초록에 있나, 테마 거르기), `eng.question(text)`의 `x`·`y`(와일드카드 거르기). 이름·동작을 유지하거나 공개 API로 내 줄 수 있는지
2. 앱이 쓰는 응답 값: `ask`의 `matching`·`warning`(05에서 0편이면 진행 막음, 5편 미만·경고면 다시 입력 권함), `tribe.votes`·`tribe.also`(둘째 표가 첫째의 70% 이상이면 11번 「Also close to …」, 엔진 기준 50%는 그대로), 노드 `confidence`·`why.sentence`(0.3 이하·인용 없음은 숨김)
3. 결선 전(B): 11번에서 두 동네 중 고르기. 엔진은 지금 값(`votes`·`also`)이면 충분한지

### B. 모델 고칠 것 (중요한 순서)
1. **질문 읽기(파서)** — 틀리면 뒤가 다 어긋남. 16개 중 5개 + 사용자 테스트 1개

   | 입력 | 지금 읽은 것 |
   |---|---|
   | How do blind people navigate indoor spaces with smartphones? | four social attributes → social navigation assistance (SocialCue 논문 문장) |
   | What makes people abandon fitness trackers? | tracker metrics → subjective energy meaning (논문 문장) |
   | Do older adults benefit from voice assistants? | x = older adults, y = "from voice assistants" |
   | Why do developers distrust AI code assistants? | y = user experience, 방향 + ("distrust" 사라짐) |
   | Is mid-air haptics better than vibration for notifications? | haptic systems → user experience (비교가 뭉개짐, mid-air 발표 0) |
   | VR Actually Helps blinds | 통째로 한 주제("vr actually helps blinds"), 3편, 노드 7개 모두 신뢰도 0.1 ("VR helps blind people"은 24편) |

   How·What·Why, 비교(A vs B), "benefit from", 부정어, 물음표 없는 문장, 군더더기 낱말("actually"), 복수형("blinds")
2. **Agrees를 못 알아봄** — 16개 중 7개가 Agrees 0. 질문 X의 구체적인 예가 "other factor"로 감
   - LLM 튜터 → Scaffolding Cards(LLM 튜터 도구) "learning satisfaction 증가"
   - 외로움 → 가족 닮은 LLM 아바타 "may reduce loneliness"
   - 프라이버시 넛지 → "interventions significantly reduced likelihood to share images"
3. **It depends가 거의 없음** — 16개 중 14개가 0
4. **결과가 아닌 문장을 인용** — 112개 중 28개(선행연구 15·목적 5·주장 8). 예: "Serious games aim to …"(서론)가 결과·증가, "Engagement was operationalized …"(방법)
5. **Agrees 방향이 거꾸로** — avatars → presence 질문에 "spatial presence가 공감을 높였다"(presence가 원인), AI 설명 → 신뢰에 "heatmap이 자동화 편향을 키운다", voice assistants에 "agreeable older adults penalized …"
6. **7개를 억지로 채움** — 신뢰도 0.1–0.3 "Same subject, no result" 14개(blind 질문에 CoBRA·Social VR 아바타). 앱이 지금 숨기지만, 엔진이 개수를 줄여 주는 게 맞음
7. **낱말 겉모양으로 맞춤** — dark mode → dark patterns 4/7(동네도 Privacy), remote work → 원격 XR(동네 XR, 확신도 0.29), 같은 발표("Who wants to be nagged by AI?")가 voice assistant·AI 코딩 질문에 다 나옴
8. **단어 모드** — 매칭 0–1편(beekeeping·phenomenology)에도 무관한 테마 3개를 채움(앱은 이제 단어가 쓰인 발표 없는 테마를 뺌), "trust"의 Off your map에 「"Do I Trust the AI?"」(주제 한가운데)

### C. 잘 되는 것 (바꾸지 말 것)
- "X가 Y를 높이나?" 꼴: "Does VR fidelity raise presence?", "Do AI explanations increase user trust?"의 인용이 진짜 결과 문장
- 단어 모드: accessibility·misinformation·haptics·VR·older adults·trust·smart home의 테마·질문 쪽지가 자연스러움. 동네 판정(20편 투표) 설명대로 동작

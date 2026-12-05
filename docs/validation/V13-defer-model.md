# V13 PR B 모델 받기 미루기 (2026-12-04)

사용자 「PR B 계획 OK. 중간안으로 진행」: Welcome의 warm() 제거, Ask·저자 확인·Building은 유지, Building에 "about N MB". 받은 공유 링크는 시도 후 되돌림(아래).

## 가설
첫 화면(Welcome)에서 아무것도 누르기 전에 받던 모델(27 MB)을 Ask로 미루면, 질문하지 않는 사람은 0 MB를 받고, 질문하는 사람의 대기 시간은 거의 늘지 않는다.

## 방법
- 전송량: arc2027.com Welcome만 열고 누르지 않음, 워커 요청까지 잡는 Playwright `requestfinished` + `sizes()` (12/04)
- 첫 질문까지: 새 브라우저, Welcome 5초 → Get started → 질문 입력(글자당 70 ms) → Next → Make my mixes → "See my mixes". before = arc2027.com, after = 이 PR의 Vercel 프리뷰
- `tests/v7/model-check.mjs`(실제 모델이 든 ondevice 빌드, 로컬)

## 통과 기준
Welcome에서 모델 요청 0, Ask에서 받기 시작, Building에 크기, 오프라인 질문 만들기는 Ask까지 갔던 경우 유지, 빌드 계산 크기와 실측 차이 10% 이하.

## 결과
전송량(arc2027.com, before): 모델 요청 26개, 27.32 MB(brotli), Welcome이 뜨고 1.1초에 시작해 6.6초에 끝(빠른 회선). 압축 전 크기는 매니페스트 기준 약 31 MB.

빌드 계산 크기(`model.json` wire, brotli 품질 4, 워커가 읽는 파일 24개): 26.78 MB → 화면 "about 27 MB". 실측 대비 −2.0%(품질 5 −3.0%, 11 −7.2%).

| | before (arc2027.com) | after (프리뷰) |
|---|---|---|
| 모델 받기 시작 | 페이지 1.0–1.2초(Welcome) | 6.2–6.7초(Ask를 연 때) |
| Welcome만 보고 나간 사람이 받는 모델 | 27.3 MB | 0 MB (model-check, 10초) |
| 공유 링크만 연 사람 | 모델 전부 | 모델 전부(그대로, 아래) |
| 첫 질문, 빠른 회선: 페이지부터 믹스까지 | 18.1초 | 18.5초 |
| 첫 질문, 빠른 회선: Make my mixes 뒤 대기 | 8.0초 | 8.0초 |
| 첫 질문, 느린 4G(1.6 Mbps) Make my mixes 뒤 대기 | 약 131초(계산, 26.8 MB) | 약 136초(계산, 26.8 MB) |
| Building 문구 | "One time only." | "One time only, about 27 MB." |

- 빠른 회선의 8.0초는 Building 화면의 최소 표시 시간(바닥값): 두 경우 모두 다운로드가 그 안에 끝남
- 느린 4G는 **계산값**(12/04 사용자 「Production 모델 크기(26.8 MB) 기준으로 다시 계산」): 페이지 네트워크 제한도, 요청 가로채기도 Web Worker의 모델 요청에는 걸리지 않아 실측 못 함. 26.78 MB × 8 ÷ 1.6 Mbps = 140.4초. 시작(실측 before 1.0초, after 6.2초) + 140.4초 − Make my mixes 누른 때(실측 before 10.1초, after 10.5초 = 믹스까지 시간 − 8.0초) → before 131.3초, after 136.1초. 차이 약 5초 = Welcome에서 읽던 시간. (27.3 MB로 계산했던 처음 값도 반올림하면 같음)
- 프리뷰의 모델은 프로덕션과 다름(sha 83a3dedc…, wire 21.3 MB, 측정 당시 Vercel Preview·Production의 MODEL 값이 다름). 빠른 회선 비교에는 영향 없음(둘 다 바닥값). 느린 4G 계산은 프로덕션 모델(26.8 MB) 하나로 함

model-check 5/5: Welcome 10초 모델 요청 0, Ask에서 0.2초 만에 시작, Building "One time only, about 27 MB.", 오프라인: Welcome만 본 뒤면 "Connect to the internet to finish setting up ARC.", Ask까지 갔던 뒤면 질문 만들어짐(워커 캐시 모델 24개).

## 판정
통과(조건부: 느린 4G는 계산값, 실기기 미확인).

## 다음 행동
- 오프라인: Welcome만 보고 나간 사람은 오프라인에서 질문을 만들 수 없음(전에는 됨). Search·저장한 일정은 그대로
- 받은 공유 링크: 열 때 모델을 받지 않게 했다가(fe53de0) 되돌림. qa:auto link-check "stored Arc: … evidence positions"가 4개 모두 실패(저장된 질문의 인용 위치가 null): 받은 질문을 Add로 저장할 때 인용 문장을 엔진이 채우기 때문. 고치려면 Add·Pick some 때 모델을 받아 채우거나, 나중에 엔진이 준비되면 채우는 처리가 필요해 3줄을 넘음 → 지시대로 이번엔 그대로 두고 범위만 보고
- 검사 계획 1(perf-check)·3(setup-check)는 model-check 하나로: perf-check는 mock 빌드라 모델 요청이 늘 0이고, setup-check는 예전 v6 주소(#/start/1, #/building)라 v7을 재지 못함
- Vercel Preview와 Production의 MODEL 값이 다른 것은 사용자 확인
- 되돌리기: 머지 커밋 revert 하나, 태그 pre-defer-model

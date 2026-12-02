# B0 리디자인 준비 (2026-12-01)

새 UI로 갈아엎기 전, 지금 main(`38bcfed`, PR #136까지)을 기록하고 무엇을 남기고 무엇을 바꿀지 나눈다.
되돌아갈 지점: 태그 `arc-ui-v1` (= `38bcfed`, 로컬 태그).

## ① 만든 것 (A0 ~ 11/29, 요약)
- **A0–A8** (11/20–11/25): CLAUDE.md "진행 상황" 참고. Arc 계약 0.2.0, mock·ondevice 엔진, 01–25 화면, 지도 세 구역, 공유·QR·받기, Q&A(Upstash), 오프라인, 접근성, 페르소나 검토(V10)
- **A9 이후** (#102–#136, 11/25–11/29, 머지 34개)
  - 시작: 내 논문으로 Arc(07p·07r), 01 → 07 바로, 08 없앰·09에 학회 날짜, 첫 Arc는 관점이 하나씩 켜짐, 지도 투어 7 → 2
  - 지도·편집: 관점마다 See all, Swap은 팝업 버튼(꾹 누르기는 지름길), Edit 흐름(Details · Swap · Remove, 꾹 눌러 미리보기, 시트 가이드), Not relevant(폰에만 기억), Edit 검색이 초록까지, 영역 열기는 지도 밀기(#136)
  - 믿음 묶음: 근거 문장, 공유 소개, 관점 뜻, 빈 관점 다음 할 일, Undo 통일, Add anyway
  - 14: 새 저자 별, 대면 통역(14g), Q&A 입력 시트(키보드 위)
  - 기기: Home Screen 앱(manifest), Arc 데이터 보존 요청, 공유 링크 v2(~110자), 데스크톱은 폰 틀 + QR
  - 모델: 11-25c → 11-27b (원준, recsys/)
- 자세한 화면별 기록: `docs/handoff/designer.md` §1–38

## ② 기준 숫자 (이 브랜치, Node 20.20.2)
| 검사 | 결과 |
|---|---|
| `npm test` | 185 통과 / 0 실패 / 3 건너뜀 |
| `npm run typecheck` | 통과 |
| `npm run contracts:check` | 통과 |
| `npm run qa:auto` | 20개 중 19 통과. swap "Escape closes" 실패 → 단독 재실행 1회 실패·1회 통과(부하에 따라 흔들림, #134와 같은 증상). 알려진 실패 목록에는 안 넣음 |
| 알려진 실패 (`tests/qa/known-failures.json`) | 0개 |

## ③ 남길 것 / 바꿀 것
새 UI는 화면을 바꾸는 것이고, 데이터·엔진·계약·서버는 그대로 쓴다고 본다(해석(확인 전), 새 Figma를 보고 확정).

| 영역 | 경로 | 처리 |
|---|---|---|
| 데이터 원천·빌드 | `data/`, `data/scripts/` | 그대로 |
| 계약 | `contracts/` (Arc 0.2.0) | 그대로. 새 UI가 필드를 더 원하면 묻고 "원준 확인 필요" |
| 엔진 | `app/src/engine/`, `recsys/` | 그대로 |
| 서버 함수 | `functions/`, `api/` (share·qa·og) | 그대로. og 그림은 새 디자인이면 다시 그림 |
| Arc 로직 (UI 없음) | `app/src/arc/*.js` (draft·store·link·map·tribes·talk·keep·across·demoClock 등 25개) | 대부분 그대로. `map.js`(지도 배치)·`motion.ts`·`theme.ts`·`tribeIcons.ts`는 새 디자인에 따라 바뀔 수 있음 |
| 화면 | `app/src/screens/arc/` (30개 파일, ~5,000줄) | **바꿀 대상** |
| 부품·토큰 | `app/src/components/arc.tsx`, `app/src/tokens.css`(`--arc-*`), `app/src/assets/arc/`(SVG 93개) | **바꿀 대상** |
| 라우터 | `app/src/App.tsx`, `router.ts` | 화면 목록에 맞춰 고침. `#/r/…`·`/s/…` 주소는 유지(이미 나간 링크) |
| 공용 모듈 | `data/ planner/ today/ explore/ state/ venue/ captions/` | 그대로 |
| 옛 플래너 | `app/src/legacy/` | 그대로(직접 주소) |
| 검사 | `tests/arc/*`, `tests/qa/*` 중 화면 글자·순서를 보는 것(flow·create·arc·share·swap·yours·cards·press·orb) | 새 화면에 맞춰 고침. 접근성·오프라인·바깥 요청·성능·비밀 검사는 기준 그대로 |

옛 화면을 지울지, 옛 플래너처럼 `legacy/`로 옮겨 둘지는 새 디자인을 보고 정한다(확인 필요).

## ④ 남은 문제 (리디자인과 별개로 열려 있음)
- 동결 전 체크리스트(`docs/stages/A4-ship.md` ⑦): 실기기·VoiceOver·메신저 미리보기·QR 폰 인식은 확인 안 함
- 원준: 주제만 적은 질문의 Challenge 0, 계약·인터페이스 추가분 확인(`docs/handoff/wonjune.md`)
- 디자이너 확인 대기: `docs/handoff/designer.md` 각 절의 "디자이너 확인 전" 항목
- swap 검사 "Escape closes"가 흔들림(위 ②). 새 UI에서 Swap 화면이 바뀌면 검사도 다시 씀
- 보류: 링크 v2 바이너리(`docs/handoff/on-hold.md`) — 짧은 링크(v2 ~110자)는 #112로 이미 함

## ⑤ 다음 단계가 알아야 할 것
- **마감 2026-12-04, 오늘 12-01.** 새 UI가 마감 전에 다 안 되면 `arc-ui-v1`을 그대로 제출할 수 있게, 새 UI는 별도 `stage/B*` 브랜치에서 하고 main은 qa:auto 통과 상태만 머지
- 새 UI 기준(Figma 페이지·노드 id)을 CLAUDE.md "디자인"에 바꿔 적을 것. 지금 기준은 Final UI 페이지 582:7
- 지켜야 할 기준은 그대로: 390×844, 본문 16px, 글씨 12px 이상, 터치 44px, 대비 4.5:1, 관점은 기호+위치(색은 종족 전용), 문구는 Figma 그대로 영어
- 첫 화면 크기 기준: 지금 98.3 KB(gzip, #121 기록)

## ⑥ 비용·토큰
- 문서 작업만. 확인 안 함: 실기기

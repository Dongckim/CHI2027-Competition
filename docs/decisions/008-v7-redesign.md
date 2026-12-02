# 008 · v7 리디자인: 지도 대신 믹스 4개, 탭 3개, 라이트 테마 (2026-12-01)

## 결정
- 앱의 기본 화면을 Figma v7(페이지 `1115:2272`)과 프로토타입 `ARC-v7-prototype.html`대로 바꾼다. 사용자 「이 디자인대로 가고, feature이나 이런것들은 그대로 진행시켜줘」「기능적인건 가져올 수 있는건 가져오고」.
- 질문 하나 = 믹스 4개(Agrees · It depends · New angle · Wildcard). 주제어(질문이 아닌 단어)는 CHI 세션별 테마 + Wildcard.
- 탭 3개(Home · Search · My CHI)와 미니 플레이어(다음 발표). 라이트 테마, Google Sans Flex(OFL-1.1, 자체 호스팅).
- 예전 화면(A0–A9)은 지우지 않고 자기 주소에 둔다. `?ui=v6`이면 예전 기본 화면(비교·예전 검사용).

## 이유
- 사용자가 새 디자인을 기준으로 정했다.
- 계약(Arc 0.2.0)과 엔진은 그대로 쓴다: S/T/R이 Agrees/It depends/New angle, Wildcard는 엔진 `wildcard()` 결과를 폰(DeviceState `v7.wild`)에만 저장. 계약을 바꾸지 않으니 원준 쪽 변경도 공유 링크도 그대로.
- 새 화면은 `app/src/v7/`에 따로 만들고(strangler), 데이터·엔진·서버·공유 링크 로직은 import해서 쓴다.

## 해석(확인 전)
- 관점 색: 지금까지 "색은 종족 전용"이었지만 v7은 믹스 종류마다 색을 쓴다. 「이 디자인대로 가고」를 이 규칙을 바꿔도 된다는 뜻으로 읽음. 색만으로 구분하지 않음(기호 + 이름 같이)은 지킴.
- Wildcard를 계약 밖(폰)에 저장: 공유 링크에는 Wildcard가 안 실린다.
- Figma 09 "Your question goes to our server and Claude"는 지금 사실이 아니라 "ARC builds your mixes on this phone…"으로 씀. Claude를 붙이면 Figma 문구로 되돌림(docs/handoff/claude-api-plan.md).
- 믹스 제목은 종류별 고정 문구(Findings that line up 등). 질문마다 다른 제목은 Claude가 붙인 뒤.

## 영향
- 첫 주소, `#/r/<payload>`(공유 링크)는 v7로. 링크 미리보기(og:description, /api/og 그림)도 v7 말과 파란 카드.
- 예전 화면을 보는 헤드리스 검사(create·arc·share·flow·yours·swap·cards·press·orb 등)는 `?ui=v6`이 아니면 v7을 연다 → B1 문서 ②에 처리 기록.

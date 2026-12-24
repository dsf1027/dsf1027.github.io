# 아기 용 육성 일기

알을 품어 깨운 아기 용을 한 해(24주) 동안 키우는 3D 게임. 한 주에 할 일을 셋 고르면 용이 섬을 돌아다니며 배우고 놀고 잔다. 가르친 재주에 따라 색, 날개, 뿔, 소품이 바뀌고 열다섯 가지 어른 가운데 하나로 자란다.

- `rules.js`: 규칙과 저장. 화면과 무관하며 난수 함수를 받는다.
- `story.js`: 글, 사건, 결말.
- `dragon.js`, `island.js`: 코드로 만든 3D 모형. `app.js`: 화면과 진행. `sound.js`: 합성한 소리.
- `vendor/`: three.js (MIT, 라이선스 동봉).

실행: `npm run serve` 뒤 http://localhost:8080. 검사: `npm test`, 서버를 켠 뒤 `node tests/e2e.cjs http://localhost:8080/`.

결말 조건은 `rules.js`의 `ending()`에 있다. 진행은 그 브라우저의 localStorage에만 저장된다.

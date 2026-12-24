# 배고픈 솥

돌아다니며 나보다 작은 것을 먹고 커지는 3D 게임. 콩 한 알에서 시작해 집, 산, 달까지 삼키면 끝나고, 걸린 시간이 기록으로 남습니다.

- 조작: 화면 끌기 또는 방향키(WASD), 돌진은 버튼 또는 스페이스
- `world.js`: 끝없는 세상과 먹는 규칙. 화면 코드 없음. 크기 등급마다 격자가 따로 있고 해시로 채웁니다.
- `models.js`: 물건 50가지와 솥. 전부 코드로 만든 도형입니다.
- `app.js`: 화면, 조작, 기록. `sound.js`: 합성한 소리.
- `vendor/`: three.js r170 (MIT, `vendor/LICENSE`)
- `?p=6`처럼 열면 반지름 6m에서 시작합니다. 둘러보기용이라 기록은 남지 않습니다.

```bash
npm run serve
npm test
node tests/e2e.cjs http://localhost:8080/
```

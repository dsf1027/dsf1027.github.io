// Depths are metres. Layer boundaries below the crust follow the usual textbook figures (crust ~35 km, 660 km, 2,891 km, 5,150 km, radius 6,371 km).
export const EARTH = 12742000;
export const LAYERS = [
  { from: 0, name: "마당 흙", c: ["#9a6a43", "#86583a", "#c49a63"], say: "조금만 파 볼까?" },
  { from: 5, name: "자갈밭", c: ["#a8916f", "#8f7a5c", "#d8c8a6"], say: "자갈자갈 시끄럽다." },
  { from: 20, name: "지하철 옆", c: ["#7f8794", "#6c7380", "#f0c53a"], say: "이번 역은 땅속, 땅속입니다." },
  { from: 80, name: "화석층", c: ["#c9b183", "#b39a6b", "#f3ead2"], say: "공룡도 여기까진 안 팠다." },
  { from: 300, name: "석탄층", c: ["#4a4650", "#3a3640", "#77727f"], say: "콧구멍이 까매진다." },
  { from: 1000, name: "소금 바위", c: ["#e3c4c0", "#d2aca9", "#fff4f0"], say: "살짝 핥아 봤다. 짜다." },
  { from: 3000, name: "화강암", c: ["#a9a3a8", "#928c93", "#e8a9a0"], say: "여기부터 진짜 단단하다." },
  { from: 12262, name: "사람이 못 와 본 곳", c: ["#6b5a7e", "#594a6c", "#a58bc4"], say: "사람이 판 가장 깊은 구멍을 지났다." },
  { from: 35000, name: "맨틀", c: ["#4f8a4c", "#3f743f", "#b6d65f"], say: "감람석이라 초록빛이다." },
  { from: 660000, name: "깊은 맨틀", c: ["#b5533a", "#9a4230", "#f19a5a"], say: "발바닥이 뜨끈뜨끈." },
  { from: 2891000, name: "바깥핵", c: ["#f08a24", "#dd7414", "#ffe07a"], say: "쇳물 바다다. 튜브 있는 친구?" },
  { from: 5150000, name: "안쪽핵", c: ["#f6d765", "#e8c244", "#fff8d0"], say: "지구 한가운데는 쇠공이다." },
];
// The family. from: the stage where you meet them. ask: what they say when they join; lines: when patted.
export const FRIENDS = [
  { id: "mole", name: "두더지", from: 0, c: "#8a6250", ask: "", lines: ["여기가 우리 집 마당이야?", "흙냄새 좋다!"] },
  { id: "ant", name: "개미", from: 4, c: "#a8433a", ask: "나 엄청 힘세. 정말이야.", lines: ["내 몸보다 오십 배는 들어!", "영차, 영차."] },
  { id: "rabbit", name: "토끼", from: 10, c: "#fbf4f0", ask: "당근 있어? 없어도 갈게.", lines: ["굴 파기는 내가 원조야.", "깡충!"] },
  { id: "hedgehog", name: "고슴도치", from: 18, c: "#f0d3ae", ask: "안아 줘. 아, 조심히.", lines: ["등은 만지지 마. 배는 돼.", "헤헤, 따끔했지?"] },
  { id: "worm", name: "지렁이", from: 26, c: "#f2a0a6", ask: "나도 끼워 줘. 자리 별로 안 차지해.", lines: ["비 오는 날이 제일 좋아.", "꿈틀!"] },
  { id: "armadillo", name: "아르마딜로", from: 34, c: "#d9b48c", ask: "굴러갈까, 걸어갈까?", lines: ["데굴데굴 하고 싶다.", "등이 단단해서 든든해."] },
  { id: "dino", name: "아기 공룡", from: 42, c: "#7fd0a0", ask: "으아암, 몇 년 잔 거야?", lines: ["엄마는 나보다 백 배 커.", "크앙! 무섭지?"] },
  { id: "bat", name: "박쥐", from: 52, c: "#8d76c4", ask: "거꾸로 봐도 귀엽지?", lines: ["밤이야? 낮이야?", "초음파로 돌 찾았다!"] },
  { id: "stone", name: "돌멩이", from: 62, c: "#a9adb8", ask: "밟지 말고 데려가.", lines: ["……사실 나 말할 줄 알아.", "머리에 싹 났다."] },
  { id: "newt", name: "불도마뱀", from: 74, c: "#ff9a3c", ask: "여기 딱 따뜻하고 좋지?", lines: ["머리 위에 불? 원래 그래.", "군고구마 구워 줄까?"] },
  { id: "bul", name: "아기 불가사리", from: 86, c: "#f47c62", ask: "쇠 냄새 따라왔어. 먹어도 돼?", lines: ["숟가락 하나만 줘.", "냠. 못도 맛있어."] },
  { id: "star", name: "별똥이", from: 97, c: "#ffd84f", ask: "하늘에서 떨어졌는데 너무 깊이 왔어.", lines: ["집이 어느 쪽이더라?", "반짝!"] },
];
// [name, shape, colour, first stage it can turn up in, line]
export const FINDS = [
  ["백 원", "coin", "#c3c9d0", 0, "누가 흘렸다."], ["병뚜껑", "coin", "#e0473a", 0, "당첨은 아니다."], ["옛날 열쇠", "key", "#c79a4a", 6, "맞는 문이 없다."], ["유리구슬", "gem", "#58b7e8", 6, "안에 우주가 있다."],
  ["교통카드", "card", "#3a78e0", 20, "잔액 부족."], ["김칫독", "jar", "#8a4a34", 20, "아직 익고 있다."], ["조개 화석", "shell", "#e9cfa2", 32, "여기가 바다였다."], ["공룡 이빨", "tooth", "#f4ead0", 32, "양치는 안 한 듯."],
  ["공룡 뼈", "bone", "#efe2c2", 36, "누구 갈비일까."], ["석탄 덩이", "gem", "#3c3a45", 42, "눌리면 다이아가 될지도."], ["소금 결정", "gem", "#ffe6e0", 50, "국에 넣자."], ["자수정", "gem", "#a868e0", 58, "반짝."],
  ["금덩이", "gem", "#f3bf2f", 58, "진짜 금이다."], ["도깨비 방망이", "bat", "#5fae5a", 66, "두드려도 안 나온다."], ["감람석", "gem", "#8fce4a", 72, "맨틀의 기념품."], ["원석 다이아", "gem", "#c8f6ff", 76, "땅이 숨겨 둔 것."],
  ["녹은 숟가락", "key", "#ff9a4a", 88, "누가 라면을 먹었나."], ["쇳물 방울", "coin", "#ffb52e", 94, "만지지 말 것."], ["지구의 심장", "gem", "#ff5a6a", 98, "두근."], ["뒤집힌 나침반", "card", "#e8e2d0", 100, "북쪽이 어디더라."],
];

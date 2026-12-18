// 무기 / 적 / 스테이지 데이터. 여기만 고치면 밸런스와 맵을 바꿀 수 있습니다.
export const N = 24;          // 맵 크기 (칸)
export const WALL_H = 4;      // 벽/천장 높이 (m)
export const EYE = 1.6;       // 서 있을 때 눈높이 (m)
// 칸 종류별 높이: 1~6 = 풀 높이 벽, 7 = 상자(점프로 올라감), 8 = 바리케이드(짚고 오르기), 9 = 단상 벽(상자를 딛고 올라야 함)
export const CELL_H = { 0: 0, 1: WALL_H, 2: WALL_H, 3: WALL_H, 4: WALL_H, 5: WALL_H, 6: WALL_H, 7: .9, 8: 1.15, 9: 1.9 };

// auto: 누르고 있으면 연사 / pellets: 한 번에 나가는 탄 수 / pierce: 관통 수 / recoil: 반동(라디안)
export const WEAPONS = [
  { name: '권총',     mag: 12, cd: .28,  auto: false, dmg: 28,  pellets: 1, spread: .008, reload: 1.1, reserve: 0,   reserveMax: 0,   gun: 'pistol',  recoil: .02 },
  { name: '돌격소총', mag: 30, cd: .11,  auto: true,  dmg: 20,  pellets: 1, spread: .012, reload: 1.5, reserve: 120, reserveMax: 240, gun: 'rifle',   recoil: .008 },
  { name: '기관단총', mag: 40, cd: .065, auto: true,  dmg: 11,  pellets: 1, spread: .03,  reload: 1.4, reserve: 140, reserveMax: 280, gun: 'smg',     recoil: .005 },
  { name: '샷건',     mag: 6,  cd: .85,  auto: false, dmg: 13,  pellets: 9, spread: .075, reload: 2.0, reserve: 30,  reserveMax: 60,  gun: 'shotgun', recoil: .05, falloff: true },
  { name: '저격총',   mag: 5,  cd: 1.2,  auto: false, dmg: 130, pellets: 1, spread: .05,  reload: 2.2, reserve: 15,  reserveMax: 30,  gun: 'sniper',  recoil: .07, scope: true, pierce: 2 },
];

// size: 크기 배율(키 = 1.8m x size) / melee: 근접 / burst: 한 번에 쏘는 탄 수
export const ENEMY = {
  grunt:  { name: '병사',   hp: 60,   speed: 1.7, dmg: 7,  range: 12,  cd: [1.1, 2.0], size: .9,  score: 100,  minimap: '#e74c3c' },
  rusher: { name: '돌격병', hp: 35,   speed: 3.3, dmg: 12, range: 1.3, cd: [.7, .9],   size: .85, score: 120,  melee: true, minimap: '#2ecc71' },
  heavy:  { name: '중장갑', hp: 200,  speed: 1.1, dmg: 9,  range: 14,  cd: [.8, 1.4],  size: 1.1, score: 250,  minimap: '#3498db', burst: 2 },
  boss:   { name: '보스',   hp: 1200, speed: 1.4, dmg: 9,  range: 16,  cd: [1.4, 2.2], size: 1.7, score: 2000, minimap: '#c39bd3', burst: 4 },
};
for (const t in ENEMY) ENEMY[t].height = 1.8 * ENEMY[t].size;

// 맵: fills = [x, y, 폭, 높이, 벽종류] / border: 외벽 / start = [x, y, 각도] / items: h=구급상자 a=탄약
// 벽 종류: 1 벽돌, 2 강철, 3 컨테이너, 4 콘크리트, 5 녹슨 철(위험 표시), 6 첨단 패널 / 7 상자(0.9m) 8 바리케이드(1.15m) 9 단상(1.9m)
// theme: bg(안개/배경색) fog[near,far] amb[색,세기] hemi[하늘,땅,세기] sun[색,세기] ceil(천장색, null이면 야외) floor[A,B] lamp(천장등 색) head[색,세기,거리]
export const STAGES = [
  { name: '훈련소', border: 1, start: [2.5, 2.5, .8], items: [[20, 3, 'h'], [3, 20, 'a'], [22, 21, 'h']],
    theme: { bg: '#10151d', fog: [4, 30], amb: ['#9fb0c8', .6], hemi: ['#8aa0c0', '#2a2a30', .55], sun: null, ceil: '#2b323b', floor: ['#4d5059', '#43464e'], lamp: '#fff1c9', head: ['#ffe9c0', 1.3, 16] },
    fills: [[4, 4, 4, 1, 2], [4, 4, 1, 4, 2], [10, 3, 1, 5, 3], [14, 6, 5, 1, 2], [17, 2, 1, 3, 3], [3, 12, 6, 1, 1], [11, 11, 2, 2, 2],
      [15, 12, 1, 6, 3], [19, 10, 3, 1, 1], [6, 17, 5, 1, 2], [8, 19, 1, 3, 3], [18, 18, 3, 3, 1],
      [12, 15, 3, 1, 8], [2, 8, 1, 2, 7], [19, 4, 3, 2, 9], [18, 5, 1, 1, 7], [7, 14, 2, 1, 7], [21, 14, 1, 1, 7]],
    waves: [{ grunt: 4 }, { grunt: 6 }, { grunt: 6, rusher: 2 }] },
  { name: '지하 공장', border: 2, start: [2.5, 2.5, .8], items: [[9, 12, 'a'], [20, 20, 'h'], [2, 20, 'h'], [20, 2, 'a']],
    theme: { bg: '#130c07', fog: [2, 20], amb: ['#7a6450', .5], hemi: ['#8a6a4a', '#1a1008', .45], sun: null, ceil: '#2a1e14', floor: ['#3d342b', '#352d25'], lamp: '#ff9a3c', head: ['#ffb870', 1.6, 14] },
    fills: [[1, 8, 8, 1, 5], [11, 8, 12, 1, 5], [1, 15, 12, 1, 5], [15, 15, 8, 1, 5],
      [4, 4, 2, 2, 3], [10, 4, 2, 2, 3], [17, 4, 2, 2, 3], [5, 11, 2, 2, 3], [16, 11, 2, 2, 3], [4, 19, 2, 2, 3], [11, 19, 2, 2, 3], [18, 19, 2, 2, 3],
      [12, 12, 3, 1, 8], [20, 5, 2, 3, 9], [19, 6, 1, 1, 7], [8, 12, 1, 1, 7], [3, 17, 2, 1, 7], [14, 20, 1, 1, 7]],
    waves: [{ grunt: 4, rusher: 3 }, { grunt: 5, rusher: 4 }, { grunt: 4, heavy: 2, rusher: 3 }, { grunt: 6, heavy: 2, rusher: 4 }] },
  { name: '폐허가 된 도시', border: 4, start: [1.5, 13.5, 0], items: [[11, 1, 'h'], [11, 22, 'h'], [7, 12, 'a'], [20, 12, 'a']],
    theme: { bg: '#94a8be', fog: [14, 55], amb: ['#c8d4e6', .65], hemi: ['#bcd0ea', '#55555a', .85], sun: ['#fff0d8', 1.5], ceil: null, floor: ['#5f5f64', '#545458'], lamp: null, head: ['#ffffff', .25, 10], city: true },
    fills: [[3, 3, 3, 3, 4], [9, 3, 3, 3, 1], [15, 3, 3, 3, 4], [3, 9, 3, 3, 1], [15, 9, 3, 3, 4], [3, 15, 3, 3, 4], [9, 15, 3, 3, 1], [15, 15, 3, 3, 4],
      [20, 3, 1, 6, 4], [20, 15, 1, 6, 1], [9, 9, 1, 1, 6], [11, 11, 2, 2, 6],
      [7, 14, 2, 1, 8], [12, 13, 1, 2, 7], [18, 12, 2, 2, 9], [17, 12, 1, 1, 7], [6, 12, 1, 1, 7], [14, 1, 3, 1, 8]],
    waves: [{ grunt: 6, rusher: 4 }, { rusher: 6, heavy: 2 }, { grunt: 8, heavy: 3 }, { grunt: 6, rusher: 6, heavy: 3 }] },
  { name: '요새', border: 3, start: [1.5, 11.5, 0], items: [[1, 1, 'a'], [22, 22, 'a'], [1, 22, 'h'], [22, 1, 'h'], [8, 11, 'h']],
    theme: { bg: '#160909', fog: [3, 24], amb: ['#8a5a5a', .45], hemi: ['#a05a4a', '#201010', .4], sun: null, ceil: '#2e1616', floor: ['#4d3939', '#423131'], lamp: '#ff6a2a', head: ['#ff9a70', 1.4, 14] },
    fills: [[5, 5, 6, 1, 2], [13, 5, 6, 1, 2], [5, 18, 6, 1, 2], [13, 18, 6, 1, 2], [5, 5, 1, 6, 2], [5, 13, 1, 6, 2], [18, 5, 1, 6, 2], [18, 13, 1, 6, 2],
      [10, 10, 4, 4, 5], [2, 2, 2, 2, 1], [20, 2, 2, 2, 1], [2, 20, 2, 2, 1], [20, 20, 2, 2, 1],
      [3, 10, 1, 1, 8], [3, 13, 1, 1, 8], [7, 7, 2, 2, 9], [9, 7, 1, 1, 7], [15, 15, 2, 2, 9], [14, 15, 1, 1, 7], [8, 15, 1, 1, 7]],
    waves: [{ heavy: 3, grunt: 6 }, { rusher: 8, grunt: 6 }, { heavy: 5, grunt: 6, rusher: 4 }, { heavy: 6, grunt: 8, rusher: 6 }] },
  { name: '최종 결전 - 보스 아레나', border: 6, start: [2.5, 11.5, 0], items: [[2, 2, 'h'], [2, 21, 'h'], [21, 2, 'a'], [21, 21, 'a'], [11, 6, 'a'], [11, 17, 'h']],
    theme: { bg: '#0a0618', fog: [3, 28], amb: ['#7a5ac0', .55], hemi: ['#7a5ad0', '#150a28', .5], sun: null, ceil: '#0d0822', floor: ['#2d2350', '#251c44'], lamp: '#c06cff', head: ['#d9a8ff', 1.4, 16], rings: true },
    fills: [[5, 5, 2, 2, 6], [17, 5, 2, 2, 6], [5, 17, 2, 2, 6], [17, 17, 2, 2, 6], [11, 11, 2, 2, 6],
      [9, 3, 6, 1, 9], [8, 3, 1, 1, 7], [9, 20, 6, 1, 9], [15, 20, 1, 1, 7],
      [9, 9, 1, 1, 8], [14, 9, 1, 1, 8], [9, 14, 1, 1, 8], [14, 14, 1, 1, 8]],
    waves: [{ grunt: 6, rusher: 4 }, { heavy: 3, rusher: 6 }, { boss: 1, grunt: 4 }] },
];

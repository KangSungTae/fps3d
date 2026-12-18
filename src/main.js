import * as THREE from 'three';
import { N, WALL_H, CELL_H, EYE, WEAPONS, ENEMY, STAGES } from './data.js';
import { buildStage, buildEnemy, buildGun, buildPickup } from './models.js';

// ===================================================================== 설정
const MOVE = 3.2, SPRINT = 4.8, TURN = 2.4, MOUSE_SENS = 0.0022, PLAYER_HP = 100;
const FOV = 68, SCOPE_FOV = 16, HEAD_MULT = 1.5, HEAD_FROM = .86;
const GRAVITY = 14, JUMP_V = 5.0, STEP = .35, REACH = 1.75;        // 점프/오르기
const STANCE_EYE = [EYE, 1.05, .45], STANCE_SPEED = [1, .55, .25], STANCE_EXPOSE = [1, .75, .5]; // 서기/앉기/엎드리기

// ===================================================================== 렌더러 / 장면
const glc = document.getElementById('gl'), hud = document.getElementById('hud'), ctx = hud.getContext('2d');
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true });
renderer.autoClear = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, .05, 120);
const viewScene = new THREE.Scene(), viewCam = new THREE.PerspectiveCamera(55, 1, .01, 10);
const amb = new THREE.AmbientLight(), hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), head = new THREE.PointLight();
head.decay = 1.2; scene.add(amb, hemi, sun, sun.target, head);
const viewSun = new THREE.DirectionalLight('#ffffff', 2.2); viewSun.position.set(1, 2, 2);
viewScene.add(new THREE.AmbientLight('#ffffff', 1.4), viewSun);
const dyn = new THREE.Group(); scene.add(dyn);
let stageGroup = null;
let RW = 640; const RH = 400; let hs = 1;
function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  hud.width = Math.round(w * dpr); hud.height = Math.round(h * dpr); hs = hud.height / RH; RW = hud.width / hs;
  camera.aspect = viewCam.aspect = w / h; camera.updateProjectionMatrix(); viewCam.updateProjectionMatrix();
}
addEventListener('resize', resize);

// 총 모델 (5종) + 이펙트 풀
const gunModels = WEAPONS.map(w => { const g = buildGun(w.gun); g.visible = false; viewScene.add(g); return g; });
const tracers = Array.from({ length: 48 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.025, .025, 1), new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true })); m.visible = false; scene.add(m); return { m, t: 0 }; });
const parts = Array.from({ length: 90 }, () => { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(.06, 0), new THREE.MeshBasicMaterial({ color: '#fff' })); m.visible = false; scene.add(m); return { m, t: 0, v: new THREE.Vector3() }; });
function tracer(a, b, color = '#ffe9a0', life = .07) {
  const t = tracers.find(x => !x.m.visible); if (!t) return;
  const len = a.distanceTo(b); t.m.position.copy(a).lerp(b, .5); t.m.lookAt(b); t.m.scale.set(1, 1, Math.max(.01, len)); t.m.material.color.set(color); t.m.material.opacity = 1; t.m.visible = true; t.t = life; t.life = life;
}
function burst(p, color, n, speed = 3, life = .45) {
  for (let i = 0; i < n; i++) {
    const q = parts.find(x => !x.m.visible); if (!q) return;
    q.m.position.copy(p); q.m.material.color.set(color); q.v.set((Math.random() - .5) * speed, Math.random() * speed * .8, (Math.random() - .5) * speed); q.t = life * (.6 + Math.random() * .6); q.m.visible = true; q.m.scale.setScalar(.7 + Math.random() * .8);
  }
}

// ===================================================================== 맵 / 레이캐스트 (격자 DDA)
let map = [];
const wall = (x, y) => { const i = Math.floor(x), j = Math.floor(y); return i < 0 || j < 0 || i >= N || j >= N || map[j][i] > 0; };
function buildMap(st) {
  map = Array.from({ length: N }, () => Array(N).fill(0));
  const fill = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) map[j][i] = t; };
  fill(0, 0, N, 1, st.border); fill(0, N - 1, N, 1, st.border); fill(0, 0, 1, N, st.border); fill(N - 1, 0, 1, N, st.border);
  for (const f of st.fills) fill(...f);
}
const cellH = (i, j) => (i < 0 || j < 0 || i >= N || j >= N) ? 99 : (CELL_H[map[j][i]] || 0);
// 높이를 고려한 레이캐스트: y0 = 시작 높이, tanP = 수직 기울기. 낮은 장애물 위로는 통과하고, 내려꽂히면 윗면에 맞는다.
function castRay(ox, oy, dx, dy, y0 = 1.0, tanP = 0) {
  let mx = Math.floor(ox), my = Math.floor(oy);
  const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
  let sx, sy, sdx, sdy;
  if (dx < 0) { sx = -1; sdx = (ox - mx) * ddx; } else { sx = 1; sdx = (mx + 1 - ox) * ddx; }
  if (dy < 0) { sy = -1; sdy = (oy - my) * ddy; } else { sy = 1; sdy = (my + 1 - oy) * ddy; }
  for (let i = 0; i < 64; i++) {
    let tIn;
    if (sdx < sdy) { tIn = sdx; sdx += ddx; mx += sx; } else { tIn = sdy; sdy += ddy; my += sy; }
    if (mx < 0 || my < 0 || mx >= N || my >= N) return { dist: tIn, y: y0 + tIn * tanP, kind: 'none' };
    const h = cellH(mx, my); if (h <= 0) continue;
    const tOut = Math.min(sdx, sdy), yIn = y0 + tanP * tIn, yOut = y0 + tanP * tOut;
    if (yIn < h) return { dist: tIn, y: yIn, kind: 'side' };
    if (yOut < h && tanP < 0) return { dist: (h - y0) / tanP, y: h, kind: 'top' };
  }
  return { dist: 60, y: y0, kind: 'none' };
}
const los = (ax, ay, bx, by, ya = 1, yb = 1) => { const d = Math.hypot(bx - ax, by - ay); return castRay(ax, ay, (bx - ax) / d, (by - ay) / d, ya, (yb - ya) / d).dist > d - .01; };

// --- 플레이어 수직 이동 / 충돌 ---
const camY = () => P.z + P.eye;
const leanOff = () => P.lean * .4;
function origin2D() { return [P.x - Math.sin(P.a) * leanOff(), P.y + Math.cos(P.a) * leanOff()]; }
const blockedP = (x, y, z) => cellH(Math.floor(x), Math.floor(y)) > z + STEP;
function tryMoveP(dx, dy, r) {
  const z = P.z;
  if (!blockedP(P.x + dx + Math.sign(dx) * r, P.y - r, z) && !blockedP(P.x + dx + Math.sign(dx) * r, P.y + r, z)) P.x += dx;
  if (!blockedP(P.x - r, P.y + dy + Math.sign(dy) * r, z) && !blockedP(P.x + r, P.y + dy + Math.sign(dy) * r, z)) P.y += dy;
}
function groundAt(x, y, z) {
  let g = 0;
  for (const [ox, oy] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) { const h = cellH(Math.floor(x + ox), Math.floor(y + oy)); if (h <= z + STEP + .01 && h > g) g = h; }
  return g;
}
function mantleTarget() { // 앞쪽의 오를 수 있는 지형 (손이 닿는 높이)
  const dx = Math.cos(P.a), dy = Math.sin(P.a);
  for (const reach of [.5, .8]) {
    const cx = Math.floor(P.x + dx * reach), cy = Math.floor(P.y + dy * reach), h = cellH(cx, cy);
    if (h > P.z + STEP && h <= P.z + REACH && h <= WALL_H - EYE - .1) return { x: cx + .5, y: cy + .5, z: h };
  }
  return null;
}
function tryMantle() {
  if (P.mant) return false;
  const t = mantleTarget(); if (!t) return false;
  P.mant = { t: 0, dur: .55, x0: P.x, y0: P.y, z0: P.z, x1: t.x, y1: t.y, z1: t.z }; P.prone = false; P.stance = 0; P.vz = 0; return true;
}

// ===================================================================== 사운드 (WebAudio 합성)
let ac = null;
function beep(freq, dur, type = 'square', vol = .08, slide = 0, noise = false) {
  if (!ac) return; const t = ac.currentTime, g = ac.createGain();
  if (noise) { const b = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ac.createBufferSource(); s.buffer = b; g.gain.value = vol; s.connect(g); g.connect(ac.destination); s.start(t); return; }
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  shot: gun => ({ pistol: () => { beep(0, .1, '', .1, 0, true); beep(220, .08, 'sawtooth', .05, -150); }, rifle: () => { beep(0, .12, '', .12, 0, true); beep(180, .08, 'sawtooth', .06, -120); },
    smg: () => { beep(0, .07, '', .09, 0, true); beep(260, .05, 'square', .04, -150); }, shotgun: () => { beep(0, .35, '', .2, 0, true); beep(90, .25, 'sawtooth', .12, -60); },
    sniper: () => { beep(0, .4, '', .18, 0, true); beep(140, .35, 'sawtooth', .1, -100); beep(900, .12, 'square', .04, -700); } })[gun](),
  hit: () => beep(520, .06, 'square', .06, -200), head: () => { beep(900, .08, 'square', .08, -300); beep(1300, .05, 'sine', .05); }, kill: () => beep(300, .25, 'sawtooth', .08, -250), hurt: () => beep(120, .2, 'sawtooth', .12, -60),
  reload: () => { beep(400, .05); setTimeout(() => beep(600, .05), 500); }, pick: () => beep(600, .1, 'sine', .08, 300), empty: () => beep(150, .05),
  enemyShot: () => beep(0, .08, '', .05, 0, true), jump: () => beep(260, .12, 'sine', .06, 200), land: () => beep(90, .12, 'sine', .1, -40), swap: () => beep(300, .04, 'square', .04), clear: () => { beep(500, .15, 'sine', .1, 300); setTimeout(() => beep(750, .25, 'sine', .1, 300), 150); },
};

// ===================================================================== 상태
let mode = 'menu', locked = false, hadLock = false;
let stageIdx = 0, menuSel = 0, st = STAGES[0], waveIdx = 0;
let P, enemies = [], pickups = [], wave = 0, score = 0, kills = 0, best = +localStorage.getItem('fps3d_best') || 0, waveMsg = '', waveTimer = 0, stageMsg = 0;
let weapons, cur = 1, reloadT = 0, fireCd = 0, swapT = 0, flash = 0, hurtFlash = 0, hitMarker = 0, headMarker = 0, bob = 0, kick = 0, shake = 0, recoil = 0;
let scoped = false, fovCur = FOV, trigger = false, jumpReq = false, snapshot = null, stageStartScore = 0, hurtDirs = [], tNow = 0, menuT = 0;
const keys = {}; let mouseDown = false;
const W = () => weapons[cur];
const freshWeapons = () => WEAPONS.map(w => ({ ...w, ammo: w.mag, res: w.reserve }));

// ===================================================================== 스테이지 구성
function disposeGroup(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
function clearDynamic() { for (const c of [...dyn.children]) { dyn.remove(c); disposeGroup(c); } }
function showStage(i) {
  stageIdx = i; st = STAGES[i]; buildMap(st);
  if (stageGroup) { scene.remove(stageGroup); disposeGroup(stageGroup); }
  stageGroup = buildStage(st, map); scene.add(stageGroup);
  const th = st.theme;
  scene.background = new THREE.Color(th.bg); scene.fog = new THREE.Fog(th.bg, th.fog[0], th.fog[1]);
  amb.color.set(th.amb[0]); amb.intensity = th.amb[1] * 2.2;
  hemi.color.set(th.hemi[0]); hemi.groundColor.set(th.hemi[1]); hemi.intensity = th.hemi[2] * 2.4;
  sun.visible = !!th.sun; if (th.sun) { sun.color.set(th.sun[0]); sun.intensity = th.sun[1] * 2.5; sun.position.set(N / 2 - 8, 14, N / 2 - 4); sun.target.position.set(N / 2, 0, N / 2); }
  head.color.set(th.head[0]); head.userData.base = th.head[1] * 9; head.intensity = head.userData.base; head.distance = th.head[2];
  clearDynamic(); enemies = []; pickups = [];
  P = { x: st.start[0], y: st.start[1], a: st.start[2], pitch: 0, hp: PLAYER_HP, z: 0, vz: 0, grounded: true, stance: 0, prone: false, eye: EYE, lean: 0, mant: null };
  for (const [x, y, k] of st.items) addPickup(x + .5, y + .5, k);
}
function addPickup(x, y, k) { const m = buildPickup(k); m.position.set(x, .35, y); dyn.add(m); pickups.push({ x, y, k, m }); }
function reset(stage = 0) { score = 0; kills = 0; weapons = freshWeapons(); cur = 1; loadStage(stage, true); }
function loadStage(i, fresh) {
  showStage(i);
  wave = 0; waveIdx = 0; waveMsg = ''; waveTimer = 0; stageMsg = 3;
  reloadT = 0; fireCd = 0; swapT = 0; flash = 0; hurtFlash = 0; hitMarker = 0; bob = 0; kick = 0; recoil = 0; scoped = false; fovCur = FOV; trigger = false; hurtDirs = [];
  if (!fresh) for (const w of weapons) { w.ammo = w.mag; if (w.reserveMax) w.res = Math.min(w.reserveMax, w.res + Math.round(w.reserveMax * .25)); }
  snapshot = JSON.parse(JSON.stringify(weapons)); stageStartScore = score;
  nextWave();
}
function retryStage() { weapons = JSON.parse(JSON.stringify(snapshot)); score = stageStartScore; loadStage(stageIdx, true); weapons = JSON.parse(JSON.stringify(snapshot)); }
function spawnEnemy(type, x, y) {
  const T = ENEMY[type], m = buildEnemy(type); dyn.add(m.root);
  const e = { type, x, y, hp: T.hp, max: T.hp, alert: type === 'rusher', cd: 1 + Math.random(), hurt: 0, fire: 0, dying: 0, dead: false, sx: Math.random() < .5 ? 1 : -1, m, yaw: Math.random() * 6.28, walk: Math.random() * 6, moving: false };
  enemies.push(e); return e;
}
function nextWave() {
  const def = st.waves[waveIdx++]; wave = waveIdx;
  for (const type in def) for (let i = 0; i < def[type]; i++) {
    for (let t = 0; t < 200; t++) {
      const x = 1.5 + Math.random() * (N - 3), y = 1.5 + Math.random() * (N - 3);
      if (wall(x, y) || wall(x + .6, y) || wall(x, y + .6) || wall(x - .6, y) || wall(x, y - .6) || Math.hypot(x - P.x, y - P.y) < 9) continue;
      spawnEnemy(type, x, y); break;
    }
  }
  waveMsg = (def.boss ? '⚠ 보스 등장! ' : '') + '웨이브 ' + wave + ' / ' + st.waves.length; waveTimer = 2.5;
}

// ===================================================================== 입력
function switchTo(i) {
  if (i === cur || i < 0 || i >= weapons.length || mode !== 'play') return;
  cur = i; reloadT = 0; swapT = .25; scoped = false; sfx.swap();
}
function menuPick(i) { if (i !== menuSel) { menuSel = i; showStage(i); } }
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (mode === 'menu') {
    if (e.code === 'ArrowRight' || e.code === 'ArrowDown') menuPick((menuSel + 1) % STAGES.length);
    if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') menuPick((menuSel + STAGES.length - 1) % STAGES.length);
    const d = parseInt(e.key); if (d >= 1 && d <= STAGES.length) menuPick(d - 1);
  }
  if (mode === 'play' && !e.repeat) { if (e.code === 'Space') jumpReq = true; if (e.code === 'KeyZ') P.prone = !P.prone; }
  if (mode === 'play') { if (e.code === 'KeyR') startReload(); const d = parseInt(e.key); if (d >= 1 && d <= weapons.length) switchTo(d - 1); }
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
hud.addEventListener('contextmenu', e => e.preventDefault());
hud.addEventListener('mousedown', e => {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {} }
  if (ac && ac.state === 'suspended') ac.resume();
  if (e.button === 2) { if (mode === 'play' && W().scope) scoped = true; return; }
  if (e.button !== 0) return;
  if (mode === 'menu') { reset(menuSel); mode = 'play'; }
  else if (mode === 'dead') { retryStage(); mode = 'play'; }
  else if (mode === 'clear') { loadStage(stageIdx + 1, false); mode = 'play'; }
  else if (mode === 'victory') { mode = 'menu'; showStage(0); menuSel = 0; return; }
  else if (mode === 'paused') mode = 'play';
  try { const p = hud.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (_) {}
  mouseDown = true; trigger = true;
});
addEventListener('mouseup', e => { if (e.button === 2) scoped = false; else mouseDown = false; });
addEventListener('wheel', e => { if (mode === 'play') switchTo((cur + (e.deltaY > 0 ? 1 : -1) + weapons.length) % weapons.length); });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === hud;
  if (locked) hadLock = true; else if (hadLock && mode === 'play') mode = 'paused';
});
addEventListener('mousemove', e => {
  if (!(locked && mode === 'play')) return;
  const z = Math.tan(fovCur * Math.PI / 360) / Math.tan(FOV * Math.PI / 360);
  P.a += e.movementX * MOUSE_SENS * z; P.pitch = Math.max(-1.3, Math.min(1.3, P.pitch - e.movementY * MOUSE_SENS * z));
});
addEventListener('blur', () => { mouseDown = false; scoped = false; for (const k in keys) keys[k] = false; });

// ===================================================================== 전투
function startReload() {
  const w = W(); if (reloadT > 0 || w.ammo === w.mag || (w.reserveMax && w.res <= 0)) return;
  reloadT = w.reload; scoped = false; sfx.reload();
}
function damageEnemy(e, d, isHead) {
  if (e.dying) return;
  const T = ENEMY[e.type]; if (isHead) d *= HEAD_MULT;
  e.hp -= d; e.hurt = .12; e.alert = true; hitMarker = .15; if (isHead) headMarker = .6;
  burst(new THREE.Vector3(e.x, (isHead ? .78 : .5) * T.height, e.y), isHead ? '#ffd54f' : '#ff5a4a', isHead ? 7 : 4, 3);
  if (e.hp <= 0) {
    e.dying = e.type === 'boss' ? 1.1 : .7; e.dyingMax = e.dying; kills++; score += T.score + (isHead ? 25 : 0); sfx.kill();
    const r = Math.random(); if (e.type !== 'boss' && r < .4) addPickup(e.x, e.y, r < .2 ? 'h' : 'a');
  } else isHead ? sfx.head() : sfx.hit();
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function muzzleOrigin(a, p) {
  const fx = Math.cos(a) * Math.cos(p), fy = Math.sin(p), fz = Math.sin(a) * Math.cos(p), rx = -Math.sin(a), rz = Math.cos(a);
  const [ox, oy] = origin2D();
  return V(ox + fx * .7 + rx * .18, camY() + fy * .7 - .13, oy + fz * .7 + rz * .18);
}
function shoot() {
  const w = W();
  if (fireCd > 0 || reloadT > 0 || swapT > 0) return;
  if (w.ammo <= 0) { sfx.empty(); fireCd = .25; startReload(); return; }
  w.ammo--; fireCd = w.cd; flash = .06; kick = w.pellets > 1 || w.scope ? 2 : 1; sfx.shot(w.gun);
  const pp = P.pitch + recoil, origin = muzzleOrigin(P.a, pp), spread = w.scope && scoped ? 0 : w.spread, [ox, oy] = origin2D(), y0 = camY();
  for (let n = 0; n < w.pellets; n++) {
    const a = P.a + (Math.random() - .5) * spread * 2, ap = pp + (Math.random() - .5) * spread * 2;
    const dx = Math.cos(a), dz = Math.sin(a), tanP = Math.tan(ap), hit0 = castRay(ox, oy, dx, dz, y0, tanP);
    let endH = hit0.dist, surf = hit0.kind === 'none' ? 'sky' : 'wall';
    if (tanP < -1e-4) { const tf = y0 / -tanP; if (tf < endH) { endH = tf; surf = 'floor'; } }
    if (tanP > 1e-4 && st.theme.ceil) { const tc = (WALL_H - y0) / tanP; if (tc < endH) { endH = tc; surf = 'ceil'; } }
    const cand = [];
    for (const e of enemies) {
      if (e.dying) continue;
      const T = ENEMY[e.type], rx = e.x - ox, rz = e.y - oy, t = rx * dx + rz * dz, perp = Math.abs(rx * dz - rz * dx);
      if (t > 0 && t < endH && perp < .34 * T.size) { const y = y0 + t * tanP; if (y > 0 && y < T.height) cand.push({ e, t, y, head: y > T.height * HEAD_FROM }); }
    }
    cand.sort((p, q) => p.t - q.t);
    const hits = cand.slice(0, w.pierce || 1);
    hits.forEach((c, i) => {
      let d = w.dmg * Math.pow(.7, i); if (w.falloff) d *= Math.max(.25, Math.min(1, 1 - (c.t - 3) / 9));
      damageEnemy(c.e, d, c.head);
    });
    const tEnd = hits.length ? hits[hits.length - 1].t : endH;
    const end = V(ox + dx * tEnd, y0 + tEnd * tanP, oy + dz * tEnd);
    if (n < 4 || w.pellets === 1) tracer(origin, end, w.scope ? '#fff3b0' : '#ffe9a0');
    if (!hits.length && surf !== 'sky') burst(end, surf === 'wall' ? '#d8d2c0' : '#8a8a8a', 3, 2, .3);
  }
  P.pitch = Math.min(1.3, P.pitch); recoil += w.recoil; P.a += (Math.random() - .5) * w.recoil * .6;
  if (w.ammo === 0) startReload();
}
function tryMove(o, dx, dy, r) {
  if (!wall(o.x + dx + Math.sign(dx) * r, o.y - r) && !wall(o.x + dx + Math.sign(dx) * r, o.y + r)) o.x += dx;
  if (!wall(o.x - r, o.y + dy + Math.sign(dy) * r) && !wall(o.x + r, o.y + dy + Math.sign(dy) * r)) o.y += dy;
}
function hurtPlayer(d, sx, sy) {
  P.hp -= d; hurtFlash = .25; shake = .25; sfx.hurt();
  hurtDirs.push({ ang: Math.atan2(sy - P.y, sx - P.x) - P.a, t: 1 });
}

function update(dt) {
  tNow += dt;
  for (const t of tracers) if (t.m.visible) { t.t -= dt; t.m.material.opacity = Math.max(0, t.t / t.life); if (t.t <= 0) t.m.visible = false; }
  for (const q of parts) if (q.m.visible) { q.t -= dt; q.v.y -= 9 * dt; q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += dt * 8; if (q.t <= 0 || q.m.position.y < 0) q.m.visible = false; }
  for (const p of pickups) { p.m.rotation.y += dt * 1.8; p.m.position.y = .38 + Math.sin(tNow * 2.5 + p.x) * .06; }
  if (mode === 'menu') { menuT += dt; P.a += dt * .25; }
  if (mode !== 'play') return;
  const w = W();
  fovCur += ((scoped ? SCOPE_FOV : FOV) - fovCur) * Math.min(1, dt * 12);
  const zoom = fovCur / FOV;
  if (keys.ArrowLeft) P.a -= TURN * dt * zoom; if (keys.ArrowRight) P.a += TURN * dt * zoom;
  const ca = Math.cos(P.a), sa = Math.sin(P.a);
  if (P.mant) { // 벽 오르는 중: 먼저 위로 올라간 뒤 앞으로 이동
    const m = P.mant; m.t += dt; const k = Math.min(1, m.t / m.dur), ez = k => k * k * (3 - 2 * k);
    P.z = m.z0 + (m.z1 - m.z0) * ez(Math.min(1, k * 1.5)); const kh = ez(Math.max(0, (k - .35) / .65));
    P.x = m.x0 + (m.x1 - m.x0) * kh; P.y = m.y0 + (m.y1 - m.y0) * kh;
    if (k >= 1) { P.mant = null; P.z = m.z1; P.vz = 0; P.grounded = true; }
  } else {
    // 점프 / 일어서기 / 오르기
    if (jumpReq) {
      jumpReq = false;
      if (P.stance > 0) { P.prone = false; P.stance = 0; }
      else if (!tryMantle() && P.grounded) { P.vz = JUMP_V; P.grounded = false; sfx.jump(); }
    }
    if (!P.mant && !P.grounded && keys.Space && P.vz < 3.2) tryMantle();
  }
  // 자세: C 누르는 동안 앉기, Z 토글 엎드리기 (공중에서는 서기)
  P.stance = P.mant || !P.grounded ? 0 : keys.KeyC ? 1 : P.prone ? 2 : 0;
  P.eye += (STANCE_EYE[P.stance] - P.eye) * Math.min(1, dt * 10);
  // 기울여 보기 (Q/E): 벽에 막히면 기울지 않음
  let leanT = (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0);
  if (leanT) { const px = -Math.sin(P.a) * leanT * .6, py = Math.cos(P.a) * leanT * .6; if (cellH(Math.floor(P.x + px), Math.floor(P.y + py)) > camY() - .15) leanT = 0; }
  P.lean += (leanT - P.lean) * Math.min(1, dt * 9);
  if (!P.mant) {
    const sp = (scoped ? MOVE * .4 : (keys.ShiftLeft || keys.ShiftRight) && P.stance === 0 ? SPRINT : MOVE) * STANCE_SPEED[P.stance];
    let fx = 0, fy = 0;
    if (keys.KeyW) fy += 1; if (keys.KeyS) fy -= 1; if (keys.KeyD) fx += 1; if (keys.KeyA) fx -= 1;
    if (keys.ArrowUp) fy += 1; if (keys.ArrowDown) fy -= 1;
    const l = Math.hypot(fx, fy) || 1;
    tryMoveP((ca * fy - sa * fx) / l * sp * dt, (sa * fy + ca * fx) / l * sp * dt, .22);
    if ((fx || fy) && P.grounded) bob += dt * sp * 2.4;
    // 중력
    P.vz -= GRAVITY * dt; P.z += P.vz * dt;
    if (st.theme.ceil && P.z + P.eye > WALL_H - .12) { P.z = WALL_H - .12 - P.eye; if (P.vz > 0) P.vz = 0; }
    const gh = groundAt(P.x, P.y, P.z);
    if (P.z <= gh) { if (!P.grounded && P.vz < -4) sfx.land(); P.z = gh; P.vz = 0; P.grounded = true; } else if (P.z > gh + .02) P.grounded = false;
  }
  fireCd -= dt; swapT -= dt; flash -= dt; hitMarker -= dt; headMarker -= dt; hurtFlash -= dt; shake = Math.max(0, shake - dt); kick = Math.max(0, kick - dt * 8); recoil = Math.max(0, recoil - dt * (.05 + recoil * 6));
  hurtDirs.forEach(h => h.t -= dt); hurtDirs = hurtDirs.filter(h => h.t > 0);
  if (reloadT > 0) { reloadT -= dt; if (reloadT <= 0) { const need = w.mag - w.ammo, take = w.reserveMax ? Math.min(need, w.res) : need; w.ammo += take; if (w.reserveMax) w.res -= take; } }
  if (!P.mant && (w.auto ? mouseDown : trigger)) shoot();
  trigger = false;
  // 적 AI
  const eyeP = V(P.x, camY() - .15, P.y), expose = STANCE_EXPOSE[P.stance];
  for (const e of enemies) {
    const T = ENEMY[e.type]; e.hurt -= dt; e.fire -= dt; e.moving = false;
    if (e.dying) { e.dying -= dt; if (e.dying <= 0) e.dead = true; continue; }
    const d = Math.hypot(P.x - e.x, P.y - e.y), see = d < 14 && los(e.x, e.y, P.x, P.y, 1.25 * T.size, camY() - .15);
    if (see) e.alert = true;
    if (!e.alert) continue;
    const ang = Math.atan2(P.y - e.y, P.x - e.x), keep = T.melee ? .9 : e.type === 'boss' ? 5 : 3.5;
    if (d > keep) { tryMove(e, Math.cos(ang) * T.speed * dt, Math.sin(ang) * T.speed * dt, .27 * T.size); e.moving = true; }
    else if (see && !T.melee) { tryMove(e, -Math.sin(ang) * e.sx * T.speed * .6 * dt, Math.cos(ang) * e.sx * T.speed * .6 * dt, .27 * T.size); e.moving = true; }
    for (const o of enemies) if (o !== e && !o.dying) { const dd = Math.hypot(o.x - e.x, o.y - e.y); if (dd < .7 && dd > 0) tryMove(e, (e.x - o.x) / dd * .03, (e.y - o.y) / dd * .03, .2); }
    e.cd -= dt;
    if (e.cd <= 0 && T.melee && d < T.range && P.z < 1.0) { e.cd = T.cd[0] + Math.random() * (T.cd[1] - T.cd[0]); e.fire = .2; hurtPlayer(T.dmg, e.x, e.y); }
    else if (e.cd <= 0 && !T.melee && see && d < T.range) {
      e.cd = T.cd[0] + Math.random() * (T.cd[1] - T.cd[0]); e.fire = .15; sfx.enemyShot();
      const o = V(e.x + Math.cos(ang) * .8 * T.size, 1.25 * T.size, e.y + Math.sin(ang) * .8 * T.size); let dmg = 0;
      for (let b = 0; b < (T.burst || 1); b++) {
        const hit = Math.random() < Math.max(.12, .75 - d * .045) * expose; if (hit) dmg += T.dmg;
        tracer(o, hit ? eyeP.clone().add(V((Math.random() - .5) * .3, 0, (Math.random() - .5) * .3)) : eyeP.clone().add(V((Math.random() - .5) * 2.2, (Math.random() - .5) * 1.2, (Math.random() - .5) * 2.2)), '#ff7a3c', .12);
      }
      if (dmg) hurtPlayer(dmg, e.x, e.y);
    }
  }
  for (const e of enemies) if (e.dead) { dyn.remove(e.m.root); disposeGroup(e.m.root); }
  enemies = enemies.filter(e => !e.dead);
  // 아이템
  for (const p of pickups) {
    if (Math.hypot(p.x - P.x, p.y - P.y) > .7) continue;
    if (p.k === 'h' && P.hp < PLAYER_HP) { P.hp = Math.min(PLAYER_HP, P.hp + 30); p.used = true; sfx.pick(); }
    else if (p.k === 'a' && weapons.some(x => x.reserveMax && x.res < x.reserveMax)) {
      for (const x of weapons) if (x.reserveMax) x.res = Math.min(x.reserveMax, x.res + Math.ceil(x.reserveMax * .3)); p.used = true; sfx.pick();
    }
  }
  for (const p of pickups) if (p.used) { dyn.remove(p.m); disposeGroup(p.m); }
  pickups = pickups.filter(p => !p.used);
  stageMsg -= dt; waveTimer -= dt;
  if (!enemies.length && waveTimer <= 0) {
    if (waveIdx < st.waves.length) { score += wave * 50; P.hp = Math.min(PLAYER_HP, P.hp + 20); nextWave(); }
    else {
      score += 500 * (stageIdx + 1); sfx.clear(); scoped = false; document.exitPointerLock && document.exitPointerLock();
      if (score > best) { best = score; localStorage.setItem('fps3d_best', best); }
      mode = stageIdx === STAGES.length - 1 ? 'victory' : 'clear';
    }
  }
  if (P.hp <= 0) {
    P.hp = 0; mode = 'dead'; scoped = false; document.exitPointerLock && document.exitPointerLock();
    if (score > best) { best = score; localStorage.setItem('fps3d_best', best); }
  }
}

// ===================================================================== 렌더링 (3D)
const tmpDir = new THREE.Vector3();
function animateEnemy(e, dt) {
  const m = e.m, T = ENEMY[e.type];
  const target = e.alert ? Math.atan2(P.x - e.x, P.y - e.y) : e.yaw;
  let dy = target - e.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; e.yaw += dy * Math.min(1, dt * 8);
  m.root.position.set(e.x, 0, e.y); m.root.rotation.y = e.yaw;
  if (e.moving) e.walk += dt * T.speed * 4.2;
  const s = e.moving ? Math.sin(e.walk) : 0;
  m.legL.rotation.x = s * .75; m.legR.rotation.x = -s * .75;
  const idle = Math.sin(tNow * 2 + e.sx * 3) * .03;
  if (e.type === 'rusher') { m.armL.rotation.x = -1.15 + Math.sin(e.walk * 1.3) * .5 + (e.fire > 0 ? -.6 : 0); m.armR.rotation.x = -1.15 - Math.sin(e.walk * 1.3) * .5 + (e.fire > 0 ? -.6 : 0); }
  else { m.armR.rotation.x = -1.3 + idle - (e.fire > 0 ? .12 : 0); m.armL.rotation.x = -1.1 + idle; m.armL.rotation.z = .25; m.armR.rotation.z = -.05; }
  if (m.head) m.head.rotation.z = idle;
  m.body.position.y = e.moving ? Math.abs(Math.sin(e.walk)) * .05 : 0;
  for (const f of m.flashes) f.visible = e.fire > 0 && !e.dying;
  for (const mt of m.mats) {
    if (!mt.userData.e0) { mt.userData.e0 = mt.emissive.clone(); mt.userData.i0 = mt.emissiveIntensity; }
    if (e.hurt > 0) { mt.emissive.set(0xffffff); mt.emissiveIntensity = .9; } else { mt.emissive.copy(mt.userData.e0); mt.emissiveIntensity = mt.userData.i0; }
  }
  if (e.dying) { const p = 1 - e.dying / e.dyingMax; m.body.rotation.x = -Math.min(1, p * 1.8) * 1.5; m.root.position.y = -Math.max(0, p - .6) * .5; }
}
function updateView(dt) {
  const w = W(), shakeV = shake > 0 ? shake * .06 : 0;
  const pp = P.pitch + recoil, bobY = scoped || mode !== 'play' || !P.grounded ? 0 : Math.sin(bob) * .03 * (P.stance ? .5 : 1);
  const lo = mode === 'play' ? leanOff() : 0;
  camera.position.set(P.x - Math.sin(P.a) * lo + (Math.random() - .5) * shakeV, (mode === 'play' ? camY() : EYE) + bobY + (Math.random() - .5) * shakeV, P.y + Math.cos(P.a) * lo);
  tmpDir.set(Math.cos(P.a) * Math.cos(pp), Math.sin(pp), Math.sin(P.a) * Math.cos(pp)); camera.lookAt(camera.position.clone().add(tmpDir));
  if (mode === 'play') camera.rotateZ(-P.lean * .2);
  if (Math.abs(camera.fov - fovCur) > .01) { camera.fov = fovCur; camera.updateProjectionMatrix(); }
  head.position.copy(camera.position); head.intensity = head.userData.base * (flash > 0 ? 1.8 : 1);
  // 총 뷰모델
  const scopedView = scoped && fovCur < FOV * .7;
  viewScene.visible = mode !== 'menu' && !scopedView;
  gunModels.forEach((g, i) => { g.visible = i === cur; });
  const g = gunModels[cur];
  if (g && weapons) {
    const rl = reloadT > 0 ? Math.sin(Math.min(1, (w.reload - reloadT) / w.reload) * Math.PI) : 0, sw = swapT > 0 ? swapT / .25 : 0;
    g.scale.setScalar(.72); const dip = P.mant ? Math.sin(Math.PI * Math.min(1, P.mant.t / P.mant.dur)) : 0;
    g.position.set(.17 + Math.cos(bob * .5) * .01, -.17 - Math.abs(Math.sin(bob)) * .01 - rl * .2 - sw * .28 - dip * .25, -.4 + kick * .04);
    g.rotation.set(kick * .07 + rl * .6, 0, rl * .3); g.userData.flash.visible = flash > 0;
  }
}
function render() {
  for (const e of enemies) animateEnemy(e, 1 / 60);
  updateView();
  renderer.clear(); renderer.render(scene, camera);
  renderer.clearDepth(); renderer.render(viewScene, viewCam);
  drawHud();
}

// ===================================================================== HUD (2D 오버레이)
function drawScope() {
  const cx = RW / 2, cy = RH / 2, r = RH * .43;
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.rect(0, 0, RW, RH); ctx.arc(cx, cy, r, 0, Math.PI * 2, true); ctx.fill('evenodd');
  ctx.strokeStyle = '#000e'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
  ctx.fillStyle = '#000'; for (let i = 1; i <= 4; i++) { ctx.fillRect(cx - 2, cy + i * 18, 4, 2); ctx.fillRect(cx + i * 18, cy - 2, 2, 4); ctx.fillRect(cx - i * 18, cy - 2, 2, 4); }
  if (flash > 0) { ctx.fillStyle = 'rgba(255,230,150,.3)'; ctx.fillRect(0, 0, RW, RH); }
}
function drawHud() {
  ctx.setTransform(hs, 0, 0, hs, 0, 0); ctx.clearRect(0, 0, RW, RH);
  if (mode === 'menu') { overlay(); return; }
  const w = W(), sc = scoped && fovCur < FOV * .7;
  if (sc) drawScope();
  // 피격 방향
  for (const h of hurtDirs) {
    const a = h.ang - Math.PI / 2; ctx.strokeStyle = 'rgba(255,40,40,' + Math.min(.9, h.t) + ')'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(RW / 2, RH / 2, 120, a - .3, a + .3); ctx.stroke();
  }
  // 크로스헤어
  if (!sc) {
    ctx.strokeStyle = headMarker > .3 ? '#ffd54f' : hitMarker > 0 ? '#ff4d4d' : '#fff'; ctx.lineWidth = 2; ctx.beginPath();
    const g = w.gun === 'shotgun' ? 12 : 3;
    if (hitMarker > 0) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.moveTo(RW / 2 + a * 4, RH / 2 + b * 4); ctx.lineTo(RW / 2 + a * 10, RH / 2 + b * 10); }
    else { ctx.moveTo(RW / 2 - g - 5, RH / 2); ctx.lineTo(RW / 2 - g, RH / 2); ctx.moveTo(RW / 2 + g, RH / 2); ctx.lineTo(RW / 2 + g + 5, RH / 2); ctx.moveTo(RW / 2, RH / 2 - g - 5); ctx.lineTo(RW / 2, RH / 2 - g); ctx.moveTo(RW / 2, RH / 2 + g); ctx.lineTo(RW / 2, RH / 2 + g + 5); }
    ctx.stroke();
  } else if (hitMarker > 0) { ctx.fillStyle = '#ff4d4d'; ctx.fillRect(RW / 2 - 3, RH / 2 - 3, 6, 6); }
  if (headMarker > 0) { ctx.globalAlpha = Math.min(1, headMarker * 2); ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('HEADSHOT!', RW / 2, RH / 2 + 38); ctx.globalAlpha = 1; }
  // 자세 / 오르기 안내
  if (!P.mant && mantleTarget()) { ctx.textAlign = 'center'; ctx.font = 'bold 14px sans-serif'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000a'; ctx.lineWidth = 3; ctx.strokeText('SPACE: 오르기', RW / 2, RH / 2 + 62); ctx.fillText('SPACE: 오르기', RW / 2, RH / 2 + 62); }
  ctx.textAlign = 'left'; ctx.font = '12px sans-serif'; ctx.fillStyle = '#cfe8ff';
  ctx.fillText(['서기', '앉기', '엎드리기'][P.stance] + (P.z > .05 ? '  · 높이 ' + P.z.toFixed(1) + 'm' : '') + (Math.abs(P.lean) > .3 ? '  · ' + (P.lean > 0 ? '→' : '←') + ' 기울임' : ''), 12, RH - 40);
  // 체력 / 탄약
  ctx.fillStyle = '#0008'; ctx.fillRect(10, RH - 34, 140, 24);
  ctx.fillStyle = P.hp > 30 ? '#2ecc71' : '#e74c3c'; ctx.fillRect(14, RH - 30, 132 * P.hp / PLAYER_HP, 16);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('HP ' + Math.ceil(P.hp), 18, RH - 17);
  ctx.textAlign = 'right'; ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = reloadT > 0 ? '#f39c12' : '#fff';
  ctx.fillText(reloadT > 0 ? '재장전…' : w.ammo + ' / ' + (w.reserveMax ? w.res : '∞'), RW - 14, RH - 14);
  ctx.font = '11px sans-serif'; ctx.textAlign = 'center';
  weapons.forEach((x, i) => {
    const sx = RW / 2 - weapons.length * 36 + i * 72, on = i === cur;
    ctx.fillStyle = on ? '#000c' : '#0006'; ctx.fillRect(sx, RH - 34, 68, 28);
    if (on) { ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2; ctx.strokeRect(sx, RH - 34, 68, 28); }
    ctx.fillStyle = on ? '#fff' : '#bbb'; ctx.fillText((i + 1) + ' ' + x.name, sx + 34, RH - 22);
    ctx.fillStyle = x.reserveMax && x.res + x.ammo === 0 ? '#e74c3c' : '#8fa'; ctx.fillText(x.ammo + '/' + (x.reserveMax ? x.res : '∞'), sx + 34, RH - 11);
  });
  ctx.font = 'bold 14px sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'left';
  ctx.fillText('STAGE ' + (stageIdx + 1) + '  ' + st.name, 12, 20);
  ctx.font = '13px sans-serif'; ctx.fillText('웨이브 ' + wave + '/' + st.waves.length + '   점수 ' + score + '   처치 ' + kills, 12, 38);
  if (waveTimer > 0 && mode === 'play') {
    ctx.globalAlpha = Math.min(1, waveTimer); ctx.textAlign = 'center'; ctx.fillStyle = '#ffd54f'; ctx.font = 'bold 32px sans-serif'; ctx.fillText(waveMsg, RW / 2, 130);
    if (stageMsg > 0) { ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('STAGE ' + (stageIdx + 1) + ' · ' + st.name, RW / 2, 100); }
    ctx.globalAlpha = 1;
  }
  const boss = enemies.find(e => e.type === 'boss' && !e.dying);
  if (boss) { ctx.fillStyle = '#000a'; ctx.fillRect(RW / 2 - 150, 50, 300, 14); ctx.fillStyle = '#a569bd'; ctx.fillRect(RW / 2 - 148, 52, 296 * boss.hp / boss.max, 10); ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('BOSS', RW / 2, 61); }
  // 미니맵
  const ms = 4, mx0 = RW - N * ms - 8, my0 = 8;
  ctx.fillStyle = '#000a'; ctx.fillRect(mx0 - 2, my0 - 2, N * ms + 4, N * ms + 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (map[j][i]) { const h = CELL_H[map[j][i]]; ctx.fillStyle = h >= WALL_H ? '#7f8c8d' : h > 1.5 ? '#c9a227' : '#b08d57'; ctx.fillRect(mx0 + i * ms, my0 + j * ms, ms, ms); }
  for (const e of enemies) if (!e.dying) { ctx.fillStyle = ENEMY[e.type].minimap; const s = e.type === 'boss' ? 5 : 3; ctx.fillRect(mx0 + e.x * ms - s / 2, my0 + e.y * ms - s / 2, s, s); }
  for (const p of pickups) { ctx.fillStyle = p.k === 'h' ? '#2ecc71' : '#f1c40f'; ctx.fillRect(mx0 + p.x * ms - 1, my0 + p.y * ms - 1, 3, 3); }
  ctx.fillStyle = '#4fc3f7'; ctx.beginPath(); ctx.arc(mx0 + P.x * ms, my0 + P.y * ms, 2.5, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx0 + P.x * ms, my0 + P.y * ms); ctx.lineTo(mx0 + (P.x + Math.cos(P.a) * 2) * ms, my0 + (P.y + Math.sin(P.a) * 2) * ms); ctx.stroke();
  if (hurtFlash > 0) { ctx.fillStyle = 'rgba(200,0,0,' + Math.min(.4, hurtFlash * 1.6).toFixed(2) + ')'; ctx.fillRect(0, 0, RW, RH); }
  if (mode !== 'play') overlay();
}
function overlay() {
  const dark = mode === 'menu' ? '#0007' : '#000b';
  ctx.fillStyle = dark; ctx.fillRect(0, 0, RW, RH); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  const lines = (arr, y0, gap = 24) => arr.forEach((l, i) => ctx.fillText(l, RW / 2, y0 + i * gap));
  if (mode === 'menu') {
    ctx.font = 'bold 40px sans-serif'; ctx.fillText('FPS 로우폴리', RW / 2, 56);
    ctx.font = '13px sans-serif'; ctx.fillStyle = '#ddd';
    lines(['WASD 이동 · Shift 달리기 · 마우스 조준 · 좌클릭 사격 · R 재장전 · 1~5/휠 무기 교체 · 우클릭 스코프', 'SPACE 점프/벽 오르기 · C(누르기) 앉기 · Z 엎드리기 · Q/E 기울여 보기 · 낮은 엄폐물 뒤에선 몸을 숨길 수 있습니다'], 84, 18);
    STAGES.forEach((s, i) => {
      const y = 140 + i * 36, on = i === menuSel;
      ctx.fillStyle = on ? '#ffd54f44' : '#00000066'; ctx.fillRect(RW / 2 - 190, y - 20, 380, 30);
      if (on) { ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2; ctx.strokeRect(RW / 2 - 190, y - 20, 380, 30); }
      ctx.fillStyle = on ? '#fff' : '#bbb'; ctx.font = (on ? 'bold ' : '') + '17px sans-serif'; ctx.fillText((i + 1) + '. ' + s.name + '  (웨이브 ' + s.waves.length + ')', RW / 2, y);
    });
    ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('클릭해서 선택한 스테이지 시작', RW / 2, 345);
    ctx.font = '13px sans-serif'; ctx.fillStyle = '#ccc'; ctx.fillText('↑↓ / 숫자키로 스테이지 선택 · 최고 점수 ' + best, RW / 2, 372);
  } else if (mode === 'paused') {
    ctx.font = 'bold 34px sans-serif'; ctx.fillText('일시정지', RW / 2, 180); ctx.font = '20px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('클릭해서 계속', RW / 2, 225);
  } else if (mode === 'clear') {
    ctx.font = 'bold 40px sans-serif'; ctx.fillStyle = '#2ecc71'; ctx.fillText('STAGE ' + (stageIdx + 1) + ' 클리어!', RW / 2, 120);
    ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('점수 ' + score + ' · 처치 ' + kills, RW / 2, 175);
    ctx.font = '15px sans-serif'; ctx.fillStyle = '#ccc'; lines(['다음: STAGE ' + (stageIdx + 2) + ' · ' + STAGES[stageIdx + 1].name, '체력 전부 회복, 예비 탄약 일부 보급'], 215, 24);
    ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('클릭해서 다음 스테이지', RW / 2, 310);
  } else if (mode === 'victory') {
    ctx.font = 'bold 44px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('모든 스테이지 클리어!', RW / 2, 130);
    ctx.font = 'bold 24px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('최종 점수 ' + score + ' · 처치 ' + kills, RW / 2, 195);
    ctx.font = '18px sans-serif'; ctx.fillStyle = score >= best ? '#2ecc71' : '#aaa'; ctx.fillText(score >= best ? '최고 기록!' : '최고 점수 ' + best, RW / 2, 235);
    ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('클릭해서 메뉴로', RW / 2, 300);
  } else {
    ctx.font = 'bold 46px sans-serif'; ctx.fillStyle = '#e74c3c'; ctx.fillText('사망', RW / 2, 120);
    ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('STAGE ' + (stageIdx + 1) + ' · 웨이브 ' + wave + ' · 점수 ' + score, RW / 2, 185);
    ctx.font = '16px sans-serif'; ctx.fillStyle = '#aaa'; ctx.fillText('최고 점수 ' + best + '  (스테이지 시작 상태로 다시 도전합니다)', RW / 2, 220);
    ctx.font = 'bold 22px sans-serif'; ctx.fillStyle = '#ffd54f'; ctx.fillText('클릭해서 이 스테이지 재도전', RW / 2, 290);
  }
}

// ===================================================================== 시작
let last = performance.now();
function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; update(dt); render(); requestAnimationFrame(loop); }
weapons = freshWeapons(); showStage(0); resize(); mode = 'menu'; requestAnimationFrame(loop);
window.__g = {
  get s() { return { mode, P, enemies, pickups, wave, score, kills, weapons, cur, stageIdx, hp: P.hp, map, fovCur, recoil }; },
  shoot, switchTo, reset, loadStage, castRay, los, mantleTarget, camY, setScope(v) { scoped = v; }, start(i = 0) { reset(i); mode = 'play'; }, STAGES, WEAPONS, ENEMY, spawnEnemy, retryStage, THREE, renderer, scene,
};

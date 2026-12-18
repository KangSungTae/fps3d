// 로우폴리 3D 모델 생성: 스테이지 / 적 / 총 / 아이템. 전부 기본 도형을 조합해 만들고 flatShading으로 "깎은" 느낌을 냅니다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, WALL_H, CELL_H, ENEMY } from './data.js';

const matCache = new Map();
export function mat(color, opt = {}) {
  const key = color + JSON.stringify(opt);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .9, metalness: .05, ...opt }));
  return matCache.get(key);
}
const glow = (color, k = 1.4) => mat(color, { emissive: color, emissiveIntensity: k, roughness: .5 });

// ---------------------------------------------------------------
// 스테이지 (벽 / 바닥 / 천장 / 장식) — 같은 재질끼리 하나로 합쳐서 그립니다
// ---------------------------------------------------------------
const WALL = {
  1: { main: '#8b3a2f', trim: '#3d1a14' }, 2: { main: '#5b6b7a', trim: '#2c3640' }, 3: { main: '#4f6b4a', trim: '#d4b106' },
  4: { main: '#8a8d8f', trim: '#5d6062' }, 5: { main: '#7a4a26', trim: '#2d1a0c' }, 6: { main: '#1d2a44', trim: '#3d5a9a' },
  7: { main: '#9a6b3a', trim: '#5e3d1d' }, 8: { main: '#9fa2a4', trim: '#e67e22' }, 9: { main: '#5f656d', trim: '#d4b106' },
};

export function buildStage(st, map) {
  const root = new THREE.Group(), th = st.theme;
  const buckets = new Map();
  const add = (m, w, h, d, x, y, z) => { // 상자를 재질별 버킷에 모은다
    if (!buckets.has(m)) buckets.set(m, []);
    buckets.get(m).push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = map[j][i]; if (!t) continue;
    const S = WALL[t], H = CELL_H[t], cx = i + .5, cz = j + .5, main = mat(S.main), trim = mat(S.trim);
    if (t >= 7) { // 낮은 지형: 위쪽 면을 밝게 칠해 "올라갈 수 있다"는 걸 알아보게 한다
      add(main, .98, H, .98, cx, H / 2, cz); add(mat('#c9c3b8'), 1.0, .08, 1.0, cx, H + .01, cz);
      if (t === 7) { for (const y of [.12, H - .12]) add(trim, 1.0, .1, 1.0, cx, y, cz); for (const o of [-.4, .4]) add(trim, .1, H, 1.0, cx + o, H / 2, cz); add(trim, 1.0, H, .08, cx, H / 2, cz + .0); }
      if (t === 8) { for (const y of [H - .3, H - .6]) add(mat(y > H - .4 ? '#e67e22' : '#f4efe6'), 1.0, .18, 1.0, cx, y, cz); add(trim, 1.0, .1, 1.0, cx, .08, cz); }
      if (t === 9) { add(trim, 1.04, .1, 1.04, cx, H - .05, cz); for (let y = .4; y < H - .2; y += .5) add(mat('#4a5058'), 1.01, .06, 1.01, cx, y, cz); add(trim, .08, H, 1.02, cx, H / 2, cz); }
      continue;
    }
    add(main, 1, H, 1, cx, H / 2, cz);
    add(trim, 1.04, .16, 1.04, cx, H - .08, cz); add(trim, 1.03, .3, 1.03, cx, .15, cz);
    if (t === 1) for (const y of [.75, 1.3, 1.85, 2.4, 2.95, 3.5]) add(trim, 1.02, .04, 1.02, cx, y, cz);
    if (t === 2) { add(trim, .05, H, 1.03, cx, H / 2, cz); add(trim, 1.03, .05, 1.03, cx, 1.5, cz); add(trim, 1.03, .05, 1.03, cx, 3, cz); add(trim, 1.03, H, .05, cx, H / 2, cz); }
    if (t === 3) { for (const y of [.7, 1.5, 2.3, 3.1, 3.8]) add(trim, 1.04, .14, 1.04, cx, y, cz); for (const o of [-.3, 0, .3]) add(mat('#3c543a'), .07, H - .3, 1.05, cx + o, H / 2, cz); }
    if (t === 4) { add(mat('#76797b'), 1.02, .5, 1.02, cx, 1.6, cz); add(mat('#76797b'), 1.02, .5, 1.02, cx, 3.2, cz); add(trim, .05, 1.2, 1.03, cx + .2, 2.2, cz); }
    if (t === 5) { for (const y of [1.5, 3]) { add(mat('#c9c1a8'), 1.04, .3, 1.04, cx, y, cz); for (const o of [-.375, -.125, .125, .375]) add(mat('#b03a2e'), .12, .3, 1.05, cx + o, y, cz); } }
    if (t === 6) { add(glow('#4fc3f7'), 1.04, .08, 1.04, cx, 2.3, cz); add(glow('#ff4081'), 1.04, .08, 1.04, cx, .75, cz); add(glow('#4fc3f7'), 1.04, .08, 1.04, cx, 3.4, cz); add(mat('#7e57c2'), .4, .5, 1.04, cx, 1.5, cz); }
  }
  // 천장 등 / 보
  if (th.ceil) for (let j = 2; j < N; j += 4) for (let i = 2; i < N; i += 4) if (!map[j][i]) add(glow(th.lamp, 1.6), .9, .06, .9, i + .5, WALL_H - .03, j + .5);
  for (const [m, geos] of buckets) { const mesh = new THREE.Mesh(mergeGeometries(geos), m); root.add(mesh); geos.forEach(g => g.dispose()); }

  // 바닥: 타일마다 색을 살짝 다르게 (꼭짓점 색)
  const floorGeos = [], cA = new THREE.Color(th.floor[0]), cB = new THREE.Color(th.floor[1]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(i + .5, 0, j + .5);
    const c = ((i + j) % 2 ? cA : cB).clone().multiplyScalar(.9 + Math.random() * .2), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); floorGeos.push(g);
  }
  root.add(new THREE.Mesh(mergeGeometries(floorGeos), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 })));
  if (th.ceil) root.add(new THREE.Mesh(new THREE.PlaneGeometry(N, N).rotateX(Math.PI / 2).translate(N / 2, WALL_H, N / 2), mat(th.ceil, { side: THREE.DoubleSide })));
  else { // 야외: 바닥 바깥쪽도 이어서 깔기
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2).translate(N / 2, -.02, N / 2), mat(th.floor[1])));
  }
  // 도시: 맵 바깥에 둘러선 건물 (분위기용)
  if (th.city) {
    const geos = [], wins = [];
    for (let k = 0; k < 46; k++) {
      const ang = k / 46 * Math.PI * 2 + Math.random() * .1, r = 24 + Math.random() * 18, w = 3 + Math.random() * 4, d = 3 + Math.random() * 4, h = 6 + Math.random() * 16;
      const x = N / 2 + Math.cos(ang) * r, z = N / 2 + Math.sin(ang) * r;
      geos.push(new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z));
      for (let y = 2; y < h - 1; y += 2.4) wins.push(new THREE.BoxGeometry(w + .05, .5, d + .05).translate(x, y, z));
    }
    root.add(new THREE.Mesh(mergeGeometries(geos), mat('#6d7480'))); root.add(new THREE.Mesh(mergeGeometries(wins), mat('#3f4652')));
  }
  // 보스 아레나: 바닥의 발광 링
  if (th.rings) for (const [r, c] of [[3.2, '#ff4fd8'], [6.5, '#4fc3f7'], [10, '#7e57c2']]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, .06, 4, 24).rotateX(Math.PI / 2).translate(N / 2, .03, N / 2), glow(c, 1.8)); root.add(ring);
  }
  return root;
}

// ---------------------------------------------------------------
// 적 모델 (앞방향 +z, 키 1.8m 기준 → 인스턴스에서 size 배율 적용)
// ---------------------------------------------------------------
export function buildEnemy(type) {
  const T = ENEMY[type], mats = [];
  const M = (color, opt) => { const m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: .85, metalness: .1, ...opt }); mats.push(m); return m; };
  const G = (color, k = 1.3) => M(color, { emissive: color, emissiveIntensity: k });
  const box = (w, h, d, m, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const pivot = (x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); body.add(p); return p; };
  const flashes = [], muzzles = [];
  const flashAt = (x, y, z, parent = body) => { const f = new THREE.Mesh(new THREE.ConeGeometry(.12, .4, 5).rotateX(Math.PI / 2).translate(0, 0, .2), new THREE.MeshBasicMaterial({ color: '#ffe066' })); f.position.set(x, y, z); f.visible = false; parent.add(f); flashes.push(f); const m = new THREE.Object3D(); m.position.set(x, y, z); parent.add(m); muzzles.push(m); };
  let legL, legR, armL, armR, head, torso;

  if (type === 'grunt') {
    const armor = M('#b03a2e'), dark = M('#3b3f4a'), helmet = M('#555b66'), gun = M('#222428');
    legL = pivot(-.14, .85, 0); legR = pivot(.14, .85, 0);
    for (const l of [legL, legR]) { box(.24, .85, .28, dark, 0, -.42, 0, l); box(.26, .12, .38, M('#222'), 0, -.82, .05, l); }
    torso = box(.64, .72, .38, armor, 0, 1.22, 0, body); box(.66, .1, .4, M('#7b241c'), 0, .9, 0, body); box(.4, .5, .16, dark, 0, 1.25, -.25, body);
    head = pivot(0, 1.68, 0); head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.23, 0), helmet)); box(.3, .08, .12, G('#ff3b3b'), 0, 0, .18, head);
    armR = pivot(.42, 1.5, 0); box(.16, .6, .16, armor, 0, -.3, 0, armR); armL = pivot(-.42, 1.5, 0); box(.16, .6, .16, armor, 0, -.3, 0, armL);
    box(.1, .14, .75, gun, .3, 1.2, .45, body); flashAt(.3, 1.2, .9);
  } else if (type === 'rusher') {
    const skin = M('#2e8b57'), dark = M('#1f4a33'), head_m = M('#3b4a3f'), claw = M('#e8e8e8');
    legL = pivot(-.12, .85, 0); legR = pivot(.12, .85, 0);
    for (const l of [legL, legR]) box(.17, .85, .2, dark, 0, -.42, 0, l);
    const tp = pivot(0, .9, 0); tp.rotation.x = .35; torso = box(.5, .68, .3, skin, 0, .36, 0, tp);
    for (const y of [.3, .5, .7]) { const s = new THREE.Mesh(new THREE.ConeGeometry(.06, .22, 4), claw); s.position.set(0, y, -.2); s.rotation.x = -Math.PI / 2; tp.add(s); }
    head = new THREE.Group(); head.position.set(0, .8, .12); tp.add(head); head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.2, 0), head_m)); box(.26, .06, .1, G('#ffe600', 1.6), 0, .02, .16, head);
    armR = new THREE.Group(); armR.position.set(.34, .62, .05); tp.add(armR); armL = new THREE.Group(); armL.position.set(-.34, .62, .05); tp.add(armL);
    for (const a of [armR, armL]) { box(.13, .8, .13, skin, 0, -.4, 0, a); for (const o of [-.04, 0, .04]) { const c = new THREE.Mesh(new THREE.ConeGeometry(.025, .22, 4), claw); c.position.set(o, -.9, 0); c.rotation.x = Math.PI; a.add(c); } }
    armR.rotation.x = -1.2; armL.rotation.x = -1.2;
    flashAt(.3, 1.1, .85); flashAt(-.3, 1.1, .85);
  } else if (type === 'heavy') {
    const armor = M('#2c5282'), plate = M('#3a6ea5'), dark = M('#222c3a'), helm = M('#6b7380'), gun = M('#111');
    legL = pivot(-.2, .85, 0); legR = pivot(.2, .85, 0);
    for (const l of [legL, legR]) { box(.32, .85, .36, dark, 0, -.42, 0, l); box(.36, .14, .5, M('#111'), 0, -.8, .06, l); }
    torso = box(.9, .85, .56, armor, 0, 1.25, 0, body); box(.94, .12, .6, M('#1a365d'), 0, .85, 0, body); box(.6, .5, .2, plate, 0, 1.3, .3, body);
    box(.36, .22, .5, plate, -.6, 1.62, 0, body); box(.36, .22, .5, plate, .6, 1.62, 0, body);
    head = pivot(0, 1.82, 0); box(.46, .4, .44, helm, 0, 0, 0, head); box(.36, .08, .1, G('#ffa000', 1.6), 0, .02, .23, head);
    armR = pivot(.62, 1.5, 0); box(.24, .7, .24, armor, 0, -.35, 0, armR); armL = pivot(-.62, 1.5, 0); box(.24, .7, .24, armor, 0, -.35, 0, armL);
    box(.2, .22, .9, gun, .45, 1.2, .55, body); box(.12, .12, .4, M('#333'), .45, 1.2, 1.1, body); flashAt(.45, 1.2, 1.3);
  } else { // boss
    const armor = M('#6c3483'), dark = M('#2a1636'), hornC = M('#d4ac0d'), gun = M('#111'), eye = G('#ffea00', 2);
    legL = pivot(-.24, .85, 0); legR = pivot(.24, .85, 0);
    for (const l of [legL, legR]) { box(.36, .85, .4, dark, 0, -.42, 0, l); box(.4, .16, .55, M('#111'), 0, -.8, .07, l); }
    torso = box(1.0, .9, .6, armor, 0, 1.28, 0, body); box(1.04, .14, .64, M('#4a235a'), 0, .86, 0, body);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(.17, 0), G('#ff5cf0', 2)); core.position.set(0, 1.3, .34); body.add(core);
    box(.4, .26, .56, M('#8e44ad'), -.7, 1.68, 0, body); box(.4, .26, .56, M('#8e44ad'), .7, 1.68, 0, body);
    for (const x of [-.25, .25]) { box(.1, .5, .08, G('#c06cff', 1.2), x, 1.3, -.34, body); }
    head = pivot(0, 1.9, 0); box(.5, .44, .46, M('#3b1f4a'), 0, 0, 0, head); box(.4, .08, .1, eye, 0, .04, .24, head);
    for (const x of [-.22, .22]) { const h = new THREE.Mesh(new THREE.ConeGeometry(.08, .45, 4), hornC); h.position.set(x, .38, 0); h.rotation.z = x < 0 ? .35 : -.35; head.add(h); }
    armR = pivot(.8, 1.55, 0); box(.28, .75, .28, armor, 0, -.38, 0, armR); armL = pivot(-.8, 1.55, 0); box(.28, .75, .28, armor, 0, -.38, 0, armL);
    for (const x of [-.8, .8]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, 1.0, 6).rotateX(Math.PI / 2), gun); c.position.set(x, 1.15, .6); body.add(c); flashAt(x, 1.15, 1.15); }
  }
  root.scale.setScalar(T.size);
  return { root, body, legL, legR, armL, armR, head, torso, mats, flashes, muzzles };
}

// ---------------------------------------------------------------
// 일인칭 총 모델 (앞방향 -z)
// ---------------------------------------------------------------
export function buildGun(id) {
  const g = new THREE.Group(), metal = mat('#2a2e36'), dark = mat('#14171c'), light = mat('#4a515c'), wood = mat('#6b4a2a'), skin = mat('#c9a27a'), sleeve = mat('#2e4a3a');
  const box = (w, h, d, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.x = rx; g.add(o); return o; };
  const cyl = (r, len, m, x, y, z, seg = 6) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2), m); o.position.set(x, y, z); g.add(o); return o; };
  let muzzle = -.5;
  const hands = (gripZ, foreZ) => { box(.075, .09, .12, skin, 0, -.1, gripZ); box(.09, .1, .35, sleeve, .0, -.15, gripZ + .25, .15); if (foreZ != null) { box(.08, .08, .12, skin, 0, -.07, foreZ); box(.09, .09, .35, sleeve, -.02, -.12, foreZ + .25, .12); } };
  if (id === 'pistol') {
    box(.05, .06, .26, metal, 0, 0, -.14); box(.045, .05, .18, light, 0, -.045, -.1); box(.045, .13, .06, dark, 0, -.1, -.02, .25); muzzle = -.29; hands(-.02);
  } else if (id === 'rifle') {
    box(.06, .08, .5, metal, 0, 0, -.25); box(.05, .06, .3, light, 0, 0, -.52); cyl(.014, .28, dark, 0, .005, -.7); box(.05, .1, .22, dark, 0, -.02, .1);
    box(.04, .15, .07, dark, 0, -.12, -.2, .15); box(.03, .03, .07, light, 0, .06, -.15); box(.02, .035, .02, light, 0, .075, -.6); box(.03, .1, .05, dark, 0, -.1, -.02, .25);
    muzzle = -.84; hands(-.02, -.5);
  } else if (id === 'smg') {
    box(.065, .09, .34, metal, 0, 0, -.17); cyl(.03, .22, dark, 0, .0, -.42); box(.04, .18, .06, dark, 0, -.14, -.12); box(.03, .1, .05, dark, 0, -.1, -.02, .25); box(.05, .04, .18, light, 0, .06, -.14);
    muzzle = -.55; hands(-.02, -.3);
  } else if (id === 'shotgun') {
    cyl(.022, .72, dark, 0, .02, -.42); cyl(.018, .5, light, 0, -.03, -.35); box(.06, .09, .3, metal, 0, 0, -.1); box(.07, .07, .2, wood, 0, -.035, -.38); box(.055, .11, .24, wood, 0, -.03, .12, -.1);
    box(.03, .1, .05, dark, 0, -.1, -.02, .25); muzzle = -.79; hands(-.02, -.4);
  } else { // sniper
    cyl(.014, .6, dark, 0, .01, -.7); box(.055, .085, .55, metal, 0, 0, -.2); box(.05, .1, .26, wood, 0, -.02, .15, -.05);
    cyl(.032, .3, dark, 0, .09, -.22, 8); cyl(.036, .06, mat('#4fc3f7', { emissive: '#4fc3f7', emissiveIntensity: .8 }), 0, .09, -.38, 8); box(.02, .05, .02, dark, 0, .06, -.15); box(.03, .1, .05, dark, 0, -.1, -.02, .25);
    box(.03, .1, .03, light, .03, -.08, -.65, .3); box(.03, .1, .03, light, -.03, -.08, -.65, -.3);
    muzzle = -1.0; hands(-.02, -.42);
  }
  const flash = new THREE.Mesh(new THREE.ConeGeometry(.07, .22, 5).rotateX(-Math.PI / 2).translate(0, 0, -.11), new THREE.MeshBasicMaterial({ color: '#ffe27a' }));
  flash.position.set(0, 0, muzzle); flash.visible = false; g.add(flash);
  g.userData = { flash, muzzle };
  return g;
}

// ---------------------------------------------------------------
// 아이템
// ---------------------------------------------------------------
export function buildPickup(kind) {
  const g = new THREE.Group();
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
  if (kind === 'h') {
    box(.5, .34, .38, mat('#eeeeee'), 0, 0, 0); const red = glow('#d62d20', .8);
    box(.12, .02, .3, red, 0, .18, 0); box(.3, .02, .12, red, 0, .18, 0); box(.12, .24, .02, red, 0, 0, .2); box(.3, .1, .02, red, 0, 0, .2);
  } else {
    box(.5, .3, .34, mat('#4b5320'), 0, 0, 0); box(.52, .06, .36, mat('#d4b106'), 0, .1, 0);
    for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .2, 5), glow('#e0b030', .6)); b.position.set(-.15 + i * .1, .24, 0); g.add(b); }
  }
  return g;
}

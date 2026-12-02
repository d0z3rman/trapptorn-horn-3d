import * as THREE from 'three';
import { OrbitControls } from './addons/OrbitControls.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// sky
{
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4f86c6'); gr.addColorStop(0.55, '#a9cdee'); gr.addColorStop(1, '#e6eef4');
  g.fillStyle = gr; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog(0xcfe0ee, 45, 140);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 400);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 2; controls.maxDistance = 60;

// lights
scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x6b7b4a, 0.85));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.position.set(12, 20, 16); sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
sun.target.position.set(-3, 2, 0); scene.add(sun, sun.target);

// ---------- helpers ----------
function noiseTex(base, speck, n, size = 512, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size);
  let s = 12345; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    g.fillStyle = speck[Math.floor(r() * speck.length)];
    const x = r() * size, y = r() * size, w = 1 + r() * 2.5;
    g.fillRect(x, y, w, w);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...rep); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
function box(w, h, d, m, x, y, z, cast = true, recv = true) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z); me.castShadow = cast; me.receiveShadow = recv; return me;
}
const UP = new THREE.Vector3(0, 1, 0);
function tube(a, b, r, m, parent) {
  a = new THREE.Vector3(...a); b = new THREE.Vector3(...b);
  const d = b.clone().sub(a), L = d.length();
  const me = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 10), m);
  me.position.copy(a).add(b).multiplyScalar(0.5);
  me.quaternion.setFromUnitVectors(UP, d.normalize());
  me.castShadow = true; me.receiveShadow = true; (parent || scene).add(me); return me;
}

// ---------- ground ----------
const grassTex = noiseTex('#5f8f3a', ['#4f7d2e', '#6fa044', '#58872f', '#7aae4e'], 9000, 512, [60, 60]);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const gravelTex = noiseTex('#8d8a85', ['#6e6b66', '#aaa7a1', '#7b7873', '#c0bdb6', '#5c5a56'], 14000, 512, [6, 1]);
const gravelM = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1 });
// gravel strip along front (z 0..1.0) and right side (x 0..1.0)
const gravelFront = box(16, 0.05, 1.0, gravelM, -7, 0.025, 0.5); scene.add(gravelFront);
const gravelSide = box(1.0, 0.05, 2.4, gravelM, 0.5, 0.025, -1.2); scene.add(gravelSide);
const gravelCorner = box(1.0, 0.05, 1.0, gravelM, 0.5, 0.025, 0.5); scene.add(gravelCorner);

// ---------- house ----------
const house = new THREE.Group(); scene.add(house);
const stucco = new THREE.MeshStandardMaterial({ map: noiseTex('#e3d28c', ['#dcc97a', '#f2e6a8', '#d4c070'], 22000, 512, [4, 2]), roughness: 0.95 });
const plinthM = new THREE.MeshStandardMaterial({ map: noiseTex('#aab3b8', ['#9fa8ad', '#b8c0c4'], 3000, 256, [4, 1]), roughness: 0.95 });
const trimM = mat(0xefe3b0, { roughness: 0.9 });
const whiteM = mat(0xffffff, { roughness: 0.6, emissive: 0x303030 });
const blackM = mat(0x1b1c1e, { roughness: 0.5, metalness: 0.2 });
const roofM = mat(0x3d3f44, { roughness: 0.85 });

// Huset enligt fotot: hög putsad huvudbyggnad (hörn vid x = -2,8) och en lägre envånings utbyggnad (x -2,8..0)
// i samma fasadliv (z = 0). Utbyggnadens platta tak = balkong (+4,0) med vitt trärack.
const LPX0 = -2.6, LPH = 4.0, LPD = 2.4;
const GATE_CLOSED = new URLSearchParams(location.search).get('gate') === 'closed';
const HX0 = -14, HZ0 = -9.2, EAVE = 7.2, RIDGE = 10.2, HZ1 = 0;
// huvudbyggnad (vänster om hörnet)
house.add(box(LPX0 - HX0, EAVE, -HZ0, stucco, (HX0 + LPX0) / 2, EAVE / 2, HZ0 / 2));
// grå sockel längs fasaden (även under utbyggnaden) + utbyggnadens högra sida
house.add(box(-HX0 + 0.04, 0.9, 0.04, plinthM, HX0 / 2, 0.45, 0.02));
house.add(box(0.04, 0.9, LPD, plinthM, 0.02, 0.45, -LPD / 2));
{
  const zm = HZ0 / 2, hw = -HZ0 / 2, L = LPX0 - HX0;
  const sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, RIDGE - EAVE); sh.closePath();
  const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }), stucco);
  gm.rotation.y = Math.PI / 2; gm.position.set(HX0, EAVE, zm); gm.castShadow = true; gm.receiveShadow = true; house.add(gm);
  const slope = Math.atan2(RIDGE - EAVE, hw), len = Math.hypot(hw, RIDGE - EAVE) + 0.6;
  for (const s of [1, -1]) {
    const p = box(L + 1.0, 0.12, len, roofM, (HX0 + LPX0) / 2 + 0.25, 0, 0);
    p.position.set((HX0 + LPX0) / 2 + 0.25, (EAVE + RIDGE) / 2 + 0.05, zm + s * (hw / 2) + s * 0.05);
    p.rotation.x = -s * slope; house.add(p);
  }
  house.add(box(L + 1.0, 0.2, 0.2, blackM, (HX0 + LPX0) / 2 + 0.25, EAVE - 0.05, 0.3));          // stupränna på huvudtaket
  house.add(box(0.8, 2.2, 0.8, mat(0xb7aa8a), -8.5, RIDGE + 0.1, zm - 0.5));                      // skorsten
}
// fönster på fasaden (inga fönster nära hörnet – som på fotot)
function windowAt(x, y, w, h, z = 0, frame = whiteM) {
  const g = new THREE.Group();
  g.add(box(w + 0.16, h + 0.16, 0.08, frame, x, y, z + 0.03));
  g.add(box(w, h, 0.09, mat(0x23343f, { roughness: 0.15, metalness: 0.6 }), x, y, z + 0.04));
  g.add(box(0.05, h, 0.1, frame, x, y, z + 0.045)); g.add(box(w, 0.05, 0.1, frame, x, y, z + 0.045));
  house.add(g);
}
for (const x of [-8.0, -11.0]) { windowAt(x, 2.5, 1.0, 1.5); windowAt(x, 5.6, 1.0, 1.5); }
windowAt(-5.0, 0.5, 1.5, 0.6, 0, mat(0xcfd3d6));   // källarfönster
windowAt(-9.5, 0.5, 1.2, 0.6, 0, mat(0xcfd3d6));
windowAt(-12.5, 0.5, 1.2, 0.6, 0, mat(0xcfd3d6));
// balkongdörr + takstege på huvudbyggnadens gavelvägg (mot balkongen)
house.add(box(0.09, 2.2, 1.0, whiteM, LPX0 + 0.03, LPH + 1.1, -1.35));
house.add(box(0.1, 2.0, 0.8, mat(0x23343f, { roughness: 0.15, metalness: 0.6 }), LPX0 + 0.04, LPH + 1.1, -1.35));
{
  const lx = LPX0 + 0.12, lz = -2.1, y1 = 6.9;
  for (const dz of [-0.2, 0.2]) tube([lx, LPH + 0.3, lz + dz], [lx, y1, lz + dz], 0.015, DARK_GREY(), house);
  for (let y = LPH + 0.5; y < y1; y += 0.3) tube([lx, y, lz - 0.2], [lx, y, lz + 0.2], 0.01, DARK_GREY(), house);
}
function DARK_GREY() { return mat(0x6b6f73, { roughness: 0.5, metalness: 0.7 }); }
// hörnlist (ljus) på huvudbyggnadens hörn ovanför utbyggnaden
house.add(box(0.3, EAVE - LPH, 0.07, trimM, LPX0 - 0.15, LPH + (EAVE - LPH) / 2, 0.035));
// utbyggnaden
house.add(box(-LPX0, LPH, LPD, stucco, LPX0 / 2, LPH / 2, -LPD / 2));
house.add(box(0.28, LPH - 0.9, 0.06, trimM, -0.14, 0.9 + (LPH - 0.9) / 2, 0.03));
house.add(box(0.06, LPH - 0.9, 0.28, trimM, 0.03, 0.9 + (LPH - 0.9) / 2, -0.14));
// platt tak/balkongplatta, mörk takkant och stupränna
house.add(box(-LPX0 + 0.25, 0.14, LPD + 0.25, blackM, (LPX0 + 0.25) / 2, LPH - 0.07, (0.25 - LPD) / 2));
house.add(box(-LPX0 + 0.25, 0.2, 0.06, blackM, (LPX0 + 0.25) / 2, LPH - 0.1, 0.25));
house.add(box(0.06, 0.2, LPD + 0.25, blackM, 0.25, LPH - 0.1, (0.25 - LPD) / 2));
house.add(box(-LPX0 - 0.1, 0.02, LPD - 0.1, mat(0x2a2b2d, { roughness: 0.9 }), LPX0 / 2, LPH + 0.01, -LPD / 2));
// vitt trärack: främre sida med öppnad grind + höger sida
{
  const y0 = LPH + 0.02, hgt = 1.0, rz = -0.1, rx1 = -0.12, rx0 = LPX0 + 0.08, gx0 = -1.3, gx1 = -0.3;
  const post = (x, z) => house.add(box(0.1, hgt, 0.1, whiteM, x, y0 + hgt / 2, z));
  for (const [x, z] of [[rx0, rz], [gx0, rz], [gx1, rz], [rx1, rz], [rx1, -LPD + 0.1]]) post(x, z);
  const panel = (xa, xb) => {
    const w = xb - xa, g = new THREE.Group();
    const add = (ww, hh, dd, x, y) => g.add(box(ww, hh, dd, whiteM, x, y, 0));
    add(w, 0.07, 0.11, w / 2, hgt); add(w, 0.05, 0.11, w / 2, 0.08);
    for (let x = 0.1; x < w - 0.04; x += 0.1) add(0.035, hgt - 0.1, 0.035, x, hgt / 2);
    return g;
  };
  const p1 = panel(rx0, gx0); p1.position.set(rx0, y0, rz); house.add(p1);
  const p3 = panel(gx1, rx1); p3.position.set(gx1, y0, rz); house.add(p3);
  const gate = panel(gx0, gx1); gate.position.set(gx0, y0, rz); gate.rotation.y = GATE_CLOSED ? 0 : THREE.MathUtils.degToRad(78); house.add(gate);
  const ps = panel(0, LPD - 0.2); ps.rotation.y = Math.PI / 2; ps.position.set(rx1, y0, rz); house.add(ps);
}
// stuprör längs fasaden vid hörnet (som på fotot) + utlopp från utbyggnadens takränna
tube([LPX0 - 0.12, 0, 0.07], [LPX0 - 0.12, 7.0, 0.07], 0.045, blackM, house);
tube([LPX0 - 0.12, 3.85, 0.07], [LPX0 + 0.1, 3.85, 0.1], 0.035, blackM, house);

// hedge + trees on the right
{
  const hm = new THREE.MeshStandardMaterial({ map: noiseTex('#3f6a2a', ['#2f5a20', '#52803a', '#476e30'], 6000, 256, [2, 1]), roughness: 1 });
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.7 + (i % 3) * 0.2, 14, 10), hm);
    s.position.set(2.0 + (i % 2) * 0.4, 0.8, -8 + i * 0.6); s.scale.y = 1.15; s.castShadow = true; s.receiveShadow = true; scene.add(s);
  }
  const trunk = mat(0x6b5a48), leaf = new THREE.MeshStandardMaterial({ color: 0x4d7a35, roughness: 1 });
  for (const [x, z, h] of [[16, -12, 7], [-26, 6, 6], [-18, -22, 8]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, h * 0.5, 8), trunk); t.position.set(x, h * 0.25, z); t.castShadow = true; scene.add(t);
    const l = new THREE.Mesh(new THREE.SphereGeometry(h * 0.33, 14, 12), leaf); l.position.set(x, h * 0.65, z); l.castShadow = true; scene.add(l);
  }
}

// ---------- scaffold tower (MonZon Modular, 3,07 x 1,40) ----------
const tower = new THREE.Group(); scene.add(tower);
const STD = mat(0xb9bec3, { roughness: 0.35, metalness: 0.9 });
const LED = mat(0xd9651b, { roughness: 0.5, metalness: 0.4 });
const LEDD = mat(0x8a3d0f, { roughness: 0.5, metalness: 0.5 });
const DIAG = mat(0x8e949a, { roughness: 0.5, metalness: 0.7 });
const PLANK = mat(0xc9ced3, { roughness: 0.4, metalness: 0.75 });
const PLANKD = mat(0x9ba1a7, { roughness: 0.5, metalness: 0.7 });
const ALU = mat(0xe3e6e8, { roughness: 0.35, metalness: 0.85 });
const TOE = mat(0xb08a4a, { roughness: 0.8 });
const ROSE = mat(0xc4501a, { roughness: 0.5, metalness: 0.5 });
const HOLE = mat(0x222222, { roughness: 0.9 });
const SOLE = mat(0xa57c4b, { roughness: 0.9 });

// Tornet: spircentrum 3,07 x 1,40. Högra ytterspirornas yttre kant i liv med hörnet på den låga delen (x = 0).
const rS = 0.024, OVER = 1.0;
const XR = 0.0, TX1c = XR - rS, TX0c = TX1c - 3.07, XL = TX0c - rS;     // XL..XR = tornets ytterkant; högra ytterspirorna i liv med husets hörn (x = 0)
const FAC = 0.65;                                                            // spirornas avstånd till låga delens fasad
const TZ0c = FAC + rS, TZ1c = TZ0c + 1.40, ZF = FAC, ZB = TZ1c + rS;
const xs = [TX0c, TX1c], zs = [TZ0c, TZ1c];
const LV1 = 2.0, LV2 = LPH;                 // vilplan +2,0, topplan = balkonggolv (+4,0): två U-Trappor à 2,0 m
const TOP = LV2 + 1.0, DECKS = [LV1, LV2];
const GAP = [-1.4, -0.25];                 // passage (tornets vägg-sida) mot balkongen

for (const x of xs) for (const z of zs) {
  tower.add(box(0.80, 0.05, 0.26, SOLE, x + (x < (XL + XR) / 2 ? 0.28 : -0.28), 0.025, z));
  tower.add(box(0.15, 0.012, 0.15, DIAG, x, 0.056, z));
  tube([x, 0.06, z], [x, 0.42, z], 0.016, STD, tower);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), DIAG); nut.position.set(x, 0.2, z); nut.castShadow = true; tower.add(nut);
  tube([x, 0.38, z], [x, 0.82, z], 0.0295, STD, tower);
  tube([x, 0.78, z], [x, TOP, z], rS, STD, tower);
  for (const y of [2.0, 4.0]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.1, 12), STD); sl.position.set(x, y + 0.02, z); sl.castShadow = true; tower.add(sl); }
}
function rosette(x, y, z) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.01, 18), ROSE); ring.position.set(x, y, z); ring.castShadow = true; tower.add(ring);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), HOLE); h.position.set(x + Math.cos(a) * 0.045, y, z + Math.sin(a) * 0.045); tower.add(h); }
}
for (const x of xs) for (const z of zs) for (let y = 0.5; y <= TOP - 0.5; y += 0.5) rosette(x, y, z);
function ledger(a, b, m = LED, g = tower) {
  tube(a, b, 0.0205, m, g);
  for (const p of [a, b]) g.add(box(0.06, 0.075, 0.06, LEDD, p[0], p[1], p[2]));
}
function ledAt(y, wallGap = false) {
  ledger([xs[0] + 0.06, y, zs[1]], [xs[1] - 0.06, y, zs[1]]);
  if (wallGap) ledger([xs[0] + 0.06, y, zs[0]], [GAP[0], y, zs[0]]);   // vägg-sidan öppen vid passagen
  else ledger([xs[0] + 0.06, y, zs[0]], [xs[1] - 0.06, y, zs[0]]);
  for (const x of xs) ledger([x, y, zs[0] + 0.06], [x, y, zs[1] - 0.06]);
}
[0.5, LV1, LV2].forEach(y => ledAt(y));
ledAt(LV1 + 0.5); ledAt(LV1 + 1.0);
ledAt(LV2 + 0.5, true); ledAt(LV2 + 1.0, true);
function diag(p, q) { tube(p, q, 0.012, DIAG, tower); for (const c of [p, q]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), DIAG); s.position.set(...c); tower.add(s); } }
diag([xs[0], 0.5, zs[1]], [xs[1], 2.5, zs[1]]); diag([xs[1], 2.5, zs[1]], [xs[0], 4.5, zs[1]]);
diag([xs[1], 0.5, zs[0]], [xs[1], 2.5, zs[1]]); diag([xs[1], 2.5, zs[0]], [xs[1], 4.5, zs[1]]);
diag([xs[0], 0.5, zs[1]], [xs[0], 2.5, zs[0]]); diag([xs[0], 2.5, zs[1]], [xs[0], 4.5, zs[0]]);

// golv (U-Plank 32 / 308.307)
const LW = 0.61;
const wallLane = [ZF + 0.02, ZF + 0.02 + 0.73], stairLane = [ZB - 0.02 - LW, ZB - 0.02];
function planks(xa, xb, za, zb, y) {
  const n = Math.max(1, Math.round((zb - za) / 0.32)), w = (zb - za) / n;
  for (let i = 0; i < n; i++) {
    const zc = za + w * (i + 0.5), L = xb - xa - 0.01;
    tower.add(box(L, 0.045, w - 0.012, PLANK, (xa + xb) / 2, y - 0.0225, zc));
    tower.add(box(L, 0.012, 0.03, PLANKD, (xa + xb) / 2, y + 0.002, zc));
    for (const ex of [xa, xb]) tower.add(box(0.06, 0.05, w - 0.02, PLANKD, ex + (ex === xa ? 0.03 : -0.03), y - 0.05, zc));
  }
}
function toeX(xa, xb, z, y) { tower.add(box(xb - xa, 0.15, 0.025, TOE, (xa + xb) / 2, y + 0.075, z)); }
function toeZ(za, zb, x, y) { tower.add(box(0.025, 0.15, zb - za, TOE, x, y + 0.075, (za + zb) / 2)); }
// Båda löpen går åt SAMMA håll (vänster → höger). Från vilplanet går man runt på väggsidans gångbana tillbaka till nästa löps början.
const S0 = XL + 0.45, S1 = XR - 0.50, F1 = [S0, S1], F2 = [S0, S1];
for (const d of DECKS) planks(XL + 0.03, XR - 0.03, wallLane[0], wallLane[1], d);
toeX(XL, XR, ZF + 0.02, LV1); toeX(XL, GAP[0], ZF + 0.02, LV2);
planks(XR - 0.50, XR - 0.03, stairLane[0], stairLane[1], LV1);          // vilplan: översta steget på löp 1 (höger ände)
planks(XL + 0.03, XL + 0.48, stairLane[0], stairLane[1], LV1);          // start på löp 2 (vänster ände)
planks(XR - 0.50, XR - 0.03, stairLane[0], stairLane[1], LV2);          // topplan (höger ände)
for (const d of DECKS) { toeZ(ZF + 0.02, ZB, XL + 0.01, d); toeZ(ZF + 0.02, ZB, XR - 0.01, d); toeX(XL, XR, ZB - 0.01, d); }
// U-konsoler 0,39 (206.039) + U-Plank 19 (319.307) på topplanet: bygger ut golvet över stuprännan mot balkonggolvet
{
  for (const x of xs) {
    tube([x, LV2 - 0.04, zs[0]], [x, LV2 - 0.04, ZF - 0.39], 0.018, LED, tower);
    tube([x, LV2 - 0.45, zs[0]], [x, LV2 - 0.04, ZF - 0.39], 0.011, DIAG, tower);
  }
  planks(XL + 0.03, XR - 0.03, ZF - 0.39, ZF + 0.02, LV2);
}
// trappor
function flight(xa, xb, ya, yb, n) {
  const rise = yb - ya, zc = (stairLane[0] + stairLane[1]) / 2;
  for (const z of [stairLane[0] + 0.02, stairLane[1] - 0.02]) {
    tube([xa, ya - 0.04, z], [xb, yb - 0.04, z], 0.03, ALU, tower);
    tube([xa, ya - 0.1, z], [xb, yb - 0.1, z], 0.012, ALU, tower);
  }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = xa + (xb - xa) * t, y = ya + rise * (i + 1) / n, dx = Math.abs(xb - xa) / n;
    tower.add(box(dx + 0.02, 0.035, LW - 0.02, ALU, x, y - 0.02, zc));
    for (const g of [-0.16, 0, 0.16]) tower.add(box(dx * 0.7, 0.008, 0.012, PLANKD, x, y, zc + g));
    tower.add(box(0.025, 0.03, LW - 0.02, ALU, x + (xb > xa ? 1 : -1) * (dx / 2 + 0.012), y - 0.02, zc));
  }
  for (const z of [stairLane[0] + 0.01, stairLane[1] - 0.01]) {
    tube([xa, ya + 0.95, z], [xb, yb + 0.95, z], 0.02, LED, tower);
    tube([xa, ya + 0.5, z], [xb, yb + 0.5, z], 0.014, LED, tower);
    for (const t of [0.04, 0.35, 0.65, 0.96]) { const x = xa + (xb - xa) * t, y = ya + rise * t; tube([x, y - 0.02, z], [x, y + 0.95, z], 0.014, LED, tower); }
  }
}
flight(F1[0], F1[1], 0.0, LV1, 12);
flight(F2[0], F2[1], LV1, LV2, 12);
{
  // skyddsräcke mot trapphålet (mellan gångbanan och trapplöpen) på båda planen
  const zm = (wallLane[1] + stairLane[0]) / 2;
  for (const L of [LV1, LV2]) {
    for (const y of [L + 0.5, L + 1.0]) tube([S0, y, zm], [S1, y, zm], 0.018, LED, tower);
    tube([S0, L, zm], [S0, L + 1.0, zm], 0.015, LED, tower);
    tube([S1, L, zm], [S1, L + 1.0, zm], 0.015, LED, tower);
  }
  toeX(XR - 0.5, XR, stairLane[0], LV1); toeX(XL, XL + 0.48, stairLane[0], LV1); toeX(XR - 0.5, XR, stairLane[0], LV2);
  // lucköppning i vilplanet där löp 1 passerar / topplanets trapphål = ej plank (visas av att planken saknas)
}
// väggstag +3,5 (strax under topplanet)
for (const x of xs) {
  const zt = 0.0, ty = 3.5;
  tube([x, ty, zs[0]], [x, ty, zt], 0.02, DIAG, tower);
  tower.add(box(0.12, 0.12, 0.012, DIAG, x, ty, zt + 0.006));
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), DIAG); c.position.set(x, ty, zs[0]); tower.add(c);
}
// hjälplinje: låga delens vänsterkant
{
  const m = new THREE.LineDashedMaterial({ color: 0xd32f2f, dashSize: 0.15, gapSize: 0.1 });
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 2.3), new THREE.Vector3(0, 5.6, 2.3), new THREE.Vector3(0, 5.6, 0), new THREE.Vector3(0, 0, 0)]);
  const l = new THREE.Line(g, m); l.computeLineDistances(); l.name = 'dim'; scene.add(l);
}

// ---------- KLÄTTERSKYDD (option): TRP-plåt 2,5 m + plywooddörr ----------
const kskydd = new THREE.Group(); kskydd.visible = false; scene.add(kskydd);
const TRPM = new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide });
const KH = 2.5;
function trpGeom(w, h) {                       // trapetsprofil, pitch 0,10 m, höjd 20 mm
  const sh = new THREE.Shape(); const pitch = 0.10, hh = 0.02; let x = -w / 2; sh.moveTo(x, 0);
  const pts = [[0, 0]]; let up = false;
  while (x < w / 2 - 1e-6) {
    const seg = [[0.02, 0], [0.01, hh], [0.04, hh], [0.01, 0], [0.02, 0]];  // ~0.10
    let dx = 0, base = 0;
    for (const [d, y] of seg) { const nx = Math.min(x + d + dx * 0, w / 2); x = nx; sh.lineTo(x, y); if (x >= w / 2) break; }
  }
  sh.lineTo(w / 2, -0.002); sh.lineTo(-w / 2, -0.002); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); return g;
}
function trp(w, h, x, y, z, ry) {
  const me = new THREE.Mesh(trpGeom(w, h), TRPM); me.position.set(x, y, z); me.rotation.y = ry; me.castShadow = true; me.receiveShadow = true; kskydd.add(me); return me;
}
function fast(x, y, z) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8), DIAG); s.position.set(x, y, z); s.rotation.x = Math.PI / 2; kskydd.add(s); }
const xo = XL - 0.03, xr = XR + 0.03, zo = ZB + 0.03, zw = ZF - 0.03;   // plåtplan utanför spirorna
// extra horisontaler (stöd för plåten) vid +1,0 / +2,0 / +2,5 på ytterkanterna
for (const y of [1.0, 2.0, 2.5]) {
  for (const z of zs) ledger([xs[0] + 0.06, y, z], [xs[1] - 0.06, y, z], LED, kskydd);
  for (const x of xs) { if (x === xs[0] && y < 2.5) continue; ledger([x, y, zs[0] + 0.06], [x, y, zs[1] - 0.06], LED, kskydd); }
}
const nL = Math.ceil((XR - XL) / 1.05), wL = (XR - XL) / nL;
for (let i = 0; i < nL; i++) {
  const xc = XL + wL * (i + 0.5);
  trp(wL - 0.01, KH, xc, 0.0, zo, Math.PI);            // långsida (ut)
  trp(wL - 0.01, KH, xc, 0.0, zw, 0);                  // vägg-sida
  for (const y of [0.5, 1.5, 2.4]) for (const dx of [-0.3, 0.3]) { fast(xc + dx, y, zo + 0.025); fast(xc + dx, y, zw - 0.025); }
}
trp(ZB - ZF - 0.01, KH, xr, 0.0, (ZF + ZB) / 2, -Math.PI / 2);   // höger kortsida (hel)
// vänster kortsida = ingång (trappan börjar här): plåt vid vägg-sidan + sektion över dörren
const DW = 0.95, DH = 2.1, dz1 = ZB - 0.07, dz0 = dz1 - DW;
trp(dz0 - ZF - 0.01, KH, xo, 0.0, (ZF + dz0) / 2, Math.PI / 2);
trp(DW, KH - DH, xo, DH, (dz0 + dz1) / 2, Math.PI / 2);
trp(0.06, KH, xo, 0.0, dz1 + 0.035, Math.PI / 2);
// dörr av plywood på ram (hakas på spirorna), gångjärn vid vägg-sidan
const PLY = new THREE.MeshStandardMaterial({ map: noiseTex('#d1ad76', ['#c19a62', '#dcbb86', '#b58c54'], 5000, 256, [1, 2]), roughness: 0.8 });
const FRM = mat(0x8c6a3f, { roughness: 0.9 });
const doorPivot = new THREE.Group(); doorPivot.position.set(xo - 0.025, 0.02, dz1); doorPivot.rotation.y = Math.PI; kskydd.add(doorPivot);
{
  const d = new THREE.Group(); d.position.set(0, 0, DW / 2); doorPivot.add(d);
  const add = (w, h, dd, m, x, y, z) => { const b = box(w, h, dd, m, x, y, z); d.add(b); return b; };
  add(0.018, DH - 0.02, DW - 0.02, PLY, 0, DH / 2, 0);                              // plywood 18 mm
  for (const y of [0.04, DH - 0.04]) add(0.045, 0.07, DW - 0.02, FRM, -0.03, y, 0);    // reglar bak (vågräta)
  for (const z of [-DW / 2 + 0.05, DW / 2 - 0.05]) add(0.045, DH - 0.02, 0.07, FRM, -0.03, DH / 2, z);
  const br = add(0.045, 0.06, 1.6, FRM, -0.03, DH / 2, 0); br.rotation.x = Math.atan2(DH - 0.3, DW - 0.3);   // snedstöd
  // hasp + hänglås (utsida)
  add(0.015, 0.06, 0.18, DIAG, 0.016, 1.05, DW / 2 - 0.12);
  add(0.04, 0.07, 0.05, mat(0xd2a21b, { roughness: 0.4, metalness: 0.8 }), 0.04, 1.0, DW / 2 - 0.1);
  const sh = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12, Math.PI), DIAG); sh.position.set(0.04, 1.04, DW / 2 - 0.1); d.add(sh);
  // handtag
  add(0.03, 0.02, 0.12, DIAG, 0.025, 1.0, -DW / 2 + 0.12);
  // gångjärnshakar (hängs på ledare/spira)
  for (const y of [0.35, 1.75]) { const hk = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), DIAG); hk.position.set(-0.03, y, -DW / 2); hk.rotation.x = Math.PI / 2; d.add(hk); }
}
let doorOpen = false;
function setDoor(o) { doorOpen = o; doorPivot.rotation.y = Math.PI + (o ? THREE.MathUtils.degToRad(100) : 0); }
setDoor(false);
// dörrens spirhakar syns på spiran
window.setKlatter = on => { kskydd.visible = on; };
window.setDoor = setDoor;

// ---------- gångväg (visar hur man går: in, upp, runt, upp) ----------
const route = new THREE.Group(); scene.add(route);
{
  const RM = new THREE.MeshBasicMaterial({ color: 0x1fb04a, depthTest: false, transparent: true, opacity: 0.95 });
  const zS = (stairLane[0] + stairLane[1]) / 2, zW = (wallLane[0] + wallLane[1]) / 2;
  const pts = [
    [XL - 0.9, 0.12, zS], [S0, 0.12, zS], [S1 - 0.05, LV1 + 0.12, zS],       // in och upp löp 1
    [S1 + 0.15, LV1 + 0.12, zW], [S0 - 0.15, LV1 + 0.12, zW], [S0 - 0.15, LV1 + 0.12, zS],  // runt på gångbanan tillbaka
    [S1 - 0.05, LV2 + 0.12, zS],                                              // upp löp 2 (samma håll)
    [S1 + 0.15, LV2 + 0.12, zW], [-0.8, LV2 + 0.12, 0.2], [-0.8, LV2 + 0.12, -0.9],   // ut på balkongen
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]);
    const d = b.clone().sub(a), L = d.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, L, 6), RM);
    m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); m.renderOrder = 8; route.add(m);
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 10), RM);
    c.position.copy(a).add(b).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(UP, d.clone().normalize()); c.renderOrder = 8; route.add(c);
  }
}
window.setRoute = on => { route.visible = on; };

// ---------- dimension labels ----------
const dimGroup = new THREE.Group(); dimGroup.name = 'dim'; scene.add(dimGroup);
function label(text, x, y, z, s = 1.0, color = '#b3261e') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.88)'; g.roundRect(4, 4, 504, 88, 14); g.fill();
  g.fillStyle = color; let fs = 40; g.font = 'bold 40px system-ui,Arial'; while (g.measureText(text).width > 480 && fs > 16) { fs -= 2; g.font = 'bold ' + fs + 'px system-ui,Arial'; } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  sp.scale.set(2.0 * s, 0.375 * s, 1); sp.position.set(x, y, z); sp.renderOrder = 10; dimGroup.add(sp);
}
function dline(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xb3261e, depthTest: false })); l.renderOrder = 9; dimGroup.add(l);
}
dline([TX0c, 0.02, 2.65], [TX1c, 0.02, 2.65]); label('3,07 m (spircentrum)', (TX0c + TX1c) / 2, 0.3, 2.65, 0.85);
dline([XR + 0.45, 0.02, TZ0c], [XR + 0.45, 0.02, TZ1c]); label('1,40 m', XR + 0.95, 0.3, 1.4, 0.7);
label('Ytterspiror i liv med hörnet', 1.4, 5.6, 1.6, 1.0);
label('Ingång (löp 1 börjar här)', XL - 0.9, 0.9, 1.7, 0.8, '#1f6f6b'); label('Gå runt på vilplanet', XL + 1.0, 2.5, 0.2, 0.8, '#1f6f6b');
label('+5,0 räcke', XL - 0.6, 5.0, 2.2, 0.75); label('+4,0 topplan = balkonggolv', XL - 0.9, 4.0, 2.2, 0.85); label('+2,0 vilplan', XL - 0.6, 2.0, 2.2, 0.75);
label('Räcke öppnat (grind) – passage', -1.4, 5.5, 0.2, 0.95, '#1f6f6b');
label('Låga delen: balkong ≈ +4,0', -1.2, 6.6, -1.0, 0.9, '#1f6f6b');

// ---------- views ----------
const views = {
  'Fotovinkel': { p: [-2.0, 1.4, 9.0], t: [-1.6, 2.0, 0], fov: 48 },
  'Som fotot': { p: [-1.6, 1.6, 14.5], t: [-1.9, 2.8, 0], fov: 46 },
  'Från höger': { p: [10.5, 3.0, 7.0], t: [-2.0, 2.0, 0.8], fov: 45 },
  'Från vänster': { p: [-11.5, 3.0, 7.5], t: [-2.0, 2.2, 0.8], fov: 45 },
  'Nära': { p: [-1.0, 2.0, 7.5], t: [-2.2, 2.2, 1.0], fov: 45 },
  'Ingång': { p: [-8.0, 1.7, 6.0], t: [-3.0, 1.4, 1.2], fov: 48 },
  'Vilplan': { p: [4.5, 3.4, 5.2], t: [-1.5, 1.9, 1.3], fov: 50 },
  'Dörr': { p: [5.5, 1.7, 6.5], t: [-1.6, 1.5, 1.2], fov: 45 },
  'Uppifrån': { p: [-2.0, 10.5, 5.5], t: [-2.0, 1.5, 0.3], fov: 45 },
};
function setView(n) { const v = views[n]; camera.position.set(...v.p); controls.target.set(...v.t); camera.fov = v.fov; camera.updateProjectionMatrix(); controls.update(); }
window.setView = setView;
const bar = document.getElementById('btns');
for (const n of Object.keys(views)) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => setView(n); bar.appendChild(b); }
const bd = document.createElement('button'); bd.className = 'alt'; bd.textContent = 'Mått av/på';
bd.onclick = () => scene.traverse(o => { if (o.name === 'dim') o.visible = !o.visible; }); bar.appendChild(bd);
const bh = document.createElement('button'); bh.className = 'alt'; bh.textContent = 'Dölj hus';
let hv = true; bh.onclick = () => { hv = !hv; house.visible = hv; bh.textContent = hv ? 'Dölj hus' : 'Visa hus'; }; bar.appendChild(bh);
const bt = document.createElement('button'); bt.className = 'alt'; bt.textContent = 'Dölj torn';
bt.onclick = () => { tower.visible = !tower.visible; bt.textContent = tower.visible ? 'Dölj torn' : 'Visa torn'; }; bar.appendChild(bt);
document.getElementById('bHide').onclick = e => { document.body.classList.toggle('compact'); e.target.textContent = document.body.classList.contains('compact') ? 'Mer info' : 'Dölj info'; };
const br_ = document.createElement('button'); br_.className = 'alt'; br_.textContent = 'Gångväg av/på';
br_.onclick = () => window.setRoute(!route.visible); bar.appendChild(br_);
const bk = document.createElement('button'); bk.className = 'opt'; bk.textContent = 'Option: Klätterskydd av/på';
bk.onclick = () => { window.setKlatter(!kskydd.visible); }; bar.appendChild(bk);
const bdr = document.createElement('button'); bdr.className = 'opt'; bdr.textContent = 'Dörr öppen/stängd';
bdr.onclick = () => { if (!kskydd.visible) window.setKlatter(true); window.setDoor(!doorOpen); }; bar.appendChild(bdr);
const bp = document.createElement('button'); bp.className = 'alt'; bp.textContent = 'Delar';
bp.onclick = () => { const p = document.getElementById('parts'); p.style.display = p.style.display === 'block' ? 'none' : 'block'; }; bar.appendChild(bp);
const q = new URLSearchParams(location.search);
if (q.get('notower')) tower.visible = false;
if (q.get('noroute')) route.visible = false;
if (q.get('klatter')) window.setKlatter(true);
if (q.get('dorr') === 'open') window.setDoor(true);
if (q.get('noinfo')) document.body.classList.add('noinfo');
setView(q.get('vy') && views[q.get('vy')] ? q.get('vy') : 'Från höger');
if (q.get('nodim')) scene.traverse(o => { if (o.name === 'dim') o.visible = false; });
if (q.get('compact') || innerWidth < 700) document.body.classList.add('compact');
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
let frames = 0;
(function loop() { controls.update(); renderer.render(scene, camera); if (++frames === 5) window.__ready = true; requestAnimationFrame(loop); })();

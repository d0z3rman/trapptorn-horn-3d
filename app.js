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
const gravelFront = box(30, 0.05, 1.0, gravelM, -14, 0.025, 0.5); scene.add(gravelFront);
const gravelSide = box(1.0, 0.05, 11, gravelM, 0.5, 0.025, -5.2); scene.add(gravelSide);
const gravelCorner = box(1.0, 0.05, 1.0, gravelM, 0.5, 0.025, 0.5); scene.add(gravelCorner);

// ---------- house ----------
const house = new THREE.Group(); scene.add(house);
const stucco = new THREE.MeshStandardMaterial({ map: noiseTex('#e9d98c', ['#dcc97a', '#f2e6a8', '#d4c070'], 22000, 512, [4, 2]), roughness: 0.95 });
const plinthM = new THREE.MeshStandardMaterial({ map: noiseTex('#9ea3a6', ['#8e9396', '#aeb3b5'], 8000, 256, [4, 1]), roughness: 0.95 });
const trimM = mat(0xefe3b0, { roughness: 0.9 });
const whiteM = mat(0xf4f4f0, { roughness: 0.6 });
const blackM = mat(0x1b1c1e, { roughness: 0.5, metalness: 0.2 });
const roofM = mat(0x3d3f44, { roughness: 0.85 });

const HX0 = -14, HX1 = 0, HZ0 = -10.2, HZ1 = -1.2, EAVE = 7.0, RIDGE = 10.6;
// main block
house.add(box(HX1 - HX0, EAVE, HZ1 - HZ0, stucco, (HX0 + HX1) / 2, EAVE / 2, (HZ0 + HZ1) / 2));
// plinth main facade + right wall
house.add(box(HX1 - HX0 + 0.04, 0.9, 0.04, plinthM, (HX0 + HX1) / 2, 0.45, HZ1 + 0.02));
house.add(box(0.04, 0.9, HZ1 - HZ0, plinthM, HX1 + 0.02, 0.45, (HZ0 + HZ1) / 2));
// gable triangle on right end + roof
{
  const zm = (HZ0 + HZ1) / 2, hw = (HZ1 - HZ0) / 2;
  const sh = new THREE.Shape(); sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, RIDGE - EAVE); sh.closePath();
  const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 14, bevelEnabled: false }), stucco);
  gm.rotation.y = Math.PI / 2; gm.position.set(HX0, EAVE, zm); gm.castShadow = true; gm.receiveShadow = true; house.add(gm);
  // roof planes
  const slope = Math.atan2(RIDGE - EAVE, hw), len = Math.hypot(hw, RIDGE - EAVE) + 0.6;
  for (const s of [1, -1]) {
    const p = box(14.8, 0.12, len, roofM, (HX0 + HX1) / 2, 0, 0);
    p.position.set((HX0 + HX1) / 2, (EAVE + RIDGE) / 2 + 0.05 + (s < 0 ? 0 : 0), zm + s * (hw / 2) + s * 0.05);
    p.rotation.x = -s * slope; house.add(p);
  }
  // black fascia/gutter along the front eaves
  house.add(box(15, 0.2, 0.2, blackM, (HX0 + HX1) / 2, EAVE - 0.05, HZ1 + 0.3));
  // chimney
  house.add(box(0.8, 2.2, 0.8, mat(0xb7aa8a), -7.5, RIDGE + 0.1, zm - 0.5));
}
// windows main facade
function windowAt(x, y, w, h, z = HZ1, frame = whiteM) {
  const g = new THREE.Group();
  g.add(box(w + 0.16, h + 0.16, 0.08, frame, x, y, z + 0.03));
  g.add(box(w, h, 0.09, mat(0x23343f, { roughness: 0.15, metalness: 0.6 }), x, y, z + 0.04));
  g.add(box(0.05, h, 0.1, frame, x, y, z + 0.045)); g.add(box(w, 0.05, 0.1, frame, x, y, z + 0.045));
  house.add(g);
}
for (const x of [-12.2, -9.6, -7.0, -4.6]) { windowAt(x, 2.3, 1.0, 1.5); windowAt(x, 5.0, 1.0, 1.5); }
windowAt(-4.4, 0.55, 1.8, 0.65, HZ1, mat(0xcfd3d6)); // basement window
windowAt(-11.0, 0.55, 1.2, 0.6, HZ1, mat(0xcfd3d6));
// balcony door above low part
house.add(box(1.0, 2.2, 0.09, whiteM, -1.4, 4.7, HZ1 + 0.03));
house.add(box(0.8, 2.0, 0.1, mat(0x23343f, { roughness: 0.15, metalness: 0.6 }), -1.4, 4.7, HZ1 + 0.04));

// low part (utbyggnad): x[-2.8,0], z[HZ1,0], balkonggolv +3,5
const LPX0 = -2.8, LPH = 3.5;
house.add(box(2.8, LPH, 1.2, stucco, -1.4, LPH / 2, -0.6));
house.add(box(2.84, 0.9, 1.24, plinthM, -1.4, 0.45, -0.6));
house.add(box(0.28, LPH - 0.9, 0.06, trimM, -0.14, 0.9 + (LPH - 0.9) / 2, 0.03));
house.add(box(0.06, LPH - 0.9, 0.28, trimM, 0.03, 0.9 + (LPH - 0.9) / 2, -0.14));
// balkongplatta med stupränna (framkant ca 0,22 m ut)
house.add(box(3.1, 0.14, 1.42, blackM, -1.4, LPH - 0.07, -0.49));
house.add(box(3.1, 0.2, 0.06, blackM, -1.4, LPH - 0.1, 0.24));
house.add(box(2.7, 0.02, 1.3, mat(0x2a2b2d, { roughness: 0.9 }), -1.4, LPH + 0.01, -0.55));
// vitt räcke (front med öppnad grind, höger, vänster)
const rwood = [];
{
  const y0 = LPH + 0.02, hgt = 1.0;
  const rz = -0.1, rx1 = -0.12, rx0 = -2.7, gx0 = -1.7, gx1 = -0.7;
  const post = (x, z) => house.add(box(0.1, hgt, 0.1, whiteM, x, y0 + hgt / 2, z));
  for (const [x, z] of [[rx0, rz], [gx0, rz], [gx1, rz], [rx1, rz], [rx1, -1.1], [rx0, -1.1]]) post(x, z);
  const panel = (xa, xb, parent) => {
    const w = xb - xa, g = new THREE.Group();
    const add = (ww, hh, dd, x, y) => { const b = box(ww, hh, dd, whiteM, x, y, 0); g.add(b); };
    add(w, 0.07, 0.11, w / 2, hgt); add(w, 0.05, 0.11, w / 2, 0.08);
    for (let x = 0.1; x < w - 0.04; x += 0.1) add(0.035, hgt - 0.1, 0.035, x, hgt / 2);
    return g;
  };
  const p1 = panel(rx0, gx0); p1.position.set(rx0, y0, rz); house.add(p1);
  const p3 = panel(gx1, rx1); p3.position.set(gx1, y0, rz); house.add(p3);
  // öppnad grind: hängd på vänster stolpe, svängd in på balkongen
  const gate = panel(gx0, gx1); gate.position.set(gx0, y0, rz); gate.rotation.y = THREE.MathUtils.degToRad(78); house.add(gate);
  // sidoräcken
  for (const x of [rx1, rx0]) {
    const g = new THREE.Group();
    g.add(box(0.11, 0.07, 1.0, whiteM, 0, hgt, -0.5)); g.add(box(0.11, 0.05, 1.0, whiteM, 0, 0.08, -0.5));
    for (let z = 0.1; z < 0.95; z += 0.1) g.add(box(0.035, hgt - 0.1, 0.035, 0, hgt / 2, -z));
    g.position.set(x, y0, rz); house.add(g);
  }
}
// stuprör
tube([-2.95, 0, HZ1 + 0.06], [-2.95, 6.9, HZ1 + 0.06], 0.045, blackM, house);
tube([-2.95, 3.35, HZ1 + 0.06], [-2.95, 3.35, 0.2], 0.04, blackM, house);

// hedge + trees on the right
{
  const hm = new THREE.MeshStandardMaterial({ map: noiseTex('#3f6a2a', ['#2f5a20', '#52803a', '#476e30'], 6000, 256, [2, 1]), roughness: 1 });
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.9 + (i % 3) * 0.25, 14, 10), hm);
    s.position.set(2.9 + (i % 2) * 0.4, 0.9, -9 + i * 0.75); s.scale.y = 1.15; s.castShadow = true; s.receiveShadow = true; scene.add(s);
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

// Tornet: spircentrum 3,07 x 1,40. Vänstra ytterspirorna sticker ca 1,0 m förbi den låga delens vänsterkant (x = -2,8).
const rS = 0.024, OVER = 1.0;
const XL = LPX0 - OVER, TX0c = XL + rS, TX1c = TX0c + 3.07, XR = TX1c + rS;  // XL..XR = tornets ytterkant
const FAC = 0.65;                                                            // spirornas avstånd till låga delens fasad
const TZ0c = FAC + rS, TZ1c = TZ0c + 1.40, ZF = FAC, ZB = TZ1c + rS;
const xs = [TX0c, TX1c], zs = [TZ0c, TZ1c];
const LV1 = 1.5, LV2 = LPH;                 // vilplan +1,5, topplan = balkonggolv (+3,5)
const TOP = LV2 + 1.0, DECKS = [LV1, LV2];
const GAP = [-1.95, -0.75];                 // passage (tornets vägg-sida) mot balkongen

for (const x of xs) for (const z of zs) {
  tower.add(box(0.80, 0.05, 0.26, SOLE, x + (x < (XL + XR) / 2 ? 0.28 : -0.28), 0.025, z));
  tower.add(box(0.15, 0.012, 0.15, DIAG, x, 0.056, z));
  tube([x, 0.06, z], [x, 0.42, z], 0.016, STD, tower);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), DIAG); nut.position.set(x, 0.2, z); nut.castShadow = true; tower.add(nut);
  tube([x, 0.38, z], [x, 0.82, z], 0.0295, STD, tower);
  tube([x, 0.78, z], [x, TOP, z], rS, STD, tower);
  for (const y of [2.0, 3.5]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.1, 12), STD); sl.position.set(x, y + 0.02, z); sl.castShadow = true; tower.add(sl); }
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
const LAND = 0.47, F1 = [XR - 0.40, XR - 2.60], F2 = [XR - 2.60, XR - 0.50];
for (const d of DECKS) planks(XL + 0.03, XR - 0.03, wallLane[0], wallLane[1], d);
toeX(XL, XR, ZF + 0.02, LV1); toeX(XL, GAP[0], ZF + 0.02, LV2);
planks(XL + 0.03, XL + LAND + 0.03, stairLane[0], stairLane[1], LV1);   // vilplan
planks(XR - 0.50, XR - 0.03, stairLane[0], stairLane[1], LV2);          // topplan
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
flight(F1[0], F1[1], 0.0, LV1, 9);
flight(F2[0], F2[1], LV1, LV2, 12);
{
  const zm = (wallLane[1] + stairLane[0]) / 2;
  for (const y of [LV2 + 0.5, LV2 + 1.0]) tube([XL + 0.02, y, zm], [XR - 0.50, y, zm], 0.018, LED, tower);
  tube([XR - 0.50, LV2, zm], [XR - 0.50, LV2 + 1.0, zm], 0.015, LED, tower);
  for (const y of [LV1 + 0.5, LV1 + 1.0]) tube([XL + 0.02, y, zm], [F2[0], y, zm], 0.018, LED, tower);
  tube([F2[0], LV1, zm], [F2[0], LV1 + 1.0, zm], 0.015, LED, tower);
  toeX(XL, XL + LAND, stairLane[0], LV1); toeX(XR - 0.5, XR, stairLane[0], LV2);
}
// väggstag ca +3,0 (strax under topplanet)
for (const x of xs) {
  const zt = x > LPX0 ? 0.0 : HZ1;
  tube([x, 3.0, zs[0]], [x, 3.0, zt], 0.02, DIAG, tower);
  tower.add(box(0.12, 0.12, 0.012, DIAG, x, 3.0, zt + 0.006));
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), DIAG); c.position.set(x, 3.0, zs[0]); tower.add(c);
}
// hjälplinje: låga delens vänsterkant
{
  const m = new THREE.LineDashedMaterial({ color: 0xd32f2f, dashSize: 0.15, gapSize: 0.1 });
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(LPX0, 0, 2.3), new THREE.Vector3(LPX0, 5.2, 2.3), new THREE.Vector3(LPX0, 5.2, 0), new THREE.Vector3(LPX0, 0, 0)]);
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
  for (const x of xs) ledger([x, y, zs[0] + 0.06], [x, y, zs[1] - 0.06], LED, kskydd);
}
const nL = Math.ceil((XR - XL) / 1.05), wL = (XR - XL) / nL;
for (let i = 0; i < nL; i++) {
  const xc = XL + wL * (i + 0.5);
  trp(wL - 0.01, KH, xc, 0.0, zo, Math.PI);            // långsida (ut)
  trp(wL - 0.01, KH, xc, 0.0, zw, 0);                  // vägg-sida
  for (const y of [0.5, 1.5, 2.4]) for (const dx of [-0.3, 0.3]) { fast(xc + dx, y, zo + 0.025); fast(xc + dx, y, zw - 0.025); }
}
trp(ZB - ZF - 0.01, KH, xo, 0.0, (ZF + ZB) / 2, Math.PI / 2);   // vänster kortsida
// höger kortsida: plåt vid vägg-sidan + sektion över dörren
const DW = 0.95, DH = 2.1, dz1 = ZB - 0.07, dz0 = dz1 - DW;
trp(dz0 - ZF - 0.01, KH, xr, 0.0, (ZF + dz0) / 2, -Math.PI / 2);
trp(DW, KH - DH, xr, DH, (dz0 + dz1) / 2, -Math.PI / 2);
trp(0.06, KH, xr, 0.0, dz1 + 0.035, -Math.PI / 2);
// dörr av plywood på ram (hakas på spirorna), gångjärn vid vägg-sidan
const PLY = new THREE.MeshStandardMaterial({ map: noiseTex('#d1ad76', ['#c19a62', '#dcbb86', '#b58c54'], 5000, 256, [1, 2]), roughness: 0.8 });
const FRM = mat(0x8c6a3f, { roughness: 0.9 });
const doorPivot = new THREE.Group(); doorPivot.position.set(xr + 0.025, 0.02, dz0); kskydd.add(doorPivot);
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
function setDoor(o) { doorOpen = o; doorPivot.rotation.y = o ? THREE.MathUtils.degToRad(100) : 0; }
setDoor(false);
// dörrens spirhakar syns på spiran
window.setKlatter = on => { kskydd.visible = on; };
window.setDoor = setDoor;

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
dline([LPX0, 0.02, 2.45], [XL, 0.02, 2.45]); label('≈ 1,0 m förbi låga delen', (LPX0 + XL) / 2 - 0.5, 0.75, 2.45, 0.9);
label('+4,5 räcke', XL - 0.6, 4.5, 2.2, 0.75); label('+3,5 topplan = balkonggolv', XL - 0.9, 3.5, 2.2, 0.85); label('+1,5 vilplan', XL - 0.6, 1.5, 2.2, 0.75);
label('Räcke öppnat (grind) – passage', -1.2, 5.0, 0.2, 0.95, '#1f6f6b');
label('Låga delen, balkong ≈ +3,5', -1.4, 5.9, -0.5, 0.9, '#1f6f6b');

// ---------- views ----------
const views = {
  'Som fotot': { p: [-1.6, 1.7, 15.5], t: [-1.6, 2.5, 0], fov: 40 },
  'Från höger': { p: [10.5, 3.0, 7.0], t: [-2.0, 2.0, 0.8], fov: 45 },
  'Från vänster': { p: [-11.5, 3.0, 7.5], t: [-2.0, 2.2, 0.8], fov: 45 },
  'Nära': { p: [-1.0, 2.0, 7.5], t: [-2.2, 2.2, 1.0], fov: 45 },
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
const bk = document.createElement('button'); bk.className = 'alt'; bk.textContent = 'Klätterskydd av/på';
bk.onclick = () => { window.setKlatter(!kskydd.visible); }; bar.appendChild(bk);
const bdr = document.createElement('button'); bdr.className = 'alt'; bdr.textContent = 'Dörr öppen/stängd';
bdr.onclick = () => { if (!kskydd.visible) window.setKlatter(true); window.setDoor(!doorOpen); }; bar.appendChild(bdr);
const bp = document.createElement('button'); bp.className = 'alt'; bp.textContent = 'Delar';
bp.onclick = () => { const p = document.getElementById('parts'); p.style.display = p.style.display === 'block' ? 'none' : 'block'; }; bar.appendChild(bp);
const q = new URLSearchParams(location.search);
if (q.get('klatter')) window.setKlatter(true);
if (q.get('dorr') === 'open') window.setDoor(true);
if (q.get('noinfo')) document.body.classList.add('noinfo');
setView(q.get('vy') && views[q.get('vy')] ? q.get('vy') : 'Från höger');
if (q.get('nodim')) scene.traverse(o => { if (o.name === 'dim') o.visible = false; });
if (q.get('compact') || innerWidth < 700) document.body.classList.add('compact');
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
let frames = 0;
(function loop() { controls.update(); renderer.render(scene, camera); if (++frames === 5) window.__ready = true; requestAnimationFrame(loop); })();

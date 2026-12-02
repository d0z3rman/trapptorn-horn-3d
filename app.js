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

const HX0 = -14, HX1 = 0, HZ0 = -10.2, HZ1 = -1.2, EAVE = 7.4, RIDGE = 10.6;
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
for (const x of [-12.2, -9.6, -7.0, -4.6]) { windowAt(x, 2.5, 1.0, 1.5); windowAt(x, 5.6, 1.0, 1.5); }
windowAt(-4.4, 0.55, 1.8, 0.65, HZ1, mat(0xcfd3d6)); // basement window
windowAt(-11.0, 0.55, 1.2, 0.6, HZ1, mat(0xcfd3d6));
// balcony door above low part
house.add(box(1.0, 2.2, 0.09, whiteM, -1.4, 5.1, HZ1 + 0.03));
house.add(box(0.8, 2.0, 0.1, mat(0x23343f, { roughness: 0.15, metalness: 0.6 }), -1.4, 5.1, HZ1 + 0.04));

// low part (utbyggnad): x[-2.8,0], z[HZ1,0], top +4.0
const LPX0 = -2.8, LPH = 4.0;
house.add(box(2.8, LPH, 1.2, stucco, -1.4, LPH / 2, -0.6));
house.add(box(2.84, 0.9, 1.24, plinthM, -1.4, 0.45, -0.6));
house.add(box(0.28, LPH - 0.9, 0.06, trimM, -0.14, 0.9 + (LPH - 0.9) / 2, 0.03)); // corner trim front
house.add(box(0.06, LPH - 0.9, 0.28, trimM, 0.03, 0.9 + (LPH - 0.9) / 2, -0.14)); // corner trim side
// roof slab with gutter overhang
house.add(box(3.1, 0.12, 1.6, blackM, -1.4 - 0.0, LPH + 0.0, -0.6 + 0.2)); // slab/gutter box ~ overhang 0.4 front
house.add(box(3.1, 0.18, 0.16, blackM, -1.35, LPH - 0.12, 0.36)); // gutter profile front
house.add(box(2.7, 0.05, 1.5, mat(0x2a2b2d, { roughness: 0.9 }), -1.4, LPH + 0.085, -0.45)); // decking/membrane
// white wooden balcony railing (front, right, left)
{
  const y0 = LPH + 0.11, hgt = 1.0;
  const rz = -0.1, rx1 = -0.12, rx0 = -2.7;
  const posts = [[rx0, rz], [-1.4, rz], [rx1, rz], [rx1, -1.1], [rx0, -1.1]];
  for (const [x, z] of posts) house.add(box(0.1, hgt, 0.1, whiteM, x, y0 + hgt / 2, z));
  const rail = (x, z, w, d) => { house.add(box(w, 0.07, d, whiteM, x, y0 + hgt, z)); house.add(box(w, 0.05, d, whiteM, x, y0 + 0.08, z)); };
  rail(-1.41, rz, 2.7, 0.11); rail(rx1, -0.6, 0.11, 1.1); rail(rx0, -0.6, 0.11, 1.1);
  for (let x = rx0 + 0.1; x < rx1; x += 0.1) house.add(box(0.035, hgt - 0.1, 0.035, whiteM, x, y0 + hgt / 2, rz));
  for (let z = -1.05; z < rz; z += 0.1) { house.add(box(0.035, hgt - 0.1, 0.035, whiteM, rx1, y0 + hgt / 2, z)); house.add(box(0.035, hgt - 0.1, 0.035, whiteM, rx0, y0 + hgt / 2, z)); }
}
// downpipe
tube([-2.95, 0, HZ1 + 0.06], [-2.95, 7.3, HZ1 + 0.06], 0.045, blackM, house);
tube([-2.95, 3.9, HZ1 + 0.06], [-2.95, 3.9, 0.3], 0.04, blackM, house);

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

// Ytterspirornas yttre kant i liv med husets hörn (x=0). Spircentrum-avstånd 3,07 x 1,40 (systemmått).
const rS = 0.024;
const TX1c = -rS, TX0c = TX1c - 3.07;           // spircentrum x
const TZ0c = 0.50 + rS, TZ1c = TZ0c + 1.40;     // 0,50 m från fasad (stuprännans överhäng)
const xs = [TX0c, TX1c], zs = [TZ0c, TZ1c];
const TOP = 5.0, DECKS = [2.0, 4.0];
const XL = TX0c - rS, XR = 0.0, ZF = TZ0c - rS, ZB = TZ1c + rS;

// standards: sole board, bottenskruv 111.040 + startkrans 201.000, spira 200.xxx
for (const x of xs) for (const z of zs) {
  tower.add(box(0.80, 0.05, 0.26, SOLE, x + (x < -1.5 ? 0.28 : -0.28), 0.025, z));
  tower.add(box(0.15, 0.012, 0.15, DIAG, x, 0.056, z));                  // fotplatta
  tube([x, 0.06, z], [x, 0.42, z], 0.016, STD, tower);                    // bottenskruv
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 6), DIAG); nut.position.set(x, 0.2, z); nut.castShadow = true; tower.add(nut);
  tube([x, 0.38, z], [x, 0.82, z], 0.0295, STD, tower);                   // startkrans
  tube([x, 0.78, z], [x, TOP, z], rS, STD, tower);                        // spira
  for (const y of [2.0, 4.0]) { const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.1, 12), STD); sl.position.set(x, y + 0.02, z); sl.castShadow = true; tower.add(sl); } // skarv
}
// rosettes (flänsar med hål) every 0,5 m
function rosette(x, y, z) {
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.01, 18), ROSE); ring.position.set(x, y, z); ring.castShadow = true; tower.add(ring);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8;
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), HOLE); h.position.set(x + Math.cos(a) * 0.045, y, z + Math.sin(a) * 0.045); tower.add(h); }
}
for (const x of xs) for (const z of zs) for (let y = 0.5; y <= 4.5; y += 0.5) if (y > 0.6) rosette(x, y, z);
for (const x of xs) for (const z of zs) rosette(x, 0.5, z);
// ledgers with wedge heads
function ledger(a, b, m = LED) {
  tube(a, b, 0.0205, m, tower);
  for (const p of [a, b]) { const h = box(0.06, 0.075, 0.06, LEDD, p[0], p[1], p[2]); tower.add(h); }
}
const ledAt = (y, ends = true) => {
  for (const z of zs) ledger([xs[0] + 0.06, y, z], [xs[1] - 0.06, y, z]);      // O-Horisontal 201.307
  if (ends) for (const x of xs) ledger([x, y, zs[0] + 0.06], [x, y, zs[1] - 0.06]); // O-Horisontal 201.140
};
[0.5, 2.0, 4.0].forEach(y => ledAt(y));
for (const d of DECKS) { ledAt(d + 0.5); ledAt(d + 1.0); }
// diagonals (204.307 outer long side; 204.140 on the ends), with couplers
function diag(p, q) { tube(p, q, 0.012, DIAG, tower); for (const c of [p, q]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), DIAG); s.position.set(...c); tower.add(s); } }
diag([xs[0], 0.5, zs[1]], [xs[1], 2.5, zs[1]]); diag([xs[1], 2.5, zs[1]], [xs[0], 4.5, zs[1]]);
diag([xs[1], 0.5, zs[0]], [xs[1], 2.5, zs[1]]); diag([xs[1], 2.5, zs[0]], [xs[1], 4.5, zs[1]]);
diag([xs[0], 0.5, zs[1]], [xs[0], 2.5, zs[0]]); diag([xs[0], 2.5, zs[1]], [xs[0], 4.5, zs[0]]);

// decks (U-Plank 32 / 308.307)
const LW = 0.61;
const wallLane = [ZF + 0.02, ZF + 0.02 + 0.73], stairLane = [ZB - 0.02 - LW, ZB - 0.02];
function planks(xa, xb, za, zb, y) {
  const n = Math.max(1, Math.round((zb - za) / 0.32)), w = (zb - za) / n;
  for (let i = 0; i < n; i++) {
    const zc = za + w * (i + 0.5), L = xb - xa - 0.01;
    tower.add(box(L, 0.045, w - 0.012, PLANK, (xa + xb) / 2, y - 0.0225, zc));
    tower.add(box(L, 0.012, 0.03, PLANKD, (xa + xb) / 2, y + 0.002, zc));              // ribbad anti-slip rand
    for (const ex of [xa, xb]) tower.add(box(0.06, 0.05, w - 0.02, PLANKD, ex + (ex === xa ? 0.03 : -0.03), y - 0.05, zc)); // plankkrokar
  }
}
function toeX(xa, xb, z, y) { tower.add(box(xb - xa, 0.15, 0.025, TOE, (xa + xb) / 2, y + 0.075, z)); }
function toeZ(za, zb, x, y) { tower.add(box(0.025, 0.15, zb - za, TOE, x, y + 0.075, (za + zb) / 2)); }
const LAND = 0.47, F1 = [-0.40, -2.60], F2 = [-2.60, -0.50];
for (const d of DECKS) {
  planks(XL + 0.03, XR - 0.03, wallLane[0], wallLane[1], d);
  toeX(XL, XR, ZF + 0.02, d);
}
planks(XL + 0.03, XL + LAND + 0.03, stairLane[0], stairLane[1], 2.0);   // vilplan +2,0 (vänster ände)
planks(-0.50, XR - 0.03, stairLane[0], stairLane[1], 4.0);               // topplan +4,0 (höger ände)
for (const d of DECKS) { toeZ(ZF + 0.02, ZB, XL + 0.01, d); toeZ(ZF + 0.02, ZB, XR - 0.01, d); toeX(XL, XR, ZB - 0.01, d); }

// U-Trappa 400.307 (aluminium) + utvändigt trappräcke 445.307
function flight(xa, xb, ya, yb) {
  const n = 12, rise = yb - ya, zc = (stairLane[0] + stairLane[1]) / 2;
  for (const z of [stairLane[0] + 0.02, stairLane[1] - 0.02]) {
    tube([xa, ya - 0.04, z], [xb, yb - 0.04, z], 0.03, ALU, tower);   // vangstycke
    tube([xa, ya - 0.1, z], [xb, yb - 0.1, z], 0.012, ALU, tower);
  }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = xa + (xb - xa) * t, y = ya + rise * (i + 1) / n, dx = Math.abs(xb - xa) / n;
    tower.add(box(dx + 0.02, 0.035, LW - 0.02, ALU, x, y - 0.02, zc));
    for (const g of [-0.2, 0, 0.2]) tower.add(box(dx * 0.7, 0.008, 0.012, PLANKD, x, y, zc + g * LW / 0.61 * 0.8));
    tower.add(box(0.025, 0.03, LW - 0.02, ALU, x + (xb > xa ? 1 : -1) * (dx / 2 + 0.012), y - 0.02, zc)); // trappnos
  }
  const hz = [stairLane[0] + 0.01, stairLane[1] - 0.01];
  for (const z of hz) {
    tube([xa, ya + 0.95, z], [xb, yb + 0.95, z], 0.02, LED, tower);
    tube([xa, ya + 0.5, z], [xb, yb + 0.5, z], 0.014, LED, tower);
    for (const t of [0.04, 0.35, 0.65, 0.96]) { const x = xa + (xb - xa) * t, y = ya + rise * t; tube([x, y - 0.02, z], [x, y + 0.95, z], 0.014, LED, tower); }
  }
}
flight(F1[0], F1[1], 0.0, 2.0);
flight(F2[0], F2[1], 2.0, 4.0);
// guardrails around stairwell openings
{
  const zm = (wallLane[1] + stairLane[0]) / 2;
  for (const y of [4.5, 5.0]) tube([XL + 0.02, y, zm], [-0.50, y, zm], 0.018, LED, tower);
  tube([-0.50, 4.0, zm], [-0.50, 5.0, zm], 0.015, LED, tower);
  for (const y of [2.5, 3.0]) tube([XL + 0.02, y, zm], [-2.6, y, zm], 0.018, LED, tower);
  tube([-2.6, 2.0, zm], [-2.6, 3.0, zm], 0.015, LED, tower);
  toeX(XL, XL + LAND, stairLane[0], 2.0); toeX(-0.5, XR, stairLane[0], 4.0);
}
// väggstag +3,5 on the inner standards (fasta kopplingar strax under tvärbommen)
for (const x of xs) {
  tube([x, 3.5, zs[0]], [x, 3.5, 0.0], 0.02, DIAG, tower);
  tower.add(box(0.12, 0.12, 0.012, DIAG, x, 3.5, 0.006));
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), DIAG); c.position.set(x, 3.5, zs[0]); tower.add(c);
}
// corner reference line at the house corner
{
  const m = new THREE.LineDashedMaterial({ color: 0xd32f2f, dashSize: 0.15, gapSize: 0.1 });
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.0, 2.3), new THREE.Vector3(0, 5.6, 2.3), new THREE.Vector3(0, 5.6, 0), new THREE.Vector3(0, 0, 0)]);
  const l = new THREE.Line(g, m); l.computeLineDistances(); l.name = 'dim'; scene.add(l);
}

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
dline([TX0c, 0.02, 2.35], [TX1c, 0.02, 2.35]); label('3,07 m', -1.55, 0.35, 2.35, 0.8);
dline([0.45, 0.02, TZ0c], [0.45, 0.02, TZ1c]); label('1,40 m', 0.95, 0.35, 1.2, 0.8);
label('+4,0 topplan', -3.3, 4.0, 2.25, 0.8); label('+5,0 räcke', -3.3, 5.1, 2.25, 0.8);
label('+2,0 vilplan', -3.3, 2.0, 2.25, 0.8);
label('Ytterspiror i liv med hörnet', 0.9, 5.8, 1.6, 1.05);
label('Takterrass ≈ +4,0', -1.4, 6.1, -0.3, 0.9, '#1f6f6b');

// ---------- views ----------
const views = {
  'Som fotot': { p: [-1.6, 1.7, 15.5], t: [-1.3, 2.9, 0], fov: 40 },
  'Från höger': { p: [10.5, 3.2, 6.0], t: [-1.2, 2.3, 0.8], fov: 45 },
  'Från vänster': { p: [-9.5, 3.0, 7.5], t: [-1.2, 2.5, 0.8], fov: 45 },
  'Nära': { p: [-1.0, 2.2, 7.0], t: [-1.5, 2.6, 1.0], fov: 45 },
  'Uppifrån': { p: [-1.2, 11, 5.5], t: [-1.5, 2.0, 0.5], fov: 45 },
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
const bp = document.createElement('button'); bp.className = 'alt'; bp.textContent = 'Delar';
bp.onclick = () => { const p = document.getElementById('parts'); p.style.display = p.style.display === 'block' ? 'none' : 'block'; }; bar.appendChild(bp);
const q = new URLSearchParams(location.search);
if (q.get('noinfo')) document.body.classList.add('noinfo');
setView(q.get('vy') && views[q.get('vy')] ? q.get('vy') : 'Från höger');
if (q.get('nodim')) scene.traverse(o => { if (o.name === 'dim') o.visible = false; });
if (q.get('compact') || innerWidth < 700) document.body.classList.add('compact');
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
let frames = 0;
(function loop() { controls.update(); renderer.render(scene, camera); if (++frames === 5) window.__ready = true; requestAnimationFrame(loop); })();

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Basílica de Chiquinquirá: modelada a partir de fotos frontales y medidas sobre la imagen satelital (metros).
// Eje local: +Z = fachada (hacia la plaza), +X = norte. Origen: punto medio entre las torres.
export function buildBasilica(U) {
  const bins = {};
  const add = (m, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)); M.setPosition(x, y, z);
    g.applyMatrix4(M); (bins[m] ||= []).push(g);
  };
  const box = (m, w, h, d, x, y, z, ry = 0) => add(m, new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, ry);
  const cyl = (m, r1, r2, h, x, y, z, n = 20) => add(m, new THREE.CylinderGeometry(r2, r1, h, n), x, y + h / 2, z);
  const lathe = (m, pts, x, y, z, n = 32) => add(m, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n), x, y, z);
  const extr = (m, sh, d, x, y, z, ry = 0) => add(m, new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 20 }), x, y, z, ry);
  // cornisa escalonada alrededor de una planta rectangular
  const cornice = (w, d, x, y, z, s = 1, m = 'cream') => { [[.12, .22], [.3, .2], [.52, .16], [.62, .12]].reduce((h, [o, t], i) => { box(i == 1 ? 'yellow' : m, w + 2 * o * s, t * s, d + 2 * o * s, x, y + h, z); return h + t * s; }, 0); };
  const dentils = (w, x, y, z, m = 'cream') => { for (let i = -w / 2 + .2; i < w / 2; i += .42) box(m, .2, .2, .18, x + i, y, z); };
  const capital = (x, y, z, r) => { lathe('bronze', [[r * .92, 0], [r * 1.05, .12], [r * .95, .3], [r * 1.25, .55], [r * 1.05, .62], [r * 1.5, 1]], x, y, z, 12); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; box('bronze', r * .45, .34, r * .3, x + Math.sin(a) * r * 1.18, y + (k % 2 ? .25 : .6), z + Math.cos(a) * r * 1.18, a); } box('bronze', r * 2.7, .13, r * 2.7, x, y + 1, z); };
  const pil = (w, h, d, x, y, z, ry = 0) => { // pilastra estriada con capitel
    const c = Math.cos(ry), s = Math.sin(ry), P = (a, b) => [x + a * c + b * s, z - a * s + b * c];
    box('white', w, h - .95, d, x, y, z, ry); for (let i = -1; i <= 1; i++) { const p = P(i * w * .28, d / 2); box('cream', w * .13, h - 1.6, .07, p[0], y + .35, p[1], ry); }
    box('cream', w * 1.25, .35, d * 1.5, x, y, z, ry); box('bronze', w * 1.1, .4, d * 1.5, x, y + h - .95, z, ry); box('bronze', w * 1.4, .42, d * 2, x, y + h - .55, z, ry); box('cream', w * 1.55, .13, d * 2.2, x, y + h - .13, z, ry);
  };
  const archShape = (w, h) => { const s = new THREE.Shape(), r = w / 2; s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, Math.PI, false); s.lineTo(-r, 0); return s; };
  // hueco con marco: panel oscuro + arquivolta en relieve
  const arch = (w, h, x, y, z, ry = 0, fr = .28, dark = 'dark', fm = 'cream') => {
    const o = archShape(w + 2 * fr, h + fr); o.holes.push(new THREE.Path(archShape(w, h).getPoints(20)));
    const c = Math.cos(ry), s = Math.sin(ry); extr(fm, o, .26, x, y, z, ry); extr(dark, archShape(w, h), .05, x + s * .02, y, z + c * .02, ry);
  };
  const oculus = (r, x, y, z, ry = 0, m = 'dark') => { const c = Math.cos(ry), s = Math.sin(ry); add('white', new THREE.TorusGeometry(r * 1.18, r * .22, 8, 28), x + s * .06, y, z + c * .06, ry); add(m, new THREE.CircleGeometry(r, 28), x + s * .07, y, z + c * .07, ry); };
  const statue = (x, y, z, h, m = 'white') => {
    const s = h / 3; box(m, 1.05 * s, .35 * s, 1.05 * s, x, y, z);
    lathe(m, [[.5, 0], [.46, .3], [.36, .9], [.4, 1.3], [.43, 1.65], [.33, 1.9], [.12, 2.02], [.1, 2.1]].map(p => [p[0] * s, p[1] * s]), x, y + .35 * s, z, 14);
    add(m, new THREE.SphereGeometry(.2 * s, 12, 10), x, y + 2.6 * s, z); add(m, new THREE.SphereGeometry(.25 * s, 10, 8, 0, 6.3, 0, 1.7), x, y + 2.64 * s, z - .04 * s);
    add(m, new THREE.CapsuleGeometry(.11 * s, .5 * s, 3, 8), x + .3 * s, y + 1.75 * s, z + .2 * s, 0, 1, .4); add(m, new THREE.CapsuleGeometry(.11 * s, .5 * s, 3, 8), x - .3 * s, y + 1.75 * s, z + .2 * s, 0, 1, -.4);
    add('bronze', new THREE.TorusGeometry(.3 * s, .03 * s, 6, 20), x, y + 2.65 * s, z - .1 * s);
  };
  const lantern = (x, y, z, r, h, cross = true) => { // linterna octogonal
    cyl('cream', r * 1.25, r * 1.2, h * .1, x, y, z, 8); cyl('dark', r * .72, r * .72, h * .55, x, y + h * .1, z, 8);
    for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; box('cream', r * .3, h * .55, r * .3, x + Math.sin(a) * r * .86, y + h * .1, z + Math.cos(a) * r * .86, a); }
    cyl('cream', r * 1.2, r * 1.3, h * .1, x, y + h * .63, z, 8); lathe('white', [[r * 1.15, 0], [r * .75, h * .1], [r * .35, h * .24], [r * .2, h * .3]], x, y + h * .73, z, 8);
    add('bronze', new THREE.SphereGeometry(r * .34, 12, 10), x, y + h * 1.09, z);
    if (cross) { box('bronze', .07, r * 1.5, .07, x, y + h * 1.12, z); box('bronze', .07, .07, r * .75, x, y + h * 1.12 + r * 1, z); } else cyl('bronze', .035, .015, r * 2.6, x, y + h * 1.12, z, 6);
  };
  const dome = (x, y, z, r, h, drum, ribs, lh, cross) => {
    cyl('cream', r * 1.06, r * 1.06, .22, x, y, z, 40); cyl('white', r * 1.0, r * 1.0, drum, x, y, z, 40);
    for (let k = 0; k < 8; k++) { const a = (k + .5) * Math.PI / 4; add('dark', new THREE.CircleGeometry(drum * .27, 16), x + Math.sin(a) * r * 1.012, y + drum * .55, z + Math.cos(a) * r * 1.012, a); add('cream', new THREE.TorusGeometry(drum * .3, .05, 6, 16), x + Math.sin(a) * r * 1.01, y + drum * .55, z + Math.cos(a) * r * 1.01, a); }
    cyl('cream', r * 1.04, r * 1.07, .28, x, y + drum - .1, z, 40);
    const p = []; for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI / 2; p.push([Math.max(.01, Math.cos(t) ** .92 * r), Math.sin(t) * h]); } lathe('dome', p, x, y + drum + .12, z, 48);
    for (let k = 0; k < ribs; k++) { const a = k * Math.PI * 2 / ribs; const c = new THREE.CatmullRomCurve3(p.slice(0, 18).map(q => new THREE.Vector3(Math.sin(a) * q[0] * 1.004, q[1], Math.cos(a) * q[0] * 1.004))); add('cream', new THREE.TubeGeometry(c, 14, r * .045, 5), x, y + drum + .12, z); }
    lantern(x, y + drum + h - .1, z, r * .235, lh, cross);
  };
  const urn = (x, y, z) => { box('cream', .75, .25, .75, x, y, z); cyl('yellow', .42, .26, 1, x, y + .25, z, 4); box('white', .6, .12, .6, x, y + 1.25, z); lathe('white', [[.1, 0], [.28, .25], [.24, .5], [.12, .8], [.01, 1.05]], x, y + 1.35, z, 8); };
  const H = { base: 1.8, belt: 11.2, mid: 14.6, cap: 19.9, c2: 20.1, top: 24.9 };
  // ---------- torres
  for (const s of [-1, 1]) {
    const x = s * 11.7, z = 0, w = 7.5, u = 6.9;
    box('granite', w + .5, H.base, w + .5, x, 0, z); box('yellow', w, H.belt - H.base, w, x, H.base, z);
    for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let y = H.base, i = 0; y < H.belt - .3; y += .78, i++) { const L = i % 2 ? 1.05 : 1.55; box('cream', L, .68, L, x + cx * (w / 2 + .1 - L / 2), y, z + cz * (w / 2 + .1 - L / 2)); }
    cornice(w, w, x, H.belt, z, 1);
    box('yellow', u, H.top - H.belt, u, x, H.belt, z);
    for (let y = H.belt + .8, i = 0; y < H.mid - .4; y += .62, i++) box('cream', u + .16, .5, u + .16, x, y, z);
    cornice(u, u, x, H.mid, z, .55); cornice(u, u, x, H.c2, z, 1.05); cornice(u, u, x, H.top, z, 1.25); box('roof', u + 1, .1, u + 1, x, H.top + .86, z);
    for (let f = 0; f < 4; f++) {
      const ry = f * Math.PI / 2, sx = Math.sin(ry), cz = Math.cos(ry), at = (a, d) => [x + a * cz + d * sx, z - a * sx + d * cz];
      if (f == (s > 0 ? 3 : 1)) continue; // cara que toca la nave
      let p;
      for (const a of [-1.05, 1.05]) { p = at(a, w / 2); oculus(.45, p[0], 8.8, p[1], ry); }
      p = at(0, w / 2); arch(1.15, 3.1, p[0], 3.1, p[1], ry, .16, 'niche'); if (f == 0) statue(p[0], 3.1, p[1] + .35, 2.1, 'relief');
      for (const a of [-1, 1]) { const q = at(a * .95, w / 2 + .16); box('white', .26, 3.1, .3, q[0], 2.9, q[1], ry); }
      { const t = new THREE.Shape(); t.moveTo(-1.45, 0); t.lineTo(1.45, 0); t.lineTo(0, .95); extr('cream', t, .4, p[0], 6.1, p[1], ry); const b = at(0, w / 2 + .2); box('white', 2.6, .22, .5, b[0], 2.72, b[1], ry); }
      p = at(0, u / 2 + .06); arch(1.25, 3, p[0], H.belt + 1, p[1], ry, .3); arch(1.25, 2.7, p[0], H.cap - 2.9, p[1], ry, .3);
      for (const a of [-1, 1]) { const q = at(a * (u / 2 - .5), u / 2 + .1); pil(.8, H.cap - H.mid - .5, .3, q[0], H.mid + .5, q[1], ry); }
      p = at(0, u / 2 + .05); box('cream', 4.7, 2.2, .1, p[0], H.c2 + 1.25, p[1], ry); const p2 = at(0, u / 2 + .09); box('yellow', 4.45, 1.95, .1, p2[0], H.c2 + 1.37, p2[1], ry);
      p = at(0, u / 2 + .16);
      if (s > 0) { add('clock', new THREE.CircleGeometry(.98, 40), p[0] + sx * .05, H.c2 + 2.35, p[1] + cz * .05, ry); add('cream', new THREE.TorusGeometry(1.02, .1, 8, 36), p[0], H.c2 + 2.35, p[1], ry); } else oculus(.78, p[0], H.c2 + 2.35, p[1], ry);
    }
    // campana
    lathe('bronze', [[.42, 0], [.32, .2], [.25, .55], [.1, .75], [.01, .8]], x, H.cap - 2, z + u / 2 - .05, 14);
    dome(x, H.top + .9, z, 3.05, 4.1, 1.05, 8, 2.1, false);
    // murales de la fachada
    { const g = new THREE.PlaneGeometry(3, 6.6); add(s > 0 ? 'mural1' : 'mural0', g, x, 14.9, u / 2 + .42); box('muralf', 3.45, 7.05, .12, x, 11.38, u / 2 + .33); }
  }
  // ---------- cuerpo central de fachada
  const FZ = 2.6;
  box('granite', 16.4, 1.8, 1.2, 0, 0, FZ - .3); box('white', 16.2, 11.6, 1, 0, 1.4, FZ - .5);
  arch(2.6, 5.9, 0, .25, FZ + .05, 0, .32, 'door', 'tile'); for (const s of [-1, 1]) { arch(2, 5.4, s * 5.6, .25, FZ + .05, 0, .28, 'door', 'tile'); box('cream', 1.7, 2.9, .2, s * 5.6, 6.9, FZ + .05); box('dark', 1.25, 2.4, .2, s * 5.6, 7.15, FZ + .1); }
  oculus(1.1, 0, 8.6, FZ + .05); for (const s of [-1, 1]) { box('relief', 1.1, 6.6, .12, s * 2.95, 2.4, FZ + .06); for (const a of [2.05, 3.95, 7.4]) pil(.7, 8.6, .3, s * a, 1.8, FZ + .1); }
  for (const s of [-1, 0, 1]) box('jade', .5, .6, .3, s * 5.6, s ? 5.5 : 6.05, FZ + .22);
  // pórtico
  const PZ = 8.6, PH = 10.1;
  box('granite', 21, .25, 7.4, 0, 0, 5.8); box('granite', 21.6, .12, 8, 0, 0, 5.9);
  for (const px of [-8.3, -2.85, 2.85, 8.3]) { box('granite', 1.65, .5, 1.65, px, .2, PZ); lathe('white', [[.78, 0], [.8, .15], [.66, .28], [.7, .42], [.6, .5]], px, .7, PZ, 24); lathe('yellow', [[.57, 0], [.565, 2.5], [.53, 5], [.46, 8]], px, 1.1, PZ, 28); capital(px, 8.95, PZ, .5); }
  box('yellow', 18.6, .95, 1.1, 0, PH, PZ); for (const s of [-1, 1]) box('yellow', 1.1, .95, 6, s * 8.75, PH, 5.6); box('woodc', 16.6, .15, 5.6, 0, PH + .7, 5.5);
  for (const a of [-5.6, 0, 5.6]) box('bronze', 4, .12, 1.3, a, PH + .56, 5.4);
  box('relief', 18.7, .55, 6.7, 0, PH + .95, 5.55); box('cream', 19, .15, 7, 0, PH + 1.5, 5.6); dentils(18.8, 0, PH + 1.66, PZ + .72); box('yellow', 18.8, .24, 6.9, 0, PH + 1.65, 5.6); box('cream', 19.7, .2, 7.5, 0, PH + 1.88, 5.65); box('yellow', 20.3, .22, 7.9, 0, PH + 2.08, 5.7); box('cream', 20.6, .12, 8.2, 0, PH + 2.3, 5.7);
  const PY = PH + 2.42, PA = 4.9;
  { const t = new THREE.Shape(); t.moveTo(-9.3, 0); t.lineTo(9.3, 0); t.lineTo(0, PA - .35); extr('pedim', t, 5.6, 0, PY, 3); }
  for (const s of [-1, 1]) { // cornisas inclinadas y techo de teja
    const L = Math.hypot(10.3, PA), a = Math.atan2(PA, 10.3); const slope = (m, t, d, off, z, k = 1) => { const g = new THREE.BoxGeometry(L * k, t, d); add(m, g, s * 5.15 - s * Math.sin(-a) * -off * 0, PY + PA / 2 + off, z, 0, 0, -s * a); };
    slope('yellow', .32, .8, -.18, PZ + .35); slope('cream', .16, 1.15, .06, PZ + .3); slope('cream', .12, .9, -.42, PZ + .2, .97); slope('yellow', .1, 1.3, .2, PZ + .3); slope('tejas', .2, 6.6, .28, 5.6);
    for (let i = 1; i < 22; i++) { const t = i / 22; box('cream', .2, .2, .2, s * 10.1 * t, PY + PA * (1 - t) - .62, PZ + .58); }
  }
  // remate superior (espadaña)
  const EZ = 1.2; box('yellow', 17, 3, 3, 0, 12.6, .6); cornice(15.6, 2.4, 0, 14.9, .8, .7);
  box('yellow', 13.2, 6.2, 1.8, 0, 15, .4); box('yellow', 6.8, 8.4, 2, 0, 15, .5); for (const s of [-1, 1]) { pil(.95, 5.6, .4, s * 5.7, 15.4, EZ + .3); box('relief', 1.25, 4.6, .1, s * 4.4, 15.8, EZ + .13); lathe('yellow', [[.5, 0], [.5, 2], [.43, 4.8]], s * 2.95, 15.5, EZ + .75, 20); capital(s * 2.95, 20.2, EZ + .75, .42); cornice(2.6, 2.3, s * 5.6, 21, .5, .85); box('cream', 1.5, .5, 1.5, s * 5.7, 21.6, .6); statue(s * 5.7, 22, .6, 2.9); box('yellow', 1.7, .75, 2.4, s * 2.95, 21.25, .9); cornice(1.7, 2.4, s * 2.95, 21.9, .9, .5); }
  box('relief', 3.9, 5.6, .15, 0, 15.6, EZ + .32); arch(1.7, 3.9, 0, 16.4, EZ + .42, 0, .25, 'niche'); statue(0, 16.5, EZ + .75, 2.8, 'relief');
  { const o = new THREE.Shape(); o.absarc(0, 0, 3.95, 0, Math.PI, false); o.lineTo(-3.95, 0); extr('relief', o, 1.6, 0, 21.9, -.2);
    const ring = (r1, r2, d, z, m) => { const q = new THREE.Shape(); q.absarc(0, 0, r1, 0, Math.PI, false); q.absarc(0, 0, r2, Math.PI, 0, true); const g = new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 30 }); g.scale(1, .82, 1); add(m, g, 0, 22, z); }; ring(4.3, 3.7, 2.4, -.2, 'yellow'); ring(4.6, 4.2, 2.8, -.3, 'cream'); ring(3.75, 3.45, 2.1, -.2, 'cream');
    for (const s of [-1, 1]) add('cream', new THREE.TorusGeometry(.38, .16, 8, 20), s * .95, 25.35, 2.4); box('cream', .9, 1.3, 2.6, 0, 24.6, 1); box('cream', 1.8, .45, 1.8, 0, 25.75, .8); statue(0, 26.1, .8, 3.4); }
  for (const s of [-1, 1]) { // volutas
    add('cream', new THREE.TorusGeometry(.62, .2, 8, 24), s * 7.7, 15.95, EZ + .3); add('cream', new THREE.TorusGeometry(.3, .16, 8, 18), s * 7.7, 15.95, EZ + .3); add('cream', new THREE.TorusGeometry(1.15, .2, 8, 18, 1.7), s * 7.2, 17.6, EZ + .3, 0, 0, s > 0 ? 3.1 : 4.6); }
  // ---------- naves
  const NZ0 = -3, NL = 32, NW = 20, NH = 12.2, zc = NZ0 - NL / 2;
  box('granite', NW + .4, 1.6, NL, 0, 0, zc); box('yellow', NW, NH, NL, 0, 0, zc); cornice(NW, NL, 0, 8.6, zc, .8); cornice(NW, NL, 0, NH - .4, zc, .9); box('ocre', NW, .1, NL, 0, NH + .35, zc);
  for (const s of [-1, 1]) { box('cream', .35, 1, NL, s * (NW / 2 + .1), NH + .3, zc); for (let i = 0; i < 7; i++) { const z = NZ0 - 2 - i * 4.7; urn(s * (NW / 2 + .1), NH + 1.3, z); pil(.95, 6.9, .4, s * (NW / 2 + .2), 1.7, z, s * Math.PI / 2); box('cream', .3, 2.4, .8, s * (NW / 2 + .05), 9.5, z); if (i < 6) { arch(1.5, 3.8, s * (NW / 2 + .03), 3.4, z - 2.35, s * Math.PI / 2, .25, 'glass'); box('cream', .16, 1.3, 2.3, s * (NW / 2 + .06), 9.9, z - 2.35); box('dark', .18, .95, 1.9, s * (NW / 2 + .06), 10.07, z - 2.35); } }
    if (s < 0) for (const z of [-15.5, -26]) { cyl('yellow', 2.1, 2.1, 5.2, s * NW / 2, 0, z, 28); cyl('cream', 2.3, 2.3, .45, s * NW / 2, 5.1, z, 28); lathe('cream', [[2.1, 0], [1.75, .8], [1, 1.4], [.01, 1.65]], s * NW / 2, 5.5, z, 28); } }
  for (const [cx, r, h] of [[0, 3.7, 3], [-6.7, 2.9, 2.1], [6.7, 2.9, 2.1]]) { // bóvedas de cañón con cupulines
    const g = new THREE.CylinderGeometry(1, 1, NL, 32, 1, false, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); g.scale(r, h, 1); add('vault', g, cx, NH + .3, zc);
    for (let b = 0; b <= 3; b++) { const q = new THREE.CylinderGeometry(1, 1, .7, 32, 1, false, -Math.PI / 2, Math.PI); q.rotateX(-Math.PI / 2); q.scale(r + .16, h + .16, 1); add('vaultr', q, cx, NH + .3, NZ0 - .4 - b * (NL - .8) / 3); if (b < 3) lantern(cx, NH + .2 + h, NZ0 - 5.6 - b * 10.4, .82, 2.6, false); }
  }
  // ---------- crucero con tres cúpulas y presbiterio
  const TZ = -39.5; box('granite', 22.4, 1.6, 9.6, 0, 0, TZ); box('yellow', 22, 14.4, 9, 0, 0, TZ); cornice(22, 9, 0, 8.6, TZ, .8); cornice(22, 9, 0, 13.7, TZ, 1); box('vault', 21.6, .15, 8.6, 0, 14.55, TZ);
  for (const s of [-1, 1]) { for (const z of [-3.6, 3.6]) { pil(1.1, 6.9, .5, s * 11.2, 1.7, TZ + z, s * Math.PI / 2); urn(s * 10.7, 14.5, TZ + z * 1.1); } box('cream', .25, 1.7, 4.6, s * 11, 10.3, TZ); box('dark', .3, 1.2, 4, s * 11, 10.55, TZ); arch(1.7, 3.8, s * 11.02, 2.2, TZ, s * Math.PI / 2, .3, 'dark'); const t = new THREE.Shape(); t.moveTo(-1.7, 0); t.lineTo(1.7, 0); t.lineTo(0, 1); extr('cream', t, .35, s * 11, 6.3, TZ, s * Math.PI / 2); dome(s * 6.9, 14.6, TZ, 2.75, 3.5, 1, 8, 2.3, true); }
  dome(0, 14.6, TZ, 4.1, 4.9, 1.3, 12, 4, true);
  box('yellow', 21, 11.4, 8, 0, 0, -47.9); cornice(21, 8, 0, 10.8, -47.9, .8); box('vault', 20.6, .12, 7.6, 0, 11.5, -47.9); for (const s of [-1, 1]) for (const z of [-45.8, -49.8]) { box('cream', .2, 2.6, 1.7, s * 10.5, 4, z); box('glass', .24, 2.2, 1.3, s * 10.5, 4.2, z); }
  // casa parroquial con patio y techo de tejas
  const AZ = -63, aw = 22, ad = 22, h = 6.6; for (const [w, d, x, z] of [[aw, 6.5, 0, AZ + 7.75], [aw, 6.5, 0, AZ - 7.75], [6.5, 9.2, -7.75, AZ], [6.5, 9.2, 7.75, AZ]]) { box('peach', w, h, d, x, 0, z); }
  for (let i = -4; i <= 4; i++) for (const y of [.9, 4]) { box('dark', 1.1, 1.8, .1, i * 2.3, y, AZ - 11.03); for (const s of [-1, 1]) box('dark', .1, 1.8, 1.1, s * 11.03, y, AZ + i * 2.2); }
  { const o = 11.7, p = 4.2, top = h + 1.9, m = 7.9; const v = (x, y, z) => [x, y, z]; const quad = (a, b, c, d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); const L = Math.hypot(b[0] - a[0], b[2] - a[2]); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L / 3, 0, L / 3, 1.3, 0, 0, L / 3, 1.3, 0, 1.3], 2)); g.computeVertexNormals(); add('tejas2', g, 0, 0, AZ); };
    for (let k = 0; k < 4; k++) { const R = (x, z) => { for (let i = 0; i < k; i++) [x, z] = [z, -x]; return [x, z]; }; const V = (x, y, z) => { const r = R(x, z); return [r[0], y, r[1]]; }; quad(V(-o, h, o), V(o, h, o), V(m, top, m), V(-m, top, m)); quad(V(m, top, m), V(p, h + .3, p), V(-p, h + .3, p), V(-m, top, m)); } }
  // ---------- materiales
  const N = U.plaster; const mk = (c, r = .85, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, bumpMap: N, bumpScale: .6, ...o });
  const M = { yellow: mk(0xd9ab66, .9, { map: U.stain }), cream: mk(0xeadfc4), white: mk(0xf0ece2, .85, { map: U.stain }), dome: mk(0xf1efe9, .6, { map: U.stain }), vault: mk(0xe9e2d2, .95, { map: U.stain }), vaultr: mk(0xe2d9c6), ocre: mk(0xc78f5c, 1), roof: mk(0xc9bfa9), granite: mk(0x9c7a6c, .6), bronze: mk(0x3a302a, .5, { metalness: .4 }), dark: mk(0x17151a, .35), glass: mk(0x1c2430, .15), door: mk(0x2a211b, .6, { bumpMap: null, map: U.door }), niche: mk(0xc79d5a), relief: mk(0xcfc4ac, .95, { map: U.relief, bumpMap: U.relief, bumpScale: 3 }), pedim: mk(0xd9cfb9, .95, { map: U.pedim, bumpMap: U.pedim, bumpScale: 3 }), tile: mk(0xd6dccb), jade: mk(0x7fc4ae, .5), woodc: mk(0x4b3626), tejas: mk(0x8a4a33, .9, { map: U.tejas }), tejas2: mk(0xd07a4a, .9, { map: U.tejas, side: 2 }), peach: mk(0xe0b27c), clock: mk(0xffffff, .4, { map: U.clock, bumpMap: null }), mural0: mk(0xffffff, .7, { map: U.mural0, bumpMap: null }), mural1: mk(0xffffff, .7, { map: U.mural1, bumpMap: null }), muralf: mk(0x7a5a34, .7, { map: U.relief }) };
  const G = new THREE.Group(); for (const k in bins) { const g = mergeGeometries(bins[k]); if (k == 'pedim' || k == 'relief' || ['yellow', 'white', 'dome', 'vault', 'tejas', 'granite', 'cream'].includes(k)) worldUV(g, k == 'pedim' ? 0 : k == 'relief' ? 2.4 : k == 'tejas' ? 3 : 7); const m = new THREE.Mesh(g, M[k]); m.castShadow = m.receiveShadow = true; m.name = k; G.add(m); }
  G.userData.mats = M; return G;
}
function worldUV(g, s) { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { let a, b; const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); if (s == 0) { a = p.getX(i) / 18.6 + .5; b = (p.getY(i) - 12.52) / 4.6; } else { if (ny > .8) { a = p.getX(i); b = p.getZ(i); } else if (nx > .7) { a = p.getZ(i); b = p.getY(i); } else { a = p.getX(i); b = p.getY(i); } a /= s; b /= s; } u[2 * i] = a; u[2 * i + 1] = b; } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }

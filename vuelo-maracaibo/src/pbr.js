// Texturas PBR generadas por código: relieve -> normales, rugosidad y albedo.
// Cada capa guarda (normal x, normal y, rugosidad, albedo) en un arreglo de texturas.
import * as THREE from 'three';
import { rng } from './textures.js';
export const CAPA = { friso: 0, concreto: 1, asfalto: 2, adoquin: 3, hierba: 4, zinc: 5 };
const N = 512, NN = N * N;
function ruido(sem, base, oct, gan = .5) { const r = rng(sem), o = new Float32Array(NN); let am = 1, tot = 0; for (let k = 0; k < oct; k++) { const m = base << k; if (m > N) break; const g = Float32Array.from({ length: m * m }, r), ix = new Int32Array(N), jx = new Int32Array(N), fx = new Float32Array(N); for (let x = 0; x < N; x++) { const f = x / N * m, i = f | 0, t = f - i; ix[x] = i; jx[x] = (i + 1) % m; fx[x] = t * t * (3 - 2 * t); } for (let y = 0; y < N; y++) { const a = ix[y] * m, b = jx[y] * m, v = fx[y]; for (let x = 0; x < N; x++) { const i = ix[x], j = jx[x], u = fx[x]; o[y * N + x] += am * ((g[a + i] * (1 - u) + g[a + j] * u) * (1 - v) + (g[b + i] * (1 - u) + g[b + j] * u) * v); } } tot += am; am *= gan; } for (let i = 0; i < NN; i++) o[i] /= tot; return o; }
// distancia a la celda más cercana y borde entre celdas (piedra, grava, grietas)
function celdas(sem, m) { const r = rng(sem), px = Float32Array.from({ length: m * m }, r), py = Float32Array.from({ length: m * m }, r), id = Float32Array.from({ length: m * m }, r), F = new Float32Array(NN), B = new Float32Array(NN), I = new Float32Array(NN); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * m, Y = y / N * m, a = X | 0, b = Y | 0; let d1 = 9, d2 = 9, k = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const o = ((b + j + m) % m) * m + (a + i + m) % m, dx = a + i + px[o] - X, dy = b + j + py[o] - Y, e = Math.sqrt(dx * dx + dy * dy); if (e < d1) { d2 = d1; d1 = e; k = o; } else if (e < d2) d2 = e; } const q = y * N + x; F[q] = d1; B[q] = d2 - d1; I[q] = id[k]; } return { F, B, I }; }
const S = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function texturasPBR(aniso) {
  const f1 = ruido(1, 8, 6, .62), f2 = ruido(2, 4, 5), f3 = ruido(3, 64, 3, .7), f4 = ruido(4, 3, 7, .6), g = celdas(5, 72), gr = celdas(6, 5), gr2 = celdas(7, 26), dat = new Uint8Array(NN * 4 * 6);
  const capas = [
    // friso salpicado con parches gastados
    i => { const p = S(.60, .66, f4[i]), h = f3[i] * .55 + f1[i] * .5 - p * .35; return [h, .84 + .12 * f1[i] - .1 * p, .5 + (f1[i] - .5) * .35 - p * .10, 1.6]; },
    // concreto con poros, manchas y grietas
    i => { const c = 1 - S(.0, .022, gr.B[i] + (f1[i] - .5) * .05), po = S(.16, .05, gr2.F[i]) * S(.6, .8, gr2.I[i]); return [f1[i] * .35 + f3[i] * .2 - c * .7 - po * .5, .80 + .16 * f2[i], .5 + (f4[i] - .5) * .55 - c * .22 - po * .12, 1.7]; },
    // asfalto: agregado, desgaste y grietas
    i => { const c = 1 - S(.0, .018, gr.B[i] + (f1[i] - .5) * .07), a = S(.62, .15, g.F[i]); return [a * .75 + f1[i] * .25 - c * .9, .70 + .25 * g.I[i] * a + .05, .46 + (g.I[i] - .5) * .34 * a + (f4[i] - .5) * .25 - c * .24, 2.1]; },
    // adoquín 8 x 16 con junta
    i => { const x = i % N / N * 8, y = (i / N | 0) / N * 16, k = y | 0, X = x + (k & 1) * .5, a = X - Math.floor(X), b = y - k, j = S(.0, .05, Math.min(a, 1 - a)) * S(.0, .10, Math.min(b, 1 - b)), t = (Math.sin((Math.floor(X) % 8) * 12.98 + k * 78.2) * 43758.5) % 1; return [j * .9 + f3[i] * .12 + Math.abs(t) * .12, .93 - .22 * j + .1 * f1[i], .30 + .22 * j + (Math.abs(t) - .5) * .13 + (f1[i] - .5) * .2, 2.6]; },
    // hierba y tierra
    i => { const v = f3[i] * .6 + f1[i] * .5; return [v, .92, .5 + (v - .5) * .95 + (f4[i] - .5) * .2, 3]; },
    // lámina acanalada con óxido
    i => { const x = i % N / N * 16, w = .5 + .5 * Math.cos(x * 6.28318), o = S(.52, .70, f4[i]); return [w * 1.6 + f3[i] * .05 * o, .42 + .42 * o + .1 * f1[i], .5 + (w - .5) * .16 - o * .16, 2.2]; }];
  const H = new Float32Array(NN); capas.forEach((c, l) => { let k = 1; const R = new Float32Array(NN), A = new Float32Array(NN); for (let i = 0; i < NN; i++) { const e = c(i); H[i] = e[0]; R[i] = e[1]; A[i] = e[2]; k = e[3]; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * k, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * k, q = 1 / Math.sqrt(dx * dx + dy * dy + 1), o = (l * NN + i) * 4; dat[o] = 127.5 - 127.5 * dx * q; dat[o + 1] = 127.5 - 127.5 * dy * q; dat[o + 2] = Math.min(255, Math.max(0, R[i] * 255)); dat[o + 3] = Math.min(255, Math.max(0, A[i] * 255)); } });
  const t = new THREE.DataArrayTexture(dat, N, N, 6); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

// 분자 좌표 계산. 결합 길이와 각도는 표준 펩타이드 값, 단위는 옹스트롬(Å).
const RAD = Math.PI / 180, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** a-b-c 다음 원자. 결합 길이, 각 b-c-d, 이면각 a-b-c-d */
export function place(a, b, c, len, ang, dih) { const u = unit(sub(c, b)), n = unit(cross(sub(b, a), u)), m = cross(n, u), s = Math.sin(ang * RAD) * len, x = -Math.cos(ang * RAD) * len, y = Math.cos(dih * RAD) * s, z = Math.sin(dih * RAD) * s; return [c[0] + u[0] * x + m[0] * y + n[0] * z, c[1] + u[1] * x + m[1] * y + n[1] * z, c[2] + u[2] * x + m[2] * y + n[2] * z]; }
export function dihedral(a, b, c, d) { const x = sub(b, a), y = sub(c, b), z = sub(d, c), n = cross(x, y), m = cross(y, z); return Math.atan2(dot(cross(n, m), unit(y)), dot(n, m)) / RAD; }
const side = (N, A, C, len, s) => { const b = sub(A, N), c = sub(C, A), a = cross(b, c), v = unit([0, 1, 2].map((i) => -s * 0.58273431 * a[i] + 0.56802827 * b[i] - 0.54067466 * c[i])); return add(A, v, len); };

/** 여러 상태를 오가는 사슬. torsions: [φ, ψ][]. kinds: 곁사슬 a(짧음) l(가지) f(고리). 원자 순서는 늘 같다 */
export function chain(torsions, kinds, bare) {
  const n = torsions.length, bb = [[0, 0, 0], [1.458, 0, 0]]; bb.push(place([0, 1, 0], bb[0], bb[1], 1.525, 111, 0));
  for (let i = 1; i < n; i++) { const [N, A, C] = bb.slice(-3), N2 = place(N, A, C, 1.329, 116.6, torsions[i - 1][1]), A2 = place(A, C, N2, 1.458, 121.7, 180), C2 = place(C, N2, A2, 1.525, 111, torsions[i][0]); bb.push(N2, A2, C2); }
  const at = [], bonds = [], put = (p, r, tone, to) => { at.push([p, r, tone]); if (to >= 0) bonds.push([to, at.length - 1]); return at.length - 1; }; let prev = -1;
  for (let i = 0; i < n; i++) {
    const N = bb[i * 3], A = bb[i * 3 + 1], C = bb[i * 3 + 2], iN = put(N, 0.6, 1, prev), iA = put(A, 0.68, 0, iN), iC = put(C, 0.66, 0, iA); prev = iC; if (bare) continue;
    put(place(N, A, C, 1.23, 120.5, torsions[i][1] + 180), 0.56, 1, iC); const B = side(N, A, C, 1.53, 1), iB = put(B, 0.64, 0, iA), k = kinds[i];
    if (k === "l" || k === "f") { const G = place(N, A, B, 1.52, 114, -62), iG = put(G, 0.62, 0, iB); if (k === "l") { put(place(A, B, G, 1.52, 110, 178), 0.6, 0, iG); put(place(A, B, G, 1.52, 110, 58), 0.6, 0, iG); } else { const c1 = place(A, B, G, 1.39, 120, 90), c2 = place(A, B, G, 1.39, 120, -90), e1 = place(B, G, c1, 1.39, 120, 180), e2 = place(B, G, c2, 1.39, 120, 180), z = place(G, c1, e1, 1.39, 120, 0), a = put(c1, 0.6, 0, iG), b = put(c2, 0.6, 0, iG), c = put(e1, 0.6, 0, a), d = put(e2, 0.6, 0, b), e = put(z, 0.6, 0, c); bonds.push([d, e]); } }
  }
  // 가운데 잔기를 원점에 두고 방향을 고정한다
  const h = (n >> 1) * 3, x = unit(sub(bb[h + 2], bb[h])), z = unit(cross(x, sub(bb[h + 1], bb[h]))), y = cross(z, x), o = bb[h + 1]; for (const a of at) { const d = sub(a[0], o); a[0] = [dot(d, x), dot(d, y), dot(d, z)]; } return { at, bonds };
}

/** 알라닌 디펩타이드(Ace-Ala-NMe), 수소까지 22개 원자 */
export function dipeptide(phi, psi) {
  const N = [0, 0, 0], A = [1.458, 0, 0], C = place([0, 1, 0], N, A, 1.525, 111, 0), C0 = place(C, A, N, 1.329, 121.7, phi), M0 = place(A, N, C0, 1.505, 116.6, 180), O0 = place(A, N, C0, 1.23, 122.9, 0), N2 = place(N, A, C, 1.329, 116.6, psi), O = place(N, A, C, 1.23, 120.5, psi + 180), M2 = place(A, C, N2, 1.455, 121.7, 180), B = side(N, A, C, 1.53, 1);
  const at = [], bonds = [], put = (p, r, tone, to) => { at.push([p, r, tone]); if (to >= 0) bonds.push([to, at.length - 1]); return at.length - 1; }, H = (p, to) => put(p, 0.3, 3, to), methyl = (a, b, c, i) => [60, 180, 300].forEach((d) => H(place(a, b, c, 1.09, 109.5, d), i));
  const m0 = put(M0, 0.46, 0), c0 = put(C0, 0.46, 0, m0); put(O0, 0.42, 1, c0); const n = put(N, 0.44, 4, c0), a = put(A, 0.5, 2, n), b = put(B, 0.46, 0, a), c = put(C, 0.46, 0, a); put(O, 0.42, 1, c); const n2 = put(N2, 0.44, 4, c), m2 = put(M2, 0.46, 0, n2);
  methyl(N, C0, M0, m0); H(place(M0, C0, N, 1.01, 119.5, 0), n); H(side(N, A, C, 1.09, -1), a); methyl(N, A, B, b); H(place(O, C, N2, 1.01, 119.5, 180), n2); methyl(C, N2, M2, m2);
  const o = [0, 1, 2].map((i) => (N[i] + C[i] + A[i]) / 3), x = unit(sub(C, N)), z = unit(cross(x, sub(A, N))), y = cross(z, x); for (const q of at) { const d = sub(q[0], o); q[0] = [dot(d, x), dot(d, y), dot(d, z)]; } return { at, bonds };
}

/** 약 통로가 있는 단백질 표면. 원자 구름의 밀도를 삼각형 그물로 바꾼다(naive surface nets) */
export async function surface(step, seed = 7) {
  const R = random(seed), S = 6.3, half = [58, 40, 25], n = half.map((h) => Math.ceil((h * 2 + 12) / step)), org = half.map((h) => -h - 6), [nx, ny, nz] = n, f = new Float32Array(nx * ny * nz), rest = () => new Promise((r) => setTimeout(r, 0)); let count = 0;
  const wave = (a, z) => 11.5 + 2.6 * Math.sin(a * 3 + z * 0.13) + 1.7 * Math.sin(a * 5 - z * 0.21 + 2);
  for (let x = -half[0]; x < half[0]; x += 5.1) for (let y = -half[1]; y < half[1]; y += 5.1) for (let z = -half[2]; z < half[2]; z += 5.1) {
    const p = [x + (R() - 0.5) * 4.6, y + (R() - 0.5) * 4.6, z + (R() - 0.5) * 4.6], r = Math.hypot(p[0], p[1]), a = Math.atan2(p[1], p[0]), lump = 0.74 + 0.26 * Math.sin(p[0] * 0.13 + 1) * Math.cos(p[1] * 0.15 - 0.6) + 0.12 * Math.sin(p[0] * 0.31 + p[1] * 0.27);
    if (r < wave(a, p[2]) || Math.abs(p[2]) > half[2] * lump || R() < 0.12) continue; const s = S * (0.82 + R() * 0.34), c = p.map((v, i) => (v - org[i]) / step), k = s / step;
    for (let i = Math.max(0, Math.ceil(c[0] - k)); i <= Math.min(nx - 1, c[0] + k); i++) for (let j = Math.max(0, Math.ceil(c[1] - k)); j <= Math.min(ny - 1, c[1] + k); j++) for (let l = Math.max(0, Math.ceil(c[2] - k)); l <= Math.min(nz - 1, c[2] + k); l++) { const d = 1 - ((i - c[0]) ** 2 + (j - c[1]) ** 2 + (l - c[2]) ** 2) / (k * k); if (d > 0) f[i + nx * (j + ny * l)] += d * d; }
    if (++count % 260 === 0) await rest();
  }
  await rest(); const ISO = 0.36, id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], X = 1, Y = nx, Z = nx * ny, off = [0, X, Y, X + Y, Z, X + Z, Y + Z, X + Y + Z], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let l = 0; l < nz - 1; l++) { for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const q = i + nx * (j + ny * l); let m = 0; for (let k = 0; k < 8; k++) if (f[q + off[k]] > ISO) m |= 1 << k; if (!m || m === 255) continue; let x = 0, y = 0, z = 0, c = 0; for (const [a, b] of E) { if (((m >> a) & 1) === ((m >> b) & 1)) continue; const va = f[q + off[a]], t = (ISO - va) / (f[q + off[b]] - va); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; } id[q] = pos.length / 3; pos.push(i + x / c, j + y / c, l + z / c); } if (l % 12 === 0) await rest(); }
  const quad = (a, b, c, d, flip) => (flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c));
  for (let l = 1; l < nz - 1; l++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = i + nx * (j + ny * l), s = f[q] > ISO; if (s !== f[q + X] > ISO) quad(id[q - Y - Z], id[q - Z], id[q - Y], id[q], !s); if (s !== f[q + Y] > ISO) quad(id[q - X - Z], id[q - X], id[q - Z], id[q], !s); if (s !== f[q + Z] > ISO) quad(id[q - X - Y], id[q - Y], id[q - X], id[q], !s); }
  await rest(); const at = (x, y, z) => { x = Math.max(0, Math.min(nx - 1.001, x)); y = Math.max(0, Math.min(ny - 1.001, y)); z = Math.max(0, Math.min(nz - 1.001, z)); const i = x | 0, j = y | 0, l = z | 0, u = x - i, v = y - j, w = z - l, q = i + nx * (j + ny * l), m = (a, b, t) => a + (b - a) * t; return m(m(m(f[q], f[q + X], u), m(f[q + Y], f[q + X + Y], u), v), m(m(f[q + Z], f[q + X + Z], u), m(f[q + Y + Z], f[q + X + Y + Z], u), v), w); };
  const P = new Float32Array(pos.length), Nn = new Float32Array(pos.length), O = new Float32Array(pos.length / 3);
  for (let i = 0; i < pos.length; i += 3) { const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]], v = unit([at(x - 1, y, z) - at(x + 1, y, z), at(x, y - 1, z) - at(x, y + 1, z), at(x, y, z - 1) - at(x, y, z + 1)]); let o = 0; for (const [d, w] of [[2.2, 0.3], [4.5, 0.32], [8, 0.38]]) { const e = d / step; o += w * Math.min(1, at(x + v[0] * e, y + v[1] * e, z + v[2] * e) / 0.5); } P.set([x * step + org[0], y * step + org[1], z * step + org[2]], i); Nn.set(v, i); O[i / 3] = 1 - o; }
  return { position: P, normal: Nn, ao: O, index: new Uint32Array(idx) };
}

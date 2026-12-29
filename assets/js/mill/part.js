// 4축 예시 부품: 치수, 도면, 공구 경로, 정확도 계산, 방법 찾기, 도면 검사. 단위 mm.
// 부품 축은 X. 방향 k는 X축 둘레 90° × k. 각 방향에서 z는 축에서 공구 쪽으로 잰 거리, y는 옆 방향.
export const D0 = { L: 72, body: 60, neck: 12, D: 50, nd: 40, bore: 26, sw: 12, sx: 22, sz: 5, sr: 4, wl: 18, ww: 12, wr: 3, wx: 18, hd: 6 };
export const X0 = -36, X1 = 36;
const R = 25, FLOOR = 20, WC = -18, WZ = 11.4, HZ = 10.6, HX = [-18, 8];

/* ---------- 공구와 조건(알루미늄 6061, 초경 일반값) ---------- */
export const TOOL = { 4: { s: 12000, f: 700, life: 45, won: 28000 }, 5: { s: 11000, f: 850, life: 50, won: 30000 }, 6: { s: 10000, f: 1000, life: 60, won: 34000 }, 8: { s: 8000, f: 1200, life: 75, won: 45000 }, drill: { s: 5000, f: 450, life: 90, won: 22000 } };
export const RAPID = 15000, INDEX = 1.1, CHANGE = 5, WON_H = 60000;
export const FIRST = { sd: 6, wd: 5, sap: 0.8, wap: 0.6, left: 0.3, lift: 25, peck: 2, group: 0, back: 0 };
const round = (v) => Math.round(v * 1000) / 1000; // G코드는 소수 셋째 자리까지 쓴다

/** 방법 m으로 만든 작업 목록. op = { kind, k, tool, segs: [[x, y, z, rapid]] } */
export function plan(m, only) {
  const ops = [], up = R + 2, far = Math.max(R + 2, R + m.lift);
  const slot = (k) => {
    const r = m.sd / 2, h = 6 - r, x0 = 2 + r, xs = 24 + r + 2, p = [], n = Math.ceil((R - FLOOR) / (m.sap * 2.5)), put = (x, y, z, q = 0) => p.push([round(x), round(y), round(z), q]);
    put(xs, h - m.left, far, 1); let z = R;
    for (let i = 1; i <= n; i++) {
      z = R - ((R - FLOOR) * i) / n; const a = h - m.left; put(xs, a, up, 1); put(xs, a, z, 1); put(x0 + m.left, a, z);
      const rows = Math.max(1, Math.ceil((2 * a) / (m.sd * 0.6))); for (let j = 1; j <= rows; j++) { put(j % 2 ? x0 + m.left : xs, a - (2 * a * (j - 1)) / rows, z); put(j % 2 ? x0 + m.left : xs, a - (2 * a * j) / rows, z); put(j % 2 ? xs : x0 + m.left, a - (2 * a * j) / rows, z); }
      if (!m.back) put(xs, -a, far, 1); else if (rows % 2 === 0) put(xs, -a, z);
    }
    const c = 4 - r; put(xs, h, FLOOR, 1); put(x0 + c, h, FLOOR); for (const [x, y] of arc(x0 + c, h - c, c, 1)) put(x, y, FLOOR); put(x0, -h + c, FLOOR); for (const [x, y] of arc(x0 + c, -h + c, c, 2)) put(x, y, FLOOR); put(xs, -h, FLOOR); put(xs, -h, far, 1); return { kind: "slot", k, tool: m.sd, segs: p };
  };
  const win = (k) => {
    const r = m.wd / 2, a = 9 - r, b = 6 - r, p = [], put = (x, y, z, q = 0) => p.push([round(WC + x), round(y), round(z), q]), g = 3 - r, ap = m.wap * 2.5, laps = Math.ceil((R - WZ) / ap);
    const loop = (i, z0, z1) => { const A = a - i, B = b - i, c = Math.max(0, g - i), q = [[A, 0], [A, B - c], ...arc(A - c, B - c, c, 0), [-A + c, B], ...arc(-A + c, B - c, c, 1), [-A, -B + c], ...arc(-A + c, -B + c, c, 2), [A - c, -B], ...arc(A - c, -B + c, c, 3), [A, 0]]; let L = 0; const s = q.map((v, j) => (L += j ? Math.hypot(v[0] - q[j - 1][0], v[1] - q[j - 1][1]) : 0)); q.forEach(([x, y], j) => put(x, y, z0 + ((z1 - z0) * s[j]) / L)); };
    put(a - m.left, 0, far, 1); put(a - m.left, 0, up, 1); put(a - m.left, 0, R + 0.2);
    const inner = b - m.left > r ? [m.left + r * 1.1, m.left] : [m.left]; // 작은 공구는 가운데를 먼저 비운다
    for (let i = 0; i < laps; i++) { const z0 = R - ((R - WZ) * i) / laps, z1 = R - ((R - WZ) * (i + 1)) / laps; for (const q of inner) { put(a - q, 0, z0); loop(q, z0, z1); } }
    loop(m.left, WZ, WZ); put(a, 0, WZ); loop(0, WZ, WZ); put(a - 1, 0, WZ); put(a - 1, 0, far, 1); return { kind: "win", k, tool: m.wd, segs: p };
  };
  const hole = (k) => { const p = []; for (const x of HX) { p.push([x, 0, far, 1], [x, 0, R + 1, 1]); for (let z = R - m.peck; ; z -= m.peck) { const e = Math.max(z, HZ); p.push([x, 0, round(e), 0]); if (e === HZ) break; p.push([x, 0, R + 1, 1], [x, 0, round(e + 0.4), 1]); } p.push([x, 0, far, 1]); } return { kind: "hole", k: k + 0.5, tool: "drill", segs: p }; };
  if (only) return [slot(0), win(0), hole(0)];
  const K = [0, 1, 2, 3];
  if (m.group) K.forEach((k) => ops.push(slot(k), win(k), hole(k))); else ops.push(...K.map(slot), ...K.map(win), ...K.map(hole));
  return ops;
}
const arc = (cx, cy, r, q) => { if (r < 1e-6) return []; const n = Math.max(4, Math.ceil((Math.PI / 2) / (2 * Math.acos(1 - Math.min(0.5, 0.0003 / r))))); return Array.from({ length: n }, (_, i) => { const t = ((q + (i + 1) / n) * Math.PI) / 2; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; }); };

/** 예상 시간(초)과 비용(원). 기계 시간당 6만 원과 공구값은 가정한 값이다. */
const sum = (o) => { let m = 0, r = 0; for (let i = 1; i < o.segs.length; i++) { const a = o.segs[i - 1], b = o.segs[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (b[3]) r += (l / RAPID) * 60 + (l > 1e-6 ? 0.06 : 0); else m += l; } const c = TOOL[o.tool]; return { k: o.k, tool: o.tool, m, t: r + (m / c.f) * 60, won: (m / c.f / c.life) * c.won }; };
const total = (list) => { let t = 0, won = 0, cut = 0, tool = null, at = 0; for (const o of list) { if (o.tool !== tool) { t += CHANGE; tool = o.tool; } let d = Math.abs(o.k - at); d = Math.min(d, 4 - d); if (d) t += INDEX * d + 0.4; at = o.k; t += o.t; won += o.won; cut += o.m; } return { time: t, won: won + (t / 3600) * WON_H, cut }; };
export const price = (ops) => total(ops.map(sum));
/** price(plan(m))와 같은 값. 네 방향이 같으므로 한 방향만 계산해 이어 붙인다. */
export function quick(m) { const one = plan(m, true).map(sum), K = [0, 1, 2, 3], at = (o, k) => ({ ...o, k: o.k + k }); return total(m.group ? K.flatMap((k) => one.map((o) => at(o, k))) : one.flatMap((o) => K.map((k) => at(o, k)))); }
/** 공구가 견디는지: 한 번에 깎는 넓이와 남기는 양의 한계 */
export const safe = (m) => m.sap >= 0.15 && m.wap >= 0.15 && m.sap * 2.5 <= m.sd * 0.42 && m.wap * 2.5 <= m.wd * 0.3 && m.left >= 0.12 && m.left <= 0.5 && m.peck <= 5.4 && m.peck >= 1 && m.lift >= 2 && m.lift <= 40;

/* ---------- 수만 번 해 보고 고르기 ---------- */
export function* search({ each = 500, gens = 60, seed = 7 } = {}) {
  let s = seed; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296), pick = (a) => a[Math.floor(rnd() * a.length)], bell = () => rnd() + rnd() + rnd() - 1.5;
  const mark = (m) => ({ m, ...quick(m) }); let top = [mark(FIRST)], step = 0.28, n = 1; const first = top[0];
  for (let g = 0; g < gens; g++) {
    const pool = [], dots = []; let won = 0, bad = 0;
    for (let i = 0; i < each; i++) {
      const p = pick(top), m = { ...p.m }, j = (k, w) => { if (rnd() < 0.45) m[k] = +(m[k] + bell() * step * w).toFixed(3); };
      if (rnd() < 0.08) m.sd = pick([4, 5, 6, 8]); if (rnd() < 0.08) m.wd = pick([4, 5, 6]); if (rnd() < 0.05) m.group = pick([0, 1]); if (rnd() < 0.05) m.back = pick([0, 1]);
      j("sap", 1.6); j("wap", 1.2); j("left", 0.3); j("lift", 18); j("peck", 3); n++;
      if (!safe(m)) { bad++; continue; } const q = mark(m); pool.push(q); dots.push(q.time); if (q.time < p.time - 1e-6) won++;
    }
    step = Math.min(0.6, Math.max(0.01, step * (won / each > 0.12 ? 1.18 : 0.86))); // 잘 되면 크게, 막히면 작게 바꾼다
    top = [...top, ...pool].sort((a, b) => a.time - b.time).slice(0, 6); yield { g, n, dots, bad, step, best: top[0], first };
  }
}

/* ---------- 정확도: 소수 셋째 자리로 쓴 경로가 만든 벽과 바닥을 3D 모델과 비교 ---------- */
export function accuracy(ops) {
  const pts = [], wall = (list, kind, k, z) => list.forEach(([x, y]) => pts.push({ x, y, z, kind, k }));
  const line = (x0, y0, x1, y1, n) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]), bend = (cx, cy, r, q, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = ((q + i / n) * Math.PI) / 2; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
  let worst = 0, count = 0;
  for (const o of ops) {
    if (o.kind === "hole") { for (const x of HX) { const near = o.segs.filter((s) => Math.abs(s[0] - x) < 1); worst = Math.max(worst, ...near.map((s) => Math.hypot(s[0] - x, s[1]))); count += 48; } continue; }
    const r = o.tool / 2, segs = []; for (let i = 1; i < o.segs.length; i++) if (!o.segs[i][3]) segs.push([o.segs[i - 1], o.segs[i]]);
    const list = o.kind === "slot" ? [...line(24, 6, 6, 6, 60), ...bend(6, 2, 4, 1), ...line(2, 2, 2, -2, 20), ...bend(6, -2, 4, 2), ...line(6, -6, 24, -6, 60)] : [...line(WC + 6, 6, WC - 6, 6, 60), ...bend(WC - 6, 3, 3, 1), ...line(WC - 9, 3, WC - 9, -3, 30), ...bend(WC - 6, -3, 3, 2), ...line(WC - 6, -6, WC + 6, -6, 60), ...bend(WC + 6, -3, 3, 3), ...line(WC + 9, -3, WC + 9, 3, 30), ...bend(WC + 6, 3, 3, 0)];
    const low = Math.min(...segs.map(([a, b]) => Math.min(a[2], b[2]))), fin = segs.filter(([a, b]) => a[2] < low + 0.01 && b[2] < low + 0.01);
    for (const [x, y] of list) { let d = 1e9; for (const [a, b] of fin) { const u = b[0] - a[0], v = b[1] - a[1], q = u * u + v * v, t = q ? Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / q)) : 0; d = Math.min(d, Math.hypot(x - a[0] - u * t, y - a[1] - v * t)); } worst = Math.max(worst, Math.abs(d - r)); count++; }
    if (o.kind === "slot") { worst = Math.max(worst, Math.abs(low - FLOOR)); count++; }
  }
  return { worst, count };
}

/* ---------- 가상 절삭 화면용: 진행도 → 각 형상이 어디까지 깎였는지 ---------- */
export function track(ops) {
  const list = []; let T = 0;
  for (const o of ops) {
    const s = []; let L = 0; for (let i = 1; i < o.segs.length; i++) { const a = o.segs[i - 1], b = o.segs[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * (b[3] ? 0.22 : 1); if (l < 1e-9) continue; s.push({ a, b, t0: L, t1: (L += l) }); }
    const dur = o.kind === "slot" ? 1.9 : o.kind === "win" ? 2.3 : 1.2; list.push({ ...o, s, L, t0: T + 0.5, t1: T + 0.5 + dur }); T += dur + 0.5;
  }
  return { list, total: T };
}
export function stateAt(tr, t) {
  const slot = [0, 1, 2, 3].map(() => [40, 40, 40]), win = [40, 40, 40, 40], hole = [0, 1, 2, 3].map(() => [40, 40]); let now = null;
  for (const o of tr.list) {
    if (t < o.t0) { if (!now) now = { o, u: (t - (o.t0 - 0.5)) / 0.5, move: true }; break; } const p = Math.min(1, (t - o.t0) / (o.t1 - o.t0)) * o.L; let at = o.segs[0]; const k = Math.floor(o.k);
    for (const g of o.s) {
      if (g.t0 > p) break; const f = Math.min(1, (p - g.t0) / (g.t1 - g.t0)), x = g.a[0] + (g.b[0] - g.a[0]) * f, y = g.a[1] + (g.b[1] - g.a[1]) * f, z = g.a[2] + (g.b[2] - g.a[2]) * f; at = [x, y, z];
      if (g.b[3]) continue;
      if (o.kind === "slot") { const c = slot[k]; if (z < c[1] - 1e-6) { c[0] = c[1]; c[1] = z; c[2] = 40; } c[2] = Math.min(c[2], x - o.tool / 2); if (c[2] <= 2.5 + o.tool * 0.1 && y < 0 && x > 20) c[0] = c[1]; }
      else if (o.kind === "win") win[k] = Math.min(win[k], z); else hole[k][at[0] < 0 ? 0 : 1] = Math.min(hole[k][at[0] < 0 ? 0 : 1], z);
    }
    if (t < o.t1) { now = { o, at, move: false }; break; }
  }
  return { slot, win, hole, now };
}
export const DONE = { slot: [0, 1, 2, 3].map(() => [FLOOR, FLOOR, 0]), win: [WZ, WZ, WZ, WZ], hole: [0, 1, 2, 3].map(() => [HZ, HZ]) };

/* ---------- 도면: 정면도와 옆면도. 선 = [x1, y1, x2, y2, 종류] ---------- */
export function drawing(d = D0, side = 82) {
  const L = [], T = [], a = -d.L / 2, b = a + d.body, e = b + d.neck, r = d.D / 2, n = d.nd / 2, q = d.bore / 2, ln = (x1, y1, x2, y2, s = "o") => L.push([x1, y1, x2, y2, s]), path = (p, s = "o") => { for (let i = 1; i < p.length; i++) ln(...p[i - 1], ...p[i], s); };
  const cir = (x, y, rx, ry, s = "o", m = 48) => path(Array.from({ length: m + 1 }, (_, i) => [x + rx * Math.cos((i / m) * 2 * Math.PI), y + ry * Math.sin((i / m) * 2 * Math.PI)]), s);
  const rr = (x0, y0, x1, y1, c, open) => { const o = []; const bend = (cx, cy, k) => { for (let i = 0; i <= 8; i++) { const t = ((k + i / 8) * Math.PI) / 2; o.push([cx + c * Math.cos(t), cy + c * Math.sin(t)]); } }; if (open) { o.push([x1, y1]); bend(x0 + c, y1 - c, 1); bend(x0 + c, y0 + c, 2); o.push([x1, y0]); } else { bend(x1 - c, y1 - c, 0); bend(x0 + c, y1 - c, 1); bend(x0 + c, y0 + c, 2); bend(x1 - c, y0 + c, 3); o.push(o[0]); } path(o); };
  const sx = b - d.sx, f = r - d.sz; for (const s of [1, -1]) path([[a, 0], [a, s * (r - 1)], [a + 1, s * r], [sx, s * r], [sx, s * f], [b, s * f], [b, s * n], [e - 1, s * n], [e, s * (n - 1)], [e, 0]]);
  ln(b, -n, b, n); for (const s of [1, -1]) ln(a, s * q, e, s * q, "h"); ln(a - 6, 0, e + 6, 0, "c");
  rr(sx, -d.sw / 2, b, d.sw / 2, Math.min(d.sr, d.sw / 2), true); const wx = a + d.wx; rr(wx - d.wl / 2, -d.ww / 2, wx + d.wl / 2, d.ww / 2, Math.min(d.wr, d.ww / 2));
  for (const x of [wx, wx + 26]) for (const s of [1, -1]) cir(x, s * r * Math.SQRT1_2, d.hd / 2, (d.hd / 2) * Math.SQRT1_2, "o", 28);
  cir(side, 0, n, n); cir(side, 0, q, q); { const h = Math.asin(d.sw / 2 / r); for (let k = 0; k < 4; k++) { const A = []; for (let i = 0; i <= 14; i++) { const t = (k * Math.PI) / 2 + h + ((Math.PI / 2 - 2 * h) * i) / 14; A.push([side + r * Math.cos(t), r * Math.sin(t)]); } const g = (k + 1) * (Math.PI / 2), c = Math.cos(g), s = Math.sin(g), y = d.sw / 2; A.push([side + c * f + s * y, s * f - c * y], [side + c * f - s * y, s * f + c * y]); path(A); } } ln(side - r - 5, 0, side + r + 5, 0, "c"); ln(side, -r - 5, side, r + 5, "c");
  const dim = (key, x1, y1, x2, y2, text, tx, ty, ex = []) => { ln(x1, y1, x2, y2, `d:${key}`); const u = Math.hypot(x2 - x1, y2 - y1) || 1, p = (x2 - x1) / u, v = (y2 - y1) / u; for (const [x, y, s] of [[x1, y1, 1], [x2, y2, -1]]) for (const w of [1, -1]) ln(x, y, x + s * p * 2.2 - v * w * 0.8, y + s * v * 2.2 + p * w * 0.8, `d:${key}`); ex.forEach((z) => ln(...z, `d:${key}`)); T.push({ key, x: tx, y: ty, text }); };
  const N = (v) => String(+(+v).toFixed(3));
  dim("L", a, -r - 17, e, -r - 17, N(d.L), 0, -r - 14, [[a, -r - 2, a, -r - 19], [e, -n - 2, e, -r - 19]]); dim("body", a, -r - 8, b, -r - 8, N(d.body), a + d.body / 2, -r - 5, [[b, -r - 2, b, -r - 10]]); dim("neck", b, -r - 8, e, -r - 8, N(d.neck), b + d.neck / 2, -r - 5);
  dim("D", a - 10, -r, a - 10, r, `Ø${N(d.D)}`, a - 17, 0, [[a - 1, r, a - 12, r], [a - 1, -r, a - 12, -r]]); dim("nd", e + 9, -n, e + 9, n, `Ø${N(d.nd)}`, e + 9, n + 4, [[e + 1, n, e + 11, n], [e + 1, -n, e + 11, -n]]);
  dim("wl", wx - d.wl / 2, r + 8, wx + d.wl / 2, r + 8, N(d.wl), wx, r + 11, [[wx - d.wl / 2, d.ww / 2, wx - d.wl / 2, r + 10], [wx + d.wl / 2, d.ww / 2, wx + d.wl / 2, r + 10]]); dim("sx", sx, r + 8, b, r + 8, N(d.sx), sx + d.sx / 2, r + 11, [[sx, r + 1, sx, r + 10], [b, r + 1, b, r + 10]]);
  T.push({ key: "wr", x: wx, y: 2.9, text: `R${N(d.wr)}` }, { key: "bore", x: side + 6.4, y: 4.4, text: `Ø${N(d.bore)}` }, { key: "hd", x: side + r * 0.98, y: r * 0.98, text: `4×2-Ø${N(d.hd)}` });
  return { L, T, box: [a - 24, -r - 22, side + r + 16 - (a - 24), 2 * r + 38] };
}

/* ---------- 도면 데이터 검사. 고칠 값(fix)도 함께 낸다 ---------- */
export function check(d) {
  const E = [], n = (v) => String(+(+v).toFixed(2)), add = (keys, ko, en, fix) => E.push({ keys, ko, en, fix }), r = d.D / 2;
  if (Object.values(d).some((v) => !(v > 0))) return add(Object.keys(d).filter((k) => !(d[k] > 0)), "빠진 치수가 있습니다. 0보다 큰 값을 넣어 주세요.", "A dimension is missing. Enter a value above zero.", null), E;
  if (Math.abs(d.body + d.neck - d.L) > 0.0005) add(["L", "body", "neck"], `부분 길이의 합(${n(d.body + d.neck)})이 전체 길이(${n(d.L)})와 다릅니다.`, `The lengths add up to ${n(d.body + d.neck)}, not ${n(d.L)}.`, { L: +(d.body + d.neck).toFixed(3) });
  if (d.nd > d.D - 2) add(["nd", "D"], "앞쪽 목이 몸통보다 충분히 가늘지 않습니다.", "The neck is not slimmer than the body.", { nd: d.D - 10 });
  else if (d.bore >= d.nd) add(["nd", "bore"], "안쪽 구멍이 앞쪽 목보다 커서 벽이 남지 않습니다.", "The bore is larger than the neck, so no wall is left.", { bore: +(d.nd - 14).toFixed(3) });
  else if ((d.nd - d.bore) / 2 < 3) add(["nd", "bore"], `앞쪽 벽이 ${n((d.nd - d.bore) / 2)}\u00a0mm만 남습니다. 3\u00a0mm보다 얇으면 떨립니다.`, `Only ${n((d.nd - d.bore) / 2)} mm of wall remains at the neck. Under 3 mm it will chatter.`, { bore: +(d.nd - 14).toFixed(3) });
  const depth = r - Math.sqrt(Math.max(0, (d.bore / 2) ** 2 - (d.ww / 2) ** 2));
  if (d.wr * 2 < depth / 5) add(["wr"], `창 모서리 R${n(d.wr)}에는 Ø${n(d.wr * 2)} 공구가 필요한데, 깊이가 ${n(depth)}\u00a0mm라 닿지 않습니다.`, `A corner of R${n(d.wr)} needs a Ø${n(d.wr * 2)} tool, which cannot reach ${n(depth)} mm deep.`, { wr: 3 });
  const gap = d.body - d.sx - (d.wx + d.wl / 2); if (gap < 3) add(["wl", "sx"], gap < 0 ? "창과 홈이 서로 겹칩니다." : `창과 홈 사이가 ${n(gap)}\u00a0mm만 남습니다.`, gap < 0 ? "The window runs into the slot." : `Only ${n(gap)} mm remains between the window and the slot.`, { wl: +(2 * (d.body - d.sx - d.wx - 6)).toFixed(3) > 6 ? Math.min(18, +(2 * (d.body - d.sx - d.wx - 6)).toFixed(3)) : 18, sx: Math.min(d.sx, 22) });
  const side = r * Math.sin(Math.PI / 4 - Math.asin(Math.min(1, d.sw / 2 / r))) - d.hd / 2; if (side < 2) add(["hd", "sw"], `구멍과 홈 사이가 ${n(Math.max(0, side))}\u00a0mm만 남습니다.`, `Only ${n(Math.max(0, side))} mm remains between the hole and the slot.`, { hd: 6 });
  return E;
}
export const BROKEN = { L: 74, bore: 36, wr: 0.5, wl: 36, hd: 22 };

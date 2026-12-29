// 공개 샘플 부품 3종: 치수, 형상, 3면도. 단위 mm. 부품 좌표는 평면 중심이 원점, 밑면이 z = 0.
export const PARTS = {
  bracket: {
    code: "DWG-01", mat: "al6061", img: "assets/images/studio-demo/sample-bracket.png",
    name: { ko: "정밀 L-브래킷", en: "Precision L-Bracket" },
    dims: { L: 80, W: 50, H: 60, t: 8, hx: 50, pitch: 25, d: 10, wd: 12, wz: 40 },
  },
  flange: {
    code: "DWG-02", mat: "s45c", img: "assets/images/studio-demo/sample-cbore-flange.png",
    name: { ko: "카운터보어 플랜지", en: "Counterbored Flange" },
    dims: { D: 100, H: 14, bore: 30, pcd: 70, d: 9, cd: 14, cz: 6 },
  },
  pocket: {
    code: "DWG-03", mat: "al7075", img: "assets/images/studio-demo/sample-pocket-plate.png",
    name: { ko: "사각 포켓 플레이트", en: "Square Pocket Plate" },
    dims: { L: 90, W: 90, H: 20, pl: 50, pw: 50, pd: 8, d: 6.6, e: 10 },
  },
};

export const num = (v, k = 3) => String(+(+v).toFixed(k));

/** 말로 바꿀 수 있는 치수. 앞에 있는 것부터 찾는다(“포켓 깊이”가 “포켓”보다 먼저). */
export const EDITABLE = {
  bracket: [
    ["wd", "벽 구멍 지름", "wall hole", /벽\s*구멍(?:\s*지름)?|옆\s*구멍|wall hole/i],
    ["d", "바닥 구멍 지름", "base holes", /(?:바닥\s*)?구멍(?:\s*지름)?|base holes?|holes?/i],
    ["t", "두께", "thickness", /두께|thickness/i],
    ["L", "가로", "length", /가로|길이|length/i], ["W", "세로", "width", /세로|폭|너비|width/i], ["H", "높이", "height", /높이|height/i],
  ],
  flange: [
    ["cz", "자리파기 깊이", "counterbore depth", /(?:자리\s*파기|카운터\s*보어)\s*깊이|counterbore depth/i],
    ["cd", "자리파기 지름", "counterbore", /(?:자리\s*파기|카운터\s*보어)(?:\s*지름)?|counterbore/i],
    ["bore", "중심 구멍 지름", "center bore", /(?:중심|가운데|중앙)\s*(?:구멍|보어)(?:\s*지름)?|내경|cent(?:er|re) bore|bore/i],
    ["d", "볼트 구멍 지름", "bolt holes", /(?:볼트\s*)?구멍(?:\s*지름)?|bolt holes?|holes?/i],
    ["pcd", "PCD", "PCD", /pcd|피치원/i],
    ["D", "외경", "outer diameter", /외경|바깥\s*지름|지름|outer diameter|diameter/i], ["H", "두께", "thickness", /두께|높이|thickness|height/i],
  ],
  pocket: [
    ["pd", "포켓 깊이", "pocket depth", /포켓\s*깊이|깊이|pocket depth|depth/i],
    ["pl", "포켓 가로", "pocket length", /포켓\s*가로|pocket length/i], ["pw", "포켓 세로", "pocket width", /포켓\s*세로|pocket width/i],
    ["p*", "포켓 크기", "pocket size", /포켓(?:\s*크기)?|pocket(?: size)?/i],
    ["d", "구멍 지름", "holes", /구멍(?:\s*지름)?|holes?/i],
    ["L", "가로", "length", /가로|길이|length/i], ["W", "세로", "width", /세로|폭|너비|width/i], ["H", "두께", "thickness", /두께|높이|thickness|height/i],
  ],
};

/** 글에서 치수를 읽는다. [{ key, ko, en, value }] */
export function readDims(id, text) {
  let rest = text; const found = [];
  for (const [key, ko, en, re] of EDITABLE[id]) {
    const m = rest.match(new RegExp(`(?:${re.source})\\s*(?:을|를|은|는|이|가|만|도)?\\s*(?:to|=|:|is)?\\s*[Øø]?\\s*(\\d+(?:\\.\\d+)?)${key === "p*" ? "(?:\\s*(?:mm)?\\s*[x×*]\\s*(\\d+(?:\\.\\d+)?))?" : ""}`, "i"));
    if (!m) continue;
    rest = rest.replace(m[0], " | ");
    if (m[2]) { found.push({ key: "pl", ko: "포켓 가로", en: "pocket length", value: +m[1] }, { key: "pw", ko: "포켓 세로", en: "pocket width", value: +m[2] }); continue; } // "포켓 40x30"
    for (const k of key === "p*" ? ["pl", "pw"] : [key]) found.push({ key: k, ko, en, value: +m[1] });
  }
  return found;
}

/** 만들 수 없는 치수면 이유를, 괜찮으면 null을 준다. */
export function problem(id, d) {
  const no = (ko, en) => ({ ko, en });
  const range = (v, lo, hi, ko, en) => (v < lo || v > hi ? no(`${ko} 치수는 ${lo}~${hi} mm까지 만들 수 있습니다.`, `${en} must be between ${lo} and ${hi} mm.`) : null);
  if (id === "bracket") return range(d.L, 40, 140, "가로", "Length") || range(d.W, 30, 110, "세로", "Width") || range(d.H, 25, 70, "높이", "Height") || range(d.t, 4, 20, "두께", "Thickness") || range(d.d, 4, 14, "바닥 구멍", "Base hole") || range(d.wd, 4, 24, "벽 구멍", "Wall hole")
    || (d.hx - d.d / 2 < d.t + 9 ? no("바닥 구멍이 벽에 너무 가까워 공구가 들어가지 못합니다.", "The base holes sit too close to the wall for the tool.") : null)
    || (d.hx + d.d / 2 > d.L - 3 ? no("바닥 구멍이 판 끝을 벗어납니다.", "The base holes run off the end of the plate.") : null)
    || (d.pitch / 2 + d.d / 2 > d.W / 2 - 3 || d.d > d.pitch - 3 ? no("바닥 구멍이 가장자리나 서로와 너무 가깝습니다.", "The base holes are too close to an edge or to each other.") : null)
    || (d.wz + d.wd / 2 > d.H - 3 || d.wz - d.wd / 2 < d.t + 2 ? no("벽 구멍이 벽을 벗어납니다. 벽 구멍의 중심 높이는 40 mm입니다.", "The wall hole runs off the wall. Its centre is 40 mm up.") : null);
  if (id === "flange") return range(d.D, 60, 150, "외경", "Outer diameter") || range(d.H, 6, 40, "두께", "Thickness") || range(d.bore, 10, 80, "중심 구멍", "Bore") || range(d.d, 4, 14, "볼트 구멍", "Bolt hole") || range(d.cd, 8, 26, "자리파기 지름", "Counterbore")
    || (d.cd < d.d + 2 ? no("자리파기는 볼트 구멍보다 2 mm 이상 커야 합니다.", "The counterbore must be at least 2 mm larger than the bolt hole.") : null)
    || (d.cz < 1 || d.cz > d.H - 2 ? no("자리파기 바닥이 2 mm 이상 남아야 합니다.", "At least 2 mm must remain under the counterbore.") : null)
    || (d.pcd / 2 + d.cd / 2 > d.D / 2 - 2 ? no("자리파기가 바깥 테두리를 벗어납니다.", "The counterbores run off the outer edge.") : null)
    || (d.pcd / 2 - d.cd / 2 < d.bore / 2 + 2 ? no("자리파기와 중심 구멍이 겹칩니다.", "The counterbores run into the centre bore.") : null);
  return range(d.L, 50, 140, "가로", "Length") || range(d.W, 50, 140, "세로", "Width") || range(d.H, 6, 45, "두께", "Thickness") || range(d.pl, 20, 110, "포켓 가로", "Pocket length") || range(d.pw, 20, 110, "포켓 세로", "Pocket width") || range(d.d, 4, 12, "구멍", "Hole")
    || (d.pd < 1 || d.pd > d.H - 2 ? no("포켓 바닥이 2 mm 이상 남아야 합니다.", "At least 2 mm must remain under the pocket.") : null)
    || (d.pl > d.L - 8 || d.pw > d.W - 8 ? no("포켓 벽이 4 mm보다 얇아집니다.", "The pocket wall would be thinner than 4 mm.") : null)
    || (d.pl / 2 > d.L / 2 - d.e - d.d / 2 - 1.5 && d.pw / 2 > d.W / 2 - d.e - d.d / 2 - 1.5 ? no("포켓이 모서리 구멍과 겹칩니다.", "The pocket runs into the corner holes.") : null)
    || (d.d / 2 > d.e - 2 ? no("구멍이 판 가장자리와 너무 가깝습니다.", "The holes are too close to the edge.") : null);
}

/** 위에서 뚫는 구멍의 위치. */
export function holesOf(id, d) {
  if (id === "bracket") return [-1, 1].map((s) => [d.hx - d.L / 2, (s * d.pitch) / 2]);
  if (id === "flange") return [0, 1, 2, 3].map((k) => [Math.round(Math.cos((k * Math.PI) / 2)) * d.pcd / 2, Math.round(Math.sin((k * Math.PI) / 2)) * d.pcd / 2]);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [a * (d.L / 2 - d.e), b * (d.W / 2 - d.e)]);
}
export const sizeOf = (id, d) => (id === "flange" ? [d.D, d.D, d.H] : [d.L, d.W, d.H]);
export function volumeOf(id, d) {
  const c = (q) => (Math.PI * q * q) / 4;
  if (id === "bracket") return d.L * d.W * d.t + d.t * d.W * (d.H - d.t) - 2 * c(d.d) * d.t - c(d.wd) * d.t;
  if (id === "flange") return (c(d.D) - c(d.bore)) * d.H - 4 * (c(d.d) * d.H + (c(d.cd) - c(d.d)) * d.cz);
  return d.L * d.W * d.H - d.pl * d.pw * d.pd - 4 * c(d.d) * d.H;
}

/** 부품 위에 이름표로 붙일 특징. 점은 부품 좌표. */
export function featuresOf(id, d) {
  const n = num, h = holesOf(id, d);
  if (id === "bracket") return [
    { ko: "바닥 구멍 2개", en: "2 base holes", text: { ko: `Ø${n(d.d)} 관통`, en: `Ø${n(d.d)} thru` }, points: h.map(([x, y]) => [x, y, d.t]) },
    { ko: "벽 구멍", en: "Wall hole", text: { ko: `Ø${n(d.wd)} 관통`, en: `Ø${n(d.wd)} thru` }, points: [[d.t - d.L / 2, 0, d.wz]] },
    { ko: "판 두께", en: "Plate", text: { ko: `t${n(d.t)}`, en: `t${n(d.t)}` } },
  ];
  if (id === "flange") return [
    { ko: "볼트 자리 4개", en: "4 bolt seats", text: { ko: `Ø${n(d.d)} 관통, 자리파기 Ø${n(d.cd)}×${n(d.cz)}`, en: `Ø${n(d.d)} thru, c'bore Ø${n(d.cd)}×${n(d.cz)}` }, points: h.map(([x, y]) => [x, y, d.H]) },
    { ko: "중심 구멍", en: "Centre bore", text: { ko: `Ø${n(d.bore)} 관통`, en: `Ø${n(d.bore)} thru` }, points: [[0, 0, d.H]] },
  ];
  return [
    { ko: "포켓", en: "Pocket", text: { ko: `${n(d.pl)} × ${n(d.pw)}, 깊이 ${n(d.pd)}`, en: `${n(d.pl)} × ${n(d.pw)}, depth ${n(d.pd)}` }, points: [[0, 0, d.H - d.pd]] },
    { ko: "모서리 구멍 4개", en: "4 corner holes", text: { ko: `Ø${n(d.d)} 관통`, en: `Ø${n(d.d)} thru` }, points: h.map(([x, y]) => [x, y, d.H]) },
  ];
}

/* ---------- 형상 ---------- */
const ring = (cx, cy, r, n = 96) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), cy + r * Math.sin((i / n) * 2 * Math.PI)]);
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** 닫힌 입체의 삼각형과 모서리선. triangulate(outer, holes) → [[i, j, k]] */
export function solid(id, d, triangulate) {
  const pos = [], nrm = [], edge = [];
  const tri = (a, b, c, na, nb, nc) => {
    const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (f[0] * na[0] + f[1] * na[1] + f[2] * na[2] < 0) [b, c, nb, nc] = [c, b, nc, nb];
    pos.push(...a, ...b, ...c); nrm.push(...na, ...nb, ...nc);
  };
  const face = (outer, holes, at, n) => { const all = [outer, ...holes].flat(); for (const [i, j, k] of triangulate(outer, holes)) tri(at(all[i]), at(all[j]), at(all[k]), n, n, n); };
  const line = (loop, at) => loop.forEach((p, i) => edge.push(...at(p), ...at(loop[(i + 1) % loop.length])));
  // 둥근 벽: 법선을 중심에서 계산해 매끈하게 보이게 한다.
  const tube = (cx, cy, r, z0, z1, inward, at = (x, y, z) => [x, y, z]) => {
    const loop = ring(cx, cy, r), s = inward ? -1 : 1, o = at(0, 0, 0), dir = ([x, y]) => at((s * (x - cx)) / r, (s * (y - cy)) / r, 0).map((v, i) => v - o[i]);
    loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length], a = at(...p, z0), b = at(...q, z0), c = at(...q, z1), e = at(...p, z1), n = dir(p), m = dir(q); tri(a, b, c, n, m, m); tri(a, c, e, n, m, n); });
    line(loop, (p) => at(...p, z0)); line(loop, (p) => at(...p, z1));
  };
  const flat = (loop, z0, z1, inward) => loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), s = inward ? -1 : 1, n = [(s * (q[1] - p[1])) / l, (-s * (q[0] - p[0])) / l, 0];
    tri([...p, z0], [...q, z0], [...q, z1], n, n, n); tri([...p, z0], [...q, z1], [...p, z1], n, n, n);
    edge.push(...p, z0, ...p, z1, ...p, z0, ...q, z0, ...p, z1, ...q, z1);
  });
  const level = (z) => (p) => [p[0], p[1], z], UP = [0, 0, 1], DOWN = [0, 0, -1], hs = holesOf(id, d);

  if (id === "flange") {
    const o = ring(0, 0, d.D / 2), b = ring(0, 0, d.bore / 2), small = hs.map((p) => ring(...p, d.d / 2)), big = hs.map((p) => ring(...p, d.cd / 2)), s = d.H - d.cz;
    tube(0, 0, d.D / 2, 0, d.H); tube(0, 0, d.bore / 2, 0, d.H, true); hs.forEach((p) => { tube(...p, d.d / 2, 0, s, true); tube(...p, d.cd / 2, s, d.H, true); });
    face(o, [b, ...small], level(0), DOWN); face(o, [b, ...big], level(d.H), UP); big.forEach((g, i) => face(g, [small[i]], level(s), UP));
  } else if (id === "pocket") {
    const o = box(-d.L / 2, -d.W / 2, d.L / 2, d.W / 2), p = box(-d.pl / 2, -d.pw / 2, d.pl / 2, d.pw / 2), small = hs.map((q) => ring(...q, d.d / 2)), f = d.H - d.pd;
    flat(o, 0, d.H); flat(p, f, d.H, true); hs.forEach((q) => tube(...q, d.d / 2, 0, d.H, true));
    face(o, small, level(0), DOWN); face(o, [p, ...small], level(d.H), UP); face(p, [], level(f), UP);
  } else {
    const x0 = -d.L / 2, x1 = d.L / 2, w = x0 + d.t, y = d.W / 2, small = hs.map((q) => ring(...q, d.d / 2)), wall = ring(0, d.wz, d.wd / 2), side = (x) => ([a, b]) => [x, a, b], ell = [[x0, 0], [x1, 0], [x1, d.t], [w, d.t], [w, d.H], [x0, d.H]];
    face(box(x0, -y, x1, y), small, level(0), DOWN); face(box(w, -y, x1, y), small, level(d.t), UP); face(box(x0, -y, w, y), [], level(d.H), UP);
    face(box(-y, 0, y, d.H), [wall], side(x0), [-1, 0, 0]); face(box(-y, d.t, y, d.H), [wall], side(w), [1, 0, 0]); face(box(-y, 0, y, d.t), [], side(x1), [1, 0, 0]);
    for (const s of [-1, 1]) { face(ell, [], ([a, b]) => [a, s * y, b], [0, s, 0]); line(ell, ([a, b]) => [a, s * y, b]); }
    ell.forEach(([a, b]) => edge.push(a, -y, b, a, y, b));
    hs.forEach((q) => tube(...q, d.d / 2, 0, d.t, true)); tube(0, d.wz, d.wd / 2, x0, w, true, (a, b, c) => [c, a, b]);
  }
  return { pos: new Float32Array(pos), nrm: new Float32Array(nrm), edge: new Float32Array(edge) };
}

/* ---------- 3면도 (3각법: 위 평면도, 아래 정면도, 오른쪽 우측면도) ---------- */
export function drawing(id, d, lang = "ko") {
  const [L, W, H] = sizeOf(id, d), g = Math.max(L, W, H) * 0.34, fs = Math.max(L, W, H) * 0.052, n = num, out = [];
  const X = (x) => x + L / 2, T = (y) => W / 2 - y, F = (z) => W + g + H - z, S = (y) => L + g + y + W / 2; // 평면도 x, 평면도 y, 정면도 z, 측면도 y
  const f = (v) => +v.toFixed(2), l = (a, b, c, e, k = "o") => out.push(`<path class="${k}" d="M${f(a)} ${f(b)}L${f(c)} ${f(e)}"/>`), r = (x, y, w, h, k = "o") => out.push(`<rect class="${k}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"/>`), c = (x, y, q, k = "o") => out.push(`<circle class="${k}" cx="${f(x)}" cy="${f(y)}" r="${f(q / 2)}"/>`);
  const cross = (x, y, q) => { l(x - q * 0.8, y, x + q * 0.8, y, "c"); l(x, y - q * 0.8, x, y + q * 0.8, "c"); };
  const text = (x, y, s, a = "middle", k = "t") => out.push(`<text class="${k}" x="${f(x)}" y="${f(y)}" text-anchor="${a}" font-size="${f(fs)}">${s}</text>`);
  const wide = (a, b, y, at, s) => { l(a, y, a, at, "d"); l(b, y, b, at, "d"); l(a, at, b, at, "d"); text((a + b) / 2, at - fs * 0.35, s); };
  const high = (a, b, x, at, s) => { l(x, a, at, a, "d"); l(x, b, at, b, "d"); l(at, a, at, b, "d"); text(at + (at > x ? 1 : -1) * fs * 0.4, (a + b) / 2 + fs * 0.35, s, at > x ? "start" : "end"); };
  const lead = (x, y, dx, dy, s) => { l(x, y, x + dx, y + dy, "d"); text(x + dx + fs * 0.3, y + dy, s, "start"); };
  const o = g * 0.42, hs = holesOf(id, d);
  if (id === "flange") {
    c(X(0), T(0), d.D); c(X(0), T(0), d.bore); c(X(0), T(0), d.pcd, "c"); cross(X(0), T(0), d.D * 0.66); hs.forEach(([x, y]) => { c(X(x), T(y), d.cd); c(X(x), T(y), d.d); });
    for (const at of [X, S]) { r(at(-L / 2), F(H), L, H); for (const x of [-d.bore / 2, d.bore / 2]) l(at(x), F(0), at(x), F(H), "h"); for (const x of [-d.pcd / 2, 0, d.pcd / 2]) { for (const s of [-1, 1]) { l(at(x + (s * d.d) / 2), F(0), at(x + (s * d.d) / 2), F(H - d.cz), "h"); l(at(x + (s * d.cd) / 2), F(H - d.cz), at(x + (s * d.cd) / 2), F(H), "h"); } l(at(x - d.cd / 2), F(H - d.cz), at(x + d.cd / 2), F(H - d.cz), "h"); } }
    wide(X(-L / 2), X(L / 2), F(0), F(0) + o, `Ø${n(d.D)}`); high(F(H), F(0), S(W / 2), S(W / 2) + o * 0.7, n(H));
    lead(X(d.pcd / 2) + d.cd * 0.35, T(0) - d.cd * 0.35, g * 0.75, -g * 0.7, `4-Ø${n(d.d)}, ${lang === "en" ? "c'bore" : "자리파기"} Ø${n(d.cd)}×${n(d.cz)}`); lead(X(d.bore * 0.35), T(-d.bore * 0.35), L * 0.36 + g * 0.45, g * 0.75, `Ø${n(d.bore)}, PCD ${n(d.pcd)}`);
  } else {
    r(X(-L / 2), T(W / 2), L, W); hs.forEach(([x, y]) => { c(X(x), T(y), d.d); cross(X(x), T(y), d.d); });
    if (id === "pocket") {
      r(X(-d.pl / 2), T(d.pw / 2), d.pl, d.pw); r(X(-L / 2), F(H), L, H); r(S(-W / 2), F(H), W, H);
      for (const [at, q] of [[X, d.pl], [S, d.pw]]) { l(at(-q / 2), F(H), at(-q / 2), F(H - d.pd), "h"); l(at(q / 2), F(H), at(q / 2), F(H - d.pd), "h"); l(at(-q / 2), F(H - d.pd), at(q / 2), F(H - d.pd), "h"); }
      for (const s of [-1, 1]) for (const e of [-1, 1]) { const a = X(s * (L / 2 - d.e) + (e * d.d) / 2), b = S(s * (W / 2 - d.e) + (e * d.d) / 2); l(a, F(0), a, F(H), "h"); l(b, F(0), b, F(H), "h"); }
      wide(X(-d.pl / 2), X(d.pl / 2), T(d.pw / 2), T(W / 2) - o * 0.5, n(d.pl)); high(T(d.pw / 2), T(-d.pw / 2), X(d.pl / 2), X(L / 2) + o * 0.6, n(d.pw)); high(F(H), F(H - d.pd), S(-d.pw / 2), S(W / 2) + o * 1.5, n(d.pd));
      lead(X(L / 2 - d.e) + d.d * 0.35, T(W / 2 - d.e) - d.d * 0.35, g * 0.6, -g * 0.35, `4-Ø${n(d.d)}`);
    } else {
      const w = d.t - L / 2; l(X(w), T(W / 2), X(w), T(-W / 2)); out.push(`<path class="o" d="M${[[-L / 2, 0], [L / 2, 0], [L / 2, d.t], [w, d.t], [w, H], [-L / 2, H]].map(([x, z]) => `${f(X(x))} ${f(F(z))}`).join("L")}Z"/>`);
      r(S(-W / 2), F(H), W, H); l(S(-W / 2), F(d.t), S(W / 2), F(d.t)); c(S(0), F(d.wz), d.wd); cross(S(0), F(d.wz), d.wd);
      for (const e of [-1, 1]) { l(X(hs[0][0] + (e * d.d) / 2), F(0), X(hs[0][0] + (e * d.d) / 2), F(d.t), "h"); l(X(-L / 2), F(d.wz + (e * d.wd) / 2), X(w), F(d.wz + (e * d.wd) / 2), "h"); for (const s of [-1, 1]) l(S((s * d.pitch) / 2 + (e * d.d) / 2), F(0), S((s * d.pitch) / 2 + (e * d.d) / 2), F(d.t), "h"); }
      wide(X(-L / 2), X(w), T(W / 2), T(W / 2) - o * 0.5, n(d.t)); high(T(d.pitch / 2), T(-d.pitch / 2), X(hs[0][0]), X(L / 2) + o * 0.6, n(d.pitch)); high(F(d.t), F(0), X(L / 2), X(L / 2) + o * 0.6, n(d.t)); high(F(d.wz), F(0), S(0), S(W / 2) + o * 1.5, n(d.wz));
      lead(X(hs[0][0]) + d.d * 0.35, T(d.pitch / 2) - d.d * 0.35, g * 0.4, -g * 0.55, `2-Ø${n(d.d)}`); lead(S(0) + d.wd * 0.35, F(d.wz) - d.wd * 0.35, W * 0.25, -d.wd, `Ø${n(d.wd)}`);
    }
    wide(X(-L / 2), X(L / 2), F(0), F(0) + o, n(L)); wide(S(-W / 2), S(W / 2), F(0), F(0) + o, n(W)); high(F(H), F(0), X(-L / 2), X(-L / 2) - o * 0.6, n(H));
  }
  const cap = lang === "en" ? ["TOP", "FRONT", "RIGHT"] : ["평면도", "정면도", "우측면도"];
  text(X(-L / 2), T(-W / 2) + fs * 1.5, cap[0], "start", "n"); text(X(-L / 2), F(0) + o + fs * 1.6, cap[1], "start", "n"); text(S(-W / 2), F(0) + o + fs * 1.6, cap[2], "start", "n");
  const m = g * 0.55; return `<svg viewBox="${f(-m)} ${f(-m * 0.9)} ${f(L + g + W + m * 1.2 + o * 1.5 + fs * 3)} ${f(W + g + H + o + m * 1.4 + fs * 2)}" role="img" aria-label="${lang === "en" ? "Three-view drawing" : "3면도"}">${out.join("")}</svg>`;
}

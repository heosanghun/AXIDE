// 치수 → 공구 경로 → G코드 → 가상 절삭 → 측정. 원점(G54)은 부품 윗면 중심, Z0은 완성된 윗면.
// 절삭 조건은 초경 공구의 일반값이며 실제 기계에서 검증되지 않았다.
import { holesOf, num, sizeOf } from "./part.js?v=20261229d";

export const MATERIALS = {
  al6061: { ko: "알루미늄 A6061", en: "Aluminium A6061", rho: 2.7, vc: 300, fz: 0.006, ap: 0.5, z: 3, color: 0xdfe4e8, rough: 0.36 },
  al7075: { ko: "알루미늄 A7075", en: "Aluminium A7075", rho: 2.81, vc: 270, fz: 0.0055, ap: 0.5, z: 3, color: 0xd3d9de, rough: 0.38 },
  s45c: { ko: "탄소강 S45C", en: "Carbon steel S45C", rho: 7.85, vc: 120, fz: 0.0042, ap: 0.3, z: 4, color: 0xb4bbc1, rough: 0.4 },
  scm440: { ko: "합금강 SCM440", en: "Alloy steel SCM440", rho: 7.85, vc: 100, fz: 0.0038, ap: 0.28, z: 4, color: 0xa9b0b6, rough: 0.42 },
  sus304: { ko: "스테인리스 SUS304", en: "Stainless SUS304", rho: 7.93, vc: 80, fz: 0.0034, ap: 0.25, z: 4, color: 0xdadad6, rough: 0.3 },
  ti64: { ko: "티타늄 Ti-6Al-4V", en: "Titanium Ti-6Al-4V", rho: 4.43, vc: 50, fz: 0.0034, ap: 0.22, z: 4, color: 0xb9b2a8, rough: 0.44 },
};
export const STOCK = { side: 3, top: 1, grip: 8 };
const SAFE = 30, RAPID = 15000, CHANGE = 5, MILLS = [16, 12, 10, 8, 6, 5, 4, 3];

/** 가공 방법. 자기개선이 바꿀 수 있는 것은 이것뿐이다. 회전수와 날당 이송은 여기에 없다. */
export const METHOD = { face: 0.7, side: 1, ring: 0.7, step: 0.6, depth: 1, helix: 0.12, peck: 0.5, lift: SAFE, early: 0 };
/** 넘으면 안 되는 한계. 자기개선도 바꾸지 못한다. */
export const LIMIT = { load: 1, deep: 1, helix: 0.2, peck: 1, lift: 5, wide: 0.85 };

/** 부품을 깎는 순서와 경로. rec: 제어기와 무관한 기록. */
export function plan(id, d, matKey, method) {
  const M = { ...METHOD, ...method }, breaks = new Map(), stop = (k, bad) => { if (bad) breaks.set(k, true); };
  // 한 번에 깎는 단면(폭 × 깊이)이 기본값보다 커지거나, 날 길이로 볼 깊이(공구 지름)를 넘으면 안 된다
  const load = (width, ap) => { stop("load", (width * ap) / (0.7 * tool.D * tool.ap) > LIMIT.load + 1e-6); stop("deep", ap > Math.max(tool.D * LIMIT.deep, 1) + 1e-6); return ap; };
  stop("wide", Math.max(M.face, M.ring, M.step) > LIMIT.wide + 1e-9); stop("helix", M.helix > LIMIT.helix + 1e-9); stop("peck", M.peck > LIMIT.peck + 1e-9); stop("lift", M.lift < STOCK.top + LIMIT.lift - 1e-9);
  const mat = MATERIALS[matKey], [L, W, H] = sizeOf(id, d), rec = [], ops = [], tools = [], holes = holesOf(id, d), deep = -H - 1;
  let tool = null, x, y, z;
  const pick = (kind, D) => {
    tool = tools.find((t) => t.kind === kind && t.D === D);
    if (!tool) {
      const drill = kind !== "mill", s = Math.min(10000, Math.round((1000 * mat.vc * (drill ? 0.35 : 1)) / (Math.PI * D) / 10) * 10), z = mat.z;
      tools.push((tool = { n: tools.length + 1, kind, D, s, f: Math.round(drill ? s * D * mat.fz * 3 : s * z * D * mat.fz), ap: Math.max(0.5, D * mat.ap), R: D / 2 }));
    }
    return tool;
  };
  const op = (ko, en, kind, D) => { const was = tool; pick(kind, D); ops.push({ ko, en, tool }); rec.push({ k: "op", i: ops.length - 1 }); if (was !== tool) { rec.push({ k: "tool", tool }); z = SAFE; } };
  const go = (g, to) => { to = { ...to }; if (g < 2) { if (to.x === x) delete to.x; if (to.y === y) delete to.y; if (to.z === z) delete to.z; if (to.x === undefined && to.y === undefined && to.z === undefined) return; } if (to.x !== undefined) x = to.x; if (to.y !== undefined) y = to.y; if (to.z !== undefined) z = to.z; rec.push({ k: "m", g, ...to }); }; // 제자리 이동은 적지 않는다
  const up = () => go(0, { z: M.lift }), over = (a, b) => go(0, { x: a, y: b });
  const cut = (to) => go(1, { f: tool.f, ...to }), down = (z) => cut({ z, f: Math.round(tool.f * 0.4) });
  const layers = (from, to, ap = tool.ap) => { const n = Math.max(1, Math.ceil((from - to) / ap - 1e-6)); return Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 1)) / n); };
  const drill = (cycle, end, top, D) => { const q = Math.max(1.5, +(D * M.peck).toFixed(1)); over(...holes[0]); up(); rec.push({ k: "cycle", cycle, x: holes[0][0], y: holes[0][1], z: end, r: top + 2, q, f: tool.f }); holes.slice(1).forEach(([a, b]) => { x = a; y = b; rec.push({ k: "at", x: a, y: b }); }); rec.push({ k: "off" }); };
  // 둥근 구멍: 나선으로 내려가고 바닥에서 한 바퀴 더 돈다. 큰 구멍은 안쪽부터 넓힌다.
  const bore = (cx, cy, D, end) => {
    const last = D / 2 - tool.R, rings = []; for (let r = last; r > 0.01; r -= tool.D * 0.7) { rings.unshift(r); if (r <= tool.R * 0.95) break; }
    for (const r of rings) { over(cx + r, cy); go(0, { z: STOCK.top + 1 }); down(0); for (const q of layers(0, end, Math.min(tool.ap, tool.D * M.helix))) go(3, { x: cx + r, y: cy, z: q, i: -r, j: 0, f: tool.f }); go(3, { x: cx + r, y: cy, i: -r, j: 0, f: tool.f }); cut({ x: cx + r * 0.6, y: cy }); go(0, { z: STOCK.top + 1 }); }
    up();
  };

  // 1. 윗면
  op("윗면 고르기", "Face the top", "mill", 16);
  { const hx = L / 2 + STOCK.side + tool.R + 2, hy = W / 2 + STOCK.side, n = Math.ceil((2 * hy) / (tool.D * M.face)), step = (2 * hy) / n; let s = -1; over(-hx, -hy + step / 2); go(0, { z: STOCK.top + 1 }); down(0);
    for (let i = 0; i < n; i++) { if (i) cut({ y: -hy + step * (i + 0.5) }); s = -s; cut({ x: s * hx }); } up(); }
  // 2. 바깥 윤곽: 소재 밖에서 내려가 시계 방향(하향 절삭)으로 돈다.
  op("바깥 윤곽", "Outer profile", "mill", 16);
  if (id === "flange") {
    const near = d.D / 2 + tool.R, far = Math.hypot(L / 2 + STOCK.side, W / 2 + STOCK.side) - tool.R * 0.6, rs = [near]; while (rs[0] < far) rs.unshift(rs[0] + tool.D * M.ring); const ap = load(tool.D * M.ring, tool.ap * M.side);
    const out = L / 2 + STOCK.side + tool.R + 2; over(-out - 4, 0); for (const z of layers(0, deep, ap)) { over(-out - 4, 0); go(0, { z: z + 1 }); down(z); for (const r of rs) { cut({ x: -r, y: 0 }); go(2, { x: -r, y: 0, i: r, j: 0, f: tool.f }); } cut({ x: -out - 4, y: 0 }); go(0, { z: STOCK.top + 1 }); } up();
  } else {
    const a = L / 2 + tool.R, b = W / 2 + tool.R, out = b + STOCK.side + 2, ap = load(STOCK.side, tool.ap * M.side); over(-a, -out);
    for (const z of layers(0, deep, ap)) { over(-a, -out); go(0, { z: z + 1 }); down(z); cut({ x: -a, y: b }); cut({ x: a, y: b }); cut({ x: a, y: -b }); cut({ x: -out - L / 2, y: -b }); go(0, { z: STOCK.top + 1 }); } up();
  }
  // 3. 모양
  if (id === "bracket") {
    op("L 단차", "L step", "mill", 16); const wall = d.t - L / 2 + tool.R, from = L / 2 + tool.R * 0.4, n = Math.max(1, Math.ceil((from - wall) / (tool.D * M.step))), end = W / 2 + STOCK.side + tool.R + 2, ap = load(tool.D * M.step, tool.ap * M.depth);
    for (const z of layers(0, d.t - H, ap)) { let s = -1; over(from, -end); go(0, { z: z + 1 }); down(z); for (let i = 0; i <= n; i++) { if (i) cut({ x: from + ((wall - from) * i) / n }); s = -s; cut({ y: s * end }); } go(0, { z: STOCK.top + 1 }); } up();
  }
  const floor = id === "bracket" ? d.t - H : 0;
  const fit = (q) => MILLS.find((m) => m < q * 0.85), centre = () => { op(`중심 구멍 Ø${num(d.bore)}`, `Centre bore Ø${num(d.bore)}`, "mill", fit(d.bore)); bore(0, 0, d.bore, deep); };
  if (id === "flange" && M.early) centre();
  op("구멍 자리 잡기", "Spot the holes", "spot", 8); drill(81, floor - Math.min(2, d.d * 0.35), floor, 8);
  op(`Ø${num(d.d)} 구멍 ${holes.length}개`, `${holes.length} holes Ø${num(d.d)}`, "drill", d.d); drill(83, deep - d.d * 0.3, floor, d.d);
  if (id === "flange") {
    op("자리파기", "Counterbores", "mill", fit(d.cd)); holes.forEach((p) => bore(...p, d.cd, -d.cz));
    if (!M.early) centre();
  }
  let corner = 0;
  if (id === "pocket") {
    op("포켓 황삭", "Rough the pocket", "mill", Math.min(d.pl, d.pw) >= 36 ? 12 : 8);
    const loop = (a, b, z) => { cut({ x: a, y: 0 }); if (z !== undefined) down(z); cut({ x: a, y: b }); cut({ x: -a, y: b }); cut({ x: -a, y: -b }); cut({ x: a, y: -b }); cut({ x: a, y: 0 }); };
    const A = d.pl / 2 - tool.R - 0.3, B = d.pw / 2 - tool.R - 0.3, so = tool.D * M.step, ap = load(so, tool.ap * M.depth), k0 = Math.floor(Math.min(A, B) / so - 1e-9), k = k0 + (Math.min(A, B) - k0 * so > tool.R * 0.9 ? 1 : 0), r = tool.R * 0.6; // 가운데 띠가 남으면 한 바퀴 더
    let last = 0;
    for (const z of layers(0, -d.pd, ap)) { // 나선으로 들어가 안쪽부터 넓힌다
      over(r, 0); go(0, { z: last + (last ? 0.5 : STOCK.top + 1) }); down(last); for (const q of layers(last, z, 1)) go(3, { x: r, y: 0, z: q, i: -r, j: 0, f: Math.round(tool.f * 0.6) }); go(3, { x: r, y: 0, i: -r, j: 0, f: tool.f });
      for (let i = k; i >= 0; i--) loop(Math.max(0, A - i * so), Math.max(0, B - i * so)); cut({ x: r, y: 0 }); last = z; go(0, { z: STOCK.top + 1 });
    } up();
    op("포켓 벽 정삭", "Finish the pocket wall", "mill", 6); corner = tool.R; const a = d.pl / 2 - tool.R, b = d.pw / 2 - tool.R; over(a - 1.5, 0); go(0, { z: STOCK.top + 1 }); down(0);
    for (const z of layers(0, -d.pd, 3)) { cut({ x: a - 1.5, y: 0 }); loop(a, b, z); } cut({ x: a - 1.5, y: 0 }); up();
  }
  return { id, d, mat: matKey, rec, ops, tools, corner, H, lift: M.lift, breaks: [...breaks.keys()], tag: method?.gen ? `METHOD GEN ${method.gen}` : "" };
}

/* ---------- 제어기별 출력 ---------- */
const KIND = { mill: "END MILL", drill: "DRILL", spot: "SPOT DRILL" };
const fx = (v) => { const s = (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3); return s; };
export function post(p, ctrl = "fanuc", code = "DWG-01") {
  const out = [], label = `${code} ${sizeOf(p.id, p.d).map((v) => num(v)).join("x")} ${p.mat.toUpperCase()}`, words = (m, keys = ["x", "y", "z", "i", "j"]) => keys.filter((k) => m[k] !== undefined).map((k) => `${k.toUpperCase()}${fx(m[k])}`).join(" ");
  if (ctrl === "heidenhain") {
    const s = (v) => (v < 0 && +fx(v) !== 0 ? fx(v) : `+${fx(Math.abs(v))}`), xyz = (m) => ["x", "y", "z"].filter((k) => m[k] !== undefined).map((k) => `${k.toUpperCase()}${s(m[k])}`).join(" "), [L, W, H] = sizeOf(p.id, p.d);
    let n = 0, at = { x: 0, y: 0, z: SAFE }; const w = (t) => out.push(`${n++} ${t}`);
    w(`BEGIN PGM ${code.replace(/\W/g, "")} MM`); w(`BLK FORM 0.1 Z X${s(-L / 2 - STOCK.side)} Y${s(-W / 2 - STOCK.side)} Z${s(-H - STOCK.grip)}`); w(`BLK FORM 0.2 X${s(L / 2 + STOCK.side)} Y${s(W / 2 + STOCK.side)} Z${s(STOCK.top)}`); w(`; ${label}`); w("; SIMULATION ONLY - NOT PROVEN ON A MACHINE"); if (p.tag) w(`; ${p.tag}`);
    for (const m of p.rec) {
      if (m.k === "op") w(`; OP${(m.i + 1) * 10} ${p.ops[m.i].en.toUpperCase().replace(/Ø/g, "D")}`);
      else if (m.k === "tool") { w(`TOOL CALL ${m.tool.n} Z S${m.tool.s} ; ${KIND[m.tool.kind]} D${num(m.tool.D)}`); w(`L Z${s(SAFE)} R0 FMAX M3`); w("M8"); }
      else if (m.k === "cycle") { w(m.cycle === 83 ? "CYCL DEF 200 DRILLING ~" : "CYCL DEF 200 DRILLING ~"); const surf = m.r - 2, q = [["Q200", 2], ["Q201", m.z - surf], ["Q206", m.f], ["Q202", m.cycle === 83 ? m.q : surf - m.z], ["Q210", 0], ["Q203", surf], ["Q204", p.lift - surf], ["Q211", 0]]; q.forEach(([a, v], i) => out.push(`    ${a}=${s(v)}${i < q.length - 1 ? " ~" : ""}`)); w(`L X${s(m.x)} Y${s(m.y)} R0 FMAX M99`); }
      else if (m.k === "at") w(`L X${s(m.x)} Y${s(m.y)} R0 FMAX M99`);
      else if (m.k === "m") { if (m.g < 2) w(`L ${xyz(m)} R0 ${m.g ? `F${m.f}` : "FMAX"}`); else { w(`CC X${s(at.x + m.i)} Y${s(at.y + m.j)}`); const dz = m.z === undefined ? 0 : m.z - at.z; w(`CP IPA${m.g === 2 ? "-" : "+"}360${dz ? ` IZ${s(dz)}` : ""} DR${m.g === 2 ? "-" : "+"} F${m.f}`); } for (const k of ["x", "y", "z"]) if (m[k] !== undefined) at[k] = m[k]; }
      if (m.k === "cycle" || m.k === "at") { at.x = m.x; at.y = m.y; at.z = p.lift; }
    }
    w("M9"); w("M30"); w(`END PGM ${code.replace(/\W/g, "")} MM`); return out.join("\n");
  }
  const sie = ctrl === "siemens", note = (t) => out.push(sie ? `; ${t}` : `(${t})`); let feed = null, g = null;
  if (!sie) out.push("%", `O${1000 + +code.slice(-2)}`);
  note(label); note("G54 = TOP CENTER, Z0 = FINISHED TOP"); note("SIMULATION ONLY - NOT PROVEN ON A MACHINE"); if (p.tag) note(p.tag); out.push(sie ? "G17 G90 G94 G710 G40 G54" : "G17 G21 G40 G49 G80 G90 G94 G54");
  for (const m of p.rec) {
    if (m.k === "op") note(`OP${(m.i + 1) * 10} ${p.ops[m.i].en.toUpperCase().replace(/Ø/g, "D").replace(/[()]/g, "")}`);
    else if (m.k === "tool") { note(`T${String(m.tool.n).padStart(2, "0")} ${KIND[m.tool.kind]} D${num(m.tool.D)}`); if (out.some((l) => /^S\d/.test(l))) out.push("M09", "M05"); out.push(sie ? `T${m.tool.n} D1 M6` : `T${String(m.tool.n).padStart(2, "0")} M06`, `S${m.tool.s} M03`, sie ? `G0 Z${fx(SAFE)} M8` : `G43 H${String(m.tool.n).padStart(2, "0")} G00 Z${fx(SAFE)} M08`); g = 0; feed = null; }
    else if (m.k === "cycle") { if (sie) out.push(`F${m.f}`, m.cycle === 83 ? `MCALL CYCLE83(${p.lift},${fx(m.r - 2)},2,${fx(m.z)},,${fx(m.r - 2 - m.q)},,${m.q},0,0,1,1)` : `MCALL CYCLE81(${p.lift},${fx(m.r - 2)},2,${fx(m.z)})`, `X${fx(m.x)} Y${fx(m.y)}`); else out.push(`G98 G${m.cycle} X${fx(m.x)} Y${fx(m.y)} Z${fx(m.z)} R${fx(m.r)}${m.cycle === 83 ? ` Q${fx(m.q)}` : ""} F${m.f}`); feed = null; g = null; }
    else if (m.k === "at") out.push(`X${fx(m.x)} Y${fx(m.y)}`);
    else if (m.k === "off") out.push(sie ? "MCALL" : "G80");
    else { const f = m.g && m.f !== feed ? ` F${m.f}` : ""; if (m.g) feed = m.f; const head = m.g !== g || m.g > 1 ? `${sie ? `G${m.g}` : `G0${m.g}`} ` : ""; g = m.g; out.push(`${head}${words(m)}${f}`); }
  }
  out.push("M09", "M05", "M30"); if (!sie) out.push("%"); return out.join("\n");
}

/** 파낙 G코드 글자를 다시 읽어 움직임으로 바꾼다. 화면의 가상 절삭은 이 결과로만 움직인다. */
export function read(text, p) {
  const segs = [], pos = { x: 0, y: 0, z: SAFE + 20 }; let g = 0, f = 0, tool = null, op = -1, cyc = null, time = 0;
  const add = (s) => { s.t0 = time; time += s.dt; s.t1 = time; s.op = Math.max(0, op); s.tool = tool; segs.push(s); };
  const to = (q, rapid, line, feed = f) => { const a = { ...pos }, b = { ...pos, ...q }, len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (len < 1e-9) return; add({ a, b, len, rapid, f: rapid ? RAPID : feed, line, dt: (len / (rapid ? RAPID : feed)) * 60 }); Object.assign(pos, b); };
  text.split("\n").forEach((raw, line) => {
    const c = /^\(OP(\d+)/.exec(raw); if (c) { op = c[1] / 10 - 1; return; } const s = raw.replace(/\([^)]*\)/g, "").trim(); if (!s || s === "%" || s[0] === "O") return;
    const w = {}; const gs = []; for (const [, k, v] of s.matchAll(/([A-Z])([-+]?[\d.]+)/g)) (k === "G" ? gs.push(+v) : (w[k] = +v));
    if (w.T) { tool = p.tools.find((t) => t.n === w.T); add({ a: { ...pos }, b: { ...pos }, len: 0, rapid: true, change: true, f: 0, line, dt: CHANGE }); }
    if (w.F) f = w.F; for (const v of gs) { if (v <= 3) { g = v; cyc = null; } if (v === 80) cyc = null; if (v === 81 || v === 83) cyc = { z: w.Z, r: w.R, q: w.Q }; }
    if (cyc) {
      if (w.X === undefined && w.Y === undefined) return; const top = pos.z; to({ x: w.X ?? pos.x, y: w.Y ?? pos.y }, true, line); to({ z: cyc.r }, true, line);
      if (cyc.q) { for (let z = cyc.r - 2 - cyc.q; ; z -= cyc.q) { const e = Math.max(z, cyc.z); to({ z: e }, false, line); if (e === cyc.z) break; to({ z: cyc.r }, true, line); to({ z: e + 0.5 }, true, line); } } else to({ z: cyc.z }, false, line);
      to({ z: top }, true, line); return;
    }
    if (w.X === undefined && w.Y === undefined && w.Z === undefined && w.I === undefined) return;
    const q = {}; if (w.X !== undefined) q.x = w.X; if (w.Y !== undefined) q.y = w.Y; if (w.Z !== undefined) q.z = w.Z;
    if (g < 2) return to(q, g === 0, line);
    const a = { ...pos }, b = { ...pos, ...q }, cx = a.x + (w.I || 0), cy = a.y + (w.J || 0), r = Math.hypot(a.x - cx, a.y - cy), a0 = Math.atan2(a.y - cy, a.x - cx); let da = Math.atan2(b.y - cy, b.x - cx) - a0;
    if (g === 3) while (da <= 1e-6) da += 2 * Math.PI; else while (da >= -1e-6) da -= 2 * Math.PI;
    const len = Math.hypot(r * da, b.z - a.z); add({ a, b, len, arc: { cx, cy, r, a0, da }, rapid: false, f, line, dt: (len / f) * 60 }); Object.assign(pos, b);
  });
  return { segs, time };
}
export const along = (s, k) => (s.arc ? { x: s.arc.cx + s.arc.r * Math.cos(s.arc.a0 + s.arc.da * k), y: s.arc.cy + s.arc.r * Math.sin(s.arc.a0 + s.arc.da * k), z: s.a.z + (s.b.z - s.a.z) * k } : { x: s.a.x + (s.b.x - s.a.x) * k, y: s.a.y + (s.b.y - s.a.y) * k, z: s.a.z + (s.b.z - s.a.z) * k });

/** 높이 격자로 소재를 깎는다. 격자 점은 칸의 가운데에 있다. */
export class Block {
  constructor(id, d, res = 0.25) {
    const [L, W, H] = sizeOf(id, d); this.res = res; this.nx = Math.round((L + 2 * STOCK.side) / res); this.ny = Math.round((W + 2 * STOCK.side) / res); this.x0 = (-(this.nx - 1) * res) / 2; this.y0 = (-(this.ny - 1) * res) / 2;
    this.bottom = -H - STOCK.grip; this.h = new Float32Array(this.nx * this.ny).fill(STOCK.top); this.crash = 0; this.gone = 0; this.peak = new Map();
  }
  reset(from) { if (from) this.h.set(from); else this.h.fill(STOCK.top); this.crash = 0; this.gone = 0; this.peak.clear(); }
  stamp(x, y, z, tool, rapid) {
    const { nx, ny, res, x0, y0, h, bottom } = this, R = tool.R, slope = tool.kind === "mill" ? 0 : tool.kind === "spot" ? 1 : 0.6, i0 = Math.max(0, Math.ceil((x - R - x0) / res)), i1 = Math.min(nx - 1, Math.floor((x + R - x0) / res)), j0 = Math.max(0, Math.ceil((y - R - y0) / res)), j1 = Math.min(ny - 1, Math.floor((y + R - y0) / res)), RR = R * R; let hit = false;
    if (z >= STOCK.top) return false;
    for (let j = j0; j <= j1; j++) { const dy = y0 + j * res - y; for (let i = i0; i <= i1; i++) { const dx = x0 + i * res - x, q = dx * dx + dy * dy; if (q > RR) continue; const t = Math.max(bottom, slope ? z + Math.sqrt(q) * slope : z), k = j * nx + i; if (h[k] > t) { if (h[k] - t > 0.02) hit = true; this.gone += h[k] - t; h[k] = t; } } }
    if (hit && rapid) this.crash++; return hit;
  }
  /** 구간 s를 k0에서 k1까지 깎는다. 엔드밀은 8 mm마다 실제로 깎인 단면(mm²)을 재서 공구별 최대를 남긴다. */
  cut(s, k0 = 0, k1 = 1) { if (s.change || !s.tool || Math.min(s.a.z, s.b.z) >= STOCK.top) return; const n = Math.max(1, Math.ceil((s.len * (k1 - k0)) / 0.5)); const mill = !s.rapid && s.tool.kind === "mill" && s.len * (k1 - k0) >= 8, step = (s.len * (k1 - k0)) / n, w = Math.ceil(8 / step); let from = 0; for (let i = 0; i <= n; i++) { const q = along(s, k0 + ((k1 - k0) * i) / n); this.stamp(q.x, q.y, q.z, s.tool, s.rapid); if (!mill) continue; if (i === 0) from = this.gone; else if (i % w === 0) { const a = ((this.gone - from) * this.res * this.res) / (w * step); if (a > (this.peak.get(s.tool.D) || 0)) this.peak.set(s.tool.D, a); from = this.gone; } } }
}

/** 공구가 한 번에 깎은 단면이 한계(지름의 70% × 기본 깊이)를 넘었는지. 기본 방법이 이미 더 깎는 곳은 그만큼까지만 봐준다. */
export const overload = (block, p, base) => p.tools.some((t) => t.kind === "mill" && (block.peak.get(t.D) || 0) > Math.max(0.7 * t.D * t.ap * LIMIT.load, base?.get(t.D) || 0) * 1.03);

/** 도면이 원하는 높이. -Infinity는 관통(밑면보다 낮으면 된다). */
function wanted(id, d, corner) {
  const holes = holesOf(id, d), inHole = (x, y, q) => holes.some(([a, b]) => Math.hypot(x - a, y - b) < q / 2);
  if (id === "bracket") return (x, y) => (Math.abs(x) > d.L / 2 || Math.abs(y) > d.W / 2 || inHole(x, y, d.d) ? -Infinity : x < d.t - d.L / 2 ? 0 : d.t - d.H);
  if (id === "flange") return (x, y) => { const r = Math.hypot(x, y); return r > d.D / 2 || r < d.bore / 2 || inHole(x, y, d.d) ? -Infinity : inHole(x, y, d.cd) ? -d.cz : 0; };
  return (x, y) => { const a = Math.abs(x), b = Math.abs(y), p = a - d.pl / 2 + corner, q = b - d.pw / 2 + corner; return a > d.L / 2 || b > d.W / 2 || inHole(x, y, d.d) ? -Infinity : a < d.pl / 2 && b < d.pw / 2 && !(p > 0 && q > 0 && Math.hypot(p, q) > corner) ? -d.pd : 0; };
}

/** 깎인 소재를 재서 도면과 비교한다. 벽에서 2칸(0.5 mm) 안쪽은 격자 오차라서 높이 비교에서 뺀다. */
export function inspect(block, p) {
  const { id, d, H } = p, { nx, ny, res, x0, y0, h } = block, want = wanted(id, d, p.corner), t = new Float32Array(nx * ny); let over = 0, under = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) t[j * nx + i] = Math.max(-1e6, want(x0 + i * res, y0 + j * res));
  for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) { const k = j * nx + i, v = t[k]; if (t[k - 2] !== v || t[k + 2] !== v || t[k - 2 * nx] !== v || t[k + 2 * nx] !== v) continue; if (v < -1e5) under = Math.max(under, h[k] + H); else { over = Math.max(over, v - h[k]); under = Math.max(under, h[k] - v); } }
  const at = (x, y) => h[Math.round((y - y0) / res) * nx + Math.round((x - x0) / res)], cell = res * res;
  const run = (y, z, axis) => { let n = 0; const m = axis ? ny : nx; for (let i = 0; i < m; i++) if ((axis ? at(y, y0 + i * res) : at(x0 + i * res, y)) > z) n++; return n * res; };
  const dia = (cx, cy, R, z) => { let n = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * res - cx, y = y0 + j * res - cy; if (x * x + y * y < R * R && h[j * nx + i] < z) n++; } return 2 * Math.sqrt((n * cell) / Math.PI); };
  const holes = holesOf(id, d), rows = [], row = (ko, en, spec, got, tol) => rows.push({ ko, en, spec, got, ok: spec.every((v, i) => Math.abs(v - got[i]) <= tol + 1e-6), tol }), avg = (a) => a.reduce((s, v) => s + v, 0) / a.length, far = (a, v) => a.reduce((m, q) => (Math.abs(q - v) > Math.abs(m - v) ? q : m)), low = -H + 0.05;
  if (id === "flange") { let n = 0; for (const v of h) if (v > low) n++; const area = (n * cell + (Math.PI * dia(0, 0, d.bore / 2 + 2, low) ** 2) / 4 + holes.reduce((s, q) => s + (Math.PI * dia(...q, d.d / 2 + 1, low) ** 2) / 4, 0)); row("외경", "Outer diameter", [d.D], [2 * Math.sqrt(area / Math.PI)], 0.1); row("중심 구멍", "Centre bore", [d.bore], [dia(0, 0, d.bore / 2 + 2, low)], 0.1); row("볼트 구멍 4개", "4 bolt holes", [d.d], [far(holes.map((q) => dia(...q, d.d / 2 + 1, low)), d.d)], 0.1); row("자리파기 지름 4개", "4 counterbores", [d.cd], [far(holes.map((q) => dia(...q, d.cd / 2 + 1, -0.05)), d.cd)], 0.1); row("자리파기 깊이", "Counterbore depth", [d.cz], [far(holes.map(([x, y]) => -at(x + (d.d + d.cd) / 4, y)), d.cz)], 0.01); }
  else {
    row("가로 × 세로", "Length × width", [d.L, d.W], [run(d.W / 2 - 2, low), run(id === "bracket" ? d.t / 2 - d.L / 2 : 2 - d.L / 2, low, true)], res);
    if (id === "bracket") { row("벽 두께", "Wall thickness", [d.t], [run(0, d.t - H + 1)], res); row("바닥 두께", "Base thickness", [d.t], [at(d.L / 2 - 2, 0) + H], 0.01); row("바닥 구멍 2개", "2 base holes", [d.d], [far(holes.map((q) => dia(...q, d.d / 2 + 1, low)), d.d)], 0.1); }
    else { row("포켓 가로 × 세로", "Pocket length × width", [d.pl, d.pw], [d.L - run(0, -d.pd + 0.05), d.W - run(0, -d.pd + 0.05, true)], res); row("포켓 깊이", "Pocket depth", [d.pd], [-at(0, 0)], 0.01); row("모서리 구멍 4개", "4 corner holes", [d.d], [far(holes.map((q) => dia(...q, d.d / 2 + 1, low)), d.d)], 0.1); }
  }
  return { rows, over, under, crash: block.crash, ok: rows.every((r) => r.ok) && over < 0.01 && under < 0.01 && !block.crash, avg };
}

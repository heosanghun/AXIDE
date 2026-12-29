// 정밀가공·방산 페이지: 장면을 스크롤에 맞추고, 도면 검사와 수만 번 모의가공을 이 브라우저에서 계산한다.
import { BROKEN, D0, FIRST, accuracy, check, drawing, plan, search } from "./part.js?v=20261230b";
const root = document.documentElement, en = () => /^en/.test(root.lang), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, slim = () => innerWidth < 768, $ = (s, h = document) => h.querySelector(s), pick = (ko, e) => (en() ? e : ko), num = (v, d = 0) => v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const words = () => document.querySelectorAll(".mill [data-en]").forEach((e) => { e.dataset.ko ??= e.innerHTML; const s = en() ? e.dataset.en : e.dataset.ko; if (e.innerHTML !== s) e.innerHTML = s; });

/* ---------- 장면 ---------- */
const scroll = $(".mill-scroll"), pin = $(".rsi-pin", scroll), now = $(".mill-now"), KIND = { slot: ["홈 깎기", "Slot"], win: ["창 뚫기", "Window"], hole: ["구멍 뚫기", "Drilling"] }; let shown = "";
const cutting = (o, p) => { now.style.setProperty("--p", p.toFixed(3)); const t = !o ? pick("가공 끝", "Done") : `${pick(...KIND[o.kind])}, Ø${o.tool === "drill" ? 6 : o.tool} ${o.tool === "drill" ? pick("드릴", "drill") : pick("엔드밀", "end mill")}, ${o.k * 90}°`; if (t !== shown) { shown = t; now.firstChild.nodeValue = t; } };
(async () => {
  const copies = [...pin.querySelectorAll(".rsi-copy")], last = copies.length - 1; let s = null, step = -1; const pads = () => s?.setPad(slim() ? 0 : step === 1 ? 0.1 : 0.15, slim() ? 0.17 : step === 1 ? 0.13 : 0.06);
  const show = (n) => { step = n; pin.dataset.step = n; copies.forEach((c, j) => c.classList.toggle("is-on", j === n)); pads(); s?.setStep(n); };
  const move = () => { const r = scroll.getBoundingClientRect(), span = r.height - pin.offsetHeight, n = Math.max(0, Math.min(last, Math.round(((pin.offsetTop || -r.top) / span) * last))); if (n !== step) show(n); };
  addEventListener("scroll", move, { passive: true }); addEventListener("resize", () => { pads(); move(); }); move();
  try { await document.fonts?.load("500 54px Pretendard Variable").catch(() => 0); const { createStage } = await import("./stage.js?v=20261230b"); s = createStage($(".rsi-view", pin), { onLost: () => pin.classList.remove("is-on"), onCut: cutting }); } catch (e) { console.warn("Mill stage:", e); }
  if (!s) { now.remove(); return; } s.setStep(step); pads(); pin.classList.add("is-on"); window.mill = s;
})();

/* ---------- 정확도: 첫 화면의 경로를 그대로 계산 ---------- */
const acc = accuracy(plan(FIRST)), accText = () => { $(".mill-acc").innerHTML = pick(`공구 경로가 만드는 면을 3D 모델과 ${num(acc.count)}곳에서 비교했습니다. 가장 큰 차이는 ${acc.worst.toFixed(4)}\u00a0mm입니다. 기계에서 잰 값이 아니라 경로를 계산한 값입니다.`, `We compared the surfaces the toolpaths make with the 3D model at ${num(acc.count)} points. The largest difference is ${acc.worst.toFixed(4)}\u00a0mm. This is calculated from the paths, not measured on a machine.`); };

/* ---------- 도면 데이터 검사 ---------- */
const NAME = { L: ["전체 길이", "Total length"], body: ["몸통 길이", "Body length"], neck: ["목 길이", "Neck length"], D: ["몸통 지름", "Body dia."], nd: ["목 지름", "Neck dia."], bore: ["안쪽 구멍 지름", "Bore dia."], sx: ["홈 길이", "Slot length"], wl: ["창 길이", "Window length"], wr: ["창 모서리 반지름", "Window corner R"], hd: ["구멍 지름", "Hole dia."] };
let dim = { ...D0, ...BROKEN }; const dims = $(".mill-dims"), sheet = $(".mill-sheet"), found = $(".mill-found"), state = $(".mill-state");
const fmt = (v) => String(+(+v).toFixed(3));
function audit() {
  const list = check(dim), bad = new Set(list.flatMap((e) => e.keys)); let svg = ""; const ok = Object.values(dim).every((v) => v > 0 && v < 400);
  if (ok) { const g = drawing(dim, 82), m = 6; svg = `<svg viewBox="${g.box[0] - m} ${g.box[1] - m} ${g.box[2] + m * 2} ${g.box[3] + m * 2}" role="img" aria-label="${pick("부품 도면", "Part drawing")}"><g transform="scale(1 -1) translate(0 ${-(2 * g.box[1] + g.box[3])})">${g.L.map(([a, b, c, d, s]) => `<line x1="${a.toFixed(2)}" y1="${b.toFixed(2)}" x2="${c.toFixed(2)}" y2="${d.toFixed(2)}" class="${s[0]}${s[1] && bad.has(s.slice(2)) ? " is-bad" : ""}"/>`).join("")}</g>${g.T.map((t) => `<text x="${t.x.toFixed(2)}" y="${(2 * g.box[1] + g.box[3] - t.y).toFixed(2)}" class="${bad.has(t.key) ? "is-bad" : ""}">${t.text}</text>`).join("")}</svg>`; sheet.innerHTML = svg; }
  for (const l of dims.children) l.classList.toggle("is-bad", bad.has(l.dataset.key));
  state.classList.toggle("is-bad", list.length > 0); state.textContent = list.length ? pick(`오류 ${list.length}건을 찾았습니다`, `${list.length} error${list.length > 1 ? "s" : ""} found`) : pick("오류가 없습니다. 가공으로 넘어갈 수 있습니다", "No errors. Ready for machining");
  found.replaceChildren(...(list.length ? list : [{ ko: "치수의 합, 벽 두께, 구멍과 홈 사이의 거리, 공구가 닿는지를 모두 확인했습니다. 치수를 바꿔 보세요.", en: "Sums, wall thickness, spacing between features and tool reach were all checked. Try changing a dimension." }]).map((e) => { const li = el("li"); li.append(el("p", "", pick(e.ko, e.en))); const f = Object.entries(e.fix || {}).filter(([k, v]) => v !== dim[k]); if (f.length) { const b = el("button", "", f.map(([k, v]) => `${pick(...NAME[k])} ${fmt(dim[k])} → ${fmt(v)}`).join(", ")); b.type = "button"; b.onclick = () => { Object.assign(dim, e.fix); fill(); state.focus?.(); }; li.append(b); } return li; }));
  $('[data-act="fix"]').disabled = !list.some((e) => e.fix);
}
const fill = () => { dims.replaceChildren(...Object.keys(NAME).map((k) => { const l = el("label", "", pick(...NAME[k])), i = el("input"); l.dataset.key = k; i.type = "number"; i.step = "any"; i.inputMode = "decimal"; i.value = fmt(dim[k]); i.oninput = () => { dim[k] = i.valueAsNumber || 0; audit(); }; l.append(i); return l; })); audit(); };
$('[data-act="fix"]').onclick = () => { for (let i = 0; i < 6; i++) for (const e of check(dim)) if (e.fix) Object.assign(dim, e.fix); fill(); };
$('[data-act="break"]').onclick = () => { dim = { ...D0, ...BROKEN }; fill(); };

/* ---------- 3만 번 모의가공 ---------- */
const plot = $(".mill-plot"), cv = $("canvas", plot), cx = cv.getContext("2d"), tip = $(".mill-tip"), status = $(".mill-run"), GENS = 60; let gens = [], timer = 0, seed = 7, hover = -1, started = false;
const TOP = 350, LOW = 100, M = { l: 52, r: 14, t: 12, b: 34 };
function paint() {
  const w = cv.clientWidth, h = cv.clientHeight, r = Math.min(devicePixelRatio || 1, 2); if (!w) return; if (cv.width !== Math.round(w * r)) cv.width = Math.round(w * r); if (cv.height !== Math.round(h * r)) cv.height = Math.round(h * r); cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, w, h);
  const X = (g) => M.l + (g / GENS) * (w - M.l - M.r), Y = (t) => M.t + (1 - (t - LOW) / (TOP - LOW)) * (h - M.t - M.b); cx.font = "14px Pretendard Variable, Pretendard, sans-serif"; cx.fillStyle = "#5c627a"; cx.strokeStyle = "rgba(20,22,50,.09)"; cx.lineWidth = 1; cx.textBaseline = "middle"; cx.textAlign = "right";
  for (let t = LOW; t <= TOP; t += 50) { const y = Math.round(Y(t)) + 0.5; cx.beginPath(); cx.moveTo(M.l, y); cx.lineTo(w - M.r, y); cx.stroke(); cx.fillText(`${t}${pick("초", "s")}`, M.l - 8, y); }
  cx.textBaseline = "alphabetic"; for (let g = 0; g <= GENS; g += 20) { cx.textAlign = g === GENS ? "right" : g ? "center" : "left"; cx.fillText(g ? pick(`${g / 20}만 번`, `${g / 2}k runs`) : pick("시작", "Start"), X(g), h - 8); }
  cx.fillStyle = "rgba(122,128,156,.3)"; const n = slim() ? 40 : 110; for (const q of gens) { const k = Math.max(1, Math.floor(q.dots.length / n)); for (let i = 0; i < q.dots.length; i += k) { const t = q.dots[i]; if (t > TOP) continue; cx.beginPath(); cx.arc(X(q.g + (i / q.dots.length)), Y(t), 1.6, 0, 7); cx.fill(); } }
  if (gens.length) { cx.strokeStyle = "#4b35e6"; cx.lineWidth = 2.5; cx.lineJoin = "round"; cx.beginPath(); let y = Y(gens[0].first.time); cx.moveTo(X(0), y); for (const q of gens) { cx.lineTo(X(q.g + 1), y); y = Y(q.best.time); cx.lineTo(X(q.g + 1), y); } cx.stroke(); const q = gens[hover >= 0 ? hover : gens.length - 1], x = X(q.g + 1); if (hover >= 0) { cx.strokeStyle = "rgba(20,22,50,.35)"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x, M.t); cx.lineTo(x, h - M.b); cx.stroke(); } cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(x, Y(q.best.time), 7, 0, 7); cx.fill(); cx.fillStyle = "#4b35e6"; cx.beginPath(); cx.arc(x, Y(q.best.time), 5, 0, 7); cx.fill(); }
}
const less = (a, b) => `${Math.round((1 - b / a) * 100)}%`;
function tell(done) {
  const q = gens.at(-1); if (!q) return; const a = q.first, b = q.best, m = a.m, z = b.m;
  status.textContent = done ? pick(`${num(q.n - 1)}번 해 보고 골랐습니다`, `Chosen after ${num(q.n - 1)} runs`) : pick(`${num(q.n - 1)}번째 모의가공`, `Run ${num(q.n - 1)}`);
  $('[data-v="time"]').textContent = pick(`${num(b.time)}초`, `${num(b.time)} s`); $('[data-v="time0"]').textContent = pick(`처음 ${num(a.time)}초보다 ${less(a.time, b.time)} 짧음`, `${less(a.time, b.time)} shorter than ${num(a.time)} s`);
  $('[data-v="won"]').textContent = pick(`${num(b.won)}원`, `₩${num(b.won)}`); $('[data-v="won0"]').textContent = pick(`처음 ${num(a.won)}원보다 ${less(a.won, b.won)} 적음`, `${less(a.won, b.won)} less than ₩${num(a.won)}`);
  const rows = [[pick("홈 공구", "Slot tool"), `Ø${m.sd}`, `Ø${z.sd}`], [pick("창 공구", "Window tool"), `Ø${m.wd}`, `Ø${z.wd}`], [pick("공구를 들어 올리는 높이", "Retract height"), `${num(m.lift, 1)} mm`, `${num(z.lift, 1)} mm`], [pick("드릴 한 번 깊이", "Drill peck"), `${num(m.peck, 1)} mm`, `${num(z.peck, 1)} mm`], [pick("홈 층 사이 이동", "Between slot layers"), m.back ? pick("안 듦", "Stay down") : pick("들었다 내림", "Lift"), z.back ? pick("안 듦", "Stay down") : pick("들었다 내림", "Lift")]];
  $(".mill-diff tbody").replaceChildren(...rows.map((r) => { const tr = el("tr"), th = el("th", "", r[0]), td = el("td"); th.scope = "row"; if (r[1] !== r[2]) td.append(el("s", "", r[1]), el("b", "", r[2])); else td.textContent = r[2]; tr.append(th, td); return tr; }));
}
function start() { started = true; clearInterval(timer); gens = []; hover = -1; tip.style.opacity = 0; const it = search({ gens: GENS, each: 500, seed }); seed = (seed * 31 + 11) % 99991; const one = () => { const r = it.next(); if (r.done) { clearInterval(timer); timer = 0; tell(true); return false; } gens.push(r.value); return true; }; if (calm) { while (one()); paint(); return; } timer = setInterval(() => { if (document.hidden) return; if (one()) tell(false); paint(); }, 95); }
$('[data-act="again"]').onclick = start; new IntersectionObserver((e, o) => { if (e.at(-1).isIntersecting) { o.disconnect(); start(); } }, { threshold: 0.35 }).observe(plot); new ResizeObserver(paint).observe(cv);
const aim = (x) => { if (!gens.length) return; const w = cv.clientWidth, g = Math.round(((x - M.l) / (w - M.l - M.r)) * GENS) - 1; hover = Math.max(0, Math.min(gens.length - 1, g)); const q = gens[hover]; tip.innerHTML = pick(`${num(q.n - 1)}번까지<br>가장 빠른 방법 ${num(q.best.time, 1)}초`, `After ${num(q.n - 1)} runs<br>Best ${num(q.best.time, 1)} s`); tip.style.opacity = 1; const px = M.l + ((hover + 1) / GENS) * (w - M.l - M.r); tip.style.transform = `translate(${Math.max(0, Math.min(w - tip.offsetWidth, px - tip.offsetWidth / 2))}px, 16px)`; paint(); }, away = () => { hover = -1; tip.style.opacity = 0; paint(); };
cv.addEventListener("pointermove", (e) => aim(e.offsetX)); cv.addEventListener("pointerdown", (e) => aim(e.offsetX)); cv.addEventListener("pointerleave", away); cv.addEventListener("blur", away); cv.addEventListener("keydown", (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d || !gens.length) return; e.preventDefault(); const g = Math.max(0, Math.min(gens.length - 1, (hover < 0 ? gens.length - 1 : hover) + d)); aim(M.l + ((g + 1) / GENS) * (cv.clientWidth - M.l - M.r)); });

/* ---------- 언어 ---------- */
let was = ""; const sync = () => { const k = en() ? "en" : "ko"; if (k === was) return; was = k; words(); accText(); fill(); shown = ""; tell(!timer); paint(); };
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["lang"] }); sync();

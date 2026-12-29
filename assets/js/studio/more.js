// 노하우와 자기개선 화면. 기록과 배운 방법은 이 브라우저(localStorage)에만 남는다.
import { PARTS, num } from "./part.js?v=20261229d";
import { LIMIT, MATERIALS, METHOD } from "./cam.js?v=20261229d";
import { GENES, PRACTICE, timeOf } from "./learn.js?v=20261229d";

const $ = (id) => document.getElementById(id), NOTES = "axide_studio_notes_v1", LEARNED = "axide_studio_method_v1";
const load = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const TEXT = {
  ko: { gene: { side: ["옆면 한 번에 깎는 깊이", (v) => `기본의 ${num(v)}배`], lift: ["공구를 들어 올리는 높이", (v) => `${num(v)} mm`], depth: ["안쪽 한 번에 깎는 깊이", (v) => `기본의 ${num(v)}배`], helix: ["나선으로 내려가는 깊이", (v) => `지름의 ${Math.round(v * 100)}%`], peck: ["드릴을 끊어 뚫는 깊이", (v) => `지름의 ${Math.round(v * 100)}%`], face: ["윗면 깎는 간격", (v) => `지름의 ${Math.round(v * 100)}%`], ring: ["둥근 바깥 깎는 간격", (v) => `지름의 ${Math.round(v * 100)}%`], step: ["안쪽 깎는 간격", (v) => `지름의 ${Math.round(v * 100)}%`], early: ["중심 구멍 순서", (v) => (v ? "윤곽 바로 다음" : "마지막")] },
    result: { kept: "채택", slow: "더 느림", same: "차이 없음", rule: "한계 초과", fail: "연습 문제 탈락", locked: "잠금 문제 탈락" }, why: { load: "한 번에 깎는 양이 한계를 넘습니다", deep: "공구 지름보다 깊게 깎습니다", helix: "나선이 너무 가파릅니다", peck: "드릴을 너무 깊게 밀어 넣습니다", lift: "공구가 소재에 너무 가깝습니다", wide: "지나간 자리가 충분히 겹치지 않습니다", under: "덜 깎인 곳이 남습니다", over: "더 깎인 곳이 생깁니다", crash: "급속이송 중 부딪힙니다", size: "치수가 맞지 않습니다" },
    start: "자기개선 시작", more: "이어서 배우기", stop: "멈춤", use: "배운 방법 쓰기", drop: "기본 방법으로 되돌리기", wipe: "배운 것 지우기", gen: "세대", none: "아직 배운 것이 없습니다. 시작을 누르면 가공 방법을 조금씩 바꿔 가상으로 깎아 보고, 더 빠르면서 모든 도면이 맞는 것만 남깁니다.", base: "기본 방법", learned: "배운 방법", now: "이 도면 가공 시간", cut: "연습 도면 평균", tried: "시험한 방법", kept: "채택", min: "분", times: "번", every: "세대", axis: "연습 도면 평균 가공 시간 (기본 = 100%)", using: "배운 방법을 쓰는 중", unused: "배운 방법이 있지만 아직 쓰지 않습니다", running: "배우는 중", failed: "이 브라우저에서는 자기개선을 실행할 수 없습니다.", tip: (g) => `${g}세대`,
    noNotes: "아직 기록이 없습니다.", noMatch: "찾는 기록이 없습니다.", del: "지우기", sure: "한 번 더 누르면 지웁니다", all: "모든 도면", file: "노하우", noLesson: "자기개선을 실행하면 채택된 방법이 여기에 쌓입니다.", lesson: (g, a, b, p) => `${g}: ${a} → ${b}. 평균 ${p}% 단축`, rules: (m) => [["회전수와 날당 이송", `${m.vc} m/min, 공구 지름의 ${+(m.fz * 100).toFixed(2)}%`], ["한 번에 깎는 단면", "지름 70% × 기본 깊이까지"], ["한 번에 깎는 깊이", `공구 지름의 ${LIMIT.deep * 100}%까지`], ["지나간 자리 겹침", `${Math.round((1 - LIMIT.wide) * 100)}% 이상`], ["나선 하강 깊이", `지름의 ${LIMIT.helix * 100}%까지`], ["드릴 한 번 깊이", `지름의 ${LIMIT.peck * 100}%까지`], ["이동 높이", `소재 위 ${LIMIT.lift} mm 이상`]] },
  en: { gene: { side: ["Side cutting depth", (v) => `${num(v)}× default`], lift: ["Retract height", (v) => `${num(v)} mm`], depth: ["Inside cutting depth", (v) => `${num(v)}× default`], helix: ["Helix step down", (v) => `${Math.round(v * 100)}% of dia.`], peck: ["Drill peck depth", (v) => `${Math.round(v * 100)}% of dia.`], face: ["Facing stepover", (v) => `${Math.round(v * 100)}% of dia.`], ring: ["Round profile stepover", (v) => `${Math.round(v * 100)}% of dia.`], step: ["Inside stepover", (v) => `${Math.round(v * 100)}% of dia.`], early: ["Centre bore order", (v) => (v ? "right after profile" : "last")] },
    result: { kept: "Kept", slow: "Slower", same: "No difference", rule: "Over a limit", fail: "Failed practice", locked: "Failed locked test" }, why: { load: "cuts too much metal in one pass", deep: "cuts deeper than the tool diameter", helix: "helix is too steep", peck: "drills too deep in one push", lift: "tool passes too close to the stock", wide: "passes do not overlap enough", under: "leaves metal behind", over: "cuts into the part", crash: "hits the stock in rapid", size: "size does not match" },
    start: "Start improving", more: "Keep learning", stop: "Stop", use: "Use the learned method", drop: "Go back to the default", wipe: "Erase what was learned", gen: "Gen", none: "Nothing learned yet. Press start: the studio changes the method a little, cuts virtually, and keeps only what is faster with every drawing still correct.", base: "Default method", learned: "Learned method", now: "Time for this drawing", cut: "Practice average", tried: "Methods tested", kept: "Kept", min: "min", times: "", every: "gens", axis: "Average machining time of practice drawings (default = 100%)", using: "Using the learned method", unused: "A learned method is ready but not in use", running: "Learning", failed: "Self-improvement cannot run in this browser.", tip: (g) => `Generation ${g}`,
    noNotes: "No notes yet.", noMatch: "No matching notes.", del: "Delete", sure: "Press again to delete", all: "All drawings", file: "know-how", noLesson: "Methods kept by self-improvement collect here.", lesson: (g, a, b, p) => `${g}: ${a} → ${b}. ${p}% faster on average`, rules: (m) => [["Cutting speed, feed per tooth", `${m.vc} m/min, ${+(m.fz * 100).toFixed(2)}% of dia.`], ["Section cut in one pass", "70% of dia. × default depth"], ["Depth in one pass", `up to ${LIMIT.deep * 100}% of dia.`], ["Pass overlap", `at least ${Math.round((1 - LIMIT.wide) * 100)}%`], ["Helix step down", `up to ${LIMIT.helix * 100}% of dia.`], ["Drill peck", `up to ${LIMIT.peck * 100}% of dia.`], ["Travel height", `at least ${LIMIT.lift} mm above stock`]] },
};

/* ---------- 배운 방법 ---------- */
// 저장된 값은 믿지 않고 범위 안의 숫자만 읽는다. 한계 초과는 plan과 inspect가 다시 막는다.
const genes = (s) => { const m = {}; for (const [k, [, , lo, hi]] of Object.entries(GENES)) { const v = Number(s?.[k] ?? NaN); if (!Number.isFinite(v)) return null; m[k] = Math.max(lo, Math.min(hi, v)); } return m; };
const clean = (s) => { const m = genes(s?.method), use = genes(s?.use); if (!m) return null; return { method: m, use, gen: +s.gen || 0, kept: +s.kept || 0, on: use ? +s.on || 0 : 0, log: Array.isArray(s.log) ? s.log.slice(-200).filter((g) => GENES[g?.gene] && Number.isFinite(g.score)) : [] }; };
const learned = Object.fromEntries(Object.entries(load(LEARNED, {})).filter(([k]) => MATERIALS[k]).map(([k, v]) => [k, clean(v)]).filter(([, v]) => v));
/** 지금 쓰는 방법. on은 쓰는 세대 번호, use는 그때의 값이라 이어서 배워도 바뀌지 않는다. 배운 것을 쓰지 않으면 undefined(기본). */
export const methodOf = (mat) => (learned[mat]?.on ? { ...learned[mat].use, gen: learned[mat].on } : undefined);
export const dropMethod = (mat) => { if (learned[mat]) { learned[mat].on = 0; save(LEARNED, learned); } };

/** ctx: { lang(), now() → {id, d, mat}, say(ko/en 글), changed() } */
export function screens(ctx) {
  let worker = null, run = 0, busy = null, wide = 0; const T = () => TEXT[ctx.lang()], G = (k) => T().gene[k], pct = (v) => `${(v * 100).toFixed(1)}%`;
  const rec = (mat) => (learned[mat] ??= { method: { ...METHOD }, gen: 0, kept: 0, on: 0, use: null, log: [] });
  const halt = () => { if (!busy) return; worker?.postMessage({ stop: 1 }); busy = null; run++; save(LEARNED, learned); };
  function start() {
    if (busy) return; const { mat } = ctx.now(), r = rec(mat); busy = mat; run++; const mine = run;
    if (!worker) { try { worker = new Worker(new URL("./learn.js?v=20261229d", import.meta.url), { type: "module" }); } catch { busy = null; ctx.say(T().failed, "bad"); return paint(); } worker.onerror = () => { worker?.terminate(); worker = null; busy = null; ctx.say(T().failed, "bad"); paint(); }; }
    worker.onmessage = ({ data: m }) => {
      if (m.run !== mine || busy !== mat) return;
      if (m.kind === "gen") { r.gen = m.gen; r.log.push({ gen: m.gen, parent: m.parent, gene: m.gene, from: m.from, to: m.to, score: m.score, result: m.result, why: m.why, at: m.at, tested: m.tested }); if (r.log.length > 200) r.log.shift(); if (m.result === "kept") { r.method = m.method; r.kept = m.gen; } }
      if (m.kind === "end") { busy = null; save(LEARNED, learned); ctx.done(mat, m); } paint();
    };
    worker.postMessage({ mat, run: mine, most: 40, from: r.gen ? { method: r.method, gen: r.gen, kept: r.kept } : undefined }); paint();
  }
  const brief = (k, v) => (k === "lift" ? `${num(v)} mm` : k === "side" || k === "depth" ? `${num(v)}${ctx.lang() === "ko" ? "배" : "×"}` : `${Math.round(v * 100)}%`);
  /** 도면이나 소재가 바뀌면 다른 소재로 배우던 것을 멈추고 화면을 맞춘다. */
  const sync = () => { if (busy && busy !== ctx.now().mat) halt(); paint(); };
  const bestOf = (r) => r.log.reduce((s, g) => (g.result === "kept" ? g.score : s), 1);

  function chart(r) {
    const box = $("curve"), W = (wide = Math.max(280, box.clientWidth)), H = 230, l = 46, rr = 64, t = 16, b = 30, log = r?.log || []; box.replaceChildren(); if (!log.length) { box.append(el("p", "note empty", T().none)); return; }
    const g0 = log[0].gen - 1, g1 = Math.max(g0 + 10, log.at(-1).gen), low = Math.min(...log.filter((g) => g.result !== "rule").map((g) => g.score), 0.95), lo = Math.floor(low * 20 - 0.4) / 20, hi = 1.06, x = (g) => l + ((g - g0) / (g1 - g0)) * (W - l - rr), y = (v) => t + ((hi - Math.min(hi, v)) / (hi - lo)) * (H - t - b), NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg"), put = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text !== undefined) e.textContent = text; s.append(e); return e; };
    s.setAttribute("viewBox", `0 0 ${W} ${H}`); s.setAttribute("height", H); s.setAttribute("role", "img"); s.setAttribute("aria-label", T().axis);
    const gap = hi - lo > 0.3 ? 0.1 : 0.05; for (let v = 1; v >= lo - 1e-9; v -= gap) { put("line", { class: "grid", x1: l, x2: W - rr, y1: y(v), y2: y(v) }); put("text", { x: l - 8, y: y(v) + 4, "text-anchor": "end" }, `${Math.round(v * 100)}%`); }
    put("text", { x: l, y: H - 8 }, `${g0 + 1}`); put("text", { x: x(log.at(-1).gen), y: H - 8, "text-anchor": "end" }, `${log.at(-1).gen} ${T().every}`);
    let at = r.log.length < 200 ? 1 : (log.find((g) => g.result === "kept")?.score ?? 1), d = `M${x(g0)} ${y(at)}`; for (const g of log) if (g.result === "kept") { d += `H${x(g.gen)}V${y(g.score)}`; at = g.score; } d += `H${x(log.at(-1).gen)}`;
    for (const g of log) if (g.result !== "kept" && g.result !== "rule") put("circle", { class: "miss", cx: x(g.gen), cy: y(g.score), r: 3.5 }); put("path", { class: "best", d }); for (const g of log) if (g.result === "kept") put("circle", { class: "keep", cx: x(g.gen), cy: y(g.score), r: 4.5 });
    put("text", { class: "end", x: x(log.at(-1).gen) + 9, y: y(at) + 5 }, pct(at)); const hair = put("line", { class: "hair", y1: t, y2: H - b, x1: 0, x2: 0 }), tip = el("div", "tip"); hair.style.display = tip.style.display = "none";
    const move = (e) => { const q = s.getBoundingClientRect(), g = log.reduce((m, v) => (Math.abs(x(v.gen) - (e.clientX - q.left)) < Math.abs(x(m.gen) - (e.clientX - q.left)) ? v : m)), X = x(g.gen); hair.style.display = tip.style.display = ""; hair.setAttribute("x1", X); hair.setAttribute("x2", X); tip.replaceChildren(el("b", "", `${pct(g.score)}  ${T().result[g.result]}`), el("span", "", `${T().tip(g.gen)}, ${G(g.gene)[0]}`)); tip.style.transform = `translate(${Math.max(0, Math.min(W - tip.offsetWidth, X + 12))}px, 8px)`; };
    s.addEventListener("pointermove", move); s.addEventListener("pointerdown", move); s.addEventListener("pointerleave", () => (hair.style.display = tip.style.display = "none")); box.append(s, tip);
  }

  function paint() {
    if (document.body.dataset.tab === "know") return know(); if (document.body.dataset.tab !== "learn") return;
    const { id, d, mat } = ctx.now(), r = learned[mat], t = T(), q = { id, d }, a = timeOf(q, mat).time / 60, has = !!r?.kept, using = has && r.on === r.kept, bb = has ? timeOf(q, mat, r.method).time / 60 : a, kept = (r?.log || []).filter((g) => g.result === "kept").length, stat = (k, v, unit, good) => { const e = el("div"), s = el("strong", good ? "good" : "", v); s.append(" ", el("small", "", unit)); e.append(el("span", "", k), s); return e; };
    $("learnTop").replaceChildren(stat(`${t.now}, ${t.base}`, a.toFixed(1), t.min), stat(`${t.now}, ${t.learned}`, has ? bb.toFixed(1) : "-", has ? t.min : "", has), stat(t.tried, r?.gen || 0, t.times), stat(t.kept, kept, t.times));
    $("learnState").textContent = busy === mat ? `${t.running}, ${r.gen}${t.every === "세대" ? "세대" : ` ${t.every}`}` : has ? (using ? t.using : t.unused) : ""; $("learnState").className = `note ${busy === mat ? "busy" : using ? "on" : has ? "wait" : ""}`;
    const go = $("learnGo"); go.textContent = busy === mat ? t.stop : r?.gen ? t.more : t.start; go.className = busy === mat || (has && !using) ? "" : "go"; const use = $("learnUse"); use.hidden = !has || busy === mat; use.textContent = using ? t.drop : t.use; use.className = using ? "" : "go"; $("learnWipe").hidden = !r?.gen || busy === mat; $("learnWipe").textContent = t.wipe; $("learnMat").textContent = MATERIALS[mat][ctx.lang()];
    chart(r); const rows = (r?.log || []).slice().reverse().map((g) => { const tr = el("tr", g.result === "kept" ? "kept" : ""), [n, f] = G(g.gene); tr.append(el("td", "", g.gen), el("td", "", n), el("td", "", g.gene === "early" ? f(g.to) : `${brief(g.gene, g.from)} → ${brief(g.gene, g.to)}`), el("td", "", g.result === "rule" ? "-" : pct(g.score)), el("td", g.result === "kept" ? "good" : "", t.result[g.result] + (g.why ? `: ${t.why[g.why]}${g.at && PARTS[g.at] ? ` (${PARTS[g.at].name[ctx.lang()]})` : ""}` : ""))); return tr; }); $("gens").replaceChildren(...rows); $("genBox").hidden = !rows.length;
    $("genes").replaceChildren(...Object.keys(GENES).map((k) => { const e = el("div"), [n, f] = G(k), v = r?.method[k] ?? METHOD[k], b = el("b", v !== METHOD[k] ? "good" : "", f(v)); e.append(el("span", "", n), b); return e; }));
  }

  /* ---------- 노하우 ---------- */
  let notes = load(NOTES, []); notes = (Array.isArray(notes) ? notes : []).filter((n) => n && typeof n.text === "string" && Number.isFinite(n.at)).slice(0, 200); let armed = 0;
  const words = (s) => s.toLowerCase().split(/[\s,.?!]+/).filter((w) => w.length > 1), about = (n) => [n.text, PARTS[n.part]?.name.ko, PARTS[n.part]?.name.en, PARTS[n.part]?.code, MATERIALS[n.mat]?.ko, MATERIALS[n.mat]?.en].filter(Boolean).join(" ").toLowerCase();
  function add(text) { text = text.trim().slice(0, 500); if (!text) return false; const { id, mat } = ctx.now(); notes.unshift({ at: Date.now(), text, part: id, mat }); notes.length = Math.min(notes.length, 200); const ok = save(NOTES, notes); paint(); return ok; }
  /** 물음에 맞는 기록. 낱말이 하나라도 겹치면 고르고, 많이 겹친 것부터 준다. */
  const find = (text) => { const w = words(text).filter((v) => !/노하우|기록|메모|보여|알려|조심|주의|요령|뭐|무엇|줘|해$|note|show|careful|about|know/.test(v)).map((v) => v.replace(/(을|를|은|는|이|가|의|에서|에|로|할|때)$/, "")).filter((v) => v.length > 1); return w.length ? notes.map((n) => [w.reduce((s, v) => s + (n.text.toLowerCase().includes(v) ? 3 : about(n).includes(v) ? 1 : 0), 0), n]).filter(([c]) => c).sort((a, b) => b[0] - a[0]).map(([, n]) => n) : notes; };
  function know() {
    const t = T(), L = ctx.lang(), { mat } = ctx.now(), q = $("noteFind").value.trim().toLowerCase(), list = notes.filter((n) => !q || about(n).includes(q));
    $("notes").replaceChildren(...(list.length ? list.map((n) => { const li = el("li"), meta = el("small", "", [PARTS[n.part]?.name[L], MATERIALS[n.mat]?.[L], new Date(n.at).toLocaleString(L === "ko" ? "ko-KR" : "en-GB", { dateStyle: "medium", timeStyle: "short" })].filter(Boolean).join(", ")), x = el("button", "ghost", armed === n.at ? t.sure : t.del); x.onclick = () => { if (armed !== n.at) { armed = n.at; return know(); } notes = notes.filter((v) => v !== n); armed = 0; save(NOTES, notes); know(); }; li.append(el("p", "", n.text), meta, x); return li; }) : [el("li", "none", q ? t.noMatch : t.noNotes)])); $("noteFile").disabled = !notes.length;
    $("rules").replaceChildren(...t.rules(MATERIALS[mat]).map(([k, v]) => { const e = el("div"); e.append(el("span", "", k), el("b", "", v)); return e; }));
    let was = 1; const got = (learned[mat]?.log || []).filter((g) => g.result === "kept").map((g) => { const [n, f] = G(g.gene), p = ((1 - g.score / was) * 100).toFixed(1); was = g.score; return el("li", "", t.lesson(n, f(g.from), f(g.to), p)); }); $("lessons").replaceChildren(...(got.length ? got.reverse().slice(0, 12) : [el("li", "none", t.noLesson)])); $("ruleMat").textContent = MATERIALS[mat][L];
  }
  $("noteForm").onsubmit = (e) => { e.preventDefault(); if (add($("noteText").value)) $("noteText").value = ""; }; $("noteFind").oninput = know;
  $("noteFile").onclick = () => { const a = document.createElement("a"), L = ctx.lang(); a.href = URL.createObjectURL(new Blob(["\ufeff" + notes.map((n) => `[${new Date(n.at).toLocaleString(L === "ko" ? "ko-KR" : "en-GB")}] ${PARTS[n.part]?.name[L] ?? ""}, ${MATERIALS[n.mat]?.[L] ?? ""}\r\n${n.text}\r\n`).join("\r\n")], { type: "text/plain;charset=utf-8" })); a.download = `AXIDE_${T().file}.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  $("learnGo").onclick = () => { if (busy) { halt(); paint(); } else start(); };
  $("learnUse").onclick = () => { const { mat } = ctx.now(), r = rec(mat); if (r.on === r.kept) r.on = 0; else { r.on = r.kept; r.use = { ...r.method }; } save(LEARNED, learned); paint(); ctx.changed(mat, !!r.on); };
  let sure = 0; $("learnWipe").onclick = (e) => { const { mat } = ctx.now(); if (Date.now() - sure > 4000) { sure = Date.now(); e.currentTarget.textContent = T().sure; return; } sure = 0; const on = learned[mat]?.on; delete learned[mat]; save(LEARNED, learned); paint(); if (on) ctx.changed(mat, false); };
  new ResizeObserver(() => { const w = $("curve").clientWidth; if (w && Math.abs(w - wide) > 4) paint(); }).observe($("curve"));
  return { paint, start, sync, add, find, best: (mat) => (learned[mat]?.kept ? bestOf(learned[mat]) : null), exercises: PRACTICE.length };
}

// 금융투자 페이지: 줄마다 앞 줄 봉인값을 넣어 SHA-256으로 묶고, 고친 줄을 찾아낸다.
const root = document.documentElement, en = () => /^en/.test(root.lang), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const enc = new TextEncoder(), START = "0".repeat(64);
const seal = async (prev, row) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${prev}\n${row.join("|")}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const ROWS = {
  ko: [["09:00:00", "모델 확인", "가중치 해시 일치"], ["09:00:12", "시세 입력", "종목 A 10,250원"], ["09:00:13", "판단", "종목 A 매수 후보, 확신 0.62"], ["09:00:13", "한도 확인", "맡긴 한도 500만 원 안"], ["09:00:14", "주문 요청", "종목 A 40주"], ["09:01:02", "사람 승인", "담당자 승인"]],
  en: [["09:00:00", "Model", "Weight hash matches"], ["09:00:12", "Price in", "Stock A at 10,250 won"], ["09:00:13", "Decision", "Stock A is a buy candidate, confidence 0.62"], ["09:00:13", "Limit", "Within the 5,000,000 won limit"], ["09:00:14", "Order", "40 shares of stock A"], ["09:01:02", "Approval", "Approved by the manager"]],
};
const SWAP = { ko: ["500만", "5,000만"], en: ["5,000,000", "50,000,000"] };
const T = {
  ko: { ok: (n) => `${n}줄 모두 봉인한 그대로입니다`, bad: (l) => `${l.join(", ")}번째 줄이 봉인한 내용과 다릅니다`, good: "봉인 일치", diff: "바뀐 줄", after: "앞 줄 확인 필요", prev: "앞 줄 봉인", now: "이 줄 봉인", line: (n) => `${n}번째 줄 내용` },
  en: { ok: (n) => `All ${n} lines match their seals`, bad: (l) => `Line ${l.join(", ")} does not match its seal`, good: "Sealed", diff: "Changed", after: "Check line above", prev: "Previous seal", now: "This seal", line: (n) => `Line ${n} content` },
};
const key = () => (en() ? "en" : "ko");

/* 직접 고쳐 보는 기록 */
const log = document.querySelector(".fin-log"), state = document.querySelector(".fin-state");
let seals = [], turn = 0, chain = null, links = null;
const read = () => [...log.children].map((li, i) => [...ROWS[key()][i].slice(0, 2), li.querySelector("input").value]);
async function check() {
  const id = ++turn, t = T[key()], rows = read(), now = await Promise.all(rows.map((r, i) => seal(i ? seals[i - 1] : START, r))); if (id !== turn) return;
  const bad = now.map((h, i) => (h === seals[i] ? 0 : i + 1)).filter(Boolean);
  [...log.children].forEach((li, i) => {
    const off = bad.includes(i + 1), after = !off && bad.length > 0 && i + 1 > bad[0]; li.classList.toggle("is-bad", off); li.classList.toggle("is-after", after);
    li.querySelector("code").textContent = `${now[i].slice(0, 12)}…`; li.querySelector("code").title = now[i]; li.querySelector(".s").textContent = off ? t.diff : after ? t.after : t.good;
  });
  links = rows.map((r, i) => ({ name: r[1], hash: now[i].slice(0, 8), state: bad.includes(i + 1) ? "bad" : bad.length && i + 1 > bad[0] ? "after" : "ok" })); chain?.set(links);
  state.classList.toggle("is-bad", bad.length > 0); state.textContent = bad.length ? t.bad(bad) : t.ok(rows.length);
}
async function fill() {
  const id = ++turn, k = key(), out = []; let p = START; for (const r of ROWS[k]) out.push((p = await seal(p, r))); if (id !== turn) return; seals = out;
  log.replaceChildren(...ROWS[k].map((r, i) => {
    const li = document.createElement("li"), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, input = el("input");
    input.type = "text"; input.value = r[2]; input.spellcheck = false; input.autocomplete = "off"; input.setAttribute("aria-label", T[k].line(i + 1)); input.addEventListener("input", check); li.onpointerenter = () => chain?.hover(i); li.onpointerleave = () => chain?.hover(-1); input.addEventListener("focus", () => chain?.hover(i));
    li.append(el("span", "n", String(i + 1)), el("span", "t", r[0]), el("span", "k", r[1]), input, el("code"), el("span", "s")); return li;
  })); await check();
}
document.querySelector('[data-act="reset"]').onclick = fill;
document.querySelector('[data-act="break"]').onclick = () => { const i = log.children[3]?.querySelector("input"); if (!i) return; i.value = ROWS[key()][3][2].replace(...SWAP[key()]); check(); };

/* 봉인 사슬: 가까이 오면 불러온다 */
const rig = document.querySelector(".fin-chain"), watch = new IntersectionObserver(async (e) => { if (!e.at(-1).isIntersecting) return; watch.disconnect(); try { await document.fonts?.load("600 90px Pretendard Variable").catch(() => 0); const { createChain } = await import("./chain.js?v=20261230f"); chain = createChain(rig, { onLost: () => rig.classList.remove("is-on") }); if (links) chain.set(links); rig.classList.add("is-on"); window.finChain = chain; } catch (err) { console.warn("Finance chain:", err); } }, { rootMargin: "70% 0px" }); watch.observe(rig);

/* 첫 화면: 스크롤이 3D 장면의 모양과 카메라를 옮긴다 */
const scroll = document.querySelector(".fin-scroll"), pin = scroll.querySelector(".rsi-pin"), slim = () => innerWidth < 768; let stage = null, step = -1;
const pads = () => stage?.setPad(slim() ? 0 : [0.12, 0.1, 0.14, 0.14, 0.17, 0.17][step], slim() ? 0.15 : [0.02, 0.05, 0.08, 0.07, 0.05, 0.05][step]);
/** 판에 새길 글: 화면의 예시 기록을 실제 SHA-256으로 이어서 봉인한다 */
async function engrave() {
  if (!stage) return; const k = key(), t = T[k], out = [], line = (n) => { const r = [...ROWS[k][n % 6]], m = Math.floor(n / 6); if (m) r[0] = r[0].replace(/^09:(\d\d)/, (_, x) => `09:${String(+x + m * 4).padStart(2, "0")}`); return r; }, cut = (h) => h.slice(0, 12);
  let p = START, before = START, was4 = ""; for (let n = 0; n < stage.REC; n++) { const r = line(n), h = await seal(p, r); if (n === stage.BAD) { before = p; was4 = h; } out.push({ small: `${n + 1} · ${r[0]} · ${r[1]}`, text: r[2], prev: cut(p), now: cut(h) }); p = h; }
  const r = line(stage.BAD); r[2] = r[2].replace(...SWAP[k]); out.push({ small: `${stage.BAD + 1} · ${r[0]} · ${r[1]} · ${t.diff}`, text: r[2], prev: cut(before), now: `${cut(await seal(before, r))} ≠ ${was4.slice(0, 4)}`, bad: true }); if (k === key()) stage.setText(out);
}
(async () => {
  const copies = [...pin.querySelectorAll(".rsi-copy")], end = copies.length - 1;
  const move = () => { const r = scroll.getBoundingClientRect(), span = r.height - pin.offsetHeight, v = Math.max(0, Math.min(end, ((pin.offsetTop || -r.top) / span) * end)), i = Math.min(end - 1, Math.floor(v)), f = Math.max(0, Math.min(1, (v - i - 0.16) / 0.68)), n = Math.min(end, Math.round(i + f)); if (n !== step) { step = n; pin.dataset.step = n; copies.forEach((c, j) => c.classList.toggle("is-on", j === n)); pads(); } stage?.setStep(i + f, v); };
  addEventListener("scroll", move, { passive: true }); addEventListener("resize", () => { pads(); move(); }); move();
  try { await document.fonts?.load("500 47px Pretendard Variable").catch(() => 0); const { createStage } = await import("./stage.js?v=20261230f"); stage = createStage(pin.querySelector(".rsi-view"), { onLost: () => pin.classList.remove("is-on") }); } catch (e) { console.warn("Finance stage:", e); }
  if (!stage) return; pads(); move(); await engrave(); pin.classList.add("is-on"); window.fin = stage;
})();

/* 그림 세 장: 다음 장이 올라오면 앞 장은 뒤로 기울며 물러난다 */
if (!calm) {
  const cards = [...document.querySelectorAll(".fin-deck figure")], shade = cards.map((c) => { const e = document.createElement("div"); e.className = "fin-shade"; c.append(e); return e; }); let due = 0;
  const lay = () => { due = 0; const H = innerHeight, top = cards.map((c) => c.offsetTop), box = cards[0].parentElement.getBoundingClientRect(); if (box.bottom < -H || box.top > H * 1.5) return; cards.forEach((c, i) => { const h = c.offsetHeight, y = box.top + top[i], stick = parseFloat(getComputedStyle(c).top) || 0, come = Math.max(0, Math.min(1, (y - stick) / (H * 0.8))), n = i + 1 < cards.length ? Math.max(0, Math.min(1, 1 - (box.top + top[i + 1] - stick) / h)) : 0; c.style.transform = come > 0.002 ? `translateZ(${-come * 60}px) rotateX(${(-come * 20).toFixed(2)}deg)` : `translateY(${(-n * 22).toFixed(1)}px) translateZ(${(-n * 240).toFixed(1)}px) rotateX(${(n * 7).toFixed(2)}deg)`; c.style.setProperty("--in", (1 - come).toFixed(3)); c.style.setProperty("--run", Math.max(0, Math.min(1, 1.15 - come * 1.1 + n * 0.4)).toFixed(3)); c.querySelector("img").style.transform = `scale(${(1.04 + come * 0.16 + n * 0.05).toFixed(3)}) translateY(${(come * -3).toFixed(2)}%)`; shade[i].style.opacity = (n * 0.55).toFixed(3); }); };
  const ask = () => { due ||= requestAnimationFrame(lay); }; addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); lay();
}

/* 스크롤을 따라 글이 낱말마다 켜진다 */
const lit = calm ? [] : [...document.querySelectorAll("[data-lit]")];
function split(e) { if (calm) return; const out = document.createDocumentFragment(); for (const n of [...e.childNodes]) { if (n.nodeType !== 3) { out.append(n); continue; } for (const w of n.textContent.split(/(\s+)/)) { if (!w.trim()) { out.append(w); continue; } const s = document.createElement("span"); s.className = "fin-w"; s.textContent = w; out.append(s); } } e.replaceChildren(out); }
let owed = 0; function glow() { owed = 0; const H = innerHeight; for (const e of lit) { const b = e.getBoundingClientRect(); if (b.top > H * 1.2 || b.bottom < -H * 0.5) continue; const w = e.querySelectorAll(".fin-w"), k = Math.max(0, Math.min(1, (H * 0.94 - b.top) / (H * 0.36 + b.height * 0.5))); w.forEach((s, i) => { s.style.opacity = (0.22 + 0.78 * Math.max(0, Math.min(1, k * (w.length + 5) - i) / 1)).toFixed(3); }); } }
if (!calm) { const ask = () => { owed ||= requestAnimationFrame(glow); }; addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask); }

/* 한국어 / 영어 */
const words = () => { const on = en(); document.querySelectorAll(".fin [data-en], .fin[data-en]").forEach((e) => { e.dataset.ko ??= e.innerHTML; const s = on ? e.dataset.en : e.dataset.ko; if (e.dataset.now === s) return; e.dataset.now = s; if (e.innerHTML !== s) e.innerHTML = s; if (e.hasAttribute("data-lit")) split(e); }); glow(); };
let was = "";
const sync = () => { if (was === key()) return; was = key(); words(); fill(); engrave(); };
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["lang"] }); sync();

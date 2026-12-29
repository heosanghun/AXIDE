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
let seals = [], turn = 0;
const read = () => [...log.children].map((li, i) => [...ROWS[key()][i].slice(0, 2), li.querySelector("input").value]);
async function check() {
  const id = ++turn, t = T[key()], rows = read(), now = await Promise.all(rows.map((r, i) => seal(i ? seals[i - 1] : START, r))); if (id !== turn) return;
  const bad = now.map((h, i) => (h === seals[i] ? 0 : i + 1)).filter(Boolean);
  [...log.children].forEach((li, i) => {
    const off = bad.includes(i + 1), after = !off && bad.length > 0 && i + 1 > bad[0]; li.classList.toggle("is-bad", off); li.classList.toggle("is-after", after);
    li.querySelector("code").textContent = `${now[i].slice(0, 12)}…`; li.querySelector("code").title = now[i]; li.querySelector(".s").textContent = off ? t.diff : after ? t.after : t.good;
  });
  state.classList.toggle("is-bad", bad.length > 0); state.textContent = bad.length ? t.bad(bad) : t.ok(rows.length);
}
async function fill() {
  const id = ++turn, k = key(), out = []; let p = START; for (const r of ROWS[k]) out.push((p = await seal(p, r))); if (id !== turn) return; seals = out;
  log.replaceChildren(...ROWS[k].map((r, i) => {
    const li = document.createElement("li"), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, input = el("input");
    input.type = "text"; input.value = r[2]; input.spellcheck = false; input.autocomplete = "off"; input.setAttribute("aria-label", T[k].line(i + 1)); input.addEventListener("input", check);
    li.append(el("span", "n", String(i + 1)), el("span", "t", r[0]), el("span", "k", r[1]), input, el("code"), el("span", "s")); return li;
  })); await check();
}
document.querySelector('[data-act="reset"]').onclick = fill;
document.querySelector('[data-act="break"]').onclick = () => { const i = log.children[3]?.querySelector("input"); if (!i) return; i.value = ROWS[key()][3][2].replace(...SWAP[key()]); check(); };

/* 첫 화면: 기록이 한 장씩 봉인되어 뒤로 물러난다 */
const view = document.querySelector(".fin-view"), KEEP = 7; let plates = [], n = 0, last = START, seen = true, timer = 0, busy = false;
const slim = () => innerWidth < 768;
const lay = () => plates.forEach((p, i) => {
  const d = plates.length - 1 - i, s = slim(); p.classList.toggle("is-new", d === 0);
  p.style.transform = s ? `translate3d(${10 - d * 10}px, ${84 - d * 138}px, ${-d * 130}px) rotateY(-16deg) rotateX(6deg)` : `translate3d(${150 - d * 78}px, ${128 - d * 168}px, ${-d * 170}px) rotateY(-24deg) rotateX(8deg)`;
  p.style.opacity = d > KEEP - 2 ? 0 : 1 - d * 0.13;
});
async function add() {
  if (busy) return; busy = true; const k = key(), r = ROWS[k][n % 6], h = await seal(last, [n, ...r]), p = document.createElement("div"); p.className = "fin-plate"; const t = T[k];
  p.innerHTML = `<small>${n + 1} · ${r[0]} · ${r[1]}</small><p>${r[2]}</p><dl><div><dt>${t.prev}</dt><dd>${last.slice(0, 10)}</dd></div><div><dt>${t.now}</dt><dd>${h.slice(0, 10)}</dd></div></dl>`;
  p.style.opacity = 0; p.style.transform = slim() ? "translate3d(40px, 190px, 120px) rotateY(-16deg) rotateX(6deg)" : "translate3d(330px, 300px, 160px) rotateY(-24deg) rotateX(8deg)";
  view.append(p); plates.push(p); last = h; n++; if (plates.length > KEEP) plates.shift().remove(); p.offsetWidth; lay(); busy = false;
}
async function start() { plates.forEach((p) => p.remove()); plates = []; n = 0; last = START; for (let i = 0; i < 6; i++) await add(); }
const run = () => { clearInterval(timer); if (!calm && seen && !document.hidden) timer = setInterval(add, 2400); };
new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; run(); }).observe(view); document.addEventListener("visibilitychange", run); addEventListener("resize", lay);

/* 한국어 / 영어 */
const words = () => { const on = en(); document.querySelectorAll(".fin [data-en], .fin[data-en]").forEach((e) => { e.dataset.ko ??= e.innerHTML; const s = on ? e.dataset.en : e.dataset.ko; if (e.innerHTML !== s) e.innerHTML = s; }); };
let was = "";
const sync = () => { if (was === key()) return; was = key(); words(); fill(); start(); };
new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["lang"] }); sync();

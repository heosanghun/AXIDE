// 재귀적 자기개선: 홈 구역과 설명 페이지. 장면은 화면에 가까워질 때 받는다.
const lang = () => (/^en/.test(document.documentElement.lang) ? "en" : "ko"), stages = [];
// 이 구역의 영문은 data-en에 있다(사전 번역 대신 직접 쓴 문장)
const words = () => { const en = lang() === "en"; document.querySelectorAll(".rsi [data-en]").forEach((e) => { e.dataset.ko ??= e.innerHTML; const s = en ? e.dataset.en : e.dataset.ko; if (e.innerHTML !== s) e.innerHTML = s; }); stages.forEach((s) => s.setLang(lang())); };
new MutationObserver(words).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] }); words();
const near = (el, f) => { const o = new IntersectionObserver((e) => { if (e.at(-1).isIntersecting) { o.disconnect(); f(); } }, { rootMargin: "700px" }); o.observe(el); };
async function mount(host, opt) { try { const { createStage } = await import("./stage.js?v=20261229e"), s = createStage(host.querySelector(".rsi-view"), { lang: lang(), onLost: () => host.classList.remove("is-on"), ...opt }); if (!s) return null; stages.push(s); await s.ready; s.setLang(lang()); host.classList.add("is-on"); return s; } catch (e) { console.warn("RSI stage:", e); return null; } }
const FULL = [0, 0, 2048, 1000], calm = matchMedia("(prefers-reduced-motion: reduce)").matches, slim = () => innerWidth < 768;

/* 홈: 방 전체와 화면 속을 천천히 오간다 */
const home = document.querySelector(".rsi-home");
if (home) near(home, async () => { const s = await mount(home, { shots: [null, FULL, [30, 420, 1230, 550]], ease: 0.9 }); if (!s || calm) return; const pad = () => s.setPad(slim() ? [0.02, 0.05, 0.02, 0.4] : [0.02, 0.03, 0.02, 0.4]); pad(); addEventListener("resize", pad); let i = 0; const path = slim() ? [0, 2, 0, 2] : [0, 1, 2, 1]; setInterval(() => { if (!document.hidden) s.setShot(path[++i % path.length]); }, 8000); });

/* 페이지: 스크롤이 카메라를 옮긴다 */
const scroll = document.querySelector(".rsi-scroll");
if (scroll) (async () => {
  const pin = scroll.querySelector(".rsi-pin"), copies = [...pin.querySelectorAll(".rsi-copy")], last = copies.length - 1, shots = slim() ? [null, [40, 130, 700, 740], [860, 120, 660, 700], [1540, 120, 490, 850], [40, 400, 1200, 570], FULL] : [null, [30, 130, 1210, 740], [770, 120, 750, 700], [1290, 110, 740, 860], [30, 400, 1240, 570], FULL], read = () => { const r = scroll.getBoundingClientRect(), span = r.height - pin.offsetHeight; return Math.max(0, Math.min(last, ((pin.offsetTop || -r.top) / span) * last)); };
  const s = await mount(pin, { shots, ease: 6 }); let step = -1;
  const pads = () => s?.setPad(slim() ? [0.03, 0.1, 0.03, step === last ? 0.44 : 0.3] : [0.03, 0.03, 0.03, step === last ? 0.25 : step ? 0.24 : 0.2]);
  // 단계마다 잠시 머물고 그 사이에서만 카메라가 움직인다
  const move = () => { const v = read(), i = Math.floor(v), f = v - i, k = Math.max(0, Math.min(1, (f - 0.3) / 0.55)); s?.setShot(i + k); const n = Math.min(last, Math.round(i + k)); if (n !== step) { step = n; pin.dataset.step = n; copies.forEach((c, j) => c.classList.toggle("is-on", j === n)); pads(); } };
  addEventListener("scroll", move, { passive: true }); addEventListener("resize", () => { pads(); move(); }); move();
  if (!s) { const p = document.createElement("p"); p.dataset.en = "This browser cannot draw the 3D scene, so a still image is shown. You can run the calculation in the studio below."; p.textContent = "이 브라우저는 3D 장면을 그릴 수 없어 정지 화면을 보여 드립니다. 계산은 아래 스튜디오에서 실행할 수 있습니다."; pin.querySelector(".rsi-ctrl").replaceWith(p); return words(); }
  const seg = [...pin.querySelectorAll("[data-mat]")], live = pin.querySelector(".rsi-live"), note = pin.querySelector("[role=status]"); let mat = "s45c", worker = null, run = 0, busy = false; const T = { ko: { go: "이 브라우저에서 직접 계산", stop: "계산 멈춤", on: (n) => `${n}번째 방법까지 계산했습니다`, end: (n) => `${n}번 모두 계산했습니다. 화면이 순서대로 보여 줍니다`, bad: "이 브라우저에서는 계산을 실행할 수 없습니다" }, en: { go: "Compute it in this browser", stop: "Stop computing", on: (n) => `Computed ${n} methods so far`, end: (n) => `All ${n} computed. The screen plays them in order`, bad: "This browser cannot run the calculation" } };
  let msg = null; const paint = () => { live.textContent = T[lang()][busy ? "stop" : "go"]; note.textContent = msg ? msg(T[lang()]) : ""; seg.forEach((b) => b.setAttribute("aria-pressed", b.dataset.mat === mat)); };
  const halt = () => { if (busy) worker?.postMessage({ stop: 1 }); busy = false; run++; };
  seg.forEach((b) => (b.onclick = () => { halt(); mat = b.dataset.mat; msg = null; s.replay(mat); paint(); }));
  const fail = () => { worker?.terminate(); worker = null; halt(); msg = (t) => t.bad; s.replay(mat); paint(); };
  live.onclick = () => { if (busy) { halt(); msg = null; s.finish(); return paint(); } halt(); if (!worker) { try { worker = new Worker(new URL("../studio/learn.js?v=20261229d", import.meta.url), { type: "module" }); } catch { return fail(); } worker.onerror = fail; } const mine = ++run, min = (a) => a.map((t) => t / 60); let n = 0; busy = true; msg = (t) => t.on(n); worker.onmessage = ({ data: m }) => { if (m.run !== mine || !busy) return; if (m.kind === "start") s.begin(mat, min(m.base)); if (m.kind === "gen") { n++; s.push({ ...m, times: min(m.times) }); } if (m.kind === "end") { busy = false; s.finish(); msg = (t) => t.end(n); } paint(); }; worker.postMessage({ mat, run: mine, most: 40 }); paint(); };
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] }); paint(); window.rsi = s;
})();

// 바이오·신물질 연구 페이지. 스크롤이 분자 장면의 카메라를 옮기고, 아래 그림은 타일로 열린다.
const root = document.documentElement, lang = () => (/^en/.test(root.lang) ? "en" : "ko"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, slim = () => innerWidth < 768;
const words = () => { const en = lang() === "en"; document.querySelectorAll(".bio-scroll [data-en]").forEach((e) => { e.dataset.ko ??= e.innerHTML; const s = en ? e.dataset.en : e.dataset.ko; if (e.innerHTML !== s) e.innerHTML = s; }); };
new MutationObserver(words).observe(root, { attributes: true, attributeFilter: ["lang"] }); words();

/** 검은 타일이 흩어지며 그림이 드러난다 */
function tiles(host) {
  if (calm) return; const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; const n = Math.max(5, Math.round(w / 110)), m = Math.max(3, Math.round((n * h) / w)), box = document.createElement("div"); box.className = "bio-tiles"; box.setAttribute("aria-hidden", "true"); box.style.gridTemplate = `repeat(${m}, 1fr) / repeat(${n}, 1fr)`;
  for (let i = 0; i < n * m; i++) { const t = document.createElement("i"); t.style.animationDelay = `${Math.round(Math.random() * 620 + ((i % n) / n) * 260)}ms`; box.append(t); } host.append(box); return () => { box.classList.add("is-open"); setTimeout(() => box.remove(), 1700); }; }

const scroll = document.querySelector(".bio-scroll"), pin = scroll?.querySelector(".rsi-pin");
if (scroll) (async () => {
  const copies = [...pin.querySelectorAll(".rsi-copy")], last = copies.length - 1, marks = Object.fromEntries([...pin.querySelectorAll("[data-spot]")].map((e) => [e.dataset.spot, e])), seg = [...pin.querySelectorAll("[data-state]")], open = tiles(pin); let s = null, step = -1;
  const pads = () => s?.setPad(slim() ? (step === 3 ? 0.1 : 0) : 0.13, slim() ? 0.17 : 0.05);
  const show = (n) => { step = n; pin.dataset.step = n; copies.forEach((c, j) => c.classList.toggle("is-on", j === n)); pads(); };
  show(0);
  const move = () => { const r = scroll.getBoundingClientRect(), span = r.height - pin.offsetHeight, v = Math.max(0, Math.min(last, ((pin.offsetTop || -r.top) / span) * last)), i = Math.floor(v), k = Math.max(0, Math.min(1, (v - i - 0.28) / 0.6)), n = Math.min(last, Math.round(i + k)); s?.setStep(i + k); if (n !== step) show(n); };
  addEventListener("scroll", move, { passive: true }); addEventListener("resize", () => { pads(); move(); }); move();
  try {
    const { createStage } = await import("./stage.js?v=20261229f"); s = createStage(pin.querySelector(".rsi-view"), { onLost: () => pin.classList.remove("is-on"), onState: (n) => seg.forEach((b) => b.setAttribute("aria-pressed", b.dataset.state === n)), onSpots: (p, a) => { for (const n in marks) { const e = marks[n]; e.style.opacity = a; e.style.visibility = a > 0.02 ? "visible" : "hidden"; if (a > 0.02) e.style.transform = `translate(-50%, -100%) translate(${(p[n][0] * pin.clientWidth).toFixed(1)}px, ${(p[n][1] * pin.clientHeight).toFixed(1)}px)`; } } });
  } catch (e) { console.warn("Bio stage:", e); }
  if (!s) { pin.querySelector(".rsi-ctrl")?.remove(); open?.(); return; }
  seg.forEach((b) => (b.onclick = () => s.setState(b.dataset.state))); pads(); move(); pin.classList.add("is-on"); open?.(); window.bio = s;
})();

/* 챕터 대표 그림 */
if (!calm) { const o = new IntersectionObserver((list) => list.forEach((e) => { if (!e.isIntersecting) return; o.unobserve(e.target); e.target.openTiles?.(); }), { threshold: 0.18 }); const arm = new IntersectionObserver((list) => list.forEach((e) => { if (!e.isIntersecting) return; arm.unobserve(e.target); const r = e.boundingClientRect; if (r.top < innerHeight * 0.8) return; e.target.openTiles = tiles(e.target); o.observe(e.target); }), { rootMargin: "500px" }); document.querySelectorAll(".bio-theme-stage .bio-cinema-visual, .bio-theme-stage .visual-img-wrap").forEach((e) => arm.observe(e)); }

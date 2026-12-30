// 자기개선 탭의 관제실. 장면은 탭을 처음 열 때 받는다.
// 시작 전에는 미리 계산한 기록을 재생하고, 시작하면 이 브라우저에서 계산한 세대를 순서대로 벽면에 보여 준다.
const FULL = [0, 0, 2048, 1000], TREE = [30, 420, 1230, 550], calm = matchMedia("(prefers-reduced-motion: reduce)").matches, slim = () => innerWidth < 768;
const min = (a) => a.map((t) => t / 60);

export function createRoom(host, lang) {
  let stage = null, loading = null, held = [], turn = 0; const seen = () => host.offsetParent !== null || getComputedStyle(host).display !== "none";
  const tell = (m) => {
    if (m.kind === "start") stage.begin(m.mat, min(m.base), { ...m.from, score: m.score, times: min(m.times) }); else if (m.kind === "gen") stage.push({ ...m, times: min(m.times) }); else if (m.kind === "end") { stage.finish(); if (calm) stage.settle(); } else if (m.kind === "wipe") stage.replay("s45c");
    if (calm && m.kind === "start") stage.draw();
  };
  const pad = () => stage?.setPad(slim() ? [0.02, 0.16, 0.02, 0.42] : [0.02, 0.1, 0.02, 0.36]);
  async function load() {
    try { const { createStage } = await import("../rsi/stage.js?v=20261230g"), s = createStage(host.querySelector(".room-view"), { lang: lang(), shots: [null, FULL, TREE], ease: 0.9, onLost: () => host.classList.remove("is-on") }); if (!s) return; await s.ready; stage = s; pad(); s.setLang(lang()); held.forEach(tell); held = []; host.classList.add("is-on"); addEventListener("resize", pad); }
    catch (e) { console.warn("관제실 장면:", e); }
  }
  // 방 전체와 벽면 화면을 천천히 오간다
  if (!calm) setInterval(() => { if (!stage || document.hidden || !seen()) return; const path = slim() ? [0, 2] : [0, 1]; stage.setShot(path[++turn % path.length]); }, 9000);
  return {
    open() { turn = 0; loading ??= load(); stage?.setShot(0, true); },
    feed(m) { if (stage) return tell(m); if (m.kind === "start" || m.kind === "wipe") held = []; held.push(m); },
    words() { stage?.setLang(lang()); },
  };
}

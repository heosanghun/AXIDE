// 벽면 화면의 글자와 표. 좌표는 2048 × 1000이고, 세 장의 캔버스로 나눠 바뀐 장만 다시 그린다.
import { START } from "./record.js?v=20261229e";
export const W = 2048, H = 1000, ORB = { x: 214, y: 505, r: 96 };
export const GROUPS = [["side", "depth"], ["face", "ring", "step"], ["helix", "peck"], ["lift"], ["early"]];
export const GY = GROUPS.map((_, i) => 212 + i * 146), GX = [470, 712];
export const GENE = {}; GROUPS.forEach((g, i) => g.forEach((k, j) => (GENE[k] = { group: i, x: 900, y: GY[i] + (j - (g.length - 1) / 2) * 45 })));
export const KEYS = Object.keys(GENE), GATE = { x: 1352, y: [212, 292, 372, 516, 596, 676, 756] }, VERDICT = { x0: 850, x1: 1230, y: 905 };
export const TILES = [[0, 800], [800, 736], [1536, 512]];
export const COL = { ice: "#a9c4ff", mint: "#57e6b8", amber: "#ffb45e", red: "#ff7a6b", dim: "#6f7c94", ink: "#eef3ff", sub: "#93a0b8" };
export const toneOf = (r) => ({ kept: "mint", rule: "amber", fail: "red", locked: "red" })[r] || "dim";
const pc = (v) => `${Math.round(v * 100)}%`;
export const TEXT = {
  ko: { title: "재귀적 자기개선", engine: "개선 엔진", engineSub: (g, k) => `${g}세대, 채택 ${k}번`, groups: ["깎는 깊이", "깎는 간격", "내려가는 깊이", "이동", "순서"], count: (n) => `조정값 ${n}개`, gene: { side: "옆면 깊이", depth: "안쪽 깊이", face: "윗면 간격", ring: "둥근 바깥 간격", step: "안쪽 간격", helix: "나선 하강", peck: "드릴 한 번 깊이", lift: "이동 높이", early: "중심 구멍 순서" }, order: ["마지막", "윤곽 다음"], times: "배", practice: "연습 도면", locked: "잠금 도면", parts: ["L-브래킷", "플랜지", "포켓", "플랜지 변형", "포켓 변형", "브래킷 변형", "깊은 포켓"], legend: ["채택", "버림", "한계 초과"],
    verdict: { kept: "채택: 다음 세대의 출발점", slow: "버림: 더 느림", same: "버림: 차이 없음", rule: "버림: 한계 초과", fail: "버림: 치수 불합격", locked: "버림: 잠금 도면 불합격", test: "시험 중", idle: "다음 제안을 준비합니다" }, why: { load: "한 번에 깎는 양이 한계를 넘음", deep: "공구 지름보다 깊음", helix: "나선이 너무 가파름", peck: "드릴을 너무 깊게 밀어 넣음", lift: "소재에 너무 가까움", wide: "지나간 자리가 덜 겹침", under: "덜 깎인 곳이 남음", over: "더 깎인 곳이 생김", crash: "급속이송 중 충돌", size: "치수가 맞지 않음" },
    now: "지금 시험하는 변경", time: "연습 도면 가공 시간", min: "분", curve: "세대별 평균 가공 시간", log: "최근 세대", chip: ["소재", "세대", "채택", "가공 시간"], base: "기본 = 100%", mat: { s45c: "탄소강 S45C", al6061: "알루미늄 A6061", ti64: "티타늄 Ti-6Al-4V", al7075: "알루미늄 A7075", scm440: "합금강 SCM440", sus304: "스테인리스 SUS304" }, src: { record: "실제 계산 기록 재생", live: "이 브라우저에서 직접 계산한 결과", wait: "계산을 기다리는 중", done: "계산을 마쳤습니다" }, gen: (n) => `${n}세대` },
  en: { title: "Recursive self-improvement", engine: "Improvement engine", engineSub: (g, k) => `Generation ${g}, ${k} kept`, groups: ["Cut depth", "Stepover", "Plunge", "Travel", "Order"], count: (n) => `${n} setting${n > 1 ? "s" : ""}`, gene: { side: "Side depth", depth: "Inside depth", face: "Facing stepover", ring: "Round stepover", step: "Inside stepover", helix: "Helix step", peck: "Drill peck", lift: "Travel height", early: "Centre bore order" }, order: ["last", "after profile"], times: "×", practice: "Practice", locked: "Locked", parts: ["L-bracket", "Flange", "Pocket", "Flange B", "Pocket B", "Bracket B", "Deep pocket"], legend: ["Kept", "Dropped", "Over limit"],
    verdict: { kept: "Kept: next starting point", slow: "Dropped: slower", same: "Dropped: no difference", rule: "Dropped: over a limit", fail: "Dropped: size fails", locked: "Dropped: locked test fails", test: "Testing", idle: "Preparing the next change" }, why: { load: "too much metal in one pass", deep: "deeper than the tool diameter", helix: "helix too steep", peck: "drills too deep in one push", lift: "too close to the stock", wide: "passes overlap too little", under: "metal left behind", over: "cuts into the part", crash: "hits stock in rapid", size: "size does not match" },
    now: "Change being tested", time: "Machining time, practice", min: "min", curve: "Average time by generation", log: "Recent generations", chip: ["Material", "Generation", "Kept", "Machining time"], base: "default = 100%", mat: { s45c: "Carbon steel S45C", al6061: "Aluminum A6061", ti64: "Titanium Ti-6Al-4V", al7075: "Aluminum A7075", scm440: "Alloy steel SCM440", sus304: "Stainless SUS304" }, src: { record: "Replay of a real run", live: "Computed in this browser", wait: "Waiting for results", done: "Run finished" }, gen: (n) => `Gen ${n}` },
};
export const value = (T, k, v) => (k === "early" ? T.order[v ? 1 : 0] : k === "lift" ? `${v} mm` : k === "side" || k === "depth" ? `${v}${T.times}` : pc(v));

export function makeUI(scale) {
  const tiles = TILES.map(([, w]) => { const c = document.createElement("canvas"); c.width = Math.round(w * scale); c.height = Math.round(H * scale); return c; }), small = document.createElement("canvas"); small.width = 512; small.height = 250;
  let g; const font = (s, w = 400) => (g.font = `${w} ${s}px "Pretendard Variable", Pretendard, "Malgun Gothic", sans-serif`);
  const text = (s, x, y, size, col, w = 400, al = "left") => { font(size, w); g.fillStyle = col; g.textAlign = al; g.fillText(s, x, y); };
  const fit = (s, x, y, size, col, w, max) => { font(size, w); while (size > 14 && g.measureText(s).width > max) font(--size, w); text(s, x, y, size, col, w); };
  const box = (x, y, w, h, r, fill, line) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = 1.25; g.stroke(); } };
  const dot = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); };
  const glass = (x, y, w, h, on) => { const f = g.createLinearGradient(x, y, x, y + h); f.addColorStop(0, on ? "rgba(90,120,190,.30)" : "rgba(120,145,190,.10)"); f.addColorStop(1, on ? "rgba(60,80,140,.14)" : "rgba(80,100,140,.04)"); box(x, y, w, h, 12, f, on ? "rgba(190,210,255,.75)" : "rgba(150,170,210,.18)"); };
  const chip = (T, x, w, label, val, s) => { glass(x, 26, w, 74); text(label, x + 18, 54, 18, COL.sub); fit(val, x + 18, 86, 26, COL.ink, 400, w - 36 - (s ? 96 : 0)); if (s) text(s, x + w - 16, 86, 16, COL.dim, 400, "right"); };

  const draw = [
    (S, T) => { // 왼쪽: 제목, 엔진, 분류
      text(T.title, 48, 72, 36, COL.ink, 300); T.legend.reduce((x, l, i) => { dot(x + 5, 104, 5, [COL.mint, "#8a96ab", COL.amber][i]); text(l, x + 18, 111, 19, COL.sub); return x + g.measureText(l).width + 44; }, 48);
      text(T.engine, ORB.x, ORB.y + 172, 26, COL.ink, 500, "center"); text(T.engineSub(S.gen, S.kept), ORB.x, ORB.y + 204, 20, COL.sub, 400, "center");
      GROUPS.forEach((ks, i) => { const on = S.group === i, y = GY[i], tried = S.hist.filter((h) => GENE[h.gene].group === i); glass(GX[0], y - 54, GX[1] - GX[0], 108, on); text(T.groups[i], GX[0] + 18, y - 20, 22, on ? "#fff" : COL.ink, 500); text(T.count(ks.length), GX[0] + 18, y + 34, 18, COL.sub); const last = tried.slice(-14); last.forEach((h, j) => { const bh = 7 + 26 * Math.min(1, Math.abs(1 - h.score) * 4); g.fillStyle = h.result === "kept" ? COL.mint : h.result === "rule" ? COL.amber : "rgba(160,176,206,.45)"; g.fillRect(GX[1] - 18 - (last.length - j) * 8, y + 36 - bh, 4, bh); }); });
    },
    (S, T) => { // 가운데: 조정값, 도면, 판정
      for (const k of KEYS) { const p = GENE[k], on = S.gene === k, v = S.method[k], moved = v !== START[k]; dot(p.x, p.y, on ? 7 : 5, on ? "#fff" : moved ? COL.mint : "#7886a0"); font(21); text(T.gene[k], p.x + 20, p.y + 7, 21, on ? "#fff" : "#b8c3d8", on ? 600 : 400); text(value(T, k, on && S.g ? S.g.to : v), p.x + 312, p.y + 7, 21, on ? COL[S.tone] === COL.dim ? "#fff" : COL[S.tone] : moved ? COL.mint : COL.sub, on ? 600 : 400, "right"); }
      text(T.practice, GATE.x - 6, 158, 19, COL.sub); text(T.locked, GATE.x - 6, 462, 19, COL.sub);
      GATE.y.forEach((y, i) => { const s = S.gates[i], c = { ok: COL.mint, time: COL.ice, bad: S.tone === "amber" ? COL.amber : COL.red }[s]; box(GATE.x - 9, y - 9, 18, 18, 5, s ? c : null, s ? c : "#66738c"); if (s === "ok") { g.strokeStyle = "#07120f"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(GATE.x - 5, y); g.lineTo(GATE.x - 1, y + 4); g.lineTo(GATE.x + 5, y - 4); g.stroke(); } fit(T.parts[i], GATE.x + 20, y + 7, 21, s ? "#fff" : "#a4b0c6", s ? 500 : 400, 158); });
      const v = VERDICT, st = S.phase === "verdict" ? S.g.result : S.g ? "test" : "idle", c = S.phase === "verdict" ? COL[S.tone] : COL.ice; box(v.x0, v.y - 32, v.x1 - v.x0, 64, 32, S.phase === "verdict" && S.tone === "mint" ? "rgba(40,160,120,.28)" : "rgba(120,145,190,.10)", c); font(22, 500); text(T.verdict[st], (v.x0 + v.x1) / 2, v.y + 8, 22, S.phase === "verdict" && S.tone === "dim" ? "#c8d0e0" : S.phase === "verdict" ? c : COL.ink, 500, "center");
    },
    (S, T) => { // 오른쪽: 지금 시험하는 변경과 기록
      const x = 1560, w = 448; glass(x, 140, w, 818); const q = S.g; text(T.now, x + 24, 180, 19, COL.sub); text(S.gen ? T.gen(S.gen) : "", x + w - 24, 180, 19, COL.sub, 400, "right");
      if (q) { fit(T.gene[q.gene], x + 24, 224, 32, COL.ink, 300, w - 48); text(`${value(T, q.gene, q.from)}  →  ${value(T, q.gene, q.to)}`, x + 24, 260, 24, COL.ice, 500); if (S.phase === "verdict" && q.why) fit(T.why[q.why], x + 24, 294, 20, COL[S.tone], 400, w - 48); else if (S.phase === "verdict") fit(T.verdict[q.result], x + 24, 294, 20, S.tone === "dim" ? COL.sub : COL[S.tone], 400, w - 48); }
      g.fillStyle = "rgba(150,170,210,.16)"; g.fillRect(x + 24, 318, w - 48, 1); text(T.time, x + 24, 352, 19, COL.sub);
      S.base.forEach((b, i) => { const y = 382 + i * 56, k = S.barsShown, was = S.times[i] / b, now = q && q.result !== "rule" ? q.times[i] / b : was, v = was + (now - was) * k; text(T.parts[i], x + 24, y + 8, 20, "#b8c3d8"); text(`${(v * b).toFixed(1)} ${T.min}`, x + w - 24, y + 8, 20, COL.ink, 500, "right"); box(x + 24, y + 20, w - 48, 6, 3, "rgba(150,170,210,.16)"); box(x + 24, y + 20, (w - 48) * Math.min(1, v), 6, 3, S.phase === "verdict" && S.tone === "mint" ? COL.mint : COL.ice); });
      text(T.curve, x + 24, 578, 19, COL.sub); text(`${(S.score * 100).toFixed(1)}%`, x + w - 24, 578, 22, COL.mint, 600, "right");
      const h = S.hist, X = (n) => x + 24 + ((n - (h[0]?.gen ?? 1) + 1) / Math.max(40, h.length)) * (w - 48), lo = Math.min(0.85, S.score - 0.02), Y = (v) => 600 + ((1.03 - Math.min(1.03, v)) / (1.03 - lo)) * 104; g.strokeStyle = "rgba(150,170,210,.18)"; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 24, Y(1)); g.lineTo(x + w - 24, Y(1)); g.stroke(); let at = S.start ?? 1; g.beginPath(); g.moveTo(x + 24, Y(at)); for (const e of h) { if (e.result === "kept") { g.lineTo(X(e.gen), Y(at)); at = e.score; g.lineTo(X(e.gen), Y(at)); } } if (h.length) g.lineTo(X(h.at(-1).gen), Y(at)); g.strokeStyle = COL.mint; g.lineWidth = 2.5; g.stroke(); for (const e of h) if (e.result !== "rule") e.result === "kept" ? dot(X(e.gen), Y(e.score), 4.5, COL.mint) : dot(X(e.gen), Y(e.score), 2.6, "rgba(170,186,214,.6)");
      text(T.log, x + 24, 748, 19, COL.sub); h.slice(-5).reverse().forEach((e, i) => { const y = 784 + i * 35, c = COL[toneOf(e.result)]; text(e.gen, x + 24, y, 20, COL.dim); dot(x + 66, y - 7, 5, c === COL.dim ? "#8a96ab" : c); fit(T.gene[e.gene], x + 84, y, 20, i ? "#aab5ca" : COL.ink, 400, 178); text(`${value(T, e.gene, e.from)} → ${value(T, e.gene, e.to)}`, x + w - 24, y, 18, COL.sub, 400, "right"); });
    }];
  // 위쪽 요약 칸은 가운데 장과 오른쪽 장에 걸친다
  const top = (S, T) => { chip(T, 900, 330, T.chip[0], T.mat[S.mat]); chip(T, 1244, 204, T.chip[1], `${S.gen}`); chip(T, 1560, 164, T.chip[2], `${S.kept}`); chip(T, 1738, 270, T.chip[3], `${(S.score * 100).toFixed(1)}%`, T.base); };
  /** which: 다시 그릴 장 번호. 작은 장은 바닥 반사에 쓴다. */
  const paint = (S, lang, which) => { const T = TEXT[lang]; for (const i of which) { g = tiles[i].getContext("2d"); g.setTransform(scale, 0, 0, scale, 0, 0); g.clearRect(0, 0, W, H); g.translate(-TILES[i][0], 0); g.textBaseline = "alphabetic"; draw[i](S, T); if (i) top(S, T); if (i === 0) text(T.src[S.src], 48, 958, 20, COL.sub); } g = small.getContext("2d"); g.fillStyle = "#0a101c"; g.fillRect(0, 0, 512, 250); tiles.forEach((c, i) => g.drawImage(c, TILES[i][0] / 4, 0, TILES[i][1] / 4, 250)); };
  return { tiles, small, paint };
}

/** 책상 모니터 여덟 대에 비치는 작은 그림. 실제 기록에서 그린다. */
export function monitors(record) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#070b13"; g.fillRect(0, 0, 1024, 512); const all = Object.values(record);
  for (let i = 0; i < 8; i++) { const x = (i % 4) * 256, y = (i >> 2) * 256, R = all[i % all.length], n = R.gens.length; g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip(); g.translate(x, 0); g.scale(0.9, 1); g.translate(-x, 0); g.fillStyle = "#8f9db8"; g.fillRect(x + 20, y + 24, 70, 5); g.fillStyle = "#dfe7f7"; g.font = '300 44px "Pretendard Variable", sans-serif'; g.fillText(i % 2 ? R.gens.filter((v) => v.result === "kept").length : R.gens.at(-1).times[i % 3].toFixed(1), x + 18, y + 84, 90);
    if (i % 3 !== 1) R.gens.forEach((v, j) => { const h = 12 + 90 * Math.min(1, Math.abs(1 - v.score) * 5); g.fillStyle = v.result === "kept" ? "#57e6b8" : v.result === "rule" ? "#ffa04d" : "#73819c"; g.fillRect(x + 20 + (j * 216) / n, y + 226 - h, 3.4, h); }); else { g.strokeStyle = "#57e6b8"; g.lineWidth = 4; g.beginPath(); let at = 1; R.gens.forEach((v, j) => { const X = x + 20 + (j * 216) / n, Y = (s) => y + 120 + (1 - s) * 760; g.lineTo(X, Y(at)); if (v.result === "kept") at = v.score; g.lineTo(X, Y(at)); }); g.stroke(); } g.restore(); }
  return c;
}

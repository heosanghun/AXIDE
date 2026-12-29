// 자기개선. 가공 방법을 조금 바꿔 보고, 가상으로 깎아 재고, 더 빠르면서 모든 도면이 맞을 때만 남긴다.
// 바꾸는 것: METHOD의 값. 바꾸지 않는 것: 회전수, 날당 이송, 부하 한계, 채점 방법, 잠금 문제, 승인.
// AI를 부르지 않는다. 이 파일은 Worker로 돌며 아무것도 밖으로 보내지 않는다.
import { PARTS } from "./part.js?v=20261229d";
import { Block, METHOD, inspect, overload, plan, post, read } from "./cam.js?v=20261229d";

/** [처음 폭, 가장 작은 폭, 최소, 최대, 소수 자리]. early는 켜고 끄기만 한다. */
export const GENES = { side: [0.6, 0.1, 0.4, 6, 2], lift: [-14, 1, 2, 30, 0], depth: [0.3, 0.05, 0.4, 3, 2], helix: [0.05, 0.01, 0.04, 0.4, 2], peck: [0.25, 0.05, 0.2, 1.4, 2], face: [0.15, 0.03, 0.3, 1.2, 2], ring: [-0.15, 0.05, 0.2, 1.1, 2], step: [-0.15, 0.05, 0.2, 1.1, 2], early: [1, 1, 0, 1, 0] };
const part = (id, more) => ({ id, d: { ...PARTS[id].dims, ...more } });
/** 연습 문제로 고르고, 고르는 데 쓰지 않은 잠금 문제로 한 번 더 시험한다. */
export const PRACTICE = [part("bracket"), part("flange"), part("pocket")];
export const LOCKED = [part("flange", { H: 25, cz: 12, cd: 18, d: 11 }), part("pocket", { L: 120, W: 70, pw: 36, pl: 80 }), part("bracket", { L: 120, W: 80, t: 12 }), part("pocket", { H: 30, pd: 20 })];

export const timeOf = (q, mat, m) => { const p = plan(q.id, q.d, mat, m), r = read(post(p, "fanuc"), p); return { p, segs: r.segs, time: r.time }; };
export function judge(q, mat, m, base) { const { p, segs, time } = timeOf(q, mat, m), b = new Block(q.id, q.d); for (const s of segs) b.cut(s); const r = inspect(b, p); return { time, peak: b.peak, load: !!base && overload(b, p, base), ok: r.ok, over: r.over, under: r.under, crash: r.crash }; }
const why = (r) => (r.crash ? "crash" : r.over >= 0.01 ? "over" : r.under >= 0.01 ? "under" : "size");

/** 한 세대씩 내놓는다. from: 이어서 배울 때의 { method, gen }. */
export function* learn(mat, from, most = 40) {
  const base = PRACTICE.map((q) => timeOf(q, mat).time), score = (t) => t.reduce((s, v, i) => s + v / base[i], 0) / t.length;
  let best = { ...METHOD, ...from?.method }, bestTimes = PRACTICE.map((q) => timeOf(q, mat, best).time), gen = from?.gen || 0, parent = from?.kept || 0, tries = 0; const keys = Object.keys(GENES), step = Object.fromEntries(keys.map((k) => [k, GENES[k][0]])), flips = {}, done = new Set();
  const peaks = new Map([...PRACTICE, ...LOCKED].map((q) => [q, judge(q, mat).peak]));
  yield { kind: "start", score: score(bestTimes), times: bestTimes, base };
  while (tries < most && done.size < keys.length) for (const k of keys) {
    if (done.has(k) || tries >= most) continue; const [first, least, lo, hi, dp] = GENES[k], was = best[k], next = k === "early" ? 1 - was : +Math.max(lo, Math.min(hi, was + step[k])).toFixed(dp);
    // 방향을 뒤집고 폭을 줄여 가며, 더 줄일 수 없으면 그 값은 다 배운 것으로 본다
    const back = () => { if (k === "early") return done.add(k); flips[k] = (flips[k] || 0) + 1; step[k] = flips[k] % 2 ? step[k] / 2 : -step[k] / 2; if (Math.abs(step[k]) < least / 2) done.add(k); else if (Math.abs(step[k]) < least) step[k] = Math.sign(step[k]) * least * 0.51 * 2; if (flips[k] > 5) done.add(k); };
    if (next === was) { back(); continue; }
    tries++; gen++; const m = { ...best, [k]: next }, quick = PRACTICE.map((q) => timeOf(q, mat, m)), times = quick.map((q) => q.time), s = score(times), note = { kind: "gen", gen, parent, gene: k, from: was, to: next, score: s, times, tested: 0 };
    const rule = quick.flatMap((q) => q.p.breaks)[0] || LOCKED.flatMap((q) => plan(q.id, q.d, mat, m).breaks)[0];
    if (rule) { back(); yield { ...note, result: "rule", why: rule }; continue; }
    if (s > score(bestTimes) - 0.001) { back(); yield { ...note, result: s > score(bestTimes) + 0.001 ? "slow" : "same" }; continue; }
    let bad = null; for (const q of PRACTICE) { const r = judge(q, mat, m, peaks.get(q)); note.tested++; if (r.load) { bad = { result: "rule", why: "load", at: q.id }; break; } if (!r.ok) { bad = { result: "fail", why: why(r), at: q.id }; break; } }
    if (!bad) for (const q of LOCKED) { const r = judge(q, mat, m, peaks.get(q)); note.tested++; if (r.load) { bad = { result: "rule", why: "load", at: q.id }; break; } if (!r.ok) { bad = { result: "locked", why: why(r), at: q.id }; break; } }
    if (bad) { back(); yield { ...note, ...bad }; continue; }
    best = m; bestTimes = times; parent = gen; if (k === "early") done.add(k); yield { ...note, result: "kept", method: best };
  }
  yield { kind: "end", tries, all: done.size === keys.length };
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  let turn = 0; const rest = () => new Promise((r) => setTimeout(r, 0));
  self.onmessage = async ({ data }) => { const mine = ++turn; if (data.stop) return; for (const m of learn(data.mat, data.from, data.most)) { if (mine !== turn) return; self.postMessage({ ...m, run: data.run }); await rest(); } };
}

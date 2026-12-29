// 자동매매 통제 체험: 모의 주문을 한도, 사람 승인, 주문, 봉인 순서로 보내고 단계마다 SHA-256으로 이어 기록한다.
// 3D 장면이 없어도 진행 단계와 기록은 그대로 움직인다.
const root = document.documentElement, box = document.querySelector("#fin-trade"), $ = (s) => box.querySelector(s), en = () => /^en/.test(root.lang), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const enc = new TextEncoder(), seal = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const GATE_X = [-7.6, -3.9, 0, 3.9, 7.6], STOP = { limit: -5.02, person: -1.3 }, topOf = (man) => 0.34 + man * 0.0027;
const T = {
  ko: { gates: ["신호", "한도 확인", "사람 승인", "주문", "봉인"], won: (m) => `${Math.round(m).toLocaleString("ko-KR")}만 원`, name: (o) => `모의 종목 ${o.id} ${o.qty.toLocaleString("ko-KR")}주`, tag: (s) => `한도 ${s}`, empty: "위 그림이 움직이면 단계마다 한 줄씩 쌓입니다.", upto: (s) => `${s}까지`,
    say: { idle: "주문을 보내 보세요", in: "주문이 들어왔습니다", pass: "한도 안입니다", stop: "한도를 넘어 멈췄습니다", wait: "사람의 승인을 기다립니다", yes: "승인했습니다", no: "거절한 주문은 나가지 않습니다", go: "모의 주문을 냈습니다", end: "처음부터 끝까지 봉인했습니다" },
    log: { in: (o, l) => [`신호`, `${o}`], pass: (o, l) => ["한도 확인", `한도 ${l} 안`], stop: (o, l) => ["멈춤", `한도 ${l} 초과, ${o}`], yes: () => ["사람 승인", "승인"], no: () => ["사람 승인", "거절, 주문 안 함"], go: (o) => ["주문", `${o} 주문 (모의)`], end: () => ["봉인", "주문 한 건의 기록을 닫음"] } },
  en: { gates: ["Signal", "Limit check", "Approval", "Order", "Seal"], won: (m) => `${Math.round(m * 1e4).toLocaleString("en-US")} won`, name: (o) => `${o.qty.toLocaleString("en-US")} of sample stock ${o.id}`, tag: (s) => `Limit ${s}`, empty: "As the scene above runs, one line is added at each step.", upto: (s) => `Up to ${s}`,
    say: { idle: "Send an order", in: "An order came in", pass: "Within the limit", stop: "Over the limit, so it stopped", wait: "Waiting for a person to approve", yes: "Approved", no: "A rejected order never goes out", go: "Simulated order placed", end: "Sealed from start to finish" },
    log: { in: (o) => ["Signal", o], pass: (o, l) => ["Limit check", `Within the ${l} limit`], stop: (o, l) => ["Stopped", `Over the ${l} limit, ${o}`], yes: () => ["Approval", "Approved"], no: () => ["Approval", "Rejected, not ordered"], go: (o) => ["Order", `${o} (simulated)`], end: () => ["Seal", "Closed the record of this order"] } },
};
const t = () => T[en() ? "en" : "ko"], view = $(".fin-gate-view"), panel = $(".fin-gate"), range = $("input[type=range]"), steps = $(".fin-gate-steps"), tape = $(".fin-tape"), yes = $('[data-go="yes"]'), no = $('[data-go="no"]'), send = $('[data-go="send"]'), over = $('[data-go="over"]');
const STOCK = [["A", 10250, 240], ["B", 48300, 60], ["C", 7420, 450]]; let hold = 0, orders = [], count = 0, limit = +range.value, scene = null, now = { say: "idle", o: null, at: -1 }, stamp = { k: 0, top: 1 }, armOpen = 0;
const label = (o) => { o.name = t().name(o); o.cost = t().won(o.man); return o; };

/* 이어지는 봉인 기록. 언어를 바꿔도 이미 봉인한 줄은 봉인한 글 그대로 둔다 */
let last = "0".repeat(64), chain = Promise.resolve(), lines = 0;
const record = (kind, o, bad) => { const [k, v] = t().log[kind](`${o.name}, ${o.cost}`, t().won(o.limit ?? limit)), at = new Date().toTimeString().slice(0, 8); chain = chain.then(async () => {
  const prev = last; last = await seal(`${prev}\n${at}|${k}|${v}`); const li = document.createElement("li"), put = (c, s, tag = "span") => { const e = document.createElement(tag); e.className = c; e.textContent = s; li.append(e); return e; };
  if (bad) li.className = "is-stop"; put("n", ++lines); put("t", at); put("k", k); put("v", v); put("h", `${prev.slice(0, 8)} → ${last.slice(0, 8)}`, "code").title = `${prev} → ${last}`; tape.prepend(li); while (tape.children.length > 6) tape.lastChild.remove(); }); };
const tell = (say, o, at, bad) => { now = { say, o, at, bad }; hold = 2.6; paint(); };
function paint() {
  const w = t(), o = now.o && label(now.o), wait = orders.some((q) => q.step === "wait"); $(".fin-gate-say").textContent = w.say[now.say]; $(".fin-gate-what").textContent = o ? `${o.name}, ${o.cost}` : ""; panel.classList.toggle("is-stop", !!now.bad); panel.classList.toggle("is-wait", now.say === "wait");
  [...steps.children].forEach((li, i) => { li.lastElementChild.textContent = w.gates[i]; li.classList.toggle("is-on", i === now.at); li.classList.toggle("is-done", i < now.at); }); yes.disabled = no.disabled = !wait; $(".fin-gate-limit output").textContent = w.upto(w.won(limit)); send.disabled = over.disabled = !room();
}
const room = () => orders.filter((o) => !o.held).length < 3 && !orders.some((o) => !o.held && o.x < -8.2);
function launch(big) { if (!room()) return; const s = STOCK[count++ % 3], qty = big ? Math.ceil((limit * 1.35 * 1e4) / s[1] / 10) * 10 : s[2], o = { id: s[0], qty, man: (s[1] * qty) / 1e4, x: -12, z: 0, step: "in", wait: 0, hit: 0, out: 0 }; orders.push(o); label(o); paint(); }
const stop = (o, at, say) => { orders = orders.filter((q) => q === o || !(q.held && q.at === at)); o.held = true; o.at = at; o.step = "aside"; o.wait = say === "stop" ? 0.9 : 0.15; tell(say, o, at, true); record(say, o, true); };
yes.onclick = () => { const o = orders.find((q) => q.step === "wait"); if (!o) return; o.step = "lift"; o.wait = 0.45; armOpen = 1; tell("yes", o, 2); record("yes", o); scene?.flash(2); };
no.onclick = () => { const o = orders.find((q) => q.step === "wait"); if (!o) return; stop(o, 2, "no"); scene?.flash(2, true); };
send.onclick = () => launch(false); over.onclick = () => launch(true);
range.oninput = () => { limit = +range.value; range.style.setProperty("--p", `${((limit - range.min) / (range.max - range.min)) * 100}%`); scene?.setTag(t().tag(t().won(limit))); paint(); };

function tick(dt) {
  const V = calm ? 60 : 3.3; let was = room();
  for (const o of [...orders]) {
    o.hit = Math.max(0, o.hit - dt * 1.4); if (o.wait > 0) { o.wait -= dt; continue; }
    const go = (to) => { const ahead = orders.reduce((m, q) => (q !== o && !q.held && q.x > o.x ? Math.min(m, q.x - 2.3) : m), 99), goal = Math.min(to, ahead), d = goal - o.x; o.x += Math.max(0, Math.min(d, V * dt * Math.min(1, 0.25 + Math.abs(to - o.x) * 1.1))); return to - o.x < 0.02; };
    if (o.step === "in") { if (go(GATE_X[0])) { o.step = "limit"; tell("in", o, 0); record("in", o); scene?.flash(0); } }
    else if (o.step === "limit") { if (go(STOP.limit)) { o.limit = limit; if (o.man > limit) { o.hit = 1; stop(o, 1, "stop"); scene?.flash(1, true); } else { o.step = "ask"; tell("pass", o, 1); record("pass", o); scene?.flash(1); } } }
    else if (o.step === "ask") { if (go(STOP.person)) { o.step = "wait"; tell("wait", o, 2); } }
    else if (o.step === "lift") { if (go(GATE_X[3])) { o.step = "press"; armOpen = 0; tell("go", o, 3); record("go", o); scene?.flash(3); } }
    else if (o.step === "press") { if (go(GATE_X[4])) { o.step = "down"; stamp.top = topOf(o.man); o.k = 0; } }
    else if (o.step === "down") { o.k += dt * (calm ? 60 : 1.5); stamp.k = Math.sin(Math.min(1, o.k) * Math.PI) ** 0.7 || 0; if (o.k >= 0.5 && !o.sealed) { o.sealed = true; tell("end", o, 4); record("end", o); scene?.flash(4); } if (o.k >= 1) { stamp.k = 0; o.step = "leave"; } }
    else if (o.step === "leave") { if (go(12.4)) { o.out += dt * 3; if (o.out >= 1) orders = orders.filter((q) => q !== o); } }
    else if (o.step === "aside") { const k = calm ? 1 : 1 - Math.exp(-dt * 3.4), hx = o.at === 1 ? -6 : -2.1; o.x += (hx - o.x) * k; o.z += (3.5 - o.z) * k; }
  }
  // 다른 주문 소식을 잠시 보여 준 뒤, 승인을 기다리는 주문으로 안내를 되돌린다
  if (now.say !== "wait" && (hold -= dt) <= 0) { const o = orders.find((q) => q.step === "wait"); if (o) tell("wait", o, 2); }
  if (was !== room()) paint(); scene?.draw(dt, { orders, limit, armOpen, waiting: orders.some((o) => o.step === "wait"), stamp, calm });
}

/* 화면에 보일 때만 움직인다 */
let run = false, prev = 0, begun = false; const loop = (ms) => { if (!run) return; tick(Math.min(0.05, (ms - prev) / 1000)); prev = ms; requestAnimationFrame(loop); };
const dock = $(".fin-dock"), lift = () => scene?.setLift(getComputedStyle(dock).position === "absolute" ? (dock.offsetHeight / view.offsetHeight) * 0.46 : 0);
const start = async () => { if (begun) return; begun = true; try { await document.fonts?.load("600 40px Pretendard Variable").catch(() => 0); const { createGates } = await import("./gates.js?v=20261230f"); scene = createGates(view, { onLost: () => { scene = null; panel.classList.remove("is-on"); } }); talk(); lift(); new ResizeObserver(lift).observe(dock); addEventListener("resize", lift); panel.classList.add("is-on"); } catch (e) { console.warn("Finance gates:", e); } setTimeout(() => count || launch(false), calm ? 0 : 500); };
new IntersectionObserver((e) => e.at(-1).isIntersecting && start(), { rootMargin: "60% 0px" }).observe(panel);
new IntersectionObserver((e) => { const v = e.at(-1).isIntersecting; if (v && !run) { run = true; prev = performance.now(); requestAnimationFrame(loop); } else run = v; }).observe(view);
const talk = () => { tape.dataset.empty = t().empty; orders.forEach(label); scene?.setText({ gates: t().gates, tag: t().tag(t().won(limit)) }); paint(); };
new MutationObserver(talk).observe(root, { attributes: true, attributeFilter: ["lang"] }); range.oninput(); talk();
window.finTrade = { tick, get orders() { return orders; }, get scene() { return scene; } };

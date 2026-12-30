/* AI 시험실(내부용): 화면만 맡는다. 키와 잠금은 functions/api/lab.js 가 맡는다. */
const root = document.querySelector(".lab");
const $ = (s, el = root) => el.querySelector(s);
const make = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

const ERRORS = {
  wrong_password: "번호가 맞지 않습니다.",
  too_many_tries: "여러 번 틀려서 잠시 막았습니다. 10분 뒤에 다시 시도해 주세요.",
  paused: "틀린 번호가 여러 번 들어와 잠시 닫았습니다. 1시간쯤 뒤에 다시 시도해 주세요.",
  not_ready: "아직 키와 번호가 등록되지 않았습니다.",
  locked: "사용 시간이 끝났습니다. 번호를 다시 눌러 주세요.",
  empty: "내용을 먼저 적어 주세요.",
  too_long: "내용이 너무 깁니다. 줄여서 다시 보내 주세요.",
  bad_image: "읽을 수 없는 그림입니다. JPG, PNG, WebP 파일을 써 주세요.",
  no_vision: "이 모델은 그림을 읽지 못합니다. 다른 모델을 고르거나 새 대화를 시작해 주세요.",
  bad_messages: "대화가 너무 길어졌습니다. 새 대화를 시작해 주세요.",
  key_rejected: "엔비디아가 API 키를 받아 주지 않습니다. 키가 맞는지 확인해 주세요.",
  video_off: "엔비디아가 영상 만들기 서버를 지금 열어 두지 않았습니다. 다시 열리면 이 단추가 그대로 작동합니다.",
  model_gone: "지금은 이 모델을 쓸 수 없습니다. 목록에서 내려갔을 수 있습니다.",
  rate_limited: "1분에 쓸 수 있는 횟수를 넘었습니다. 1분쯤 뒤에 다시 시도해 주세요.",
  filtered: "안전 필터가 이 그림을 막았습니다. 내용을 바꿔 보세요. 영화나 만화 주인공 이름은 빼고 생김새로 적는 편이 좋습니다.",
  no_paint: "그림을 만드는 Cloudflare AI가 아직 연결되지 않았습니다. 관리자가 연결하면 만들 수 있습니다.",
  day_limit: "오늘 만들 수 있는 그림을 다 썼습니다. 한국 시간 오전 9시에 다시 채워집니다.",
  paint_failed: "Cloudflare AI가 그림을 만들지 못했습니다. 잠시 뒤에 다시 시도해 주세요.",
  refused: "엔비디아가 이 요청을 받지 않았습니다. 내용이나 그림을 바꿔 보세요.",
  pending: "시간이 너무 오래 걸려 멈췄습니다. 잠시 뒤에 다시 시도해 주세요.",
  no_text: "엔비디아가 빈 답을 보냈습니다. 다시 보내거나 다른 모델을 골라 보세요.",
  upstream: "엔비디아 서버에서 답을 받지 못했습니다. 잠시 뒤에 다시 시도해 주세요.",
};
const say = (e) => {
  if (e?.name === "AbortError") return "멈췄습니다.";
  const why = [e?.status && `코드 ${e.status}`, e?.detail].filter(Boolean).join(", ");
  return (ERRORS[e?.code] || "연결에 실패했습니다. 인터넷 연결을 확인해 주세요.") + (why ? ` (${why})` : "");
};

async function send(body, signal) {
  const r = await fetch("/api/lab", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  if (r.ok) return r;
  let code = "upstream", left, detail, status = r.status;
  try { const j = await r.json(); code = j.error || code; left = j.left; detail = j.detail; status = j.status; } catch {}
  if (code === "locked") show("login", ERRORS.locked);
  throw Object.assign(new Error(code), { code, left, detail, status });
}

/* ---------- 잠금 ---------- */
function show(view, note = "") {
  root.dataset.view = view;
  root.querySelectorAll("[data-for]").forEach((e) => { e.hidden = !e.dataset.for.split(" ").includes(view); });
  if (view === "login") { $(".lab-login [role=status]").textContent = note; $("#lab-pw").value = ""; }
}
$(".lab-login").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const btn = $(".lab-login .lab-go"), note = $(".lab-login [role=status]");
  btn.disabled = true; note.textContent = "확인하고 있습니다.";
  try { await send({ action: "login", password: $("#lab-pw").value }); show("open"); $("#lab-chat-in").focus(); }
  catch (e) {
    note.textContent = say(e) + (e?.code === "wrong_password" ? ` ${pin.value.length}자리를 눌렀습니다. ${e.left ? `앞으로 ${e.left}번 더 눌러 볼 수 있습니다.` : "이제 10분 동안 막힙니다."}` : "");
    pin.value = "";
  }
  btn.disabled = false;
});
$(".lab-out").addEventListener("click", async () => { try { await send({ action: "logout" }); location.reload(); } catch (e) { alert(say(e)); } });

/* ---------- 기능 고르기 ---------- */
const pin = $("#lab-pw");
pin.addEventListener("input", () => { pin.value = pin.value.replace(/\D/g, ""); });
$(".lab-keys").addEventListener("click", (e) => {
  const k = e.target.closest("button")?.dataset.key;
  if (k === "back") pin.value = pin.value.slice(0, -1);
  else if (k && pin.value.length < 20) pin.value += k;
});

const tabs = [...root.querySelectorAll('.lab-tabs [role="tab"]')];
function pick(tab, focus) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  if (focus) tab.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => pick(t));
  t.addEventListener("keydown", (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
  });
});

/* ---------- 함께 쓰는 것 ---------- */
// 보내기 전에 줄인다: 긴 쪽 1280px, JPEG
async function shrink(file) {
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { throw Object.assign(new Error(), { code: "bad_image" }); }
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = make("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.86);
}
function picker(box, onError) {
  const input = $("input[type=file]", box), out = $(".lab-pic", box);
  let data = null;
  const clear = () => { data = null; input.value = ""; out.replaceChildren(); };
  input.addEventListener("change", async () => {
    const f = input.files[0]; if (!f) return clear();
    try { data = await shrink(f); } catch (e) { clear(); return onError(say(e)); }
    const img = make("img"); img.src = data; img.alt = "붙인 그림";
    const x = make("button", "lab-x", "그림 빼기"); x.type = "button"; x.addEventListener("click", clear);
    out.replaceChildren(img, x);
  });
  return { get: () => data, clear };
}
// 버튼 하나로 보내기와 멈추기를 겸한다
function runner(form, job) {
  const btn = $("button[type=submit]", form), name = btn.textContent;
  let ctl = null;
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (ctl) return ctl.abort();
    ctl = new AbortController(); btn.textContent = "멈추기";
    try { await job(ctl.signal); } finally { ctl = null; btn.textContent = name; }
  });
  form.querySelectorAll("textarea").forEach((t) => t.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && t.dataset.enter != null) { e.preventDefault(); if (!ctl) form.requestSubmit(); }
  }));
}
// 답에 섞인 마크다운 가운데 자주 나오는 것만 그린다. HTML 은 해석하지 않고 글자로 넣는다
function inline(el, s) {
  for (const p of s.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/)) {
    if (/^\*\*.+\*\*$/.test(p)) el.append(make("strong", "", p.slice(2, -2)));
    else if (/^`.+`$/.test(p)) el.append(make("code", "", p.slice(1, -1)));
    else if (p) el.append(p);
  }
  return el;
}
function blocks(text) {
  const out = [], lines = text.split("\n"); let list = null, para = null;
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i], item = l.match(/^\s*(?:([-*•])|(\d+)[.)])\s+(.*)/), head = l.match(/^\s*#{1,6}\s+(.*)/);
    if (!l.trim()) { para = null; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { list = para = null; out.push(make("hr")); continue; }
    if (head) { list = para = null; out.push(inline(make("h3"), head[1].replace(/\s*#+$/, ""))); continue; }
    if (item) {
      const tag = item[1] ? "UL" : "OL"; para = null;
      if (list?.tagName !== tag) { list = make(tag); if (tag === "OL") list.start = +item[2]; out.push(list); }
      list.append(inline(make("li"), item[3])); continue;
    }
    if (/^\s*\|/.test(l) && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[i + 1] || "")) {
      const t = make("table"), row = (r, tag) => { const tr = make("tr"); cells(r).forEach((c) => tr.append(inline(make(tag), c))); t.append(tr); };
      row(l, "th"); i++; while (/^\s*\|/.test(lines[i + 1] || "")) row(lines[++i], "td");
      const box = make("div", "lab-table"); box.append(t); out.push(box); list = para = null; continue;
    }
    list = null;
    if (para) { para.append("\n"); inline(para, l); } else { para = inline(make("p"), l); out.push(para); }
  }
  return out;
}
function rich(el, s) {
  el.replaceChildren(...s.split("```").flatMap((p, i) => (i % 2 ? [make("pre", "", p.replace(/^[\w+-]*\n/, "").trimEnd())] : blocks(p))));
}
const answer = async (r) => (await r.json()).choices?.[0]?.message?.content ?? "";

/* ---------- 대화 ---------- */
{
  const form = $("#lab-p-chat form"), log = $(".lab-log"), input = $("#lab-chat-in"), model = $("#lab-model"), attach = $(".lab-attach", form);
  const hint = $("[role=status]", form);
  const pic = picker(form, (m) => { hint.textContent = m; });
  let talk = [];
  const vision = () => { const v = model.selectedOptions[0].dataset.eye != null; attach.hidden = !v; if (!v) pic.clear(); };
  model.addEventListener("change", vision); vision();
  $(".lab-new").addEventListener("click", () => { talk = []; log.replaceChildren(); hint.textContent = ""; input.focus(); });
  const down = () => { log.scrollTop = log.scrollHeight; };

  runner(form, async (signal) => {
    const txt = input.value.trim(), image = pic.get();
    if (!txt) { hint.textContent = ERRORS.empty; return; }
    hint.textContent = "";
    const mine = make("div", "lab-me"); if (image) { const i = make("img"); i.src = image; i.alt = "보낸 그림"; mine.append(i); }
    mine.append(make("p", "", txt));
    const bot = make("div", "lab-bot"), think = make("details"), thinkText = make("p"), body = make("div", "lab-text", "답을 기다리고 있습니다."), foot = make("small");
    think.append(make("summary", "", "생각 과정"), thinkText); think.hidden = true;
    bot.append(think, body, foot); log.append(mine, bot); down();
    const next = [...talk, { role: "user", text: txt, ...(image && { image }) }];
    input.value = ""; pic.clear();
    const t0 = performance.now(), name = model.value;
    let full = "", thought = "", cut = false, sent = "";
    try {
      const r = await send({ action: "chat", model: name, messages: next }, signal);
      if (!/event-stream/.test(r.headers.get("Content-Type") || "")) { // 늦게 온 답은 한 덩어리로 온다
        const c = (await r.json()).choices?.[0];
        full = c?.message?.content || ""; thought = c?.message?.reasoning_content || ""; cut = c?.finish_reason === "length";
        if (thought) { think.hidden = false; thinkText.textContent = thought; }
        if (full) rich(body, full);
      }
      const rd = r.bodyUsed ? null : r.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      while (rd) {
        const { value, done } = await rd.read(); if (done) break;
        buf += value; const lines = buf.split("\n"); buf = lines.pop();
        for (const l of lines) {
          const d = l.trim(); if (!d.startsWith("data:") || d.endsWith("[DONE]")) continue;
          let c; try { const j = JSON.parse(d.slice(5)); if (j.error) sent = j.error.message || String(j.error); c = j.choices?.[0]; } catch { continue; }
          if (!c) continue;
          thought += c.delta?.reasoning_content || c.delta?.reasoning || ""; full += c.delta?.content || "";
          if (c.finish_reason === "length") cut = true;
        }
        const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
        if (thought) { think.hidden = false; thinkText.textContent = thought; }
        if (full) rich(body, full); else if (thought) body.textContent = "생각하고 있습니다.";
        if (stick) down();
      }
      if (!full) throw Object.assign(new Error(), sent ? { code: "upstream", detail: sent.slice(0, 200) } : { code: "no_text" });
      talk = [...next, { role: "assistant", text: full }];
      foot.textContent = `${name} · ${((performance.now() - t0) / 1000).toFixed(1)}초${cut ? " · 길이 제한으로 답이 잘렸습니다" : ""}`;
    } catch (e) {
      if (full) { talk = [...next, { role: "assistant", text: full }]; foot.textContent = say(e); }
      else { body.textContent = say(e); bot.classList.add("is-bad"); input.value = txt; }
    }
    down();
  });
}

/* ---------- 되는 모델 찾기 ---------- */
{
  const btn = $(".lab-probe"), out = $(".lab-probed"), model = $("#lab-model"), opts = [...model.options], names = opts.map((o) => o.textContent);
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    const rows = opts.map((o) => { const li = make("li"); li.append(make("b", "", o.value.split("/")[1]), make("span", "", "기다리는 중")); return li; });
    const list = make("ul"); list.append(...rows);
    const box = make("details"), sum = make("summary", "", "모델을 점검하고 있습니다. 최대 2~3분 걸립니다."); box.open = true; box.append(sum, list); out.replaceChildren(box);
    let next = 0; const good = [];
    const work = async () => {
      while (next < opts.length) {
        const i = next++, note = rows[i].lastChild; note.textContent = "물어보는 중";
        try {
          const { ms } = await (await send({ action: "probe", model: opts[i].value })).json();
          good.push(i); note.textContent = `됩니다 (${(ms / 1000).toFixed(1)}초)`; note.className = "lab-ok"; opts[i].textContent = names[i];
        } catch (e) { note.textContent = say(e); note.className = "lab-bad"; opts[i].textContent = names[i] + " · 지금 안 됨"; }
      }
    };
    await Promise.all([work(), work(), work()]);
    btn.disabled = false;
    if (good.length && !good.includes(model.selectedIndex)) { model.selectedIndex = Math.min(...good); model.dispatchEvent(new Event("change")); }
    box.open = !good.length; // 끝나면 접어서 대화창을 가리지 않게 한다
    sum.textContent = (good.length ? `${opts.length}개 가운데 ${good.length}개가 지금 됩니다. 눌러서 결과를 볼 수 있습니다.` : "지금은 되는 모델이 없습니다. 아래 이유를 확인해 주세요.");
  });
}

/* ---------- 번역 ---------- */
{
  const form = $("#lab-p-tr form"), out = $(".lab-result", form), from = $("#lab-from"), to = $("#lab-to");
  $(".lab-swap").addEventListener("click", () => { [from.value, to.value] = [to.value, from.value]; });
  runner(form, async (signal) => {
    const txt = $("textarea", form).value.trim();
    if (!txt) { out.textContent = ERRORS.empty; return; }
    if (from.value === to.value) { out.textContent = "서로 다른 두 언어를 골라 주세요."; return; }
    out.textContent = "번역하고 있습니다.";
    try {
      let note = "";
      const step = async (a, b, t) => {
        const j = await (await send({ action: "translate", from: a, to: b, text: t }, signal)).json();
        if (j.why) note = `번역 전용 모델이 답하지 않아 ${j.by.split("/")[1]} 모델이 옮겼습니다. (${j.why})`;
        return j.choices[0].message.content;
      };
      const direct = from.value === "en" || to.value === "en";
      out.textContent = direct ? await step(from.value, to.value, txt) : await step("en", to.value, await step(from.value, "en", txt));
      if (note) out.append(make("p", "lab-sent", note));
    } catch (e) { out.textContent = say(e); }
  });
}

/* ---------- 그림과 영상 ---------- */
{
  const form = $("#lab-p-media form"), out = $(".lab-result", form), start = $(".lab-start", form);
  const pic = picker(form, (m) => { out.textContent = m; });
  const mode = () => $("input[name=lab-mode]:checked", form).value;
  form.querySelectorAll("input[name=lab-mode]").forEach((r) => r.addEventListener("change", () => { start.hidden = mode() !== "video"; }));
  runner(form, async (signal) => {
    const prompt = $("textarea", form).value.trim(), video = mode() === "video";
    if (!prompt) { out.textContent = ERRORS.empty; return; }
    const t0 = Date.now(), tick = setInterval(() => { out.textContent = `만들고 있습니다. ${Math.round((Date.now() - t0) / 1000)}초 지났습니다.`; }, 1000);
    out.textContent = "만들고 있습니다.";
    try {
      const j = await (await send({ action: "media", mode: mode(), shape: $("#lab-shape").value, prompt, ...(video && pic.get() && { image: pic.get() }) }, signal)).json();
      const b64 = video ? j.b64_video : j.b64_image;
      if (!b64) throw Object.assign(new Error(), { code: "upstream" });
      const type = video ? "video/mp4" : b64.startsWith("iVBOR") ? "image/png" : b64.startsWith("UklGR") ? "image/webp" : "image/jpeg";
      const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type }));
      const view = make(video ? "video" : "img"); view.src = url;
      if (video) { view.controls = view.loop = view.muted = view.playsInline = true; view.autoplay = true; } else view.alt = prompt;
      const save = make("a", "lab-save", "내려받기"); save.href = url; save.download = video ? "axide-lab.mp4" : "axide-lab." + type.slice(6).replace("jpeg", "jpg");
      clearInterval(tick); out.replaceChildren(view, save);
      if (j.prompt && j.prompt !== prompt) out.append(make("p", "lab-sent", "영어로 옮겨 보낸 설명: " + j.prompt));
      if (j.left != null) out.append(make("p", "lab-sent", `오늘 ${j.left}장 더 만들 수 있습니다.`));
    } catch (e) { clearInterval(tick); out.textContent = say(e); }
  });
}

/* ---------- 개인정보 찾기, 위험한 글 검사 ---------- */
const PII = { full_name: "이름", email: "이메일", phone_number: "전화번호", street_address: "주소", city: "도시", postal_code: "우편번호", date_of_birth: "생년월일", national_id_number: "신분증 번호", passport_number: "여권 번호", card_number: "카드 번호", bank_account: "계좌 번호", ip_address: "IP 주소", username: "아이디", password: "비밀번호", api_key: "API 키" };
{
  const form = $("#lab-p-pii form"), out = $(".lab-result", form);
  runner(form, async (signal) => {
    const txt = $("textarea", form).value.trim();
    if (!txt) { out.textContent = ERRORS.empty; return; }
    out.textContent = "찾고 있습니다.";
    try {
      const found = JSON.parse(await answer(await send({ action: "pii", text: txt }, signal))).entities || [];
      if (!found.length) { out.textContent = "찾은 개인정보가 없습니다. 놓쳤을 수도 있습니다."; return; }
      const chars = [...txt], p = make("p", "lab-marks"); let at = 0; // 위치는 유니코드 글자 단위
      for (const e of [...found].sort((a, b) => a.start - b.start)) {
        if (e.start < at) continue;
        p.append(chars.slice(at, e.start).join(""));
        const m = make("mark", "", chars.slice(e.start, e.end).join("")); m.append(make("small", "", PII[e.label] || e.label)); p.append(m); at = e.end;
      }
      p.append(chars.slice(at).join("")); out.replaceChildren(p);
    } catch (e) { out.textContent = e instanceof SyntaxError ? ERRORS.upstream : say(e); }
  });
}
{
  const form = $("#lab-p-guard form"), out = $(".lab-result", form);
  runner(form, async (signal) => {
    const txt = $("textarea", form).value.trim();
    if (!txt) { out.textContent = ERRORS.empty; return; }
    out.textContent = "검사하고 있습니다.";
    try {
      const j = JSON.parse(await answer(await send({ action: "guard", text: txt }, signal))), bad = j["User Safety"] !== "safe";
      out.replaceChildren(make("strong", bad ? "lab-bad" : "lab-ok", bad ? "위험한 글로 판정했습니다" : "안전한 글로 판정했습니다"));
      if (j["Safety Categories"]) out.append(make("p", "", "분류: " + j["Safety Categories"]));
    } catch (e) { out.textContent = e instanceof SyntaxError ? ERRORS.upstream : say(e); }
  });
}

/* ---------- 시작 ---------- */
try {
  const s = await (await fetch("/api/lab", { cache: "no-store" })).json();
  show(!s.ready ? "setup" : s.open ? "open" : "login");
} catch { show("offline"); }

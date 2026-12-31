/* 첫 화면 입력창: 질문하면 바로 답하고, 그림도 만든다. 서버 기능은 functions/api/chat.js */
(function () {
  "use strict";
  var form = document.getElementById("ask");
  if (!form || !window.fetch) return;
  var hero = form.closest(".at-hero"), log = form.querySelector(".at-log"), list = form.querySelector(".at-log__list");
  var input = form.querySelector("input[name=q]"), send = form.querySelector(".at-prompt__send"), modes = form.querySelectorAll(".at-modes button");
  var mode = "chat", busy = false, history = [], stop = null, urls = [];

  var WORDS = {
    ko: {
      chat: "질문하기", picture: "그림 만들기", send: "보내기", paint: "만들기", fresh: "새 대화", sub: "AXIDE AI 안내원",
      askHint: "무엇이든 물어보세요. 예: 방산 부품 여권이 뭐예요?", drawHint: "그림을 설명해 주세요. 예: 밝은 공장에서 부품을 재는 파란 로봇 팔",
      label: "AI에게 질문하기", drawLabel: "만들 그림 설명", note: "AI가 만든 답이라 틀릴 수 있습니다. 적은 내용은 Cloudflare나 구글의 AI로 보내지니 도면 내용과 개인정보는 적지 마세요.",
      try1: "부품 여권이 뭐예요?", try2: "도입 비용이 궁금해요", try3: "그림: 부품을 깎는 5축 가공기", samples: "가공 스튜디오 공개 도면:",
      s1: "정밀 L-브래킷", s2: "카운터보어 플랜지", s3: "AL7075 포켓 플레이트",
      thinking: "답을 쓰고 있습니다", painting: "그림을 그리고 있습니다. 10초쯤 걸립니다", save: "내려받기", left: function (n) { return n > 0 ? "오늘 " + n + "장 더 만들 수 있습니다" : "오늘 만들 수 있는 그림을 다 만들었습니다"; },
      studio: "가공 스튜디오에서 실행", me: "나",
      err: {
        my_limit: "한 사람이 하루에 만들 수 있는 그림을 다 만들었습니다. 매일 오전 9시(한국 시간)에 다시 열립니다.", day_limit: "오늘 준비된 그림이 모두 나갔습니다. 한국 시간 오전 9시에 다시 열립니다.",
        filtered: "이 설명으로는 그림을 만들 수 없습니다. 실제 인물, 캐릭터, 상표를 빼고 다시 적어 주세요.", slow_down: "질문이 잠시 많았습니다. 10분 뒤에 다시 물어봐 주세요.",
        too_long: "글이 너무 깁니다. 조금 줄여서 보내 주세요.", busy: "지금은 답을 만들지 못했습니다. 잠시 뒤 다시 보내 주세요.",
      },
    },
    en: {
      chat: "Ask", picture: "Make a picture", send: "Send", paint: "Create", fresh: "New chat", sub: "AXIDE AI guide",
      askHint: "Ask anything, e.g. What is a part passport?", drawHint: "Describe a picture, e.g. a blue robot arm measuring a part in a bright factory",
      label: "Ask the AI", drawLabel: "Describe the picture", note: "AI answers can be wrong. What you type is sent to Cloudflare or Google AI, so please leave out drawings and personal data.",
      try1: "What is a part passport?", try2: "How much does it cost?", try3: "Picture: a 5-axis mill cutting a part", samples: "Public drawings in the CAM studio:",
      s1: "Precision L-bracket", s2: "Counterbored flange", s3: "AL7075 pocket plate",
      thinking: "Writing an answer", painting: "Drawing. This takes about 10 seconds", save: "Download", left: function (n) { return n > 0 ? n + " more today" : "That was your last picture for today"; },
      studio: "Run it in the CAM studio", me: "You",
      err: {
        my_limit: "You've made all your pictures for today. The limit resets at 00:00 UTC.", day_limit: "Today's pictures have run out. They reset at 00:00 UTC.",
        filtered: "I can't make this picture. Please leave out real people, characters and brands.", slow_down: "That was a lot of questions. Please try again in 10 minutes.",
        too_long: "That's too long. Please shorten it.", busy: "I couldn't answer just now. Please try again in a moment.",
      },
    },
  };
  var PAGES = {
    "about.html": ["회사소개 보기", "About AXIDE"], "story.html": ["창업 스토리 보기", "Founder's story"], "machining.html": ["정밀가공·방산 보기", "Machining and defense"],
    "self-improvement.html": ["재귀적 자기개선 보기", "Self-improvement"], "service.html": ["솔루션 보기", "Solutions"], "service-single.html": ["방산 부품 여권 보기", "Part passport"],
    "cogni-studio-demo.html": ["가공 스튜디오 열기", "Open the CAM studio"], "work.html": ["실증사례 보기", "Case studies"], "work-single.html": ["아주산업 1호 계약 보기", "First contract"],
    "blog-standard.html": ["기술·규제 백서 보기", "White papers"], "contact.html": ["도입문의 하기", "Contact us"],
  };
  var en = function () { return /^en/.test(document.documentElement.lang); };
  var w = function () { return WORDS[en() ? "en" : "ko"]; };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  function words() {
    var t = w();
    form.querySelectorAll("[data-w]").forEach(function (e) { e.textContent = t[e.getAttribute("data-w")]; });
    input.placeholder = mode === "chat" ? t.askHint : t.drawHint;
    input.setAttribute("aria-label", mode === "chat" ? t.label : t.drawLabel);
    send.textContent = mode === "chat" ? t.send : t.paint;
  }
  function setMode(m) {
    mode = m;
    modes.forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === m)); });
    words();
  }
  function down(row) {
    var top = row.offsetTop - list.offsetTop - 12;
    list.scrollTop = row.offsetHeight > list.clientHeight ? top : list.scrollHeight;
  }
  function add(who, text) {
    var row = el("div", "at-msg at-msg--" + who);
    row.appendChild(el("span", "visually-hidden", who === "me" ? w().me : "AI"));
    if (text) row.appendChild(el("p", "", text));
    list.appendChild(row);
    return row;
  }
  function openLog() {
    if (!log.hidden) return;
    log.hidden = false;
    hero.classList.add("is-talking");
    requestAnimationFrame(function () { form.scrollIntoView({ block: "end", behavior: "instant" }); });
  }
  function reset() {
    if (stop) stop.abort();
    history = []; list.textContent = ""; log.hidden = true; hero.classList.remove("is-talking");
    urls.splice(0).forEach(URL.revokeObjectURL);
    input.value = ""; input.focus();
  }
  function link(box, href, text) {
    var a = el("a", "at-msg__go", text); a.href = href; box.appendChild(a);
  }
  // 도면을 고치라는 말이면 가공 스튜디오로 바로 넘길 수 있게 한다
  function studio(q) {
    if (!/g\s*-?\s*(코드|code)|브래킷|브라켓|bracket|플랜지|flange|포켓|pocket|(구멍|보어|두께|치수|지름|bore|hole).*(바꾸|바꿔|변경|늘려|줄여|으로|로 해|change|set)/i.test(q)) return "";
    var part = /브래킷|브라켓|bracket/i.test(q) ? "bracket" : /포켓|pocket/i.test(q) ? "pocket" : "flange";
    return "cogni-studio-demo.html?sample=" + part + "&run=1&q=" + encodeURIComponent(q.slice(0, 300));
  }
  function post(body) {
    stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 60000);
    return fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal })
      .then(function (r) { return r.json(); }).finally(function () { clearTimeout(timer); });
  }
  function run(q, drawing) {
    if (busy || !q) return;
    busy = true; send.disabled = true; input.value = "";
    openLog();
    var mine = list, asked = add("me", q), row = add("ai"), wait = el("p", "at-msg__wait", drawing ? w().painting : w().thinking);
    row.appendChild(wait); down(row);
    if (!drawing) history.push({ role: "user", text: q });
    post(drawing ? { picture: q.slice(0, 500) } : { messages: history.slice(-9) }).then(function (j) {
      if (!asked.isConnected) return;
      wait.remove();
      if (j.error) throw j.error;
      if (drawing) {
        var bytes = Uint8Array.from(atob(j.image), function (c) { return c.charCodeAt(0); });
        var url = URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" })); urls.push(url);
        var fig = el("figure"), img = el("img"); img.alt = q; img.width = 1344; img.height = 768; img.src = url;
        img.onload = function () { down(row); };
        fig.appendChild(img); row.appendChild(fig);
        var foot = el("div", "at-msg__foot"), a = el("a", "at-msg__go", w().save); a.href = url; a.download = "axide-ai.jpg";
        foot.appendChild(a); foot.appendChild(el("span", "", w().left(j.left))); row.appendChild(foot);
      } else {
        history.push({ role: "assistant", text: j.reply.slice(0, 3000) });
        row.appendChild(el("p", "", j.reply));
        var s = studio(q), f = el("div", "at-msg__foot");
        if (s) link(f, s, w().studio);
        if (PAGES[j.link] && !(s && j.link === "cogni-studio-demo.html")) link(f, j.link, PAGES[j.link][en() ? 1 : 0]);
        if (f.children.length) row.appendChild(f);
      }
      down(row);
    }).catch(function (e) {
      if (!asked.isConnected) return;
      wait.remove();
      if (!drawing) history.pop();
      row.classList.add("is-error");
      row.appendChild(el("p", "", w().err[e] || w().err.busy));
      if (!input.value) input.value = q;
      down(row);
    }).finally(function () {
      busy = false; send.disabled = false; stop = null;
      if (mine.isConnected && window.matchMedia("(hover: hover)").matches) input.focus({ preventScroll: true });
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var q = input.value.trim();
    if (!q) { input.focus(); return; }
    run(q, mode === "picture" || /(그려|그림).{0,6}(줘|주세요|달라|만들)|\bdraw\b|picture of/i.test(q));
  });
  modes.forEach(function (b) { b.addEventListener("click", function () { setMode(b.value); input.focus(); }); });
  form.querySelectorAll("[data-try]").forEach(function (b) {
    b.addEventListener("click", function () {
      var draw = b.getAttribute("data-try") === "picture", q = b.textContent.replace(/^(그림|Picture):\s*/, "");
      setMode(draw ? "picture" : "chat"); run(q, draw);
    });
  });
  form.querySelector(".at-log__new").addEventListener("click", reset);
  ["wheel", "touchmove"].forEach(function (n) { list.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
  new MutationObserver(words).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  input.maxLength = 500;
  setMode("chat");
})();

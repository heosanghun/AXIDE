/* AXIDE Atelier — 사이드바, 홈 3D 영상, 대전 약도. axide-voice-ai.js 보다 먼저 로드한다. */
(function () {
  "use strict";
  var ARROW = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 17 17 7M8.5 7H17v8.500" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var desktop = window.matchMedia("(min-width: 1280px)");

  // 1) 사이드바: 하위 메뉴 펼치기 + 색면 버튼 두 장
  document.querySelectorAll(".tf-header.header1").forEach(function (header) {
    var items = header.querySelectorAll(".nav-menu-main .has-child");
    items.forEach(function (li, i) {
      var link = li.querySelector(":scope > .item-link");
      var sub = li.querySelector(":scope > .sub-menu, :scope > .at-sub2");
      if (!link || !sub) return;
      sub.id = sub.id || "at-sub-" + i;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "at-nav-plus";
      b.setAttribute("aria-label", link.textContent.trim() + " 하위 메뉴");
      b.setAttribute("aria-controls", sub.id);
      b.setAttribute("aria-expanded", String(li.classList.contains("at-open")));
      b.addEventListener("click", function () {
        var open = !li.classList.contains("at-open");
        items.forEach(function (o) {
          if (o.parentNode !== li.parentNode) return;
          o.classList.toggle("at-open", o === li && open);
          var p = o.querySelector(":scope > .at-nav-plus");
          if (p) p.setAttribute("aria-expanded", String(o === li && open));
        });
      });
      li.insertBefore(b, link);
    });
    var inner = header.querySelector(".header-inner");
    if (inner && !inner.querySelector(".at-cta")) {
      var cta = document.createElement("div");
      cta.className = "at-cta";
      cta.innerHTML =
        '<a href="cogni-studio-demo.html?run=1"><span>가공 스튜디오 체험</span>' + ARROW + "</a>" +
        '<a href="contact.html"><span>현장 데모 신청</span>' + ARROW + "</a>";
      inner.appendChild(cta);
    }
  });

  // 페이지마다 달라 일부는 비어 보이던 아이콘을 하나로 통일
  var gearIcon = document.querySelector(".btn-setting-color");
  if (gearIcon) gearIcon.innerHTML = '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="7" r="2.6" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="17" r="2.6" stroke="currentColor" stroke-width="1.8"/></svg>';
  var topIcon = document.querySelector("#goTop .ic-wrap");
  if (topIcon) {
    topIcon.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V5.500M6 11l6-6 6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    document.getElementById("goTop").setAttribute("aria-label", "맨 위로");
  }

  // 설정 버튼은 데스크톱에서 사이드바 유틸리티 줄로 이동
  function placeSettings() {
    var gear = document.querySelector(".btn-setting-color");
    var bar = document.querySelector(".tf-left-bar");
    var row = document.querySelector(".tf-header.header1 .header-inner > .d-flex");
    if (!gear || !bar || !row) return;
    gear.setAttribute("aria-label", "화면 설정 열기");
    if (desktop.matches) { gear.classList.add("at-util"); row.appendChild(gear); }
    else { gear.classList.remove("at-util"); bar.appendChild(gear); }
  }
  window.addEventListener("load", placeSettings);
  desktop.addEventListener("change", placeSettings);

  // 2) 홈 3D 영상: 넓은 화면에서만 받고, 첫 화면을 벗어나면 멈춘다
  var video = document.querySelector(".at-stage video");
  if (video) {
    var saver = navigator.connection && navigator.connection.saveData;
    var wide = window.matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");
    var hero = document.querySelector(".at-hero");
    if (wide.matches && !saver && hero) {
      video.addEventListener("playing", function () { video.classList.add("is-on"); }, { once: true });
      video.src = video.getAttribute("data-src");
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { var p = video.play(); if (p) p.catch(function () {}); }
        else video.pause();
      }).observe(hero);
    }
  }

  // 3) 약도: 누르면 그 자리에서 실제 3D 지도로 바뀐다
  document.querySelectorAll(".at-map__live").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var view = btn.closest(".at-map__view");
      var f = document.createElement("iframe");
      f.src = view.getAttribute("data-map");
      f.title = "대전광역시 3D 지도";
      f.allow = "fullscreen";
      f.referrerPolicy = "no-referrer-when-downgrade";
      view.replaceChildren(f);
      f.focus();
    });
  });

  // 4) 전문 사이트 링크: 화면 언어에 맞춰 글과 주소를 바꾼다
  var family = document.querySelectorAll(".at-sites [data-en], .at-family [data-en], .sub-menu [data-en], .sub-nav-menu [data-en]");
  var links = document.querySelectorAll("a[data-href-en]");
  function siteWords() {
    var en = /^en/.test(document.documentElement.lang);
    family.forEach(function (e) {
      if (!e.hasAttribute("data-ko")) e.setAttribute("data-ko", e.textContent);
      e.textContent = e.getAttribute(en ? "data-en" : "data-ko");
    });
    links.forEach(function (a) {
      if (!a.hasAttribute("data-href-ko")) a.setAttribute("data-href-ko", a.getAttribute("href"));
      a.setAttribute("href", a.getAttribute(en ? "data-href-en" : "data-href-ko"));
    });
  }
  new MutationObserver(siteWords).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
  siteWords();
})();

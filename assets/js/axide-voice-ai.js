/**
 * AXIDE Cogni-Voice AI (아리아 · Aria)
 * Real Studio-Grade Neural Korean Female Voice (Seraphina HD + AXIDE Live Aria HD) + Full Website Controller
 * Domain: https://axide.ai | https://heosanghun.github.io/AXIDE/
 */
(function () {
  "use strict";

  const STORAGE_KEY_HISTORY = "axide_voice_history_v3";
  const STORAGE_KEY_OPEN = "axide_voice_panel_open_v1";
  const STORAGE_KEY_PENDING = "axide_voice_pending_utterance_v1";
  const STORAGE_KEY_PENDING_CLIP = "axide_voice_pending_clip_v1";
  const AUDIO_VERSION = "20261102v48";

  const PAGE_LABELS = {
    "index.html": "메인 홈 (방산 폐쇄망 AI 표준)",
    "index-v2.html": "홈 02 (소버린 AI 모션 비디오)",
    "about.html": "회사소개 (AXIDE(법인 설립 준비 중))",
    "story.html": "창업 스토리 (한글 퍼즐에서 소버린 AI까지)",
    "bio-research.html": "바이오·신물질 연구 (Nature Biotech & 국가과학자 교신)",
    "finance.html": "금융투자·트레이딩 (AI 판단 기록 봉인)",
    "self-improvement.html": "재귀적 자기개선 (스스로 고치는 가공)",
    "machining.html": "정밀가공·방산 (도면에서 검증까지)",
    "service.html": "솔루션 (Cogni-OS 아키텍처 & 하드웨어)",
    "service-single.html": "방산 부품 여권 (Part Passport v1) 상세",
    "cogni-studio-demo.html": "Cogni-OS 가공 스튜디오 체험 (도면 → 3D → G-code)",
    "work.html": "실증사례 (공급계약 & 5단계 진화 로드맵)",
    "work-single.html": "아주산업 1호 계약 & 3D 도면 복원 실측",
    "blog-standard.html": "기술·규제 백서 (표준형)",
    "blog-two-columns.html": "기술 아카이브 (2열 그리드)",
    "blog-three-columns.html": "기술 아카이브 (3열 그리드)",
    "blog-single.html": "기술 백서 상세 (DEQ & 감사 봉인)",
    "contact.html": "도입문의 (1시간 현장 데모 & 파일럿 신청)",
    "404.html": "보안 구역 안내 (Air-Gap Zone)"
  };

  function getCurrentPage() {
    const path = window.location.pathname;
    const file = path.substring(path.lastIndexOf("/") + 1) || "index.html";
    return file.includes(".html") ? file : "index.html";
  }

  /* --------------------------------------------------------------------------
   * 1. Real Studio-Grade Neural Korean Female Voice Engine (HTMLAudio + Gemini TTS)
   * -------------------------------------------------------------------------- */
  let synth = window.speechSynthesis || null;
  let selectedVoice = null;
  let currentAudio = null;
  let isSpeaking = false;

  /* --------------------------------------------------------------------------
   * 1-B. AXIDE Background Music (BGM) Engine — 베토벤: 피아노 협주곡 5번 "황제" 2악장
   * -------------------------------------------------------------------------- */
  const BGM_SRC = "assets/audio/bgm-emperor-loop.mp3?v=20261106v165";
  const BGM_FALLBACK_SRC = "https://raw.githubusercontent.com/heosanghun/AXIDE/main/assets/audio/bgm-emperor-loop.mp3";
  const STORAGE_KEY_BGM_ENABLED = "axide_bgm_enabled";
  const STORAGE_KEY_BGM_VOLUME = "axide_bgm_volume";
  const SESSION_KEY_BGM_TIME = "axide_bgm_time";
  let bgmAudio = null;
  let bgmUnlockBound = false;
  let bgmTriedFallback = false;

  function getBgmEnabled() {
    const val = localStorage.getItem(STORAGE_KEY_BGM_ENABLED);
    return val === null ? true : val === "true";
  }

  function getBgmBaseVolume() {
    const v = parseFloat(localStorage.getItem(STORAGE_KEY_BGM_VOLUME) || "0.4");
    return isNaN(v) ? 0.4 : Math.max(0.05, Math.min(1.0, v));
  }

  function syncBgmVolume() {
    if (!bgmAudio) return;
    const base = getBgmBaseVolume();
    bgmAudio.volume = isSpeaking ? Math.min(base, 0.08) : base;
  }

  function updateBgmUiState() {
    const playing = !!(bgmAudio && !bgmAudio.paused && getBgmEnabled());
    document.querySelectorAll(".axide-header-bgm-btn, .axide-right-bgm-pill").forEach((btn) => {
      btn.classList.toggle("is-playing", playing);
      btn.setAttribute(
        "title",
        playing
          ? '배경음악 재생 중 (베토벤: 피아노 협주곡 5번 "황제" 2악장 · 클릭 시 끄기)'
          : '배경음악 켜기 (베토벤: 피아노 협주곡 5번 "황제" 2악장 반복)'
      );
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
    });
    const rightLabel = document.getElementById("axideRightBgmLabel");
    if (rightLabel) {
      rightLabel.textContent = playing ? "배경음악 ON" : "배경음악 켜기";
    }
    const ctrlSwitch = document.getElementById("axideCtrlBgmSwitch");
    if (ctrlSwitch) {
      ctrlSwitch.checked = playing;
    }
    const ctrlBtnTitle = document.getElementById("axideCtrlBgmBtnTitle");
    if (ctrlBtnTitle) {
      ctrlBtnTitle.textContent = playing
        ? '베토벤: 피아노 협주곡 5번 "황제" 2악장 재생 중 (일시정지)'
        : '베토벤: 피아노 협주곡 5번 "황제" 2악장 재생하기';
    }
  }

  function ensureBgmAudio() {
    if (bgmAudio) return bgmAudio;
    bgmAudio = new Audio(BGM_SRC);
    bgmAudio.loop = true;
    bgmAudio.preload = "auto";
    syncBgmVolume();

    bgmAudio.addEventListener("error", function () {
      if (!bgmTriedFallback) {
        bgmTriedFallback = true;
        bgmAudio.src = BGM_FALLBACK_SRC;
        bgmAudio.load();
        if (getBgmEnabled()) {
          const p = bgmAudio.play();
          if (p && typeof p.then === "function") {
            p.then(updateBgmUiState).catch(bindBgmGestureUnlock);
          }
        }
      }
    });

    const savedTime = parseFloat(sessionStorage.getItem(SESSION_KEY_BGM_TIME) || "0");
    if (!isNaN(savedTime) && savedTime > 0) {
      bgmAudio.addEventListener(
        "loadedmetadata",
        function () {
          try {
            if (bgmAudio.duration && savedTime < bgmAudio.duration) {
              bgmAudio.currentTime = savedTime;
            }
          } catch (e) {}
        },
        { once: true }
      );
    }

    bgmAudio.addEventListener("play", updateBgmUiState);
    bgmAudio.addEventListener("pause", updateBgmUiState);
    bgmAudio.addEventListener("timeupdate", function () {
      try {
        if (!bgmAudio.paused && bgmAudio.currentTime > 0) {
          sessionStorage.setItem(SESSION_KEY_BGM_TIME, String(bgmAudio.currentTime));
        }
      } catch (e) {}
    });

    window.addEventListener("pagehide", function () {
      try {
        if (bgmAudio && bgmAudio.currentTime > 0) {
          sessionStorage.setItem(SESSION_KEY_BGM_TIME, String(bgmAudio.currentTime));
        }
      } catch (e) {}
    });

    return bgmAudio;
  }

  function tryStartBgm() {
    if (!getBgmEnabled()) {
      updateBgmUiState();
      return;
    }
    const audio = ensureBgmAudio();
    syncBgmVolume();
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          updateBgmUiState();
        })
        .catch(() => {
          updateBgmUiState();
          bindBgmGestureUnlock();
        });
    }
  }

  function bindBgmGestureUnlock() {
    if (bgmUnlockBound) return;
    bgmUnlockBound = true;
    const unlock = function (e) {
      if (
        e &&
        e.target &&
        e.target.closest &&
        e.target.closest(".axide-header-bgm-btn, .axide-right-bgm-pill, #axideCtrlBgmSwitch, #axideCtrlBgmLaunchBtn")
      ) {
        return;
      }
      if (!getBgmEnabled()) return;
      const audio = ensureBgmAudio();
      syncBgmVolume();
      const p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          updateBgmUiState();
          ["click", "touchend", "keydown"].forEach((evt) =>
            document.removeEventListener(evt, unlock, true)
          );
          bgmUnlockBound = false;
        }).catch(() => {});
      }
    };
    ["click", "touchend", "keydown"].forEach((evt) =>
      document.addEventListener(evt, unlock, true)
    );
  }

  function toggleBgmPlayback() {
    const audio = ensureBgmAudio();
    if (!audio.paused) {
      localStorage.setItem(STORAGE_KEY_BGM_ENABLED, "false");
      try {
        audio.pause();
      } catch (e) {}
      updateBgmUiState();
    } else {
      localStorage.setItem(STORAGE_KEY_BGM_ENABLED, "true");
      syncBgmVolume();
      const p = audio.play();
      if (p && typeof p.then === "function") {
        p.then(updateBgmUiState).catch(updateBgmUiState);
      } else {
        updateBgmUiState();
      }
    }
  }

  function stopAllAudio() {
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (e) {}
      currentAudio = null;
    }
    if (synth) {
      try {
        synth.cancel();
      } catch (e) {}
    }
    isSpeaking = false;
    syncBgmVolume();
  }

  function selectBestKoreanFemaleVoice() {
    if (!synth) return null;
    const voices = synth.getVoices() || [];
    if (!voices.length) return null;

    // Exclude old robotic desktop SAPI voice (Microsoft Heami) unless nothing else exists
    const koVoices = voices.filter(
      (v) =>
        v.lang.toLowerCase().includes("ko") ||
        v.name.toLowerCase().includes("korean") ||
        v.name.includes("한국")
    );
    const nonRoboticKo = koVoices.filter((v) => !/Heami/i.test(v.name));

    const priorityPatterns = [
      /SunHi.*Natural/i,
      /SunHi/i,
      /Seraphina.*Natural/i,
      /SeoHyeon.*Natural/i,
      /Yuna/i,
      /Sora/i,
      /Google.*한국/i,
      /Google.*Korean/i
    ];

    for (const pattern of priorityPatterns) {
      const found = nonRoboticKo.find((v) => pattern.test(v.name)) || koVoices.find((v) => pattern.test(v.name));
      if (found) return found;
    }
    return nonRoboticKo[0] || koVoices[0] || null;
  }

  if (synth && synth.onvoiceschanged !== undefined) {
    synth.onvoiceschanged = function () {
      selectedVoice = selectBestKoreanFemaleVoice();
    };
  }

  function normalizeForKoreanSpeech(text) {
    return String(text || "")
      .replace(/AXIDE/gi, "액사이드")
      .replace(/Cogni-OS/gi, "코그니 오에스")
      .replace(/Cogni-Vault Pod/gi, "코그니 볼트 파드")
      .replace(/CogniBoard/gi, "코그니보드")
      .replace(/CogniCraft/gi, "코그니크래프트")
      .replace(/Part Passport/gi, "파트 패스포트")
      .replace(/Field Vault/gi, "필드 볼트")
      .replace(/Tech-Audit/gi, "테크 오딧")
      .replace(/DEQ/g, "디이큐")
      .replace(/ADAS/g, "에이다스")
      .replace(/A2A/g, "에이투에이")
      .replace(/TTFT/g, "첫 글자 응답속도")
      .replace(/VRAM/g, "브이램")
      .replace(/NVMe/gi, "엔브이엠이")
      .replace(/SHA-?256/gi, "샤 이오육")
      .replace(/Ed25519/gi, "이디 이오오일구")
      .replace(/B200/g, "비이백")
      .replace(/SFT→DPO|SFT\/DPO/g, "에스에프티 디피오")
      .replace(/DPO/g, "디피오")
      .replace(/ATP/g, "에이티피")
      .replace(/LOI/g, "구매의향서")
      .replace(/OMY-F3M/gi, "오엠와이 에프쓰리엠")
      .replace(/O\(1\)/g, "오 원 상수")
      .replace(/0\.161초/g, "영점 일육일 초")
      .replace(/1\.1억/g, "일점 일억")
      .replace(/2\.2억/g, "이점 이억")
      .replace(/8\.0억/g, "팔억")
      .replace(/96\.7%/g, "구십육점 칠 퍼센트")
      .replace(/93\.3점/g, "구십삼점 삼 점")
      .replace(/14\.8GB/gi, "십사점 팔 기가바이트")
      .replace(/48GB/gi, "사십팔 기가바이트")
      .replace(/32GB/gi, "삼십이 기가바이트")
      .replace(/0 Byte/gi, "제로 바이트")
      .replace(/L0~L5/gi, "엘제로부터 엘파이브까지")
      .replace(/[*#_`~🔒✅●]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function playHtmlAudioSrc(src, onEndCallback, onErrorFallback) {
    stopAllAudio();
    if (localStorage.getItem("axide_voice_muted") === "true") {
      setWidgetState("idle");
      if (onEndCallback) onEndCallback();
      return;
    }
    const audio = new Audio(src);
    audio.preload = "auto";
    const savedRate = parseFloat(localStorage.getItem("axide_voice_rate") || "1.0");
    if (!isNaN(savedRate) && savedRate >= 0.8 && savedRate <= 1.3) {
      audio.playbackRate = savedRate;
    }
    currentAudio = audio;
    isSpeaking = true;
    syncBgmVolume();
    setWidgetState("speaking");

    let finished = false;
    function finishCleanly() {
      if (finished) return;
      finished = true;
      if (currentAudio === audio) {
        currentAudio = null;
        isSpeaking = false;
        syncBgmVolume();
      }
      setWidgetState(isListening ? "listening" : "idle");
      if (onEndCallback) onEndCallback();
    }

    audio.onended = finishCleanly;
    audio.onerror = function () {
      if (finished) return;
      finished = true;
      if (currentAudio === audio) {
        currentAudio = null;
        isSpeaking = false;
        syncBgmVolume();
      }
      if (onErrorFallback) {
        onErrorFallback();
      } else {
        setWidgetState("idle");
        if (onEndCallback) onEndCallback();
      }
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(function () {
        if (finished) return;
        finished = true;
        if (currentAudio === audio) {
          currentAudio = null;
          isSpeaking = false;
          syncBgmVolume();
        }
        if (onErrorFallback) {
          onErrorFallback();
        } else {
          setWidgetState("idle");
          if (onEndCallback) onEndCallback();
        }
      });
    }
  }

  function speakBrowserFallback(text, onEndCallback) {
    if (!synth) {
      setWidgetState("idle");
      if (onEndCallback) onEndCallback();
      return;
    }
    const cleanText = normalizeForKoreanSpeech(text);
    if (!cleanText) {
      setWidgetState("idle");
      if (onEndCallback) onEndCallback();
      return;
    }
    if (!selectedVoice) {
      selectedVoice = selectBestKoreanFemaleVoice();
    }
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = "ko-KR";
    if (selectedVoice) {
      utterance.voice = selectedVoice;
    }
    // Composed, intellectual female news anchor pitch & pacing for browser fallback
    const savedRate = parseFloat(localStorage.getItem("axide_voice_rate") || "1.0");
    utterance.pitch = 0.94;
    utterance.rate = 0.98 * (isNaN(savedRate) ? 1.0 : savedRate);
    utterance.volume = localStorage.getItem("axide_voice_muted") === "true" ? 0 : 1.0;

    utterance.onstart = function () {
      isSpeaking = true;
      setWidgetState("speaking");
    };
    utterance.onend = function () {
      isSpeaking = false;
      setWidgetState(isListening ? "listening" : "idle");
      if (onEndCallback) onEndCallback();
    };
    utterance.onerror = function () {
      isSpeaking = false;
      setWidgetState("idle");
      if (onEndCallback) onEndCallback();
    };
    synth.speak(utterance);
  }

  async function speakDynamicGeminiTtsOrFallback(text, onEndCallback) {
    stopAllAudio();
    const cleanText = normalizeForKoreanSpeech(text);
    if (!cleanText) {
      if (onEndCallback) onEndCallback();
      return;
    }
    try {
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.audioBase64) {
          const mime = data.mimeType || "audio/wav";
          playHtmlAudioSrc(
            `data:${mime};base64,${data.audioBase64}`,
            onEndCallback,
            () => speakBrowserFallback(text, onEndCallback)
          );
          return;
        }
      }
    } catch (e) {
      // Static host or offline: fall back gracefully
    }
    speakBrowserFallback(text, onEndCallback);
  }

  function speakFemaleVoice(text, onEndCallback, clipKey) {
    stopAllAudio();
    if (clipKey) {
      const mp3Url = `assets/audio/aria/${clipKey}.mp3?v=${AUDIO_VERSION}`;
      playHtmlAudioSrc(mp3Url, onEndCallback, () => {
        speakDynamicGeminiTtsOrFallback(text, onEndCallback);
      });
      return;
    }
    speakDynamicGeminiTtsOrFallback(text, onEndCallback);
  }

  /* --------------------------------------------------------------------------
   * 2. Intent Recognition, Gemini Flash API & Local Cogni-OS Brain
   * -------------------------------------------------------------------------- */
  function matchLocalCommandAndKnowledge(rawInput) {
    const q = rawInput.trim();
    const lower = q.toLowerCase();
    const curPage = getCurrentPage();

    // A. Stop / Mute commands
    if (/멈춰|그만|조용|음소거|닫아|종료/.test(q)) {
      return {
        clipKey: "stop",
        reply: "네, 브리핑을 잠시 멈추겠습니다. 필요하실 때 언제든 다시 호출해 주십시오.",
        action: { type: "stop_speaking", target: "" }
      };
    }

    // B. Architecture Blueprint Zoom / Scroll Commands
    if (/참조\s*아키텍처|아키텍처\s*도면|아키텍처\s*크게|아키텍처\s*보여|블루프린트|l0|l4|adas|에이다스|a2a|에이투에이|공간\s*분할/.test(lower)) {
      if (/크게|확대|모달|전체\s*화면|공간\s*분할/.test(q)) {
        return {
          clipKey: "arch_zoom",
          reply: "Cogni-OS 참조 아키텍처를 전체 화면으로 확대하여 표시합니다. 원청에서 협력사 공장까지 이어지는 6단계 공급망과, 자율 진화하는 ADAS 구조를 한눈에 확인하실 수 있습니다.",
          action: { type: "open_arch_modal", target: "assets/images/doc/arch-blueprint-1-layered-os.svg?v=20261102v79" }
        };
      }
      return {
        clipKey: "arch_scroll",
        reply: "Cogni-OS 참조 아키텍처 섹션으로 안내해 드리겠습니다. NVMe에서 GPU로 직결되는 상수 메모리 추론 코어와 공급망 검증 구조를 확인해 보십시오.",
        action: {
          type: document.querySelector(".arch-blueprint-wrap") ? "scroll" : "navigate",
          target: document.querySelector(".arch-blueprint-wrap") ? ".arch-blueprint-wrap" : "index.html#services"
        }
      };
    }

    // C. Page Navigation Commands (All 13 Pages)
    if (/홈\s*2|버전\s*2|비디오\s*홈|모션\s*홈|v2/.test(lower)) {
      return {
        clipKey: "nav_home2",
        reply: "소버린 AI 시네마 모션이 적용된 홈 버전 2 페이지로 이동합니다.",
        action: { type: "navigate", target: "index-v2.html" }
      };
    }
    if (/(메인|홈으로|첫\s*페이지|홈\s*페이지|홈\s*1)/.test(lower) && !/홈페이지에서/.test(lower)) {
      return {
        clipKey: "nav_home1",
        reply: "액사이드 메인 홈 화면으로 이동합니다.",
        action: { type: "navigate", target: "index.html" }
      };
    }
    if (/회사\s*소개|액사이드\s*소개|기업\s*소개|창업\s*미션|허상훈\s*대표|대표이사\s*소개|어바웃|월드\s*모델/.test(lower)) {
      return {
        clipKey: "nav_about",
        reply: "허상훈 대표와 KAIST, 충북대학교 산업인공지능 연구진이 함께하는 액사이드 회사소개 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "about.html" }
      };
    }
    if (/창업\s*스토리|스토리\s*페이지|한글\s*퍼즐|한글\s*사랑|두\s*개의\s*두뇌|50번째\s*전화/.test(lower)) {
      return {
        clipKey: "nav_story",
        reply: "2012년 한글 입체 퍼즐 발명과 문화체육관광부 장관 표창에서 출발해, 폐쇄망 소버린 AI와 방산 부품 여권으로 이어진 허상훈 대표의 창업 스토리 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "story.html" }
      };
    }
    if (/금융\s*투자|트레이딩|자동\s*매매|(금융|투자).*(페이지|이동|보여|안내|메뉴)/.test(lower)) {
      return {
        reply: "금융투자 AI의 판단을 한 줄씩 봉인하고, 나중에 증명하는 방법을 담은 금융투자·트레이딩 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "finance.html" }
      };
    }
    if (/부품\s*여권|파트\s*패스포트|필드\s*볼트|하드웨어\s*상세|동글|솔루션\s*상세/.test(lower)) {
      return {
        clipKey: "nav_passport",
        reply: "방산 부품 여권과 Field Vault 하드웨어 상세 페이지로 이동합니다. 도면 외부 유출 없이 단 3초 만에 무결성을 입증하는 암호화 봉인 구조를 확인하실 수 있습니다.",
        action: { type: "navigate", target: "service-single.html" }
      };
    }
    if (/정밀\s*가공|(가공|방산)\s*(분야|페이지|메뉴)|설계\s*오류|모의\s*가공/.test(lower)) {
      return {
        reply: "도면을 읽어 3D로 만들고, 공구 경로를 짜고, 가상으로 먼저 깎아 비교하는 정밀가공·방산 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "machining.html" }
      };
    }
    if (/솔루션|제품\s*소개|모듈|서비스\s*페이지/.test(lower)) {
      return {
        clipKey: "nav_service",
        reply: "Cogni-OS의 4대 핵심 계층과 Field Vault 하드웨어 사양이 수록된 솔루션 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "service.html" }
      };
    }
    if (/아주산업|1호\s*계약|일호\s*계약|도면\s*복원|도면\s*296|3d\s*복원|성적표\s*상세|정밀\s*선택/.test(lower)) {
      return {
        clipKey: "nav_ajou",
        reply: "아주산업 1.1억 원 1호 정식 공급계약과, 2차원 삼각법 도면을 3차원 솔리드 모델로 복원한 실증 상세 페이지로 이동합니다.",
        action: { type: "navigate", target: "work-single.html" }
      };
    }
    if (/실증\s*사례|실증사례|도입\s*사례|레퍼런스|로드맵|5단계|오단계|로보티즈/.test(lower)) {
      return {
        clipKey: "nav_work",
        reply: "아주산업 1호 정식 공급계약부터 부품 여권 파일럿, 금융권 감사 실증, 그리고 5단계 피지컬 AI 로드맵이 수록된 실증사례 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "work.html" }
      };
    }
    if (/2열|2단|이열/.test(lower) && /백서|블로그|아카이브/.test(lower)) {
      return {
        clipKey: "nav_blog2",
        reply: "글로벌 방산 및 사이버보안 규제 해설 2열 아카이브 페이지로 이동합니다.",
        action: { type: "navigate", target: "blog-two-columns.html" }
      };
    }
    if (/3열|3단|삼열/.test(lower) && /백서|블로그|아카이브/.test(lower)) {
      return {
        clipKey: "nav_blog3",
        reply: "Part Passport JSON 스키마 및 아키텍처 3열 아카이브 페이지로 이동합니다.",
        action: { type: "navigate", target: "blog-three-columns.html" }
      };
    }
    if (/백서\s*상세|백서\s*전문|암호화\s*백서|암호학\s*백서|방산법\s*해설/.test(lower)) {
      return {
        clipKey: "nav_blog_single",
        reply: "DEQ 상수 메모리 추론과 암호화 해시 체인 감사 봉인을 다룬 기술 백서 상세 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "blog-single.html" }
      };
    }
    if (/백서|블로그|인사이트|규제\s*브리핑/.test(lower)) {
      return {
        clipKey: "nav_blog",
        reply: "2026년 방위산업기술 보호법 대응 전략과 기술 백서 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "blog-standard.html" }
      };
    }
    if (/바이오|무질서\s*단백질|idp|idt|네이처|nature|에일리|알렉스|브론스타인|간암|간섬유화|사이언티스트|co-scientist|세포\s*시뮬레이션|신물질|equiphase/.test(lower)) {
      return {
        clipKey: "nav_bio",
        reply: "네이처 바이오테크놀로지 등재 연구진 및 국가과학자 김** 특훈교수 연구진과 교신 중인 무질서 단백질 다중 평형 연구와, 폐쇄망 신물질 AI 연구 테마관으로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "bio-research.html" }
      };
    }
    if (/문의\s*페이지|도입\s*문의|상담\s*페이지|오시는\s*길|지도\s*보여/.test(lower)) {
      return {
        clipKey: "nav_contact",
        reply: "1시간 현장 설치 데모와 파일럿 실증을 신청하실 수 있는 도입문의 페이지로 안내해 드리겠습니다.",
        action: { type: "navigate", target: "contact.html" }
      };
    }

    // D. In-Page UI Controls (Pricing Switch, FAQ Accordions, Sliders, Scroll, Theme, Form)
    if (/연간\s*갱신|원청\s*구독|1년차\s*도입|초기\s*도입|요금\s*스위치|요금제\s*비교\s*스위치|요금\s*전환|요금\s*바꿔/.test(lower)) {
      return {
        clipKey: "pricing_toggle",
        reply: "요금제 비교 스위치를 전환하였습니다. 1년차 초기 도입 비용과 연간 갱신 요금을 비교해 보실 수 있습니다.",
        action: { type: "toggle_pricing", target: "#pricing" }
      };
    }
    if (/요금|가격|비용|얼마|구독료|플랜/.test(lower)) {
      return {
        clipKey: "pricing_info",
        reply: "표준 Field Vault 패키지는 1년차 9,000만 원, 2·3년차 연 6,600만 원으로 구성되어 있으며, 원청 검증 노드는 연 3,600만 원입니다. 요금제 섹션으로 안내해 드리겠습니다.",
        action: {
          type: document.querySelector("#pricing") ? "scroll" : "navigate",
          target: document.querySelector("#pricing") ? "#pricing" : "index.html#pricing"
        }
      };
    }
    if (/faq|질문|자주\s*묻는/.test(lower)) {
      const numMatch = q.match(/([1-4]|일|이|삼|사)\s*번/);
      let idx = 1;
      if (numMatch) {
        const map = { "1": 1, "2": 2, "3": 3, "4": 4, "일": 1, "이": 2, "삼": 3, "사": 4 };
        idx = map[numMatch[1]] || 1;
      }
      return {
        clipKey: `faq_${idx}`,
        reply: `자주 묻는 질문 ${idx}번 항목의 상세 답변을 표시합니다.`,
        action: {
          type: document.querySelector(".section-faqs") ? "open_faq" : "navigate",
          target: document.querySelector(".section-faqs") ? String(idx) : "index.html"
        }
      };
    }
    if (/로고|ci\s*철학|아이덴티티|마름모|육각형|세\s*층|세\s*축/.test(lower)) {
      return {
        clipKey: "about_intro",
        reply: "공간을 한 장씩 쌓으면 시간이 됩니다. 대지 그린(과거 현실), 흐름 시안(현재 학습), 비전 바이올렛(미래 예측) 세 평면이 쌓여 월드모델이 되는 AXIDE CI 로고 철학 섹션으로 안내해 드리겠습니다.",
        action: {
          type: document.querySelector("#axide-ci-philosophy") ? "scroll" : "navigate",
          target: document.querySelector("#axide-ci-philosophy") ? "#axide-ci-philosophy" : "ci-philosophy.html"
        }
      };
    }
    if (/g-?code|지코드|가공\s*스튜디오|스튜디오\s*체험|도면\s*체험/.test(lower)) {
      return {
        clipKey: "service_intro",
        reply: "프롬프트 입력과 도면 투입만으로 3D 형상 복원, 치수 대조 검사, 가상 절삭 검증 및 G-code 생성까지 체험할 수 있는 Cogni-OS 가공 스튜디오 공개 데모 화면으로 이동합니다.",
        action: {
          type: "navigate",
          target: "cogni-studio-demo.html?run=1"
        }
      };
    }
    if (/월드\s*모델|월드모델|world\s*model|simsreality|심즈리얼리티/.test(lower)) {
      return {
        clipKey: "team",
        reply: "허상훈 대표가 단독으로 직접 설계·개발한 공간(X·Y)·시간(T) 동시 추론 O(1) 월드모델 플랫폼(World Model AI)으로 연결해 드리겠습니다.",
        action: {
          type: "external",
          target: "https://simsreality.app"
        }
      };
    }
    if (/팀|임원|리더십|안수진|su\s*jin\s*an|뇌기반|황영배|바이오 전문가|신물질 전문가/.test(lower)) {
      return {
        clipKey: "team",
        reply: "허상훈 대표와 KAIST 뇌기반AI 안수진 박사(CTO, Dr. Su Jin An), 충북대학교 지능로봇공학과 황영배 교수, 그리고 바이오 AI 및 차세대 신물질 전문가로 구성된 리더십 섹션으로 안내해 드리겠습니다.",
        action: {
          type: document.querySelector(".section-team") ? "scroll" : "navigate",
          target: document.querySelector(".section-team") ? ".section-team" : "about.html"
        }
      };
    }
    if (/특허|수상|연혁|pct/.test(lower)) {
      return {
        clipKey: "awards",
        reply: "대한민국 등록특허와 PCT 국제출원, 그리고 1호 정식 공급계약 이력이 수록된 섹션으로 이동합니다.",
        action: {
          type: document.querySelector(".section-awards") ? "scroll" : "navigate",
          target: document.querySelector(".section-awards") ? ".section-awards" : "index.html"
        }
      };
    }
    if (/후기|추천사|고객\s*목소리|조난식/.test(lower)) {
      return {
        clipKey: "testimonials",
        reply: "아주산업 조난식 대표와 방산 품질보증 수석의 현장 도입 검증 후기 섹션으로 안내해 드리겠습니다.",
        action: {
          type: document.querySelector(".section-testimonials") ? "scroll" : "navigate",
          target: document.querySelector(".section-testimonials") ? ".section-testimonials" : "index.html"
        }
      };
    }
    if (/통계|실측\s*숫자|성능|벤치마크|0\.161|96\.7/.test(lower)) {
      return {
        clipKey: "stats",
        reply: "물리적 폐쇄망 환경에서 직접 측정한 0.161초 첫 토큰 응답속도와, 96.7% 선호 정확도 실측 지표를 안내해 드리겠습니다.",
        action: {
          type: document.querySelector(".section-benefits") ? "scroll" : "navigate",
          target: document.querySelector(".section-benefits") ? ".section-benefits" : "index.html"
        }
      };
    }
    if (/다음\s*슬라이드|오른쪽\s*슬라이드|넘겨/.test(lower)) {
      return {
        clipKey: "slide_next",
        reply: "다음 슬라이드로 이동합니다.",
        action: { type: "slide_next", target: "" }
      };
    }
    if (/이전\s*슬라이드|왼쪽\s*슬라이드/.test(lower)) {
      return {
        clipKey: "slide_prev",
        reply: "이전 슬라이드로 이동합니다.",
        action: { type: "slide_prev", target: "" }
      };
    }
    if (/맨\s*위|최상단|탑으로|위로\s*올려/.test(lower)) {
      return {
        clipKey: "scroll_top",
        reply: "화면 최상단으로 이동합니다.",
        action: { type: "scroll", target: "top" }
      };
    }
    if (/맨\s*아래|최하단|푸터/.test(lower)) {
      return {
        clipKey: "scroll_bottom",
        reply: "화면 최하단 푸터 영역으로 이동합니다.",
        action: { type: "scroll", target: "footer" }
      };
    }
    if (/아래로|내려|스크롤/.test(lower)) {
      return {
        clipKey: "scroll_down",
        reply: "화면을 아래로 스크롤합니다.",
        action: { type: "scroll", target: "down" }
      };
    }
    if (/테마|색상|컬러/.test(lower)) {
      let colorIdx = 1;
      if (/블루|파랑|청색/.test(lower)) colorIdx = 7;
      else if (/그린|초록|녹색/.test(lower)) colorIdx = 4;
      else if (/퍼플|보라/.test(lower)) colorIdx = 8;
      else if (/옐로|노랑|골드/.test(lower)) colorIdx = 2;
      else if (/오렌지|주황/.test(lower)) colorIdx = 3;
      else if (/레드|빨강|기본/.test(lower)) colorIdx = 1;
      return {
        clipKey: "theme",
        reply: "홈페이지 포인트 테마 색상을 전환하였습니다.",
        action: { type: "change_theme", target: String(colorIdx) }
      };
    }
    if (/데모\s*신청|양식\s*작성|폼\s*작성|상담\s*신청|신청서/.test(lower)) {
      return {
        clipKey: "demo_form",
        reply: "1시간 현장 설치 데모 신청 양식으로 이동하여, 즉시 접수하실 수 있도록 기본 신청 항목을 미리 입력해 두었습니다.",
        action: {
          type: document.querySelector(".form-contact") ? "fill_contact" : "navigate",
          target: document.querySelector(".form-contact") ? ".form-contact" : "contact.html"
        }
      };
    }

    // E. Conversational Q&A about AXIDE / Cogni-OS / Defense Law / Pod / Mars / Greeting
    if (/안녕|반가워|누구|소개해|뭐하는|아리아/.test(lower)) {
      return {
        clipKey: "qa_intro",
        reply: "안녕하십니까. 저는 액사이드의 수석 AI 아나운서 아리아입니다. 폐쇄망 AI 운영체제 Cogni-OS와 방산 부품 여권 브리핑부터 페이지 이동까지 정확하게 안내해 드리겠습니다.",
        action: { type: "none", target: "" }
      };
    }
    if (/방위산업|방산법|12월\s*10일|법률|유출|보호법/.test(lower)) {
      return {
        clipKey: "qa_law",
        reply: "2026년 12월 10일 시행되는 개정 방위산업기술 보호법은 도면 유출 시 엄중한 처벌과 공급망 검증을 규정하고 있습니다. 액사이드는 원본 도면을 공장 밖으로 단 1바이트도 반출하지 않고 암호화 부품 여권만 전달하여 법적 리스크를 원천 해결합니다.",
        action: { type: "none", target: "" }
      };
    }
    if (/래퍼|wrapper|오픈소스|차별점|경쟁력|deq|상수\s*메모리/.test(lower)) {
      return {
        clipKey: "qa_wrapper",
        reply: "액사이드는 단순한 오픈소스 래퍼가 아닙니다. 등록특허 기반의 DEQ 상수 메모리 추론 코어와 3차원 도면 파서, 그리고 환각 대신 판단 보류를 선언하는 6계층 소버린 AI 운영체제입니다.",
        action: { type: "none", target: "" }
      };
    }
    if (/파드|pod|컨테이너|국산\s*반도체|퓨리오사|리벨리온/.test(lower)) {
      return {
        clipKey: "qa_pod",
        reply: "Cogni-Vault Pod는 국산 AI 반도체 서버와 이중 보안 게이트, 로봇팔 측정 모듈을 단일 컨테이너에 통합한 자율 제조 패키지입니다. 현장 반입 즉시 별도의 클라우드 연결 없이 독립 가동됩니다.",
        action: { type: "none", target: "" }
      };
    }
    if (/화성|우주|달\s*기지|극지|해상|비전|미래/.test(lower)) {
      return {
        clipKey: "qa_mars",
        reply: "통신과 인터넷이 완전히 단절된 극지와 해상, 나아가 달과 화성 기지에서도 외부 지원 없이 스스로 도면을 해독하고 부품을 가공하여 무결성을 증명하는 것이 액사이드의 장기 비전입니다.",
        action: { type: "none", target: "" }
      };
    }
    if (/연락처|전화번호|이메일|주소|위치|어디/.test(lower)) {
      return {
        clipKey: "qa_contact",
        reply: "액사이드 본사 거점은 대전 방산혁신클러스터에 위치하고 있습니다. 공식 이메일 또는 도입문의 페이지를 통해 신청해 주시면 신속하게 기술 브리핑과 현장 데모를 지원해 드리겠습니다.",
        action: { type: "none", target: "" }
      };
    }

    return null;
  }

  async function processUserCommand(userText) {
    if (!userText || !userText.trim()) return;
    appendMessage("user", userText);

    // 1. Check fast deterministic local command & knowledge matcher first
    const localMatch = matchLocalCommandAndKnowledge(userText);
    if (localMatch) {
      appendMessage("ai", localMatch.reply);
      executeSiteAction(localMatch.action, localMatch.reply, localMatch.clipKey);
      return;
    }

    // 2. Try Cloudflare Pages Function (/api/gemini) powered by env.Gemini
    setWidgetState("thinking");
    try {
      const resp = await fetch("/api/gemini", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          currentPage: getCurrentPage()
        })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.reply && !data.fallback) {
          appendMessage("ai", data.reply);
          executeSiteAction(data.action || { type: "none", target: "" }, data.reply, null);
          return;
        }
      }
    } catch (e) {
      // Fallback to local studio-grade human female response when static hosting is used
    }

    // 3. Intelligent Contextual Fallback Response (with Studio-Grade Female Announcer Audio)
    const fallbackReply =
      "말씀하신 주제는 액사이드의 Cogni-OS 및 방산 부품 여권 아키텍처와 밀접하게 연결되어 있습니다. 상단 메뉴 버튼을 선택하시거나 아키텍처, 부품 여권, 바이오 연구, 요금제 등 원하시는 키워드를 말씀해 주시면 즉시 브리핑해 드리겠습니다.";
    appendMessage("ai", fallbackReply);
    speakFemaleVoice(fallbackReply, null, "fallback");
  }

  /* --------------------------------------------------------------------------
   * 3. Action Executor (Navigation, Scroll, Toggles, Accordions, Modals, Forms)
   * -------------------------------------------------------------------------- */
  function highlightElement(el) {
    if (!el) return;
    const origTransition = el.style.transition;
    const origBoxShadow = el.style.boxShadow;
    el.style.transition = "box-shadow 0.4s ease";
    el.style.boxShadow = "0 0 0 3px #38bdf8, 0 18px 48px rgba(56, 189, 248, 0.35)";
    setTimeout(() => {
      el.style.boxShadow = origBoxShadow;
      setTimeout(() => {
        el.style.transition = origTransition;
      }, 400);
    }, 2600);
  }

  function executeSiteAction(action, replyText, clipKey) {
    if (!action || !action.type || action.type === "none") {
      speakFemaleVoice(replyText, null, clipKey);
      return;
    }

    const type = action.type;
    const target = action.target || "";

    if (type === "stop_speaking") {
      stopAllAudio();
      stopListening();
      setWidgetState("idle");
      return;
    }

    if (type === "navigate") {
      const parts = target.split("#");
      const targetFile = parts[0] || "index.html";
      const targetHash = parts[1] ? "#" + parts[1] : "";
      const curPage = getCurrentPage();

      if (targetFile === curPage) {
        if (targetHash) {
          const el = document.querySelector(targetHash);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "start" });
            highlightElement(el);
          }
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        speakFemaleVoice(replyText, null, clipKey);
        return;
      }

      // Save reply & studio-grade clipKey to speak seamlessly right after page transition
      sessionStorage.setItem(STORAGE_KEY_PENDING, replyText);
      if (clipKey) {
        sessionStorage.setItem(STORAGE_KEY_PENDING_CLIP, clipKey);
      } else {
        sessionStorage.removeItem(STORAGE_KEY_PENDING_CLIP);
      }
      sessionStorage.setItem(STORAGE_KEY_OPEN, "true");
      setTimeout(() => {
        window.location.href = targetFile + targetHash;
      }, 220);
      return;
    }

    if (type === "external") {
      speakFemaleVoice(replyText, null, clipKey);
      window.open(target, "_blank", "noopener,noreferrer");
      return;
    }

    if (type === "scroll") {
      speakFemaleVoice(replyText, null, clipKey);
      if (target === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (target === "down") {
        window.scrollBy({ top: 680, behavior: "smooth" });
      } else {
        const el = document.querySelector(target);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          highlightElement(el);
        }
      }
      return;
    }

    if (type === "toggle_pricing") {
      speakFemaleVoice(replyText, null, clipKey);
      const pricingSec = document.querySelector("#pricing");
      if (pricingSec) {
        pricingSec.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      const sw = document.querySelector("#pricingSwitch");
      if (sw) {
        sw.checked = !sw.checked;
        sw.dispatchEvent(new Event("change", { bubbles: true }));
        if (window.jQuery) {
          window.jQuery(sw).trigger("change");
        }
      }
      return;
    }

    if (type === "open_faq") {
      speakFemaleVoice(replyText, null, clipKey);
      const idx = parseInt(target, 10) || 1;
      const faqCollapse =
        document.querySelector(`#collapse${idx}`) ||
        document.querySelector(`#faq-${idx}`);
      if (faqCollapse) {
        faqCollapse.scrollIntoView({ behavior: "smooth", block: "center" });
        const btn = document.querySelector(
          `[data-bs-target="#${faqCollapse.id}"]`
        );
        if (btn && btn.classList.contains("collapsed")) {
          btn.click();
        }
        highlightElement(faqCollapse.closest(".accordion-asked-item, .accordion-faq_item") || faqCollapse);
      }
      return;
    }

    if (type === "slide_next" || type === "slide_prev") {
      speakFemaleVoice(replyText, null, clipKey);
      const selector =
        type === "slide_next"
          ? ".nav-next-swiper, .progressbar-next, .testimonials-next"
          : ".nav-prev-swiper, .progressbar-prev, .testimonials-prev";
      const btns = document.querySelectorAll(selector);
      btns.forEach((b) => b.click());
      return;
    }

    if (type === "open_arch_modal") {
      speakFemaleVoice(replyText, null, clipKey);
      openArchModal(target || "assets/images/doc/cogni-os-reference-architecture.jpg");
      return;
    }

    if (type === "change_theme") {
      speakFemaleVoice(replyText, null, clipKey);
      const idx = target || "1";
      document.body.setAttribute("data-color-primary", "color-primary-" + idx);
      localStorage.setItem("selectedColorIndex", idx);
      return;
    }

    if (type === "fill_contact") {
      speakFemaleVoice(replyText, null, clipKey);
      const form = document.querySelector(".form-contact");
      if (form) {
        form.scrollIntoView({ behavior: "smooth", block: "center" });
        highlightElement(form);
        const inputs = form.querySelectorAll("input[type='text'], input[type='email']");
        const textarea = form.querySelector("textarea");
        if (inputs[0] && !inputs[0].value) {
          inputs[0].value = "한국방산정밀(주) / 품질보증팀";
        }
        if (inputs[1] && !inputs[1].value) {
          inputs[1].focus();
        }
        if (textarea && !textarea.value) {
          textarea.value =
            "[음성 비서 자동 작성] Field Vault 1시간 현장 설치 데모 및 방산 부품 여권(Part Passport v1) 파일럿 실증을 요청합니다.";
        }
      }
      return;
    }

    speakFemaleVoice(replyText, null, clipKey);
  }

  /* --------------------------------------------------------------------------
   * 4. Web Speech Recognition (Speech-to-Text) Engine
   * -------------------------------------------------------------------------- */
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let recognition = null;
  let isListening = false;

  if (SpeechRecognition) {
    recognition = new SpeechRecognition();
    recognition.lang = "ko-KR";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.continuous = false;

    recognition.onstart = function () {
      isListening = true;
      setWidgetState("listening");
      updateStatusText("듣고 있는 중 · 편하게 말씀해 주세요");
    };

    recognition.onresult = function (event) {
      let interimTranscript = "";
      let finalTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }
      const inputEl = document.getElementById("axideVoiceInput");
      if (inputEl && interimTranscript) {
        inputEl.value = interimTranscript;
      }
      if (finalTranscript) {
        if (inputEl) inputEl.value = "";
        stopListening();
        processUserCommand(finalTranscript);
      }
    };

    recognition.onerror = function (event) {
      isListening = false;
      setWidgetState("idle");
      if (event.error === "not-allowed") {
        updateStatusText("마이크 권한 필요 · 아래 입력창에 말씀해 주세요");
      } else {
        updateStatusText("대기 중 · 구체를 누르거나 말씀해 주세요");
      }
    };

    recognition.onend = function () {
      isListening = false;
      if (!isSpeaking) {
        setWidgetState("idle");
      }
    };
  }

  function startListening(anchorMode) {
    if (!recognition) {
      openVoicePanel(anchorMode);
      updateStatusText("음성 입력 미지원 · 아래 입력창을 이용해 주세요");
      const inputEl = document.getElementById("axideVoiceInput");
      if (inputEl) {
        try {
          inputEl.focus({ preventScroll: true });
        } catch (e) {}
      }
      return;
    }
    if (isSpeaking) {
      stopAllAudio();
    }
    openVoicePanel(anchorMode);
    try {
      recognition.start();
    } catch (e) {
      // Already started
    }
  }

  function stopListening() {
    if (recognition && isListening) {
      try {
        recognition.stop();
      } catch (e) {}
    }
    isListening = false;
  }

  function toggleListening(anchorMode) {
    openVoicePanel(anchorMode);
    if (isListening) {
      stopListening();
      setWidgetState("idle");
      updateStatusText("대기 중 · 구체를 누르거나 말씀해 주세요");
    } else {
      startListening(anchorMode);
    }
  }

  /* --------------------------------------------------------------------------
   * 5. Build Luxury SIMS-Style Spatial/Sovereign AI Voice HUD & Orb
   * -------------------------------------------------------------------------- */
  function injectCriticalStyles() {
    if (document.getElementById("axide-voice-critical-css")) return;
    const style = document.createElement("style");
    style.id = "axide-voice-critical-css";
    style.textContent = `
      html, body {
        filter: none !important;
        transform: none !important;
        perspective: none !important;
      }
      body.axide-mode-eyecare #wrapper {
        filter: sepia(0.14) saturate(0.92) brightness(0.97);
      }
      body.axide-mode-contrast #wrapper {
        filter: contrast(1.12) brightness(1.04);
      }
      header.tf-header {
        z-index: 1050 !important;
      }
      .axide-header-mic-btn {
        position: relative;
        z-index: 1060;
        cursor: pointer !important;
        pointer-events: auto !important;
      }
      .axide-header-mic-btn svg {
        pointer-events: none;
      }
      .axide-header-bgm-btn {
        position: relative;
        z-index: 1060;
        width: 42px;
        height: 42px;
        border-radius: 50%;
        border: 1px solid rgba(56, 189, 248, 0.42);
        background: linear-gradient(135deg, #0b1120 0%, #111827 100%);
        color: #94a3b8;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer !important;
        pointer-events: auto !important;
        transition: all 0.25s ease;
        box-shadow: 0 6px 18px rgba(2, 6, 23, 0.35);
      }
      .axide-right-bgm-pill {
        position: fixed !important;
        right: 24px !important;
        bottom: 88px !important;
        z-index: 2147483001 !important;
        height: 44px;
        padding: 0 16px;
        border-radius: 999px;
        border: 1.5px solid rgba(56, 189, 248, 0.48);
        background: rgba(9, 13, 22, 0.96);
        color: #e2e8f0;
        display: inline-flex;
        align-items: center;
        gap: 9px;
        font-size: 13px;
        font-weight: 800;
        letter-spacing: -0.01em;
        cursor: pointer !important;
        pointer-events: auto !important;
        transition: transform 0.25s ease, border-color 0.25s ease;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.58), 0 0 18px rgba(56, 189, 248, 0.2);
        contain: layout style;
      }
      .axide-header-bgm-btn:hover,
      .axide-right-bgm-pill:hover {
        border-color: #fbbf24 !important;
        color: #fbbf24 !important;
        transform: translateY(-2px);
      }
      .axide-header-bgm-btn.is-playing,
      .axide-right-bgm-pill.is-playing {
        border-color: rgba(251, 191, 36, 0.85) !important;
        color: #fbbf24 !important;
        box-shadow: 0 0 22px rgba(251, 191, 36, 0.38), 0 10px 26px rgba(2, 6, 23, 0.55) !important;
      }
      .axide-bgm-eq {
        display: none;
        align-items: flex-end;
        gap: 2.5px;
        height: 14px;
        pointer-events: none;
      }
      .axide-header-bgm-btn.is-playing .axide-bgm-eq,
      .axide-right-bgm-pill.is-playing .axide-bgm-eq {
        display: inline-flex;
      }
      .axide-header-bgm-btn.is-playing .axide-bgm-note,
      .axide-right-bgm-pill.is-playing .axide-bgm-note {
        display: none;
      }
      @media (max-width: 767px) {
        .axide-right-bgm-pill {
          right: 16px !important;
          bottom: 78px !important;
          height: 40px;
          padding: 0 13px;
          font-size: 12px;
        }
      }
      @media (min-width: 992px) {
        header.tf-header .header-inner {
          max-width: 1120px !important;
          padding: 10px 18px 10px 28px !important;
          gap: 16px !important;
        }
        header.tf-header .nav-menu-main {
          gap: 22px !important;
        }
      }
      .axide-header-lang-pill {
        position: relative;
        z-index: 1060;
        display: inline-flex;
        align-items: center;
        height: 40px;
        padding: 3px;
        border-radius: 999px;
        border: 1px solid rgba(56, 189, 248, 0.45);
        background: linear-gradient(135deg, #0b1120 0%, #111827 100%);
        box-shadow: 0 6px 18px rgba(2, 6, 23, 0.32);
        pointer-events: auto !important;
        flex-shrink: 0;
      }
      .axide-lang-seg-btn {
        border: none;
        outline: none;
        background: transparent;
        color: #94a3b8;
        font-size: 12px;
        font-weight: 800;
        letter-spacing: -0.01em;
        padding: 0 11px;
        height: 32px;
        border-radius: 999px;
        cursor: pointer !important;
        transition: all 0.22s ease;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        white-space: nowrap;
      }
      .axide-lang-seg-btn:hover {
        color: #f8fafc;
      }
      .axide-lang-seg-btn.active {
        background: linear-gradient(135deg, #0284c7 0%, #38bdf8 100%);
        color: #04101f !important;
        box-shadow: 0 2px 10px rgba(56, 189, 248, 0.45);
      }
      .axide-right-lang-pill {
        position: fixed !important;
        right: 24px !important;
        bottom: 140px !important;
        z-index: 2147483001 !important;
        height: 40px;
        padding: 3px 5px 3px 11px;
        border-radius: 999px;
        border: 1.5px solid rgba(56, 189, 248, 0.48);
        background: rgba(9, 13, 22, 0.96);
        color: #e2e8f0;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        pointer-events: auto !important;
        box-shadow: 0 12px 30px rgba(0, 0, 0, 0.58), 0 0 18px rgba(56, 189, 248, 0.2);
      }
      .axide-right-lang-pill .axide-lang-globe {
        color: #38bdf8;
        display: inline-flex;
        align-items: center;
        margin-right: 2px;
      }
      @media (max-width: 767px) {
        .axide-right-lang-pill {
          right: 16px !important;
          bottom: 126px !important;
          height: 36px;
          padding: 2px 4px 2px 9px;
        }
        .axide-header-lang-pill {
          height: 36px;
          padding: 2px;
        }
        .axide-lang-seg-btn {
          height: 28px;
          padding: 0 8px;
          font-size: 11px;
        }
      }
      .axide-bgm-eq i {
        display: block;
        width: 2.5px;
        border-radius: 2px;
        background: #fbbf24;
        transform-origin: bottom center;
        animation: axideBgmBar 0.85s ease-in-out infinite alternate;
        animation-play-state: paused;
      }
      .axide-header-bgm-btn.is-playing:hover .axide-bgm-eq i,
      .axide-right-bgm-pill.is-playing:hover .axide-bgm-eq i {
        animation-play-state: running;
      }
      .axide-bgm-eq i:nth-child(1) { height: 6px; animation-delay: 0s; }
      .axide-bgm-eq i:nth-child(2) { height: 13px; animation-delay: 0.2s; }
      .axide-bgm-eq i:nth-child(3) { height: 9px; animation-delay: 0.4s; }
      .axide-bgm-eq i:nth-child(4) { height: 12px; animation-delay: 0.1s; }
      @keyframes axideBgmBar {
        0% { transform: scaleY(0.35); opacity: 0.7; }
        100% { transform: scaleY(1); opacity: 1; }
      }
      #axideVoiceWidget {
        position: fixed !important;
        right: 26px !important;
        bottom: 28px !important;
        z-index: 2147483000 !important;
        display: flex !important;
        flex-direction: column;
        align-items: flex-end;
        gap: 14px;
        pointer-events: none;
      }
      #axideVoiceWidget > * {
        pointer-events: auto;
      }
      #axideVoicePanel {
        width: 364px;
        max-width: calc(100vw - 32px);
        max-height: calc(100vh - 112px);
        padding: 18px 18px 14px;
        border-radius: 26px;
        background: linear-gradient(180deg, #090b13 0%, #070910 100%);
        border: 1.5px solid rgba(56, 189, 248, 0.44);
        box-shadow:
          0 30px 80px rgba(0, 0, 0, 0.9),
          0 0 42px rgba(56, 189, 248, 0.2),
          0 0 56px rgba(139, 92, 246, 0.18),
          inset 0 1px 0 rgba(255, 255, 255, 0.1);
        color: #f8fafc;
        overflow-x: hidden;
        overflow-y: auto;
        display: none;
        flex-direction: column;
      }
      #axideVoicePanel.open {
        display: flex !important;
        opacity: 1 !important;
        visibility: visible !important;
        pointer-events: auto !important;
      }
      #axideVoicePanel.open[data-anchor="top"] {
        position: fixed !important;
        top: 74px !important;
        right: 26px !important;
        bottom: auto !important;
        z-index: 2147483002 !important;
        transform-origin: top right !important;
      }
      #axideVoicePanel.panel-flash {
        border-color: #38bdf8 !important;
        box-shadow:
          0 30px 80px rgba(0, 0, 0, 0.92),
          0 0 0 2px rgba(56, 189, 248, 0.58),
          0 0 48px rgba(56, 189, 248, 0.45),
          0 0 64px rgba(168, 85, 247, 0.35) !important;
      }
      header.tf-header {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        padding-top: 0 !important;
        margin-top: 0 !important;
        margin-bottom: 0 !important;
        z-index: 1050 !important;
        pointer-events: none !important;
        transition: opacity 0.25s ease, transform 0.25s ease, visibility 0.25s ease !important;
      }
      body:has(.story-chapter-bar) header.tf-header,
      body.has-chapter-bar header.tf-header {
        position: absolute !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
      }
      body.chapter-bar-active header.tf-header {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        transform: translateY(-110%) !important;
      }
      body.chapter-bar-active header.tf-header .header-inner {
        pointer-events: none !important;
      }
      header.tf-header .header-inner {
        pointer-events: auto !important;
        margin-top: 0 !important;
        border-radius: 0 0 28px 28px !important;
        border-top: none !important;
        background: rgba(255, 255, 255, 0.9) !important;
        backdrop-filter: blur(10px) !important;
        -webkit-backdrop-filter: blur(10px) !important;
        border-left: 1px solid rgba(255, 255, 255, 0.85) !important;
        border-right: 1px solid rgba(255, 255, 255, 0.85) !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.85) !important;
        box-shadow: 0 12px 36px rgba(15, 23, 42, 0.12), 0 2px 8px rgba(15, 23, 42, 0.06) !important;
        contain: layout style;
      }
      body.axide-display-contrast header.tf-header .header-inner {
        background: rgba(9, 13, 22, 0.84) !important;
        border-color: rgba(56, 189, 248, 0.35) !important;
      }
      .axide-voice-orb,
      #axideFloatingOrb {
        display: none !important;
      }
      .ux-voice-bar {
        cursor: pointer;
      }
      #goTop {
        position: fixed !important;
        left: auto !important;
        right: 26px !important;
        bottom: 28px !important;
        transform: translate(0, 14px) !important;
        width: 48px !important;
        height: 48px !important;
        background: rgba(9, 13, 22, 0.92) !important;
        border: 1px solid rgba(56, 189, 248, 0.42) !important;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55), 0 0 18px rgba(56, 189, 248, 0.22) !important;
        z-index: 2147483001 !important;
      }
      #goTop.show {
        transform: translate(0, 0) !important;
      }
      #goTop:hover {
        transform: translate(0, -3px) !important;
        border-color: #38bdf8 !important;
      }
      @media (max-width: 991px) {
        header.tf-header {
          top: 0 !important;
        }
      }
      @media (max-width: 767px) {
        #axideVoiceWidget {
          right: 16px !important;
          bottom: 20px !important;
        }
        #goTop {
          right: 16px !important;
          bottom: 20px !important;
        }
        #axideVoicePanel.open[data-anchor="top"] {
          top: 66px !important;
          right: 16px !important;
        }
      }
      /* Beethoven Emperor 2nd Mov. 4-Page Score Gallery & Download Styles */
      .axide-score-box {
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
      }
      .axide-score-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 9px;
      }
      .axide-score-title {
        font-size: 11.5px;
        font-weight: 700;
        color: #f8fafc;
        display: flex;
        align-items: center;
        gap: 5px;
      }
      .axide-score-zip-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        font-size: 10.5px;
        font-weight: 700;
        color: #fbbf24 !important;
        background: rgba(251, 191, 36, 0.12);
        border: 1px solid rgba(251, 191, 36, 0.38);
        border-radius: 6px;
        padding: 3px 8px;
        text-decoration: none !important;
        transition: all 0.18s ease;
        cursor: pointer;
      }
      .axide-score-zip-btn:hover {
        background: rgba(251, 191, 36, 0.24);
        border-color: #fbbf24;
        color: #fff !important;
      }
      .axide-score-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 7px;
      }
      .axide-score-card {
        background: rgba(15, 23, 42, 0.78);
        border: 1px solid rgba(148, 163, 184, 0.22);
        border-radius: 8px;
        padding: 5px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        transition: border-color 0.18s ease, transform 0.18s ease;
      }
      .axide-score-card:hover {
        border-color: rgba(251, 191, 36, 0.65);
        transform: translateY(-1px);
      }
      .axide-score-thumb-btn {
        position: relative;
        width: 100%;
        aspect-ratio: 3 / 4;
        border-radius: 5px;
        overflow: hidden;
        border: none;
        padding: 0;
        background: #fff;
        cursor: zoom-in;
        display: block;
      }
      .axide-score-thumb-btn img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: top center;
        display: block;
      }
      .axide-score-badge {
        position: absolute;
        left: 4px;
        top: 4px;
        background: rgba(15, 23, 42, 0.86);
        color: #fbbf24;
        font-size: 9.5px;
        font-weight: 800;
        padding: 1px 5px;
        border-radius: 4px;
        border: 1px solid rgba(251, 191, 36, 0.4);
      }
      .axide-score-dl-link {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 3px;
        font-size: 10px;
        font-weight: 700;
        color: #e2e8f0 !important;
        background: rgba(30, 41, 59, 0.9);
        border: 1px solid rgba(148, 163, 184, 0.25);
        border-radius: 5px;
        padding: 4px 2px;
        text-decoration: none !important;
        transition: all 0.18s ease;
      }
      .axide-score-dl-link:hover {
        background: rgba(251, 191, 36, 0.22);
        border-color: rgba(251, 191, 36, 0.65);
        color: #fde68a !important;
      }
      .axide-score-all-btn {
        margin-top: 8px;
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 700;
        color: #fef3c7 !important;
        background: linear-gradient(135deg, rgba(217, 119, 6, 0.26), rgba(15, 23, 42, 0.9));
        border: 1px solid rgba(251, 191, 36, 0.45);
        border-radius: 8px;
        padding: 7px 10px;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .axide-score-all-btn:hover {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.38), rgba(30, 41, 59, 0.95));
        border-color: #fbbf24;
      }
      /* Full-screen Score Lightbox Modal */
      .axide-score-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(2, 6, 23, 0.88);
        display: none;
        align-items: center;
        justify-content: center;
        padding: 18px;
      }
      .axide-score-modal-backdrop.open {
        display: flex;
      }
      .axide-score-modal-dialog {
        width: min(920px, 96vw);
        max-height: 92vh;
        background: #0b1120;
        border: 1px solid rgba(251, 191, 36, 0.42);
        border-radius: 16px;
        box-shadow: 0 24px 64px rgba(0, 0, 0, 0.75);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .axide-score-modal-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10px;
        padding: 12px 18px;
        background: #0f172a;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      }
      .axide-score-modal-title {
        font-size: 14px;
        font-weight: 800;
        color: #f8fafc;
        margin: 0;
      }
      .axide-score-modal-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .axide-score-tab-btn {
        font-size: 11.5px;
        font-weight: 700;
        color: #cbd5e1;
        background: rgba(30, 41, 59, 0.85);
        border: 1px solid rgba(148, 163, 184, 0.28);
        border-radius: 6px;
        padding: 4px 10px;
        cursor: pointer;
      }
      .axide-score-tab-btn.active {
        color: #0f172a;
        background: #fbbf24;
        border-color: #fbbf24;
      }
      .axide-score-modal-body {
        padding: 16px;
        overflow-y: auto;
        text-align: center;
        background: #1e293b;
        flex: 1;
      }
      .axide-score-modal-body img {
        max-width: 100%;
        height: auto;
        border-radius: 8px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
        background: #fff;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function loadLastHeadline() {
    try {
      sessionStorage.removeItem("axide_voice_history_v1");
      sessionStorage.removeItem("axide_voice_history_v2");
      const saved = sessionStorage.getItem(STORAGE_KEY_HISTORY);
      if (saved && !/드릴게요|둘러볼까요|아리아예요/.test(saved)) return saved;
    } catch (e) {}
    return "안녕하십니까. 소버린 AI 기업 액사이드의 수석 브리핑 아나운서 아리아입니다. 오늘 어떤 솔루션과 실증 데이터를 안내해 드릴까요?";
  }

  function saveLastHeadline(text) {
    try {
      sessionStorage.setItem(STORAGE_KEY_HISTORY, text);
    } catch (e) {}
  }

  function appendMessage(role, text) {
    if (role === "ai") {
      saveLastHeadline(text);
      const headlineEl = document.getElementById("axideLiveHeadline");
      if (headlineEl) {
        headlineEl.style.opacity = "0";
        setTimeout(() => {
          headlineEl.textContent = text;
          headlineEl.style.opacity = "1";
        }, 120);
      }
    } else if (role === "user") {
      const statusEl = document.getElementById("axideVoiceStatus");
      if (statusEl) {
        statusEl.textContent = `“${text}”`;
      }
    }
  }

  function updateStatusText(msg) {
    const el = document.getElementById("axideVoiceStatus");
    if (el) el.textContent = msg;
  }

  function setWidgetState(state) {
    const widget = document.getElementById("axideVoiceWidget");
    const headerBtns = document.querySelectorAll(".axide-header-mic-btn");
    if (widget) {
      widget.setAttribute("data-state", state);
    }
    headerBtns.forEach((b) => b.setAttribute("data-state", state));
    if (state === "listening") {
      updateStatusText("듣고 있는 중 · 편하게 말씀해 주세요");
    } else if (state === "speaking") {
      updateStatusText("말하는 중 · 언제든 끼어들어도 돼요");
    } else if (state === "thinking") {
      updateStatusText("생각하는 중 · 잠시만 기다려 주세요");
    } else {
      updateStatusText("구체를 누르거나 편하게 말씀해 주세요");
    }
  }

  function isPanelVisiblyOpen(panel) {
    if (!panel || !panel.classList.contains("open")) return false;
    const cs = window.getComputedStyle(panel);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.1) {
      return false;
    }
    const rect = panel.getBoundingClientRect();
    return rect.width > 40 && rect.height > 40;
  }

  function openVoicePanel(anchorMode) {
    injectCriticalStyles();
    const panel = document.getElementById("axideVoicePanel");
    if (panel) {
      if (anchorMode === "top" || anchorMode === "bottom") {
        panel.setAttribute("data-anchor", anchorMode);
      } else if (!panel.getAttribute("data-anchor")) {
        panel.setAttribute("data-anchor", "bottom");
      }
      panel.classList.add("open");
      panel.style.setProperty("display", "flex", "important");
      panel.style.setProperty("opacity", "1", "important");
      panel.style.setProperty("visibility", "visible", "important");
      panel.style.setProperty("pointer-events", "auto", "important");
      panel.classList.remove("panel-flash");
      void panel.offsetWidth;
      panel.classList.add("panel-flash");
      setTimeout(() => {
        panel.classList.remove("panel-flash");
      }, 750);
      sessionStorage.setItem(STORAGE_KEY_OPEN, "true");
    }
  }

  function closeVoicePanel() {
    const panel = document.getElementById("axideVoicePanel");
    if (panel) {
      panel.classList.remove("open", "panel-flash");
      panel.style.setProperty("display", "none", "important");
      sessionStorage.setItem(STORAGE_KEY_OPEN, "false");
    }
    stopListening();
    stopAllAudio();
    setWidgetState("idle");
  }

  function ensureStoryLightboxModal() {
    let modal = document.getElementById("storyLightboxModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "storyLightboxModal";
      modal.className = "story-lightbox-backdrop";
      modal.innerHTML = `
        <div class="story-lightbox-inner">
          <div class="story-lightbox-top">
            <h5 id="storyLightboxTitle" class="story-lightbox-title">원본 이미지 확대 보기</h5>
            <button type="button" class="story-lightbox-close" onclick="window.closeStoryLightbox()">닫기 ✕</button>
          </div>
          <div id="storyLightboxBody" class="story-lightbox-body dark-bg">
            <img id="storyLightboxImg" src="" alt="확대 이미지">
          </div>
        </div>
      `;
      modal.addEventListener("click", function (e) {
        if (e.target === modal) window.closeStoryLightbox();
      });
      document.body.appendChild(modal);
    }
    return modal;
  }

  window.openStoryLightbox = function (src, title, isDarkBg) {
    if (!src) return;
    const modal = ensureStoryLightboxModal();
    const img = document.getElementById("storyLightboxImg");
    const titleEl = document.getElementById("storyLightboxTitle");
    const bodyEl = document.getElementById("storyLightboxBody");
    if (!modal || !img) return;
    img.src = src;
    if (titleEl) titleEl.textContent = title || "원본 이미지 확대 보기";
    if (bodyEl) {
      if (isDarkBg === false && src.indexOf(".svg") === -1 && src.indexOf("image0") !== -1) {
        bodyEl.classList.remove("dark-bg");
      } else {
        bodyEl.classList.add("dark-bg");
      }
    }
    modal.classList.add("open");
  };

  window.closeStoryLightbox = function () {
    const modal = document.getElementById("storyLightboxModal");
    if (modal) modal.classList.remove("open");
  };

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      window.closeStoryLightbox();
      const archModal = document.getElementById("axideArchModal");
      if (archModal) archModal.classList.remove("show");
    }
  });

  function openArchModal(imgSrc, customTitle) {
    window.openStoryLightbox(imgSrc, customTitle || "원본 도해 및 이미지 확대 보기", true);
  }

  function triggerGreetingAndListen(anchorMode) {
    openVoicePanel(anchorMode);
    const greet =
      "안녕하십니까. 소버린 AI 기업 액사이드의 수석 브리핑 아나운서 아리아입니다. 오늘 어떤 솔루션과 실증 데이터를 안내해 드릴까요?";
    appendMessage("ai", greet);
    const inputEl = document.getElementById("axideVoiceInput");
    if (inputEl && window.innerWidth > 768) {
      try {
        inputEl.focus({ preventScroll: true });
      } catch (e) {}
    }
    speakFemaleVoice(
      greet,
      () => {
        startListening(anchorMode);
      },
      "greet"
    );
  }

  function handleMicTrigger(anchorMode) {
    const panel = document.getElementById("axideVoicePanel");
    const currentAnchor = panel ? panel.getAttribute("data-anchor") || "bottom" : "bottom";
    const targetAnchor = anchorMode || currentAnchor;

    if (!isPanelVisiblyOpen(panel) || (anchorMode && currentAnchor !== anchorMode)) {
      triggerGreetingAndListen(targetAnchor);
      return;
    }

    openVoicePanel(targetAnchor);
    if (isSpeaking) {
      stopAllAudio();
      startListening(targetAnchor);
    } else {
      toggleListening(targetAnchor);
    }
  }

  function injectUI() {
    injectCriticalStyles();

    // 1. Inject Right-Most Minimal Luxury Mic Button into all .tf-header .header-inner
    document.querySelectorAll(".tf-header .header-inner").forEach((headerInner) => {
      if (!headerInner.querySelector(".axide-header-mic-btn")) {
        const rightWrap = document.createElement("div");
        rightWrap.className = "d-flex align-items-center gap-10 flex-shrink-0";

        const existingCta = headerInner.querySelector("a.tf-btn:not(.mobile-menu)");
        const existingMobileBtn = headerInner.querySelector("a.mobile-menu");

        const micBtn = document.createElement("button");
        micBtn.type = "button";
        micBtn.className = "axide-header-mic-btn";
        micBtn.setAttribute("aria-label", "AI 음성 비서 호출");
        micBtn.setAttribute("title", "AI 음성 대화 및 사이트 제어 (AXIDE Live · Aria HD)");
        micBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C10.3431 2 9 3.34315 9 5V12C9 13.6569 10.3431 15 12 15C13.6569 15 15 13.6569 15 12V5C15 3.34315 13.6569 2 12 2Z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M19 10V12C19 15.866 15.866 19 12 19C8.13401 19 5 15.866 5 12V10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M12 19V22M8 22H16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        `;
        micBtn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          handleMicTrigger("top");
        });

        const bgmBtn = document.createElement("button");
        bgmBtn.type = "button";
        bgmBtn.className = "axide-header-bgm-btn";
        bgmBtn.setAttribute("aria-label", "배경음악 재생 / 일시정지");
        bgmBtn.setAttribute("title", '배경음악 켜기/끄기 (베토벤: 피아노 협주곡 5번 "황제" 2악장 반복)');
        bgmBtn.innerHTML = `
          <svg class="axide-bgm-note" width="17" height="17" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M9 18V5l12-2v13" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="6" cy="18" r="3" stroke="currentColor" stroke-width="1.9"/>
            <circle cx="18" cy="16" r="3" stroke="currentColor" stroke-width="1.9"/>
          </svg>
          <span class="axide-bgm-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        `;
        bgmBtn.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          toggleBgmPlayback();
        });

        const langPill = document.createElement("div");
        langPill.className = "axide-header-lang-pill axide-no-i18n notranslate";
        langPill.setAttribute("role", "group");
        langPill.setAttribute("aria-label", "언어 선택 / Language Switcher");
        langPill.innerHTML = `
          <button type="button" class="axide-lang-seg-btn" data-axide-lang-btn="ko" title="한국어로 보기 (Korean)">한국어</button>
          <button type="button" class="axide-lang-seg-btn" data-axide-lang-btn="en" title="Switch to English">EN</button>
        `;
        langPill.querySelectorAll("[data-axide-lang-btn]").forEach((b) => {
          b.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            const targetLang = this.getAttribute("data-axide-lang-btn") || "ko";
            if (typeof window.setAxideLanguage === "function") {
              window.setAxideLanguage(targetLang);
            }
          });
        });

        if (existingCta) {
          existingCta.remove();
        }
        rightWrap.appendChild(langPill);
        rightWrap.appendChild(bgmBtn);
        rightWrap.appendChild(micBtn);
        if (existingMobileBtn) {
          rightWrap.appendChild(existingMobileBtn);
        }
        headerInner.appendChild(rightWrap);
      }
    });

    // 2. Inject Floating Right-Edge SIMS-Style Spatial AI HUD & Minimal Cyan-Violet Mic Button
    if (document.getElementById("axideVoiceWidget")) return;

    const initialHeadline = loadLastHeadline();

    const widget = document.createElement("div");
    widget.id = "axideVoiceWidget";
    widget.className = "axide-voice-widget";
    widget.setAttribute("data-state", "idle");
    widget.innerHTML = `
      <div class="axide-voice-panel" id="axideVoicePanel" data-anchor="top">
        <!-- Top Minimal Header -->
        <div class="sims-top-bar">
          <div class="sims-brand-group">
            <img src="assets/images/logo/axide-emblem.png?v=20261105v99" alt="AXIDE" class="sims-brand-emblem">
            <span class="sims-brand-main">AXIDE</span>
            <span class="sims-brand-sub">SOVEREIGN AI</span>
          </div>
          <div class="sims-win-controls">
            <button type="button" class="sims-win-btn" id="axideVoiceMuteBtn" title="음성 일시 중지 / 최소화" aria-label="최소화">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M5 12H19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
            <button type="button" class="sims-win-btn" id="axideVoiceCloseBtn" title="닫기" aria-label="닫기">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>
        </div>

        <!-- Centerpiece 3D Iridescent Sphere with 4 Concentric Ripple Rings -->
        <div class="sims-sphere-stage" id="axideSphereTrigger" title="클릭하여 말하기 / 끼어들기">
          <span class="sims-ring sims-ring-4"></span>
          <span class="sims-ring sims-ring-3"></span>
          <span class="sims-ring sims-ring-2"></span>
          <span class="sims-ring sims-ring-1"></span>
          <div class="sims-core-sphere">
            <span class="sims-sphere-shine"></span>
          </div>
        </div>

        <!-- Status Subtitle -->
        <div class="sims-status-line" id="axideVoiceStatus">
          말하는 중 · 언제든 끼어들어도 돼요
        </div>

        <!-- Centered Live Hero Prompt -->
        <div class="sims-hero-text" id="axideLiveHeadline">${initialHeadline}</div>

        <!-- 3x2 Grid of 6 Minimal Dark Glass Action Tiles -->
        <div class="sims-action-grid">
          <button type="button" class="sims-action-tile" data-cmd="회사소개 페이지로 이동해줘">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.7"/>
              <ellipse cx="12" cy="12" rx="3.6" ry="8" stroke="currentColor" stroke-width="1.7"/>
              <path d="M4.5 9.5H19.5M4.5 14.5H19.5" stroke="currentColor" stroke-width="1.5"/>
            </svg>
            <span>회사소개</span>
          </button>
          <button type="button" class="sims-action-tile" data-cmd="창업 스토리 페이지로 이동해줘">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="6" cy="18" r="2.2" stroke="currentColor" stroke-width="1.7"/>
              <path d="M8 18H12C14.2091 18 16 16.2091 16 14V10C16 7.79086 17.7909 6 20 6H21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
              <path d="M18 3L21 6L18 9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>창업 스토리</span>
          </button>
          <button type="button" class="sims-action-tile" data-cmd="바이오 신물질 연구 페이지로 이동해줘">
            <svg viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="5" stroke="currentColor" stroke-width="1.7"/>
              <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
              <path d="M12 3V7M12 17V21M3 12H7M17 12H21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
            </svg>
            <span>바이오·신물질</span>
          </button>
          <button type="button" class="sims-action-tile" data-cmd="솔루션 페이지로 이동해줘">
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="7" y="3" width="10" height="7" rx="1.5" stroke="currentColor" stroke-width="1.7"/>
              <path d="M12 10V17M12 17L9 14M12 17L15 14" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M5 20H19" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
            </svg>
            <span>솔루션</span>
          </button>
          <button type="button" class="sims-action-tile" data-cmd="실증사례 페이지로 이동해줘">
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" stroke-width="1.7"/>
              <path d="M12 4V20M4 12H20" stroke="currentColor" stroke-width="1.7"/>
            </svg>
            <span>실증사례</span>
          </button>
          <button type="button" class="sims-action-tile" data-cmd="기술 백서 페이지로 이동해줘">
            <svg viewBox="0 0 24 24" fill="none">
              <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" stroke-width="1.7"/>
              <path d="M10.5 9.5L14 12L10.5 14.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>기술·규제 백서</span>
          </button>
        </div>

        <!-- Sleek Pill Input Bar with Up-Arrow Gradient Button -->
        <form class="sims-input-pill" id="axideVoiceForm">
          <input type="text" id="axideVoiceInput" placeholder="말하거나 입력하세요 · 예) 부품 여권 보여줘" autocomplete="off">
          <button type="submit" class="sims-send-circle" aria-label="전송">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M12 19V5M12 5L6 11M12 5L18 11" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </form>

        <!-- Bottom Footer Row -->
        <div class="sims-footer-row">
          <span class="sims-live-indicator">
            <i class="sims-green-dot"></i>
            AXIDE Live · Aria HD
          </span>
          <span class="sims-barge-hint">말을 끊어도 돼요</span>
        </div>
      </div>
    `;

    document.body.appendChild(widget);

    // Event bindings
    function handleOrbOrSphereClick(anchorMode) {
      handleMicTrigger(anchorMode || "top");
    }

    document.getElementById("axideSphereTrigger").addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      handleMicTrigger("top");
    });

    // Global delegated fallback for any cloned header mic button or in-page voice bar
    if (!window.__axideMicDelegatedBound) {
      window.__axideMicDelegatedBound = true;
      document.addEventListener("click", function (e) {
        const headerMic = e.target.closest && e.target.closest(".axide-header-mic-btn");
        if (headerMic) {
          e.preventDefault();
          handleMicTrigger("top");
          return;
        }
        const uxVoiceBar = e.target.closest && e.target.closest(".ux-voice-bar");
        if (uxVoiceBar) {
          e.preventDefault();
          handleMicTrigger("top");
        }
      });
    }

    document.getElementById("axideVoiceCloseBtn").addEventListener("click", function () {
      closeVoicePanel();
    });

    document.getElementById("axideVoiceMuteBtn").addEventListener("click", function () {
      if (isSpeaking) {
        stopAllAudio();
        setWidgetState(isListening ? "listening" : "idle");
      } else {
        closeVoicePanel();
      }
    });

    document.getElementById("axideVoiceForm").addEventListener("submit", function (e) {
      e.preventDefault();
      const input = document.getElementById("axideVoiceInput");
      const val = input.value.trim();
      if (!val) {
        handleOrbOrSphereClick();
        return;
      }
      input.value = "";
      stopAllAudio();
      processUserCommand(val);
    });

    // Barge-in when typing in input while AI is speaking
    document.getElementById("axideVoiceInput").addEventListener("keydown", function () {
      if (isSpeaking) {
        stopAllAudio();
        setWidgetState("idle");
      }
    });

    widget.querySelectorAll(".sims-action-tile").forEach((tile) => {
      tile.addEventListener("click", function () {
        const cmd = this.getAttribute("data-cmd");
        stopAllAudio();
        if (cmd) processUserCommand(cmd);
      });
    });

    // Also allow clicking the Reference Architecture image or Services image to open the zoom modal
    document.querySelectorAll(".arch-blueprint-frame a").forEach((link) => {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        openArchModal(this.getAttribute("href"));
      });
    });

    document.querySelectorAll(".services-image img").forEach((img) => {
      img.addEventListener("click", function () {
        openArchModal(this.getAttribute("src"));
      });
    });

    document.querySelectorAll("[data-zoom-src]").forEach((el) => {
      el.style.cursor = "zoom-in";
      el.addEventListener("click", function (e) {
        const subTarget = e && e.target && e.target.closest ? e.target.closest("[data-zoom-src]") : null;
        const src = (subTarget && subTarget.getAttribute("data-zoom-src")) || this.getAttribute("data-zoom-src");
        if (src) {
          e.stopPropagation();
          const imgEl = this.querySelector("img");
          const title = (imgEl && imgEl.getAttribute("alt")) || this.getAttribute("title") || "원본 이미지 확대 보기";
          openArchModal(src, title);
        }
      });
    });

    document.querySelectorAll(".axide-hw-proof-card").forEach((card) => {
      card.addEventListener("click", function (e) {
        const href = this.getAttribute("href");
        if (href && (href.indexOf(".jpg") !== -1 || href.indexOf(".png") !== -1 || href.indexOf(".svg") !== -1)) {
          e.preventDefault();
          const imgEl = this.querySelector("img");
          openArchModal(href, (imgEl && imgEl.getAttribute("alt")) || "실물 하드웨어 검증 이미지 확대 보기");
        }
      });
    });

    // Universal single-image click-to-zoom for all content figures/diagrams/infographics (no overlay icons added)
    document.querySelectorAll("main img").forEach((img) => {
      if (
        img.closest("header") ||
        img.closest("footer") ||
        img.closest(".logo-site") ||
        img.closest(".footer-logo") ||
        img.closest(".infiniteSlide") ||
        img.closest(".axide-deck-card") ||
        img.closest(".story-lightbox-backdrop") ||
        img.closest(".axide-arch-modal") ||
        img.closest(".tf-btn")
      ) {
        return;
      }
      img.style.cursor = "zoom-in";
      img.addEventListener("click", function (e) {
        if (this.closest("[onclick*='openStoryLightbox']") || this.closest("[data-zoom-src]") || this.closest(".axide-hw-proof-card") || this.closest(".arch-blueprint-frame")) {
          return;
        }
        if (this.clientWidth > 0 && this.clientWidth < 110 && this.naturalWidth > 0 && this.naturalWidth < 160) {
          return;
        }
        const src = this.getAttribute("src");
        if (!src) return;
        e.preventDefault();
        e.stopPropagation();
        window.openStoryLightbox(src, this.getAttribute("alt") || "원본 이미지 확대 보기", true);
      });
    });

    // Interactive 8-Infographic Master Deck switcher
    document.querySelectorAll(".axide-deck-card").forEach((card) => {
      card.addEventListener("click", function () {
        const src = this.getAttribute("data-src");
        const wrap = this.closest(".arch-blueprint-wrap");
        if (!wrap || !src) return;
        wrap.querySelectorAll(".axide-deck-card").forEach((c) => c.classList.remove("active"));
        this.classList.add("active");
        const mainImg = wrap.querySelector(".arch-blueprint-frame img");
        const mainLink = wrap.querySelector(".arch-blueprint-frame a");
        if (mainImg) mainImg.setAttribute("src", src);
        if (mainLink) mainLink.setAttribute("href", src);
      });
      card.addEventListener("dblclick", function () {
        const src = this.getAttribute("data-src");
        if (src) openArchModal(src);
      });
    });

    // Restore open state & speak pending utterance after voice-triggered page navigation
    const pending = sessionStorage.getItem(STORAGE_KEY_PENDING);
    const pendingClip = sessionStorage.getItem(STORAGE_KEY_PENDING_CLIP);
    if (pending) {
      openVoicePanel("top");
      sessionStorage.removeItem(STORAGE_KEY_PENDING);
      sessionStorage.removeItem(STORAGE_KEY_PENDING_CLIP);
      setTimeout(() => {
        appendMessage("ai", pending);
        speakFemaleVoice(pending, null, pendingClip || null);
      }, 350);
    } else {
      sessionStorage.setItem(STORAGE_KEY_OPEN, "false");
    }

    initSovereignCommandCenter();

    const chapterBar = document.querySelector(".story-chapter-bar");
    if (chapterBar) {
      document.body.classList.add("has-chapter-bar");
      let chapterTicking = false;
      const syncChapterHeaderVisibility = () => {
        if (chapterTicking) return;
        chapterTicking = true;
        requestAnimationFrame(() => {
          const rect = chapterBar.getBoundingClientRect();
          document.body.classList.toggle("chapter-bar-active", rect.top <= 110);
          chapterTicking = false;
        });
      };
      syncChapterHeaderVisibility();
      window.addEventListener("scroll", syncChapterHeaderVisibility, { passive: true });
      window.addEventListener("resize", syncChapterHeaderVisibility, { passive: true });
    }

    // Viewport-aware GPU compositor power manager (pauses off-screen VFX & background tabs)
    document.addEventListener("visibilitychange", () => {
      document.documentElement.classList.toggle("axide-tab-hidden", document.hidden);
    });
    if ("IntersectionObserver" in window) {
      const vfxObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            entry.target.classList.toggle("axide-vfx-offscreen", !entry.isIntersecting);
          });
        },
        { rootMargin: "80px 0px" }
      );
      document
        .querySelectorAll(".axide-hero-cinema-loop, .has-live-vfx, .partner-wrap, .side-line-main, .wg-tech")
        .forEach((el) => vfxObserver.observe(el));
    }
  }

  function initSovereignCommandCenter() {
    let menu = document.getElementById("settingColorMenu");
    if (!menu) {
      const leftBar = document.createElement("div");
      leftBar.className = "tf-left-bar";
      leftBar.innerHTML = `<a class="btn-setting-color" data-bs-toggle="offcanvas" href="#settingColorMenu"><svg class="icon" width="22" height="22" viewBox="0 0 24 24" fill="none"><path d="M12 15a3 3 0 100-6 3 3 0 000 6z" stroke="#38bdf8" stroke-width="2"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" stroke="#fff" stroke-width="1.6"/></svg></a>`;
      document.body.appendChild(leftBar);
      menu = document.createElement("div");
      menu.className = "offcanvas offcanvas-end offcanvas-color";
      menu.id = "settingColorMenu";
      document.body.appendChild(menu);
    }

    // Ensure clean default body classes (remove any legacy unused display/scale classes)
    document.body.classList.remove("axide-mode-eyecare", "axide-mode-contrast", "axide-low-motion");
    document.documentElement.classList.remove("axide-scale-md", "axide-scale-lg");

    // Remove any legacy floating BGM pill (handled cleanly in top header)
    const oldRightBgm = document.getElementById("axideRightBgmToggle");
    if (oldRightBgm) oldRightBgm.remove();

    const savedRate = localStorage.getItem("axide_voice_rate") || "1.0";
    const savedMuted = localStorage.getItem("axide_voice_muted") === "true";
    const savedBgmVol = localStorage.getItem(STORAGE_KEY_BGM_VOLUME) || "0.4";

    menu.innerHTML = `
      <div class="offcanvas-content">
        <div class="axide-cockpit-ambient-bar"></div>
        <span class="icon-close-popup" data-bs-dismiss="offcanvas" title="콘솔 닫기">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </span>
        <div class="axide-ctrl-header">
          <div class="axide-ctrl-brand-row">
            <div class="axide-ctrl-emblem-box">
              <img src="assets/images/logo/axide-emblem.png" alt="AXIDE" class="axide-ctrl-emblem-img">
            </div>
            <div class="axide-ctrl-brand-meta">
              <div class="axide-ctrl-badge"><span class="axide-led-dot"></span> AXIDE AUDIO &amp; BRIEFING CONSOLE</div>
              <h3 class="axide-ctrl-title">배경음악 &amp; AI 브리핑 제어</h3>
            </div>
          </div>
          <p class="axide-ctrl-sub">홈페이지 클래식 배경음악(베토벤: 피아노 협주곡 5번 "황제" 2악장), 피아노 악보(4면) 다운로드 및 AI 수석 아나운서 음성 브리핑을 제어합니다.</p>
        </div>
        <div class="canvas-body">
          <!-- 1. Classic BGM Control (Emperor Concerto 2nd Mov.) -->
          <div class="axide-ctrl-section axide-ctrl-section--featured">
            <div class="axide-ctrl-sec-head">
              <h6 class="axide-ctrl-sec-title">
                <span class="axide-ctrl-sec-icon">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
                </span>
                베토벤: 피아노 협주곡 5번 "황제" 2악장
              </h6>
              <span class="axide-ctrl-sec-tag axide-ctrl-sec-tag--gold">LOOP BGM</span>
            </div>
            <button type="button" class="axide-aria-launch-btn" id="axideCtrlBgmLaunchBtn">
              <span class="axide-aria-play-ring">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>
              </span>
              <span class="axide-aria-launch-copy">
                <strong id="axideCtrlBgmBtnTitle">베토벤: 피아노 협주곡 5번 "황제" 2악장 재생하기</strong>
                <small>Beethoven: Piano Concerto No. 5 "Emperor", 2nd Mov. · Continuous Loop</small>
              </span>
              <span class="axide-aria-eq" aria-hidden="true">
                <i></i><i></i><i></i><i></i>
              </span>
            </button>
            <div class="axide-ctrl-group-wrap">
              <div class="axide-ctrl-sub-header">
                <span class="axide-ctrl-row-sub">배경음악 음량(볼륨) 조절</span>
                <span class="axide-ctrl-micro-spec">VOLUME LEVEL</span>
              </div>
              <div class="axide-ctrl-btn-group" id="axideCtrlBgmVolGroup">
                <button type="button" class="axide-ctrl-seg-btn ${savedBgmVol === "0.2" ? "active" : ""}" data-vol="0.2">작게 (20%)</button>
                <button type="button" class="axide-ctrl-seg-btn ${savedBgmVol === "0.4" ? "active" : ""}" data-vol="0.4">표준 (40%)</button>
                <button type="button" class="axide-ctrl-seg-btn ${savedBgmVol === "0.75" ? "active" : ""}" data-vol="0.75">크게 (75%)</button>
              </div>
            </div>
            <div class="axide-ctrl-row">
              <div>
                <span class="axide-ctrl-row-label">배경음악 자동 연속 재생</span>
                <span class="axide-ctrl-row-sub">페이지 이동 시에도 끊김 없이 이어서 재생합니다</span>
              </div>
              <input type="checkbox" id="axideCtrlBgmSwitch" class="tf-switch-check style-small" ${getBgmEnabled() ? "checked" : ""}>
            </div>

            <!-- 4-Page Sheet Music Preview & Download Section -->
            <div class="axide-score-box">
              <div class="axide-score-header">
                <span class="axide-score-title">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                  피아노 협주곡 5번 "황제" 2악장 악보 (4면)
                </span>
                <a href="assets/docs/scores/beethoven-emperor-no5-mov2-scores-all-4p.zip" download="베토벤_피아노_협주곡_5번_황제_2악장_악보_전체(1-4p).zip" class="axide-score-zip-btn" title="4개 악보 ZIP 압축파일 일괄 다운로드">
                  ⬇ ZIP 전체 다운로드
                </a>
              </div>
              <div class="axide-score-grid">
                <div class="axide-score-card">
                  <button type="button" class="axide-score-thumb-btn" onclick="window.openAxideScoreModal(0)" title="클릭하여 1번 악보 크게 보기">
                    <span class="axide-score-badge">1면</span>
                    <img src="assets/docs/scores/beethoven-emperor-no5-mov2-score-p1.png" alt="베토벤 피아노 협주곡 5번 황제 2악장 악보 1면" loading="lazy">
                  </button>
                  <a href="assets/docs/scores/beethoven-emperor-no5-mov2-score-p1.png" download="베토벤_피아노_협주곡_5번_황제_2악장_악보_1(Pianiste101).png" class="axide-score-dl-link">⬇ 1면 저장</a>
                </div>
                <div class="axide-score-card">
                  <button type="button" class="axide-score-thumb-btn" onclick="window.openAxideScoreModal(1)" title="클릭하여 2번 악보 크게 보기">
                    <span class="axide-score-badge">2면</span>
                    <img src="assets/docs/scores/beethoven-emperor-no5-mov2-score-p2.png" alt="베토벤 피아노 협주곡 5번 황제 2악장 악보 2면" loading="lazy">
                  </button>
                  <a href="assets/docs/scores/beethoven-emperor-no5-mov2-score-p2.png" download="베토벤_피아노_협주곡_5번_황제_2악장_악보_2(Pianiste102).png" class="axide-score-dl-link">⬇ 2면 저장</a>
                </div>
                <div class="axide-score-card">
                  <button type="button" class="axide-score-thumb-btn" onclick="window.openAxideScoreModal(2)" title="클릭하여 3번 악보 크게 보기">
                    <span class="axide-score-badge">3면</span>
                    <img src="assets/docs/scores/beethoven-emperor-no5-mov2-score-p3.png" alt="베토벤 피아노 협주곡 5번 황제 2악장 악보 3면" loading="lazy">
                  </button>
                  <a href="assets/docs/scores/beethoven-emperor-no5-mov2-score-p3.png" download="베토벤_피아노_협주곡_5번_황제_2악장_악보_3(Pianiste103).png" class="axide-score-dl-link">⬇ 3면 저장</a>
                </div>
                <div class="axide-score-card">
                  <button type="button" class="axide-score-thumb-btn" onclick="window.openAxideScoreModal(3)" title="클릭하여 4번 악보 크게 보기">
                    <span class="axide-score-badge">4면</span>
                    <img src="assets/docs/scores/beethoven-emperor-no5-mov2-score-p4.png" alt="베토벤 피아노 협주곡 5번 황제 2악장 악보 4면" loading="lazy">
                  </button>
                  <a href="assets/docs/scores/beethoven-emperor-no5-mov2-score-p4.png" download="베토벤_피아노_협주곡_5번_황제_2악장_악보_4(Pianiste104).png" class="axide-score-dl-link">⬇ 4면 저장</a>
                </div>
              </div>
              <button type="button" class="axide-score-all-btn" id="axideDownloadAllScoresBtn">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                4개 악보 파일(1~4면 PNG) 한 번에 모두 다운로드
              </button>
            </div>
          </div>

          <!-- 2. AI Announcer Voice & Briefing Control -->
          <div class="axide-ctrl-section">
            <div class="axide-ctrl-sec-head">
              <h6 class="axide-ctrl-sec-title">
                <span class="axide-ctrl-sec-icon">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="22"></line></svg>
                </span>
                AI 수석 아나운서 (Aria HD) 음성 브리핑
              </h6>
              <span class="axide-ctrl-sec-tag axide-ctrl-sec-tag--emerald">24kHz STUDIO</span>
            </div>
            <button type="button" class="axide-aria-launch-btn" id="axideCtrlLaunchBriefing">
              <span class="axide-aria-play-ring">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>
              </span>
              <span class="axide-aria-launch-copy">
                <strong>AXIDE 핵심 비전 · 기술 요약 브리핑 즉시 듣기</strong>
                <small>Aria HD · 브리핑 재생 시 배경음악 볼륨 자동 낮춤</small>
              </span>
              <span class="axide-aria-eq" aria-hidden="true">
                <i></i><i></i><i></i><i></i>
              </span>
            </button>
            <div class="axide-ctrl-group-wrap">
              <div class="axide-ctrl-sub-header">
                <span class="axide-ctrl-row-sub">아나운서 브리핑 낭독 템포</span>
                <span class="axide-ctrl-micro-spec">VOICE SPEED</span>
              </div>
              <div class="axide-ctrl-btn-group" id="axideCtrlVoiceRateGroup">
                <button type="button" class="axide-ctrl-seg-btn ${savedRate === "0.94" ? "active" : ""}" data-rate="0.94">0.94x 차분하게</button>
                <button type="button" class="axide-ctrl-seg-btn ${savedRate === "1.0" ? "active" : ""}" data-rate="1.0">1.0x 정석(기본)</button>
                <button type="button" class="axide-ctrl-seg-btn ${savedRate === "1.12" ? "active" : ""}" data-rate="1.12">1.12x 빠르게</button>
              </div>
            </div>
            <div class="axide-ctrl-row">
              <div>
                <span class="axide-ctrl-row-label">음성 브리핑 음소거 (텍스트 자막 전용)</span>
                <span class="axide-ctrl-row-sub">회의 중 소리 없이 자막으로만 브리핑을 확인할 때 켭니다</span>
              </div>
              <input type="checkbox" id="axideCtrlVoiceMute" class="tf-switch-check style-small" ${savedMuted ? "checked" : ""}>
            </div>
          </div>

          <!-- 3. Executive Quick Navigation & PDF Print -->
          <div class="axide-ctrl-section mb-0">
            <div class="axide-ctrl-sec-head">
              <h6 class="axide-ctrl-sec-title">
                <span class="axide-ctrl-sec-icon">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
                </span>
                핵심 문서 바로가기 &amp; 인쇄
              </h6>
              <span class="axide-ctrl-sec-tag">DIRECT ACCESS</span>
            </div>
            <div class="axide-quick-links">
              <a href="index.html#cogni-os-architecture" class="axide-quick-link">
                <span class="axide-ql-ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg></span>
                <span class="axide-ql-txt">L0~L5 아키텍처 도면</span>
              </a>
              <a href="bio-research.html" class="axide-quick-link">
                <span class="axide-ql-ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 2v7.31"></path><path d="M14 9.3V1.99"></path><path d="M8.5 2h7"></path><path d="M14 9.3a6.5 6.5 0 1 1-4 0"></path></svg></span>
                <span class="axide-ql-txt">Nature Biotech 연구</span>
              </a>
              <a href="story.html" class="axide-quick-link">
                <span class="axide-ql-ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg></span>
                <span class="axide-ql-txt">15년 창업 스토리</span>
              </a>
              <a href="blog-single.html" class="axide-quick-link">
                <span class="axide-ql-ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg></span>
                <span class="axide-ql-txt">기술·규제 마스터 백서</span>
              </a>
              <button type="button" class="axide-quick-link" id="axideCtrlPrintBtn">
                <span class="axide-ql-ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg></span>
                <span class="axide-ql-txt">현재 페이지 인쇄/PDF</span>
              </button>
              <button type="button" class="axide-quick-link" id="axideCtrlResetBtn">
                <span class="axide-ql-ico"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg></span>
                <span class="axide-ql-txt">오디오 설정 초기화</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Bind events
    const bgmLaunchBtn = document.getElementById("axideCtrlBgmLaunchBtn");
    if (bgmLaunchBtn) {
      bgmLaunchBtn.addEventListener("click", function () {
        toggleBgmPlayback();
      });
    }

    menu.querySelectorAll("#axideCtrlBgmVolGroup .axide-ctrl-seg-btn").forEach((btn) => {
      btn.addEventListener("click", function () {
        const v = this.getAttribute("data-vol") || "0.4";
        localStorage.setItem(STORAGE_KEY_BGM_VOLUME, v);
        menu.querySelectorAll("#axideCtrlBgmVolGroup .axide-ctrl-seg-btn").forEach((b) => b.classList.remove("active"));
        this.classList.add("active");
        ensureBgmAudio();
        syncBgmVolume();
        if (bgmAudio && bgmAudio.paused) {
          localStorage.setItem(STORAGE_KEY_BGM_ENABLED, "true");
          const p = bgmAudio.play();
          if (p && typeof p.then === "function") {
            p.then(updateBgmUiState).catch(updateBgmUiState);
          }
        }
      });
    });

    const bgmSwitch = document.getElementById("axideCtrlBgmSwitch");
    if (bgmSwitch) {
      bgmSwitch.addEventListener("change", function () {
        const enabled = this.checked;
        localStorage.setItem(STORAGE_KEY_BGM_ENABLED, enabled ? "true" : "false");
        const audio = ensureBgmAudio();
        if (enabled) {
          syncBgmVolume();
          const p = audio.play();
          if (p && typeof p.then === "function") {
            p.then(updateBgmUiState).catch(updateBgmUiState);
          } else {
            updateBgmUiState();
          }
        } else {
          try {
            audio.pause();
          } catch (e) {}
          updateBgmUiState();
        }
      });
    }

    const launchBtn = document.getElementById("axideCtrlLaunchBriefing");
    if (launchBtn) {
      launchBtn.addEventListener("click", function () {
        localStorage.setItem("axide_voice_muted", "false");
        const muteChk = document.getElementById("axideCtrlVoiceMute");
        if (muteChk) muteChk.checked = false;
        const closeBtn = menu.querySelector("[data-bs-dismiss='offcanvas']");
        if (closeBtn) closeBtn.click();
        openVoicePanel();
        const introMsg = "안녕하십니까. 액사이드 수석 브리핑 아나운서 아리아입니다. 도면은 공장 안에 봉인하고, 부품은 암호화 여권을 들고 올라오는 폐쇄망 소버린 AI 운영체제, 코그니 OS의 핵심 아키텍처와 실증 성과를 안내해 드리겠습니다.";
        appendMessage("ai", introMsg);
        speakFemaleVoice(introMsg, null, "welcome");
      });
    }

    menu.querySelectorAll("#axideCtrlVoiceRateGroup .axide-ctrl-seg-btn").forEach((btn) => {
      btn.addEventListener("click", function () {
        const r = this.getAttribute("data-rate") || "1.0";
        localStorage.setItem("axide_voice_rate", r);
        menu.querySelectorAll("#axideCtrlVoiceRateGroup .axide-ctrl-seg-btn").forEach((b) => b.classList.remove("active"));
        this.classList.add("active");
        if (currentAudio) {
          currentAudio.playbackRate = parseFloat(r);
        }
      });
    });

    const muteSwitch = document.getElementById("axideCtrlVoiceMute");
    if (muteSwitch) {
      muteSwitch.addEventListener("change", function () {
        localStorage.setItem("axide_voice_muted", this.checked ? "true" : "false");
        if (this.checked) {
          stopAllAudio();
        }
      });
    }

    const printBtn = document.getElementById("axideCtrlPrintBtn");
    if (printBtn) {
      printBtn.addEventListener("click", function () {
        const closeBtn = menu.querySelector("[data-bs-dismiss='offcanvas']");
        if (closeBtn) closeBtn.click();
        setTimeout(() => window.print(), 280);
      });
    }

    const resetBtn = document.getElementById("axideCtrlResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        localStorage.removeItem(STORAGE_KEY_BGM_VOLUME);
        localStorage.setItem(STORAGE_KEY_BGM_ENABLED, "true");
        localStorage.removeItem("axide_voice_rate");
        localStorage.removeItem("axide_voice_muted");
        syncBgmVolume();
        initSovereignCommandCenter();
      });
    }

    const scoreFiles = [
      {
        src: "assets/docs/scores/beethoven-emperor-no5-mov2-score-p1.png",
        downloadName: "베토벤_피아노_협주곡_5번_황제_2악장_악보_1(Pianiste101).png",
        label: "1면 (p.24)"
      },
      {
        src: "assets/docs/scores/beethoven-emperor-no5-mov2-score-p2.png",
        downloadName: "베토벤_피아노_협주곡_5번_황제_2악장_악보_2(Pianiste102).png",
        label: "2면 (p.25)"
      },
      {
        src: "assets/docs/scores/beethoven-emperor-no5-mov2-score-p3.png",
        downloadName: "베토벤_피아노_협주곡_5번_황제_2악장_악보_3(Pianiste103).png",
        label: "3면 (p.26)"
      },
      {
        src: "assets/docs/scores/beethoven-emperor-no5-mov2-score-p4.png",
        downloadName: "베토벤_피아노_협주곡_5번_황제_2악장_악보_4(Pianiste104).png",
        label: "4면 (p.27)"
      }
    ];

    window.downloadAllBeethovenScores = function () {
      scoreFiles.forEach((item, idx) => {
        setTimeout(() => {
          const a = document.createElement("a");
          a.href = item.src;
          a.download = item.downloadName;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }, idx * 260);
      });
    };

    const dlAllBtn = document.getElementById("axideDownloadAllScoresBtn");
    if (dlAllBtn) {
      dlAllBtn.addEventListener("click", function () {
        window.downloadAllBeethovenScores();
      });
    }

    window.openAxideScoreModal = function (pageIndex) {
      let modal = document.getElementById("axideScoreModal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "axideScoreModal";
        modal.className = "axide-score-modal-backdrop";
        modal.innerHTML = `
          <div class="axide-score-modal-dialog">
            <div class="axide-score-modal-top">
              <h5 class="axide-score-modal-title">🎼 베토벤: 피아노 협주곡 5번 "황제" 2악장 피아노 악보 (1~4면)</h5>
              <div class="axide-score-modal-actions">
                <button type="button" class="axide-score-tab-btn" data-idx="0">1면</button>
                <button type="button" class="axide-score-tab-btn" data-idx="1">2면</button>
                <button type="button" class="axide-score-tab-btn" data-idx="2">3면</button>
                <button type="button" class="axide-score-tab-btn" data-idx="3">4면</button>
                <a id="axideScoreModalSingleDl" href="" download="" class="axide-score-zip-btn">⬇ 현재 악보 다운로드</a>
                <a href="assets/docs/scores/beethoven-emperor-no5-mov2-scores-all-4p.zip" download="베토벤_피아노_협주곡_5번_황제_2악장_악보_전체(1-4p).zip" class="axide-score-zip-btn">⬇ 4개 전체(ZIP)</a>
                <button type="button" class="axide-score-tab-btn" id="axideScoreModalCloseBtn">닫기 ✕</button>
              </div>
            </div>
            <div class="axide-score-modal-body">
              <img id="axideScoreModalImg" src="" alt="베토벤 피아노 협주곡 5번 황제 2악장 악보">
            </div>
          </div>
        `;
        modal.addEventListener("click", function (e) {
          if (e.target === modal) modal.classList.remove("open");
        });
        document.body.appendChild(modal);

        modal.querySelectorAll(".axide-score-tab-btn[data-idx]").forEach((btn) => {
          btn.addEventListener("click", function () {
            const idx = parseInt(this.getAttribute("data-idx") || "0", 10);
            window.openAxideScoreModal(idx);
          });
        });
        const closeBtn = document.getElementById("axideScoreModalCloseBtn");
        if (closeBtn) {
          closeBtn.addEventListener("click", function () {
            modal.classList.remove("open");
          });
        }
      }

      const idx = Math.max(0, Math.min(3, pageIndex || 0));
      const item = scoreFiles[idx];
      const img = document.getElementById("axideScoreModalImg");
      const singleDl = document.getElementById("axideScoreModalSingleDl");
      if (img) img.src = item.src;
      if (singleDl) {
        singleDl.href = item.src;
        singleDl.setAttribute("download", item.downloadName);
        singleDl.textContent = "⬇ " + item.label + " 다운로드";
      }
      modal.querySelectorAll(".axide-score-tab-btn[data-idx]").forEach((btn) => {
        btn.classList.toggle("active", parseInt(btn.getAttribute("data-idx") || "0", 10) === idx);
      });
      modal.classList.add("open");
    };

    tryStartBgm();
    initAxideGlobalI18n();
  }

  /* --------------------------------------------------------------------------
   * 6. Global Korean (KO) <-> English (EN) Full-Site Language Switcher Engine
   * -------------------------------------------------------------------------- */
  const STORAGE_KEY_LANG = "axide_site_lang";
  const STORAGE_KEY_EN_CACHE = "axide_en_cache_v3";
  let axideCurrentLang = "ko";
  let axideI18nObserver = null;
  let axideTranslationInFlight = false;

  const AXIDE_EXACT_DICT = {
    "도면은 공장 안에,": "Drawings stay in the factory.",
    "부품은 여권과 함께": "Parts travel with a passport.",
    "AXIDE(법인 설립 준비 중)가 만드는 폐쇄망 소버린 AI 운영체계, Cogni-OS입니다.": "Cogni-OS, the air-gapped sovereign AI operating system from AXIDE (incorporation in progress).",
    "가공 스튜디오 체험": "Try the CAM Studio",
    "현장 데모 신청": "Book an On-Site Demo",
    "스튜디오 실행": "Run Studio",
    "가공 스튜디오 작업 지시": "CAM Studio instruction",
    "재귀적 자기개선 (스스로 고치는 가공)": "Recursive Self-Improvement",
    "재귀적 자기개선 | AXIDE — 고친 방법에서 다시 시작하는 가공 AI": "Recursive Self-Improvement | AXIDE",
    "예: 플랜지 중심 구멍을 36으로 바꾸고 G코드 보여 줘": "e.g. Set the flange center bore to 36 and show the G-code",
    "예: L-브래킷 도면 치수를 대조하고 알루미늄 A6061 3축 밀링 G-code 산출": "e.g. Check the L-bracket dimensions and output 3-axis milling G-code for A6061 aluminum",
    "도면을 넣으면 3D 검증부터 CNC G-code까지 산출됩니다. 공개 샘플 도면:": "Add a drawing to get 3D verification through CNC G-code. Public samples:",
    "정밀 L-브래킷": "Precision L-Bracket",
    "카운터보어 플랜지": "Counterbored Flange",
    "AL7075 포켓 플레이트": "AL7075 Pocket Plate",
    "오시는 길": "Find us",
    "대전광역시": "Daejeon, Korea",
    "대전 방산혁신클러스터": "Daejeon Defense Innovation Cluster",
    "본사와 R&D 센터가 있는 대전을 3D 지도로 둘러보세요. 지도에 보이는 수도관과 유량은 가상 데이터입니다.": "Explore Daejeon, home to our HQ and R&D center, on a 3D map. The water pipes and flows shown are simulated data.",
    "대전 3D 지도 열기": "Open the Daejeon 3D Map",
    "구글 지도에서 길찾기": "Directions on Google Maps",
    "여기서 바로 움직여 보기": "Explore it right here",
    "대전광역시 3D 지도 새 창으로 열기": "Open the Daejeon 3D map in a new tab",
    "대전광역시 3D 지도": "Daejeon 3D map",
    "화면 설정 열기": "Open display settings",
    "홈": "Home",
    "홈 01 — 방산 폐쇄망 AI 표준": "Home 01 — Defense Air-Gapped AI Standard",
    "홈 02 — 소버린 AI 모션": "Home 02 — Sovereign AI Motion",
    "회사소개": "About",
    "회사소개 & 리더십": "Company & Leadership",
    "CI 로고 철학 (X·Y·T 월드모델)": "CI Logo Philosophy (X·Y·T World Model)",
    "창업 스토리": "Founder's Story",
    "Act 1. 한글 모듈 → 3D 12년 → Cogni-OS": "Act 1. Hangul Modules → 12-Yr 3D → Cogni-OS",
    "Act 1-B. 한글사랑 영상 & 전시 아카이브": "Act 1-B. Hangul Love Video & Exhibition Archive",
    "Act 2. 폐쇄망 작동 흐름 & 방산 부품 여권": "Act 2. Air-Gapped Workflow & Part Passport",
    "Act 3. 50번째 전화 & 현장의 증명": "Act 3. The 50th Call & Field Proof",
    "Epilogue. 대전의 중심축 · 3막 비전": "Epilogue. Daejeon Hub & 3-Act Vision",
    "바이오·신물질 연구": "Bio & Materials",
    "바이오·신물질": "Bio & Materials",
    "Nature Biotech 공동연구 & 서신": "Nature Biotech Joint Research & Letter",
    "무질서 단백질(IDP) & EquiPhase DEQ": "Disordered Proteins (IDP) & EquiPhase DEQ",
    "폐쇄망 ADAS · 간암/간섬유화 AI": "Air-Gapped ADAS · Liver Cancer & Fibrosis AI",
    "가상 세포 시뮬레이션 & 신물질": "Virtual Cell Simulation & Novel Materials",
    "난제 해결의 자신감 & 글로벌 비전": "Breakthrough Confidence & Global Vision",
    "솔루션": "Solutions",
    "정밀가공·방산": "Machining & Defense",
    "설계 오류 검사": "Design Error Check",
    "3만 번 모의가공": "30,000 Trial Runs",
    "금융투자": "Finance & Investment",
    "금융투자·트레이딩": "Investment & Trading",
    "자동매매 통제 직접 해 보기": "Try the Trading Controls",
    "봉인 기록 직접 고쳐 보기": "Try Tampering with a Sealed Log",
    "금융 AI 감사 3단계": "Financial AI Audit in 3 Steps",
    "Cogni-OS 3층 아키텍처 & 하드웨어": "Cogni-OS 3-Layer Architecture & Hardware",
    "Cogni-OS 4대 핵심 기술 도해": "Cogni-OS 4 Core Technologies Infographics",
    "방산 부품 여권 (Part Passport v1)": "Defense Part Passport (Spec v1)",
    "월드모델 (World Model ↗)": "World Model (Live App ↗)",
    "실증사례": "Case Studies",
    "공급계약 & 5단계 진화 로드맵": "Supply Contracts & 5-Stage Roadmap",
    "아주산업 1호 계약 & 도면 복원 실측": "Contract #1 (Aju Ind.) & CAD Benchmark",
    "기술·규제 백서": "Whitepapers",
    "기술 백서 & 규제 브리핑": "Technical Whitepaper & Compliance Briefing",
    "기술 아카이브 (2열)": "Technical Archive (2-Column)",
    "기술 아카이브 (3열)": "Technical Archive (3-Column)",
    "DEQ 상수 메모리 & 감사 봉인 상세": "DEQ O(1) Constant Memory & Audit Seal",
    "도입문의": "Contact",
    "AI 시험실(내부용)": "AI lab (internal)",
    "1시간 현장 데모 신청": "Book 1-Hr Field Demo",
    "스토리 & 도해 정독하기": "Read Full Story & Diagrams",
    "박사논문 · 폐쇄망 도해 보기": "View Ph.D. & Air-Gap Diagrams",
    "박사논문 · 폐쇄망 도해 닫기": "Hide Ph.D. & Air-Gap Diagrams",
    "✕ 도해 닫기": "✕ Close Diagrams",
    "모두의 창업 1등을 응원합니다.": "Cheering for #1 in Startup for All!",
    "“AI를 밖에서 빌려 쓰지 말고,": "“Don't Rent AI from Outside —",
    "조각내고 증류해 공장 안으로”": "Partition, Distill, and Run It Inside the Factory”",
    "도면은 공장 안에, 부품은 여권을 들고": "Blueprints Stay in the Factory, Parts Carry a Passport",
    "증명을 파는 소버린 AI 기업": "The Sovereign AI Company Selling Cryptographic Proof",
    "AXIDE(법인 설립 준비 중)": "AXIDE (Incorporation in Progress)",
    "증명을 파는 회사": "The Company That Sells Proof",
    "방산 부품 여권 & 하드웨어 보기": "Explore Part Passport & Hardware",
    "도입 비용 및 구독 플랜": "Pricing & Subscription Plans",
    "3층 아키텍처 상세 보기": "Explore 3-Layer Architecture",
    "CI 로고 철학 전체 보기 ↗": "Explore Full CI Philosophy ↗",
    "한글코드 부품여권 · 검수 봉인 상세 보기 ↗": "Explore Hangul Part Passport & Seal ↗",
    "바이오·신물질 AI 테마관 열기": "Open Bio & Materials AI Pavilion",
    "에일리 박사 공동연구 서신 & 논문 보기": "View Dr. Ailie Marx Letter & Paper",
    "창업 스토리 이어보기": "Continue to Founder's Story",
    "허상훈 (Sang-Hun Heo)": "Sang-Hun Heo (Founder & CEO)",
    "안수진 박사 (Dr. Su Jin An)": "Dr. Su Jin An (CTO)",
    "KAIST 뇌기반AI 박사": "Ph.D. in Brain-Based AI, KAIST",
    "CTO · KAIST 뇌기반AI 연구원 · DEQ 코어 & B200 DPO 총괄": "CTO · KAIST Brain-Based AI Researcher · Lead of DEQ Core & B200 DPO",
    "황영배 교수 (Prof. Young-Bae Hwang)": "Prof. Young-Bae Hwang (Academic Advisor)",
    "충북대학교 지능로봇공학과 교수": "Professor of Intelligent Robotics Engineering, CBNU",
    "충북대 지능로봇공학과 교수": "Professor of Intelligent Robotics Engineering, CBNU",
    "TTA · KTL 시험인증 자문": "TTA & KTL Certification Advisor",
    "연구 자문 · 충북대학교 지능로봇공학과 교수 · TTA/KTL 자문": "Academic Advisor · Prof. of Intelligent Robotics Eng. at CBNU · TTA/KTL Advisor",
    "연구 자문 · 충북대 지능로봇공학과 교수 · TTA/KTL 자문": "Academic Advisor · Prof. of Intelligent Robotics Eng. at CBNU · TTA/KTL Advisor",
    "학위/소속": "Degree / Affiliation",
    "핵심총괄": "Core Lead",
    "소속/직위": "Affiliation / Role",
    "공인자문": "Certification Advisory",
    "핵심연구": "Core Research",
    "특화기술": "Key Tech",
    "특화소재": "Target Materials",
    "특허 제10-2973709호": "KR Patent No. 10-2973709",
    "문체부장관 표창": "Minister of Culture Award",
    "문체부장관 표창 (2012)": "Minister of Culture Award (2012)",
    "3D 산업 시뮬레이션 12년": "12 Years in 3D Industrial Simulation",
    "충북대 산업AI 박사졸업 예정": "Ph.D. Candidate in Industrial AI, CBNU",
    "특허 제10-2973709호 · PCT": "KR Patent 10-2973709 & PCT",
    "배경음악 켜기": "Play BGM",
    "배경음악 정지": "Pause BGM",
    "공간을 한 장씩 쌓으면,": "Stacking Planes of Space,",
    "시간이 됩니다.": "Becomes Time.",
    "시간 펼치기 (슬라이더 조절)": "Unfold Time Axis (Adjust Slider)",
    "시간 펼치기 (슬라이더를 좌우로 움직여 보세요)": "Unfold Time Axis (Slide Left or Right)",
    "로고 모양 (겹침)": "Logo View (Stacked)",
    "반쯤 펼침": "Half Unfolded",
    "완전 분해 (X·Y·T)": "Exploded View (X·Y·T)",
    "펼침 (X·Y·T 분해)": "Exploded (X·Y·T)",
    "펼침": "Exploded",
    "예측의 평면": "Plane of Prediction (Future)",
    "학습의 평면": "Plane of Learning (Present)",
    "현실의 평면": "Plane of Reality (Past)",
    "🎓 홍익대학원 석사논문 (2011) 원문 ↓": "🎓 Hongik Univ. Master's Thesis (2011) PDF ↓",
    "한글 28자·모 3D 모듈 & Cogni-OS X·Y·T 퍼즐의 학술적 원형": "Academic Origin of 28 Hangul Jamo 3D Modules & Cogni-OS X·Y·T Puzzle",
    "홍익대학교 대학원 석사학위논문 — 『한글 자·모를 모티브로 한 미취학 아동용 놀이가구디자인에 관한 연구 : 보육시설 실내공간을 중심으로』": "Hongik University Master's Thesis — 『A Study on Preschool Childhood Play Furniture Design Using Hangeul Consonants and Vowels as a Motif』",
    "📥 홍익대학원 석사논문 원문 PDF 다운로드": "📥 Download Master's Thesis PDF",
    "📖 새 창에서 석사학위논문 원문 열람 (PDF 보기) ↗": "📖 View Master's Thesis PDF in New Tab ↗",
    "📥 석사논문 PDF 다운로드 (14.1MB)": "📥 Download Thesis PDF (14.1MB)",
    "📖 새 창에서 원문 보기 ↗": "📖 View Original PDF ↗",
    "석사학위논문 공식 표지": "Official Thesis Cover",
    "28자·모 정밀 CAD 도면": "28-Jamo Precision CAD",
    "한글 28자모 3D 렌더링": "28-Jamo 3D Rendering",
    "자모 모듈 조립·결합 구조": "Isometric Assembly",
    "X·Y·T 조립 퍼즐의 원형": "Origin of X·Y·T Puzzle",
    "보육시설 조립·착석 실증": "Real Preschool Field Test",
    "Cogni-OS 가공 스튜디오 체험 (도면→G-code)": "Cogni-OS CAM Studio (Blueprint → G-code)",
    "도면 → G-code 가공 스튜디오": "Blueprint → G-code CAM Studio",
    "작업 프롬프트와 도면 투입 시 3D 솔리드 검증부터 CNC G-code까지 산출됩니다": "Enter a prompt & blueprint to verify 3D solid geometry and output CNC G-code",
    "스튜디오 실행 →": "Launch Studio →",
    "공개 샘플 도면:": "Sample Blueprints:",
    "DWG-01 · 정밀 L-브래킷": "DWG-01 · Precision L-Bracket",
    "DWG-02 · 카운터보어 플랜지": "DWG-02 · Counterbored Flange",
    "DWG-03 · AL7075 포켓 플레이트": "DWG-03 · AL7075 Pocket Plate",
    "도면 → 3D 검증 → G-code 스튜디오 실행 ↗": "Launch Blueprint → 3D Check → G-code Studio ↗",
    "가공 스튜디오 공개 데모 열기 ↗": "Open CAM Studio Demo ↗",
    "도면 → 3D → G-code 스튜디오 실행 ↗": "Launch Blueprint → 3D → G-code Studio ↗"
  };

  function loadEnCache() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_EN_CACHE);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveEnCache(cacheObj) {
    try {
      localStorage.setItem(STORAGE_KEY_EN_CACHE, JSON.stringify(cacheObj));
    } catch (e) {}
  }

  function refineAxideEnglish(enText) {
    if (!enText) return enText;
    let s = enText;
    const replacements = [
      [/\bAexide\b|\bExide\b|\bAxide\b/gi, "AXIDE"],
      [/\bCogni\s*OS\b|\bCogniOS\b/gi, "Cogni-OS"],
      [/\bSu-Jin Ahn\b|\bSujin Ahn\b|\bSu-jin An\b|\bSujin An\b/gi, "Su Jin An"],
      [/\bSanghun Heo\b|\bSang-hun Heo\b/gi, "Sang-Hun Heo"],
      [/\bYoungbae Hwang\b|\bYoung-bae Hwang\b/gi, "Young-Bae Hwang"],
      [/\bpart passport\b|\bparts passport\b/gi, "Part Passport"],
      [/\bdefense part passport\b/gi, "Defense Part Passport"],
      [/\bclosed network\b/gi, "air-gapped network"],
      [/\bClosed Network\b/g, "Air-Gapped Network"],
      [/\breasoning distillation\b/gi, "Reasoning Distillation"],
      [/\bdual process\b/gi, "Dual-Process"],
      [/\bbrain-based AI\b/gi, "Brain-Based AI"],
      [/\bworld model\b/gi, "World Model"]
    ];
    for (let i = 0; i < replacements.length; i++) {
      s = s.replace(replacements[i][0], replacements[i][1]);
    }
    return s;
  }

  function syncLangSwitchButtons(lang) {
    document.querySelectorAll("[data-axide-lang-btn]").forEach((btn) => {
      const bLang = btn.getAttribute("data-axide-lang-btn");
      btn.classList.toggle("active", bLang === lang);
      btn.setAttribute("aria-pressed", bLang === lang ? "true" : "false");
    });
    document.documentElement.lang = lang === "en" ? "en" : "ko-KR";
    document.body.setAttribute("data-axide-lang", lang);
  }

  function shouldSkipElement(el) {
    if (!el || el.nodeType !== 1) return true;
    const tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "CODE" || tag === "PRE") return true;
    if (el.closest && el.closest(".axide-no-i18n")) return true;
    return false;
  }

  function collectTranslatableTextNodes(rootEl) {
    const root = rootEl || document.body;
    const nodes = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.parentElement || shouldSkipElement(node.parentElement)) {
          return NodeFilter.FILTER_REJECT;
        }
        const val = node.__axideKoOrig !== undefined ? node.__axideKoOrig : node.nodeValue;
        if (!val || !/[가-힣]/.test(val)) {
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let curr;
    while ((curr = walker.nextNode())) {
      nodes.push(curr);
    }
    return nodes;
  }

  function applyLeadingTrailingWhitespace(origRaw, translatedCore) {
    const leadMatch = origRaw.match(/^\s*/);
    const trailMatch = origRaw.match(/\s*$/);
    const lead = leadMatch ? leadMatch[0] : "";
    const trail = trailMatch ? trailMatch[0] : "";
    return lead + translatedCore + trail;
  }

  async function fetchBatchKoToEn(normStrings) {
    if (!normStrings.length) return {};
    const joined = normStrings.join("\n");
    const url = "https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=en&dt=t&q=" + encodeURIComponent(joined);
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("HTTP " + resp.status);
    const data = await resp.json();
    const fullEn = (data && data[0] ? data[0].map((seg) => (seg && seg[0]) || "").join("") : "");
    const lines = fullEn.split("\n");
    const resultMap = {};
    for (let i = 0; i < normStrings.length; i++) {
      const translated = refineAxideEnglish((lines[i] || normStrings[i]).trim());
      if (translated) {
        resultMap[normStrings[i]] = translated;
      }
    }
    return resultMap;
  }

  async function translateDomToEnglish(rootEl) {
    const nodes = collectTranslatableTextNodes(rootEl);
    const cache = loadEnCache();
    const pendingByNorm = new Map();

    // 1. Save original KO & apply exact dictionary / cached translations immediately (0ms)
    nodes.forEach((node) => {
      if (node.__axideKoOrig === undefined) {
        node.__axideKoOrig = node.nodeValue;
      }
      const raw = node.__axideKoOrig;
      const norm = raw.replace(/\s+/g, " ").trim();
      if (!norm) return;

      if (AXIDE_EXACT_DICT[norm]) {
        node.nodeValue = applyLeadingTrailingWhitespace(raw, AXIDE_EXACT_DICT[norm]);
        return;
      }
      if (cache[norm]) {
        node.nodeValue = applyLeadingTrailingWhitespace(raw, cache[norm]);
        return;
      }
      if (!pendingByNorm.has(norm)) {
        pendingByNorm.set(norm, []);
      }
      pendingByNorm.get(norm).push(node);
    });

    // Translate attributes (placeholder, title, aria-label)
    const attrRoot = rootEl || document.body;
    if (attrRoot && attrRoot.querySelectorAll) {
      attrRoot.querySelectorAll("[placeholder], [title], [aria-label]").forEach((el) => {
        if (shouldSkipElement(el)) return;
        ["placeholder", "title", "aria-label"].forEach((attr) => {
          const val = el.getAttribute(attr);
          if (!val) return;
          const backupAttr = "data-axide-ko-" + attr;
          if (!el.hasAttribute(backupAttr)) {
            if (!/[가-힣]/.test(val)) return;
            el.setAttribute(backupAttr, val);
          }
          const koVal = el.getAttribute(backupAttr);
          if (!koVal) return;
          const norm = koVal.replace(/\s+/g, " ").trim();
          const exactOrCached = AXIDE_EXACT_DICT[norm] || cache[norm];
          if (exactOrCached) {
            el.setAttribute(attr, exactOrCached);
          } else {
            if (!pendingByNorm.has(norm)) pendingByNorm.set(norm, []);
            pendingByNorm.get(norm).push({ isAttr: true, el: el, attr: attr, raw: koVal });
          }
        });
      });
    }

    // Translate document.title
    if (!document.__axideKoTitle && /[가-힣]/.test(document.title)) {
      document.__axideKoTitle = document.title;
    }
    if (document.__axideKoTitle) {
      const tNorm = document.__axideKoTitle.replace(/\s+/g, " ").trim();
      if (AXIDE_EXACT_DICT[tNorm] || cache[tNorm]) {
        document.title = AXIDE_EXACT_DICT[tNorm] || cache[tNorm];
      } else {
        if (!pendingByNorm.has(tNorm)) pendingByNorm.set(tNorm, []);
        pendingByNorm.get(tNorm).push({ isDocTitle: true, raw: document.__axideKoTitle });
      }
    }

    const allUnknownNorms = Array.from(pendingByNorm.keys());
    if (!allUnknownNorms.length) return;

    // 2. Chunk unknown strings into batches (~1,400 chars per batch) and run 6 parallel workers
    const batches = [];
    let currentBatch = [];
    let currentLen = 0;
    for (let i = 0; i < allUnknownNorms.length; i++) {
      const s = allUnknownNorms[i];
      if (currentBatch.length >= 24 || (currentLen + s.length > 1400 && currentBatch.length > 0)) {
        batches.push(currentBatch);
        currentBatch = [];
        currentLen = 0;
      }
      currentBatch.push(s);
      currentLen += s.length + 1;
    }
    if (currentBatch.length > 0) batches.push(currentBatch);

    let batchIdx = 0;
    let cacheUpdated = false;
    async function worker() {
      while (batchIdx < batches.length) {
        const myIdx = batchIdx++;
        const batch = batches[myIdx];
        try {
          const translatedMap = await fetchBatchKoToEn(batch);
          Object.keys(translatedMap).forEach((normKey) => {
            const enVal = translatedMap[normKey];
            cache[normKey] = enVal;
            cacheUpdated = true;
            if (axideCurrentLang !== "en") return;
            const targets = pendingByNorm.get(normKey) || [];
            targets.forEach((t) => {
              if (t.isDocTitle) {
                document.title = enVal;
              } else if (t.isAttr) {
                t.el.setAttribute(t.attr, enVal);
              } else {
                t.nodeValue = applyLeadingTrailingWhitespace(t.__axideKoOrig || normKey, enVal);
              }
            });
          });
        } catch (err) {
          // Ignore network error for individual batch
        }
      }
    }

    const concurrency = Math.min(6, batches.length);
    const workers = [];
    for (let w = 0; w < concurrency; w++) {
      workers.push(worker());
    }
    await Promise.all(workers);
    if (cacheUpdated) {
      saveEnCache(cache);
    }
  }

  function restoreDomToKorean() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let curr;
    while ((curr = walker.nextNode())) {
      if (curr.__axideKoOrig !== undefined) {
        curr.nodeValue = curr.__axideKoOrig;
      }
    }
    document.querySelectorAll("[data-axide-ko-placeholder], [data-axide-ko-title], [data-axide-ko-aria-label]").forEach((el) => {
      ["placeholder", "title", "aria-label"].forEach((attr) => {
        const backup = el.getAttribute("data-axide-ko-" + attr);
        if (backup !== null) {
          el.setAttribute(attr, backup);
        }
      });
    });
    if (document.__axideKoTitle) {
      document.title = document.__axideKoTitle;
    }
  }

  window.setAxideLanguage = function (lang) {
    const normalized = lang === "en" ? "en" : "ko";
    axideCurrentLang = normalized;
    try {
      localStorage.setItem(STORAGE_KEY_LANG, normalized);
    } catch (e) {}
    syncLangSwitchButtons(normalized);
    if (normalized === "en") {
      translateDomToEnglish(document.body);
    } else {
      restoreDomToKorean();
    }
  };

  window.toggleAxideLanguage = function () {
    window.setAxideLanguage(axideCurrentLang === "en" ? "ko" : "en");
  };

  function initAxideGlobalI18n() {
    // 1. Remove any legacy floating Language Switcher pill (handled cleanly in top header)
    const oldRightLang = document.getElementById("axideRightLangToggle");
    if (oldRightLang) oldRightLang.remove();

    // 2. Also inject into Mobile Menu (#mobileMenu) if present
    const mobileMenuBody = document.querySelector("#mobileMenu .canvas-body, #mobileMenu .offcanvas-body");
    if (mobileMenuBody && !document.getElementById("axideMobileLangSwitch")) {
      const mbLang = document.createElement("div");
      mbLang.id = "axideMobileLangSwitch";
      mbLang.className = "d-flex align-items-center justify-content-between px-3 py-2 mb-3 rounded-3 axide-no-i18n notranslate";
      mbLang.style.cssText = "background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.35);";
      mbLang.innerHTML = `
        <span style="font-size: 13px; font-weight: 700; color: #e2e8f0;">🌐 Language / 언어</span>
        <div class="axide-header-lang-pill">
          <button type="button" class="axide-lang-seg-btn" data-axide-lang-btn="ko">한국어</button>
          <button type="button" class="axide-lang-seg-btn" data-axide-lang-btn="en">English</button>
        </div>
      `;
      mbLang.querySelectorAll("[data-axide-lang-btn]").forEach((b) => {
        b.addEventListener("click", function (e) {
          e.preventDefault();
          window.setAxideLanguage(this.getAttribute("data-axide-lang-btn") || "ko");
        });
      });
      mobileMenuBody.insertBefore(mbLang, mobileMenuBody.firstChild);
    }

    // 3. Determine initial language from URL (?lang=en|ko) or localStorage
    let initLang = "ko";
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = (params.get("lang") || "").toLowerCase();
      if (urlLang === "en" || urlLang === "ko") {
        initLang = urlLang;
        localStorage.setItem(STORAGE_KEY_LANG, initLang);
      } else {
        initLang = localStorage.getItem(STORAGE_KEY_LANG) || "ko";
      }
    } catch (e) {}

    window.setAxideLanguage(initLang);

    // 4. Observe dynamic DOM mutations (modals, drawers, Mobility 100 cards, lightboxes) when in EN mode
    if (!axideI18nObserver && "MutationObserver" in window) {
      let debounceTimer = null;
      axideI18nObserver = new MutationObserver((mutations) => {
        if (axideCurrentLang !== "en") return;
        let hasNewElements = false;
        for (let i = 0; i < mutations.length; i++) {
          if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
            hasNewElements = true;
            break;
          }
        }
        if (hasNewElements) {
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            if (axideCurrentLang === "en" && !axideTranslationInFlight) {
              axideTranslationInFlight = true;
              translateDomToEnglish(document.body).finally(() => {
                axideTranslationInFlight = false;
              });
            }
          }, 120);
        }
      });
      axideI18nObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectUI);
  } else {
    injectUI();
  }
})();

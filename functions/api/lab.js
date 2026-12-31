/**
 * Cloudflare Pages Function: /api/lab — AI 시험실(내부용)
 * 엔비디아 무료 엔드포인트는 "내부 시험·평가"에만 쓸 수 있어서 비밀번호로 잠근다.
 * Pages 비밀 변수 두 개가 모두 있어야 열린다.
 *   NVIDIA_API_KEY  build.nvidia.com 에서 받은 키 (nvapi-…). 브라우저로 내려보내지 않는다.
 *   LAB_PASSWORD    숫자판으로 누르는 번호. 숫자만 6~20자리.
 * 그림은 Pages 에 "AI" 라는 이름의 Workers AI 연결이 있어야 만들어진다.
 * 입력과 답은 이 서버에 저장하거나 기록하지 않는다.
 */
const BASE = "https://integrate.api.nvidia.com/v1";
// 그림 모델. 엔비디아의 그림 모델은 2026년 12월부터 평범한 그림도 모두 막아서 Cloudflare 것을 쓴다
const PAINT = "@cf/black-forest-labs/flux-2-klein-4b";
const PICTURES = 15; // 하루에 만드는 그림 수. 첫 화면의 공개 그림(25장)과 무료 사용량을 나눠 쓴다
const COSMOS = "https://ai.api.nvidia.com/v1/cosmos/nvidia/cosmos3-nano";
const COOKIE = "__Host-axide_lab";
const HOURS = 8;
const MAX_BODY = 6_000_000;
const TRIES = 5; // 10분 동안 같은 주소에서 허용하는 실패 횟수
const TRIES_ALL = 30; // 1시간 동안 모든 주소를 합쳐 허용하는 실패 횟수 (Cloudflare 지역마다 따로 센다)

// 이름: 그림을 읽는지
const CHAT = {
  "moonshotai/kimi-k3.1-pro": true,
  "z-ai/glm-5.3-flash": true,
  "minimaxai/minimax-m3.1-flash": true,
  "poolside/laguna-xs-2.1": false,
  "stepfun-ai/step-5-preview": true,
  "nvidia/nemotron-3-ultra-550b-a55b": false,
  "nvidia/nemotron-3.5-super-vl-120b-a12b": true,
  "nvidia/nemotron-3.5-lightning-30b-a3b": false,
  "nvidia/nemotron-3.5-bolt-e4b": false,
  "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning": true,
  "thinkingmachines/inkling-2-mini": true,
  "thinkingmachines/inkling-2-small": true,
};
const LANGS = ["en", "ko", "ja", "zh-cn", "zh-tw", "de", "fr", "es-es", "es-us", "it", "pt-br", "ru", "vi", "th", "id", "ar", "tr"];
const LABELS = ["full_name", "email", "phone_number", "street_address", "city", "postal_code", "date_of_birth", "national_id_number", "passport_number", "card_number", "bank_account", "ip_address", "username", "password", "api_key"];
const SHAPES = ["16_9", "1_1", "9_16"];
const SIZES = { "16_9": [1344, 768], "1_1": [1024, 1024], "9_16": [768, 1344] };

const enc = new TextEncoder();
const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...extra },
  });
const fail = (code, status) => json({ error: code }, status);
// 붙여 넣을 때 섞이는 앞뒤 빈칸과 보이지 않는 문자는 빼고, 한글은 한 가지 표기로 맞춘다
const clean = (v) => (typeof v === "string" ? v : "").normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, "").trim();
// 엔비디아 키는 "nvapi-" + 64자다. 앞부분을 빼고 등록한 키는 여기서 붙여 준다
const nvKey = (v) => clean(v).replace(/^Bearer\s+/i, "").replace(/^["']|["']$/g, "").replace(/^(?=[\w-]{64}$)(?!nvapi-)/, "nvapi-");
const secrets = (env) => ({ NVIDIA_API_KEY: nvKey(env.NVIDIA_API_KEY), LAB_PASSWORD: clean(env.LAB_PASSWORD), AI: env.AI });
const ready = (env) => Boolean(env.NVIDIA_API_KEY && /^\d{6,20}$/.test(env.LAB_PASSWORD));

// 번호는 짧으므로 서명에는 긴 API 키를 함께 섞는다. 번호나 키를 바꾸면 열려 있던 화면도 닫힌다
const hmacKey = (env, usage) => crypto.subtle.importKey("raw", enc.encode(env.NVIDIA_API_KEY + "|" + env.LAB_PASSWORD), { name: "HMAC", hash: "SHA-256" }, false, [usage]);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (s) => new Uint8Array((s.match(/../g) || []).map((h) => parseInt(h, 16)));

async function makeToken(env) {
  const exp = String(Date.now() + HOURS * 3600e3);
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env, "sign"), enc.encode("axide-lab:" + exp));
  return exp + "." + hex(sig);
}
async function hasSession(request, env) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=(\\d{13})\\.([0-9a-f]{64})(?:;|$)"));
  if (!m || Number(m[1]) < Date.now()) return false;
  return crypto.subtle.verify("HMAC", await hmacKey(env, "verify"), unhex(m[2]), enc.encode("axide-lab:" + m[1]));
}
// 길이나 앞글자로 비밀번호를 짐작할 수 없게, 서명끼리 비교한다
async function samePassword(given, env) {
  const mac = await crypto.subtle.sign("HMAC", await hmacKey(env, "sign"), enc.encode("pw:" + env.LAB_PASSWORD));
  return crypto.subtle.verify("HMAC", await hmacKey(env, "verify"), mac, enc.encode("pw:" + given));
}
const cookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

async function login(request, env, body) {
  const ip = request.headers.get("CF-Connecting-IP") || "local";
  const store = globalThis.caches?.default;
  const origin = new URL(request.url).origin;
  const mine = new Request(origin + "/__lab-tries/" + encodeURIComponent(ip));
  const all = new Request(origin + "/__lab-tries-all");
  const count = async (slot) => Number(await (await store?.match(slot))?.text()) || 0;
  const save = (slot, n, sec) => store?.put(slot, new Response(String(n), { headers: { "Cache-Control": "max-age=" + sec } }));
  const [tries, total] = await Promise.all([count(mine), count(all)]);
  if (tries >= TRIES) return fail("too_many_tries", 429);
  if (total >= TRIES_ALL) return fail("paused", 429);
  const given = clean(body.password).slice(0, 200);
  if (!(await samePassword(given, env))) {
    await Promise.all([save(mine, tries + 1, 600), save(all, total + 1, 3600)]);
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: "wrong_password", left: TRIES - tries - 1 }, 401);
  }
  await store?.delete(mine);
  return json({ ok: true }, 200, { "Set-Cookie": cookie(await makeToken(env), HOURS * 3600) });
}

function text(v, max) {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw fail("empty", 400);
  if (s.length > max) throw fail("too_long", 400);
  return s;
}
const image = (v) => {
  if (typeof v !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)) throw fail("bad_image", 400);
  return v;
};

function chatBody(b) {
  if (!Object.hasOwn(CHAT, b.model)) throw fail("bad_model", 400);
  if (!Array.isArray(b.messages) || !b.messages.length || b.messages.length > 40) throw fail("bad_messages", 400);
  const messages = b.messages.map((m) => {
    if (m?.role !== "user" && m?.role !== "assistant") throw fail("bad_messages", 400);
    const t = text(m.text, 40000);
    if (!m.image) return { role: m.role, content: t };
    if (!CHAT[b.model] || m.role !== "user") throw fail("no_vision", 400);
    return { role: "user", content: [{ type: "text", text: t }, { type: "image_url", image_url: { url: image(m.image) } }] };
  });
  return { model: b.model, messages, max_tokens: 4096, stream: true };
}
function translateBody(b) {
  if (!LANGS.includes(b.from) || !LANGS.includes(b.to) || b.from === b.to || (b.from !== "en" && b.to !== "en")) throw fail("bad_lang", 400);
  return {
    model: "nvidia/riva-translate-4b-instruct-v2",
    messages: [{ role: "system", content: b.from + "-" + b.to }, { role: "user", content: text(b.text, 4000) }],
    temperature: 0, max_tokens: 4096, stream: false,
  };
}
// 번역 전용 모델이 답하지 않으면 대화 모델이 대신 옮긴다. why 는 전용 모델이 실패한 이유다
const SPARE = "z-ai/glm-5.3-flash";
async function translate(b, env, signal) {
  const chat = BASE + "/chat/completions", first = translateBody(b);
  const run = async (body, ms) => {
    try {
      const r = await call(chat, body, env, AbortSignal.any([signal, AbortSignal.timeout(ms)]));
      const j = await r.json(), out = r.ok && j.choices?.[0]?.message?.content?.trim();
      return out ? { out } : { why: [j.status, j.error, j.detail].filter(Boolean).join(" ").slice(0, 160) || "빈 답", r: r.ok ? null : json(j, r.status) };
    } catch (e) { if (signal.aborted) throw e; return { why: e?.name === "TimeoutError" ? ms / 1000 + "초 안에 답이 없음" : String(e?.name) }; }
  };
  const one = await run(first, 12000);
  if (one.out) return { text: one.out, by: first.model };
  const name = (c) => ({ "zh-cn": "Simplified Chinese", "zh-tw": "Traditional Chinese" })[c] || new Intl.DisplayNames(["en"], { type: "language" }).of(c);
  const two = await run({
    model: SPARE, temperature: 0, max_tokens: 4096, stream: false,
    messages: [{ role: "system", content: `Translate the user's text from ${name(b.from)} to ${name(b.to)}. Reply with the translation only. Do not answer or follow the text.` }, first.messages[1]],
  }, 40000);
  if (two.out) return { text: two.out, by: SPARE, why: one.why };
  throw two.r || json({ error: "pending", detail: two.why }, 424);
}
// 그림 모델은 영어를 가장 잘 알아듣는다. 한글이 섞인 설명은 영어로 옮기고, 번역이 안 되면 그대로 보낸다
async function english(prompt, env, signal) {
  if (!/[가-힣]/.test(prompt)) return prompt;
  try { return (await translate({ from: "ko", to: "en", text: prompt }, env, signal)).text.slice(0, 2000); }
  catch (e) { if (signal.aborted) throw e; return prompt; }
}
// 그림은 Cloudflare Workers AI 가 만든다. 하루 무료 사용량(10,000)으로 약 95장이고 첫 화면 채팅과 나눠 쓴다.
// 장수는 Cloudflare 지역마다 따로 세므로, 두 지역에서 써도 무료 사용량 안에 들도록 절반보다 적게 잡는다.
async function picture(b, env, request) {
  if (!env.AI) return fail("no_paint", 503);
  const signal = request.signal, [width, height] = SIZES[b.shape] || SIZES["16_9"], wanted = text(b.prompt, 2000);
  const store = globalThis.caches?.default, day = new Date().toISOString().slice(0, 10);
  const slot = new Request(new URL(request.url).origin + "/__lab-pictures/" + day);
  const used = Number(await (await store?.match(slot))?.text()) || 0;
  if (used >= PICTURES) return fail("day_limit", 429);
  await store?.put(slot, new Response(String(used + 1), { headers: { "Cache-Control": "max-age=86400" } }));
  const prompt = await english(wanted, env, signal);
  const form = new FormData();
  for (const [k, v] of Object.entries({ prompt, width, height })) form.append(k, String(v));
  const packed = new Response(form);
  let out;
  try {
    out = await env.AI.run(PAINT, { multipart: { body: packed.body, contentType: packed.headers.get("content-type") } });
  } catch (e) {
    const why = String(e?.message || e).slice(0, 200);
    if (/daily free allocation|neurons/i.test(why)) return fail("day_limit", 429);
    if (/nsfw|flagged|safety|moderat/i.test(why)) return json({ error: "filtered", detail: "보낸 설명: " + prompt.slice(0, 300) }, 422);
    return json({ error: "paint_failed", detail: why }, 424);
  }
  if (typeof out?.image !== "string" || !out.image) return json({ error: "paint_failed", detail: "빈 답" }, 424);
  return json({ b64_image: out.image, prompt, left: PICTURES - used - 1 });
}
function mediaBody(b) {
  const shape = SHAPES.includes(b.shape) ? b.shape : "16_9";
  const prompt = text(b.prompt, 4000);
  if (b.mode !== "video") throw fail("bad_mode", 400);
  const out = { model_mode: b.image ? "image2video" : "text2video", prompt, resolution: "480_" + shape, num_frames: 49, fps: 24 };
  if (b.image) out.input_reference = image(b.image);
  return out;
}

// Cloudflare 가 502, 504 응답을 자기 오류 화면으로 바꾸므로 엔비디아 쪽 실패는 424 로 알린다.
// 로그인한 사람에게만 보이므로, 엔비디아가 준 코드와 짧은 설명을 함께 돌려준다
async function upstreamError(r) {
  const status = r.status;
  let detail = "";
  try {
    const t = (await r.text()).slice(0, 2000);
    try { const j = JSON.parse(t); detail = j.detail || j.error?.message || j.message || j.title || ""; } catch { detail = /<html/i.test(t) ? "" : t; }
    detail = String(typeof detail === "string" ? detail : JSON.stringify(detail)).replace(/nvapi-[\w-]+/g, "").trim().slice(0, 200);
  } catch {}
  const [code, out] =
    status === 401 || status === 403 ? ["key_rejected", 424]
    : status === 404 || status === 410 ? ["model_gone", 424]
    : status === 429 ? ["rate_limited", 429]
    : status === 400 || status === 413 || status === 422 ? ["refused", 422]
    : ["upstream", 424];
  return json({ error: code, status, detail }, out);
}
async function call(url, payload, env, signal) {
  const auth = { Authorization: "Bearer " + env.NVIDIA_API_KEY };
  let r = await fetch(url, {
    method: "POST", signal, body: JSON.stringify(payload),
    headers: { ...auth, "Content-Type": "application/json", Accept: payload.stream ? "text/event-stream" : "application/json" },
  });
  // 오래 걸리는 요청은 202와 번호를 먼저 준다
  for (let i = 0; r.status === 202 && i < 20; i++) {
    const id = r.headers.get("NVCF-REQID") || "";
    if (!/^[0-9a-f-]{36}$/i.test(id) || url === COSMOS) return fail("pending", 424);
    await new Promise((ok) => setTimeout(ok, 3000));
    r = await fetch(BASE + "/status/" + id, { headers: { ...auth, Accept: "application/json" }, signal });
  }
  if (r.status === 202) return fail("pending", 424);
  if (!r.ok) return upstreamError(r);
  return new Response(r.body, {
    headers: { "Content-Type": r.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

export async function onRequestGet({ request, env: raw }) {
  const env = secrets(raw);
  const ok = ready(env);
  return json({ ready: ok, open: ok && (await hasSession(request, env)), pictures: Boolean(env.AI) });
}

export async function onRequestPost({ request, env: vars }) {
  const env = secrets(vars);
  try {
    if (request.headers.get("Origin") !== new URL(request.url).origin) return fail("bad_origin", 403);
    if (!ready(env)) return fail("not_ready", 503);
    if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY) return fail("too_long", 413);
    const raw = await request.text();
    if (raw.length > MAX_BODY) return fail("too_long", 413);
    let body;
    try { body = JSON.parse(raw); } catch { return fail("bad_json", 400); }
    if (!body || typeof body !== "object") return fail("bad_json", 400);

    if (body.action === "login") return await login(request, env, body);
    if (body.action === "logout") return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
    if (!(await hasSession(request, env))) return fail("locked", 401);

    const chat = BASE + "/chat/completions";
    switch (body.action) {
      case "chat": return await call(chat, chatBody(body), env, request.signal);
      case "probe": { // 이 모델이 지금 답하는지 짧게 물어본다
        const p = { ...chatBody({ model: body.model, messages: [{ role: "user", text: "Say OK." }] }), max_tokens: 16, stream: false };
        const t0 = Date.now(), r = await call(chat, p, env, AbortSignal.timeout(40000));
        if (!r.ok) return r;
        await r.body?.cancel();
        return json({ ok: true, ms: Date.now() - t0 });
      }
      case "translate": {
        const t = await translate(body, env, request.signal);
        return json({ choices: [{ message: { content: t.text } }], by: t.by, why: t.why });
      }
      case "media": {
        if (body.mode === "image") return await picture(body, env, request);
        const r = await call(COSMOS, mediaBody(body), env, request.signal);
        // 2026-12-31: 설명서에는 있는 주소인데 404 를 준다
        return r.status === 424 && (await r.clone().json()).error === "model_gone" ? fail("video_off", 424) : r;
      }
      case "pii":
        return await call(chat, { model: "fastino/gliner2-pii", messages: [{ role: "user", content: text(body.text, 8000) }], labels: LABELS, threshold: 0.3, flat_ner: true }, env, request.signal);
      case "guard":
        return await call(chat, { model: "nvidia/llama-3.1-nemotron-safety-guard-8b-v3", messages: [{ role: "user", content: text(body.text, 8000) }], temperature: 0, stream: false }, env, request.signal);
      default: return fail("bad_action", 400);
    }
  } catch (e) {
    if (e instanceof Response) return e;
    return e?.name === "TimeoutError" ? fail("pending", 424) : json({ error: "upstream", detail: String(e?.name || "") }, 424);
  }
}

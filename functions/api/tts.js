/**
 * Cloudflare Pages Function: /api/tts — 음성 안내 목소리 (구글 Gemini TTS)
 * 만들지 못하면 { fallback: true } 를 주고, 화면이 기기의 기본 목소리로 읽는다.
 */
import { json, sameOrigin, take, visitor, google, googleKey, pieces } from "../lib/aria.js";

const STYLE = "차분하고 지적이며 신뢰감을 주는 대한민국 메인 뉴스 여성 아나운서. 품격 있고 또렷한 중저음";

export async function onRequestPost({ request, env }) {
  try {
    if (!sameOrigin(request)) return json({ fallback: true, why: "origin" }, 403);
    const text = String((await request.json())?.text || "").trim().slice(0, 600);
    if (!text || !googleKey(env)) return json({ fallback: true, why: "empty" });
    if ((await take(request, "t-" + visitor(request), 30, 600)) < 0) return json({ fallback: true, why: "limit" });
    const j = await google(googleKey(env), {
      model: "gemini-3.8-flash-lite-tts",
      input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: STYLE }] }] }],
      response_format: { type: "audio" },
      generation_config: { speech_config: [{ voice: "Aoede" }] },
    }, 11000);
    const a = pieces(j.steps || j, "audio")[0];
    return a?.data ? json({ audioBase64: a.data, mimeType: a.mime_type || "audio/wav" }) : json({ fallback: true, why: "no_audio" });
  } catch (e) { return json({ fallback: true, why: String(e?.name === "TimeoutError" ? "timeout" : e?.message || "error").slice(0, 40) }); }
}

/**
 * Cloudflare Pages Function: /api/gemini — 음성 안내의 자유 질문
 * 첫 화면 채팅과 같은 AI를 쓴다. 답을 못 만들면 { fallback: true } 를 주고, 화면이 준비된 문장으로 답한다.
 */
import { json, sameOrigin, take, visitor, answer } from "../lib/aria.js";

export async function onRequestPost({ request, env }) {
  try {
    if (!sameOrigin(request)) return json({ fallback: true, why: ["origin"] }, 403);
    const b = await request.json();
    const text = String(b?.message || "").trim().slice(0, 500);
    if (!text) return json({ fallback: true, why: ["empty"] });
    if ((await take(request, "c-" + visitor(request), 20, 600)) < 0) return json({ fallback: true, why: ["limit"] });
    const page = /^[\w-]{1,40}\.html$/.test(b.currentPage || "") ? b.currentPage : "index.html";
    const r = await answer(env, request, [{ role: "user", content: text }], { voice: true, page, max: 400 });
    if (!r.reply) return json({ fallback: true, why: r.why });
    return json({ reply: r.reply, action: r.go ? { type: "navigate", target: r.link } : { type: "none", target: "" } });
  } catch { return json({ fallback: true, why: ["error"] }); }
}

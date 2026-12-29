// 정밀가공 장면: 도면 → 3D → 경로 → 가상 절삭 → 비교. 부품은 거리 함수로 그리고, 깎인 모양은 part.js의 경로가 정한다.
import * as T from "../../vendor/three/three.module.min.js";
import { DONE, FIRST, drawing, plan, stateAt, track } from "./part.js?v=20261230b";

const V3 = (x, y, z) => new T.Vector3(x, y, z), BLANK = stateAt({ list: [] }, 0), q90 = Math.PI / 2;
const LIGHT = `
  float bx(vec2 q, vec2 b, float s){ vec2 e = smoothstep(b + s, b - s, abs(q)); return e.x * e.y; }
  float lamp(vec3 d, vec3 L, vec3 U, vec2 b, float s){ float k = dot(d, L); if (k <= .02) return 0.; vec3 V = cross(L, U); return bx(vec2(dot(d, U), dot(d, V)) / k, b, s); }
  vec3 env(vec3 d, float s){
    vec3 c = mix(vec3(.018, .019, .026), vec3(.15, .16, .2), smoothstep(-.5, 1., d.y));
    c += vec3(1.5, 1.52, 1.6) * lamp(d, normalize(vec3(.12, 1., .28)), vec3(1., 0., 0.), vec2(1.25, .3), s);
    c += vec3(1.05, 1.08, 1.2) * lamp(d, normalize(vec3(-.75, .25, .72)), vec3(0., 1., 0.), vec2(1.1, .2), s);
    c += vec3(.42, .36, 1.5) * lamp(d, normalize(vec3(.95, -.05, .25)), vec3(0., 1., 0.), vec2(.9, .26), s);
    c += vec3(.12, .5, .4) * lamp(d, normalize(vec3(-.2, -.95, .3)), vec3(1., 0., 0.), vec2(1.3, .22), s);
    return c + vec3(.05) * smoothstep(.1, -.9, d.z);
  }
  vec3 metal(vec3 n, vec3 v, vec3 f0, float rough, float ao){ vec3 r = reflect(-v, n); float nv = clamp(dot(n, v), 0., 1.); vec3 F = f0 + (1. - f0) * pow(1. - nv, 5.) * (1. - rough) * .7;
    return (env(r, rough) * .72 + env(normalize(mix(r, n, .55)), .6) * .34) * F * mix(.35, 1., ao) + f0 * (.035 + .1 * max(0., n.y * .6 + .4)) * ao; }`;
const PART = `
  uniform vec3 uSlot[4]; uniform float uWin[4]; uniform vec2 uHole[4]; uniform float uReveal, uEdge;
  float rb(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
  int face(vec2 a, out vec2 o){ if (abs(a.x) >= abs(a.y)) { if (a.x > 0.) { o = a; return 0; } o = -a; return 2; } if (a.y > 0.) { o = vec2(a.y, -a.x); return 1; } o = vec2(-a.y, a.x); return 3; }
  float cuts(vec3 p){ vec2 a, b; int k = face(p.yz, a), h = face(vec2(p.y + p.z, p.z - p.y) * .70710678, b); vec3 S = uSlot[k];
    float s = rb(vec2(p.x - 31., a.y), vec2(29., 6.), 4.), c = min(max(s, S.x - a.x), max(max(s, S.z - p.x), S.y - a.x));
    c = min(c, max(rb(vec2(p.x + 18., a.y), vec2(9., 6.), 3.), uWin[k] - a.x));
    c = min(c, max(length(vec2(p.x + 18., b.y)) - 3., uHole[h].x - b.x)); return min(c, max(length(vec2(p.x - 8., b.y)) - 3., uHole[h].y - b.x)); }
  float body(vec3 p){ float r = length(p.yz), a = r - 25., b = abs(p.x + 6.) - 30., c = r - 20., e = abs(p.x - 28.) - 8.;
    float d = min(max(max(a, b), (a + b + 1.1) * .7071), max(max(c, e), (c + e + 1.) * .7071));
    d = max(d, -max(abs(p.x + 31.) - 1.2, 23.6 - r)); float h = 13. - r, m = abs(p.x) - 36.; return max(max(d, h), (h + m + .9) * .7071); }
  float map(vec3 p){ float d = body(p), c = cuts(p); d = max(max(d, -c), (d - c + uEdge) * .7071); return max(d, p.x - uReveal); }`;

/** 엔드밀·드릴: 비틀린 홈이 있는 몸통과 자루 */
function toolGeometry(r, drill) {
  const g = [], idx = [], n = 72, rows = 70, H = 30, F = drill ? 2 : 4, put = (rad, y, a) => g.push(rad * Math.cos(a), y, rad * Math.sin(a));
  for (let j = 0; j <= rows; j++) { const y = (j / rows) * H; for (let i = 0; i <= n; i++) { const a = (i / n) * 2 * Math.PI, w = Math.cos(F * a) * 0.5 + 0.5, cut = y < 24 ? Math.min(1, (24 - y) / 3) : 0, tip = drill ? Math.min(1, (y + 0.02) / (r * 0.62)) : 1; put(r * (1 - 0.34 * cut * Math.pow(w, 1.6)) * tip, y, a + (y / (r * 2)) * 1.15); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const c = g.length / 3; g.push(0, 0, 0); for (let i = 0; i < n; i++) idx.push(c, i, i + 1);
  const b = new T.BufferGeometry(); b.setAttribute("position", new T.Float32BufferAttribute(g, 3)); b.setIndex(idx); b.computeVertexNormals(); return b;
}

export function createStage(host, opt = {}) {
  let gl; try { gl = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); } catch { return null; }
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, canvas = gl.domElement; host.append(canvas); gl.autoClear = false; gl.outputColorSpace = T.LinearSRGBColorSpace;
  const cam = new T.PerspectiveCamera(24, 1, 20, 3000), scene = new T.Scene(), rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }), world = new T.Group(), spin = new T.Group(); world.add(spin); scene.add(world);
  const ops = plan(FIRST), tr = track(ops), uni = { uCam: { value: V3(0, 0, 0) }, uM: { value: new T.Matrix4() }, uRot: { value: new T.Vector2(1, 0) }, uSlot: { value: [0, 1, 2, 3].map(() => V3(40, 40, 40)) }, uWin: { value: [40, 40, 40, 40] }, uHole: { value: [0, 1, 2, 3].map(() => new T.Vector2(40, 40)) }, uReveal: { value: 40 }, uEdge: { value: 0.35 }, uCut: { value: 0 }, uScan: { value: -60 }, uDim: { value: 1 }, uPix: { value: 0.001 } };

  /* 부품 */
  const part = new T.Mesh(new T.BoxGeometry(74, 51.5, 51.5), new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.BackSide, transparent: true, uniforms: uni,
    vertexShader: `out vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; precision highp int; in vec3 vP; out vec4 o; uniform vec3 uCam; uniform mat4 uM; uniform vec2 uRot; uniform float uCut, uScan, uDim, uPix; ${LIGHT} ${PART}
      vec3 nor(vec3 p, float e){ vec2 k = vec2(1., -1.); return normalize(k.xyy * map(p + k.xyy * e) + k.yyx * map(p + k.yyx * e) + k.yxy * map(p + k.yxy * e) + k.xxx * map(p + k.xxx * e)); }
      float hash(float x){ return fract(sin(x * 91.7) * 4375.5); }
      void main(){
        vec3 ro = uCam, rd = normalize(vP - uCam), i = 1. / rd, A = (-vec3(37., 25.75, 25.75) - ro) * i, B = (vec3(37., 25.75, 25.75) - ro) * i, lo = min(A, B), hi = max(A, B); float t = max(max(lo.x, lo.y), max(lo.z, 0.)), end = min(hi.x, min(hi.y, hi.z)), near = 1e3, d = 0.; bool hit = false;
        for (int s = 0; s < 110; s++){ d = map(ro + rd * t); if (d < .0007 * t * .12 + .002) { hit = true; break; } near = min(near, d / t); t += d * .97; if (t > end) break; }
        if (!hit) discard;
        vec3 p = ro + rd * t, n = nor(p, max(.02, uPix * t)); float c = cuts(p), b = body(p); bool cap = abs(p.x - uReveal) < .06; float m = !cap && -c > b - .12 && b < -.02 ? 1. : 0., r = length(p.yz);
        float ao = clamp(1. - (.7 * (1.2 - map(p + n * 1.2)) / 1.2 + .5 * (4. - map(p + n * 4.)) / 4.), 0., 1.); ao = mix(ao, 1., .12);
        float fade = smoothstep(.006, .0016, uPix * t * .02 + uPix); vec3 q = n;
        if (m < .5) { float g = hash(floor(p.x * 7.)) - .5, g2 = hash(floor(r * 7.)) - .5; q.x += g * .035 * fade * step(.5, 1. - abs(n.x)); q.yz += normalize(p.yz + 1e-4) * g2 * .05 * fade * step(.5, abs(n.x)); }
        else q.x += sin(p.x * 8. + c * 1.5) * .03 * fade;
        q = normalize(q); vec3 f0 = vec3(.8, .815, .85); float ro2 = .1; if (m > .5) { f0 = mix(vec3(.88, .89, .92), vec3(.5, .44, 1.), uCut); ro2 = .2; } if (cap) { f0 = vec3(.32, .26, .95); ro2 = .5; }
        vec3 N = vec3(q.x, q.y * uRot.x - q.z * uRot.y, q.y * uRot.y + q.z * uRot.x), V = vec3(-rd.x, -rd.y * uRot.x + rd.z * uRot.y, -rd.y * uRot.y - rd.z * uRot.x);
        vec3 col = metal(N, V, f0, ro2, ao) * uDim; if (cap) col += vec3(.2, .15, .75) * .5; col += vec3(.45, .4, 1.6) * exp(-abs(p.x - uReveal) * 1.4) * step(uReveal, 37.) * .8;
        float sc = smoothstep(.0, -.4, p.x - uScan); vec3 tone = mix(col, vec3(dot(col, vec3(.33))) * vec3(.3, 1.12, .8) + vec3(0., .035, .025), .78); col = mix(col, tone, sc); col += vec3(.25, 1.5, 1.) * exp(-abs(p.x - uScan) * 2.6);
        vec4 e = uM * vec4(p, 1.); gl_FragDepth = clamp(e.z / e.w * .5 + .5, 0., 1.); o = vec4(col, 1.);
      }` })); spin.add(part);

  /* 공구 */
  const steel = (f0, rough) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { f0: { value: f0 }, ro: { value: rough } }, vertexShader: `varying vec3 vN, vW; void main(){ vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `uniform vec3 f0; uniform float ro; varying vec3 vN, vW; ${LIGHT} void main(){ vec3 v = normalize(cameraPosition - vW), n = normalize(vN); if (dot(n, v) < 0.) n = -n; gl_FragColor = vec4(metal(n, v, f0, ro, 1.), 1.); }` });
  const gold = steel(V3(0.98, 0.74, 0.4), 0.12), dark = steel(V3(0.3, 0.31, 0.36), 0.16), tool = new T.Group(), tips = {}; for (const [k, r] of [["6", 3], ["5", 2.5], ["8", 4], ["4", 2], ["drill", 3]]) { const g = new T.Group(); g.add(new T.Mesh(toolGeometry(r, k === "drill"), gold)); tips[k] = g; tool.add(g); }
  tool.add(new T.Mesh(new T.LatheGeometry([[0, 29], [7.4, 29], [9.4, 32], [9.4, 46], [11.4, 47], [11.4, 56], [14.5, 60], [14.5, 130], [0, 130]].map(([x, y]) => new T.Vector2(x, y)), 64), dark)); world.add(tool);

  /* 공구 경로 */
  const P = [], C = [], dirOf = (k) => [Math.cos(k * q90), Math.sin(k * q90)], at3 = (k, [x, y, z]) => { const [c, s] = dirOf(k); return [x, z * c - y * s, z * s + y * c]; };
  for (const o of ops) for (let i = 1; i < o.segs.length; i++) { const a = o.segs[i - 1], b = o.segs[i], c = b[3] ? [0.4, 0.41, 0.5] : o.kind === "slot" ? [1.5, 1.4, 4] : o.kind === "win" ? [0.7, 3.4, 2.3] : [4, 2.5, 1]; P.push(...at3(o.k, a), ...at3(o.k, b)); C.push(...c, ...c); }
  const pathG = new T.BufferGeometry(); pathG.setAttribute("position", new T.Float32BufferAttribute(P, 3)); pathG.setAttribute("color", new T.Float32BufferAttribute(C, 3)); const pathM = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false }), paths = new T.LineSegments(pathG, pathM), ghostM = pathM.clone(), ghost = new T.LineSegments(pathG, ghostM); ghostM.depthTest = false; paths.renderOrder = 3; ghost.renderOrder = 2; paths.frustumCulled = ghost.frustumCulled = false; spin.add(ghost, paths);

  /* 도면: 선을 얇은 띠로 */
  const dw = drawing(), sheets = [], ink = { o: [0.92, 0.94, 1], h: [0.5, 0.54, 0.7], c: [0.45, 0.42, 1.2], d: [0.28, 0.86, 0.66] };
  const ribbon = (list) => { const p = [], c = [], add = (x1, y1, x2, y2, w, k) => { const l = Math.hypot(x2 - x1, y2 - y1) || 1, u = (-(y2 - y1) / l) * w, v = ((x2 - x1) / l) * w; p.push(x1 + u, y1 + v, 0, x1 - u, y1 - v, 0, x2 + u, y2 + v, 0, x2 + u, y2 + v, 0, x1 - u, y1 - v, 0, x2 - u, y2 - v, 0); for (let i = 0; i < 6; i++) c.push(...ink[k]); };
    for (const [x1, y1, x2, y2, s] of list) { const k = s[0], l = Math.hypot(x2 - x1, y2 - y1), w = k === "o" ? 0.2 : 0.11, dash = k === "h" ? [2.4, 1.4] : k === "c" ? [7, 1.6] : null; if (!dash) add(x1, y1, x2, y2, w, k); else for (let t = 0; t < l; t += dash[0] + dash[1]) { const e = Math.min(l, t + dash[0]); add(x1 + ((x2 - x1) * t) / l, y1 + ((y2 - y1) * t) / l, x1 + ((x2 - x1) * e) / l, y1 + ((y2 - y1) * e) / l, w, k); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false })); m.renderOrder = 1; m.frustumCulled = false; world.add(m); sheets.push(m); return m; };
  const front = ribbon(dw.L.filter((l) => Math.max(l[0], l[2]) < 50)), sideV = ribbon(dw.L.filter((l) => Math.max(l[0], l[2]) >= 50)), words = new T.Group(); world.add(words);
  for (const t of dw.T) { const c = document.createElement("canvas"); c.width = 320; c.height = 80; const g = c.getContext("2d"); g.font = "500 54px Pretendard Variable, Pretendard, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff"; g.fillText(t.text, 160, 42); const x = new T.CanvasTexture(c); x.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(22, 5.5), new T.MeshBasicMaterial({ map: x, color: new T.Color(0.62, 1.05, 0.9), transparent: true, opacity: 0, depthWrite: false })); m.position.set(t.x, t.y, 0.1); m.renderOrder = 1; m.userData.side = t.x > 50; words.add(m); }

  /* 마무리: 계단 없애기와 배경 */
  const post = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, uniforms: { t: { value: rt.texture }, px: { value: new T.Vector2() }, asp: { value: 1 } }, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `uniform sampler2D t; uniform vec2 px; uniform float asp; varying vec2 v;
    vec3 tone(vec3 c){ c = max(c, 0.); c = c * (1. + c * .12) / (1. + c * .62) * 1.22; return pow(c, vec3(.4545)); } vec3 S(vec2 u){ vec4 c = texture2D(t, u); vec2 q = (u - vec2(.62, .56)) * vec2(asp, 1.); vec3 bg = mix(vec3(.022, .023, .034), vec3(.0032, .0035, .006), smoothstep(0., .85, length(q))); return tone(c.rgb + bg * (1. - c.a)); } float L(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
    void main(){ vec3 m = S(v); float a = L(S(v + px * vec2(-1., -1.))), b = L(S(v + px * vec2(1., -1.))), c = L(S(v + px * vec2(-1., 1.))), d = L(S(v + px)), e = L(m), lo = min(e, min(min(a, b), min(c, d))), hi = max(e, max(max(a, b), max(c, d))); vec3 o = m;
      if (hi - lo > .04) { vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float k = 1. / (min(abs(g.x), abs(g.y)) + max((a + b + c + d) * .03, .008)); g = clamp(g * k, -6., 6.) * px; vec3 A = .5 * (S(v + g * -.1667) + S(v + g * .1667)), B = A * .5 + .25 * (S(v - g * .5) + S(v + g * .5)); float l = L(B); o = l < lo || l > hi ? A : B; }
      o += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) / 255.; gl_FragColor = vec4(o, 1.); }` })), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); post.frustumCulled = false;

  /* 장면 다섯 개 */
  const phone = () => cam.aspect < 0.9, VIEW = [[[126, 70, 170], [0, 0, 0]], [[27, -3, 440], [27, -3, 0]], [[104, 78, 232], [0, 0, 0]], [[104, 88, 190], [0, 1, 0]], [[104, 74, 172], [0, 11, 0]], [[-96, 58, 186], [0, 0, 0]]], TALL = [[[256, 141, 331], [0, 0, 0]], [[-5, -4, 640], [-5, -4, 0]], [[214, 150, 400], [0, 0, 0]], [[214, 170, 384], [0, 0, 0]], [[214, 150, 366], [0, 14, 0]], [[-206, 122, 384], [0, 0, 0]]];
  const eye = V3(150, 84, 206), look = V3(0, 0, 0), e2 = V3(0, 0, 0), l2 = V3(0, 0, 0), S = { ink: 0, reveal: 38, path: 0, ghost: 0, cut: 0, dim: 1, tool: 0, scan: -60 }; let step = 0, at = 0, clock = 0, angle = 0.5, pad = [0.13, 0.05], pw = 0, ph = 0, dead = false, live = false, seen = true, id = 0, last = 0, fine = 1, lag = 0, mx = 0, my = 0, sx = 0, sy = 0, told = "";
  const toward = (a, b, k) => a + (b - a) * k, setCuts = (s) => { s.slot.forEach((v, i) => uni.uSlot.value[i].fromArray(v)); s.win.forEach((v, i) => (uni.uWin.value[i] = v)); s.hole.forEach((v, i) => uni.uHole.value[i].fromArray(v)); };
  function draw(dt) {
    at += dt; clock += dt; const k = still ? 1 : 1 - Math.exp(-dt * 3.4), f = still ? 1 : 1 - Math.exp(-dt * 6), t = still ? 60 : at, V = (phone() ? TALL : VIEW)[step];
    sx = toward(sx, mx, k * 0.6); sy = toward(sy, my, k * 0.6); e2.fromArray(V[0]); if (step !== 1) { e2.x += sx * 14; e2.y -= sy * 10; } l2.fromArray(V[1]); eye.lerp(e2, k); look.lerp(l2, k);
    S.ink = toward(S.ink, step === 1 ? 1 : step === 2 ? 0.34 : 0, f); S.path = toward(S.path, step === 3 ? 1 : step === 4 ? 0.16 : 0, f); S.cut = toward(S.cut, step === 4 || step === 3 ? 1 : 0, f); S.tool = toward(S.tool, step === 4 ? 1 : 0, step === 4 ? k : f);
    const goal = step === 1 ? -38 : 38; if (step === 2) S.reveal = still ? 38 : Math.min(38, -38 + Math.max(0, t - 0.35) * 30); else if (step === 1) S.reveal = Math.max(goal, still ? goal : S.reveal - dt * 130); else S.reveal = still ? goal : Math.min(goal, S.reveal + dt * 130);
    S.scan = step === 5 ? (still ? 60 : -46 + Math.min(1, Math.max(0, t - 0.7) / 3.2) * 100) : -60;
    /* 회전과 절삭 상태 */
    let want = angle, now = null; if (step === 4) { const T0 = still ? tr.total * 0.55 : t % (tr.total + 3.4), s = stateAt(tr, T0); setCuts(s); now = s.now; if (now) want = -now.o.k * q90; else want = angle - dt * 0.7; opt.onCut?.(now && !now.move ? now.o : now?.o || null, Math.min(1, T0 / tr.total)); }
    else if (step === 3) setCuts(BLANK); else setCuts(DONE);
    if (step === 4 && now) { const d = Math.atan2(Math.sin(want - angle), Math.cos(want - angle)); angle += d * (still ? 1 : 1 - Math.exp(-dt * 9)); }
    else if (step === 1 || step === 2) { const d = Math.atan2(Math.sin(-angle * 4), Math.cos(-angle * 4)) / 4; angle += d * k; } else if (!still) angle -= dt * (step === 3 ? 0.22 : step === 5 ? 0.16 : 0.12);
    spin.rotation.x = angle;
    /* 공구 */
    tool.visible = S.tool > 0.02; if (tool.visible) { const o = now?.o || tr.list.at(-1); for (const q in tips) tips[q].visible = q === String(o.tool); let g = [0, 0, 62]; if (now) g = now.move ? [now.o.segs[0][0], now.o.segs[0][1], now.o.segs[0][2] + 10 * Math.sin(Math.min(1, now.u) * Math.PI)] : now.at; const lift = (1 - S.tool) * 90; tool.position.x = toward(tool.position.x, g[0], still ? 1 : 1 - Math.exp(-dt * 40)); tool.position.z = toward(tool.position.z, g[1], still ? 1 : 1 - Math.exp(-dt * 40)); tool.position.y = toward(tool.position.y, g[2] + lift, still ? 1 : 1 - Math.exp(-dt * 40)); tool.children.forEach((c, i) => { if (i < 5) c.rotation.y = -clock * 21; }); }
    /* 선 */
    const n = P.length / 3, run = still ? 1 : Math.min(1, Math.max(0, t - 0.5) / 4.6); pathG.setDrawRange(0, step === 3 ? Math.floor((n * run) / 2) * 2 : Infinity); pathM.opacity = S.path; ghostM.opacity = S.path * (step === 3 ? 0.34 : 0.1); paths.visible = ghost.visible = S.path > 0.01;
    const tall = phone(); sheets.forEach((m) => { const c = m.geometry.attributes.position.count; m.geometry.setDrawRange(0, step === 1 && !still ? Math.floor((c * Math.min(1, Math.max(0, t - 0.2) / 2.2)) / 6) * 6 : Infinity); m.material.opacity = S.ink; m.visible = S.ink > 0.01 && !(tall && m === sideV); }); const wo = step === 1 ? Math.max(0, Math.min(1, (t - 1.7) / 0.7)) * S.ink : S.ink * (step === 2 ? 1 : 0.6); words.visible = wo > 0.01; words.children.forEach((m) => { m.material.opacity = wo; m.visible = !(tall && m.userData.side); });
    part.visible = S.reveal > -36.5; uni.uReveal.value = S.reveal; uni.uCut.value = S.cut; uni.uScan.value = S.scan; uni.uEdge.value = step === 4 || step === 3 ? 0.02 : 0.35; uni.uRot.value.set(Math.cos(angle), Math.sin(angle)); S.dim = toward(S.dim, step === 3 ? 0.3 : 1, f); uni.uDim.value = S.dim;
    cam.position.copy(eye); cam.lookAt(look); cam.setViewOffset(pw, ph, -pad[0] * pw, pad[1] * ph, pw, ph); cam.updateMatrixWorld(); world.updateMatrixWorld(true); uni.uCam.value.copy(cam.position).applyMatrix4(spin.matrixWorld.clone().invert()); uni.uM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(spin.matrixWorld); uni.uPix.value = (2 * Math.tan((12 * Math.PI) / 180)) / rt.height;
    gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(null); post.material.uniforms.px.value.set(1 / rt.width, 1 / rt.height); post.material.uniforms.asp.value = cam.aspect; gl.render(post, flat);
  }
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h || dead) return; const r = fine * Math.min(devicePixelRatio || 1, 1.75, Math.sqrt((w < 768 ? 9e5 : 1.5e6) / (w * h))); pw = w; ph = h; gl.setPixelRatio(r); gl.setSize(w, h, false); rt.setSize(Math.round(w * r), Math.round(h * r)); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!live) draw(0); };
  const loop = (t) => { id = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; draw(dt); lag = Math.max(0, lag + (dt > 0.024 ? 1 : -0.6)); if (lag > 40 && fine > 0.55) { fine *= 0.82; lag = 0; size(); } };
  const run = (on) => { on = on && !document.hidden && !still && !dead; if (on === live) return; live = on; if (on) { last = performance.now(); id = requestAnimationFrame(loop); } else cancelAnimationFrame(id); };
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; run(seen); }).observe(host); document.addEventListener("visibilitychange", () => run(seen)); new ResizeObserver(size).observe(host);
  if (matchMedia("(hover: hover)").matches) host.parentElement.addEventListener("pointermove", (e) => { const b = host.getBoundingClientRect(); mx = ((e.clientX - b.left) / b.width) * 2 - 1; my = ((e.clientY - b.top) / b.height) * 2 - 1; });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; run(false); opt.onLost?.(); });
  size();
  return { canvas, ops, total: tr.total, get step() { return step; }, get fine() { return fine; }, setPad: (x, y) => { pad = [x, y]; if (!live) draw(0); }, setStep: (n) => { if (n === step) return; step = n; at = 0; if (!live) draw(0); }, jump: (t) => { at = t; }, draw };
}

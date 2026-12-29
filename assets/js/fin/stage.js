// 금융투자 장면. 금속 블록 3,680개가 스크롤 값 0~5를 따라 시장, 캔들 차트, 봉인된 기록, 바뀐 기록, 기록의 탑, 금고로 모양을 바꾼다.
import * as T from "../../vendor/three/three.module.min.js";
const V3 = (x, y, z) => new T.Vector3(x, y, z), COLS = 80, ROWS = 46, N = COLS * ROWS, REC = 32, FORMS = 6, BAD = 3, TAU = Math.PI * 2, CELL = [680, 246], ACROSS = 3;
const TINT = { steel: 0, pale: 1, mint: 2, gold: 3, red: 4, plate: 5 };

/* ---------- 여섯 가지 모양: 블록마다 위치·빛, 크기·색, 회전 ---------- */
function forms() {
  const D = new Float32Array(N * FORMS * 3 * 4), q = new T.Quaternion(), e = new T.Euler(), m4 = new T.Matrix4(); let s = 11; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const put = (f, i, p, z, tint, glow = 0, rot = null) => { let o = (f * 3 * N + i) * 4; D[o] = p[0]; D[o + 1] = p[1]; D[o + 2] = p[2]; D[o + 3] = glow; o += N * 4; D[o] = z[0] / 2; D[o + 1] = z[1] / 2; D[o + 2] = z[2] / 2; D[o + 3] = tint; o += N * 4; if (!rot) q.identity(); else if (rot.isQuaternion) q.copy(rot); else q.setFromEuler(e.set(...rot)); D[o] = q.x; D[o + 1] = q.y; D[o + 2] = q.z; D[o + 3] = q.w; };
  /* 격자 칸을 기록 32개가 먼저 고른다 */
  const cells = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push([c, r]); const mine = (c, r) => r === 8 && c >= 32 && c < 64, order = [...cells.filter(([c, r]) => mine(c, r)), ...cells.filter(([c, r]) => !mine(c, r))];
  /* 주가: 줄마다 다른 흐름 */
  const wave = (x, y) => Math.sin(x * 0.17 + y * 0.11) * 0.5 + Math.sin(x * 0.07 - y * 0.23 + 1.7) * 0.6 + Math.sin(x * 0.31 + y * 0.37 + 4) * 0.25; const price = Array.from({ length: ROWS / 2 }, () => { let v = rnd() * 2 - 1, k = 0; return Array.from({ length: COLS + 1 }, () => { k = k * 0.55 + (rnd() - 0.47) * 0.95; v += k; return v; }); });
  order.forEach(([c, r], i) => {
    const x = (c - 39.5) * 1.1, z = 11 - r * 1.12, rec = i < REC, far = r / ROWS, up = Math.max(0, wave(c, r) + 0.55), h = 0.35 + Math.pow(up, 1.9) * (2 + far * 5.5) + rnd() * 0.45 + (rec ? 1.6 : 0), lit = rnd() < 0.02;
    put(0, i, [x, h / 2, z], [0.86, h, 0.86], rec ? TINT.gold : lit ? (rnd() < 0.6 ? TINT.gold : TINT.pale) : TINT.steel, rec ? 0.42 : lit ? 0.34 : 0);
    /* 캔들: 짝수 줄은 몸통, 홀수 줄은 꼬리 */
    const k = r >> 1, P = price[k], a = P[c], b = P[c + 1], hi = Math.max(a, b), lo = Math.min(a, b), body = r % 2 === 0, sea = 6.6 + Math.sin(k * 1.3) * 1.4 - (k === 4 ? 0.6 : 0), kk = (k + ROWS / 2 - 4) % (ROWS / 2), zz = 5 - kk * 3.1, rise = b >= a, front = kk === 0;
    if (body) put(1, i, [x, sea + (hi + lo) / 2, zz], [0.74, hi - lo + 0.16, 0.74], rise ? TINT.gold : TINT.pale, front ? (rise ? 0.3 : 0.1) : 0.015); else { const t1 = hi + 0.2 + rnd() * 0.8, t0 = lo - 0.2 - rnd() * 0.8; put(1, i, [x, sea + (t1 + t0) / 2, zz], [0.1, t1 - t0, 0.1], front ? (rise ? TINT.gold : TINT.pale) : TINT.steel, front ? (rise ? 0.3 : 0.1) : 0.01); }
  });
  /* 봉인: 판 하나마다 114개의 블록이 테를 이룬다 */
  const rim = (u, w, h) => { const L = 2 * (w + h); let d = u * L; if (d < w) return [-w / 2 + d, h / 2, 0]; d -= w; if (d < h) return [w / 2, h / 2 - d, 1]; d -= h; if (d < w) return [w / 2 - d, -h / 2, 0]; return [-w / 2, -h / 2 + d - w, 1]; };
  const chain = (r) => ({ p: V3(-1.2 - r * 1.32 + Math.sin(r * 0.23) * 2.4, 0.2 + r * 0.66, 2 - r * 4.1), q: new T.Quaternion().setFromEuler(new T.Euler(-0.05, 0.34 + Math.sin(r * 0.23) * 0.05, 0)) }), per = (N - REC) / REC, v = V3(0, 0, 0), qa = new T.Quaternion();
  for (let r = 0; r < REC; r++) {
    const A = chain(r), bad = r === BAD, after = r > BAD; put(2, r, A.p.toArray(), [7.2, 2.6, 0.24], TINT.plate, r === 0 ? 0.3 : 0.12, A.q);
    const tilt = after ? [(rnd() - 0.5) * 0.24, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.2] : [0, 0, 0], shift = after ? [(rnd() - 0.5) * 1.3, (rnd() - 0.5) * 1.1, 0] : r === 0 ? [0, -4.2, 1] : [0, 0, 0], bq = A.q.clone().multiply(qa.setFromEuler(e.set(...(bad ? [0.1, -0.2, -0.09] : tilt)))), bp = bad ? A.p.clone().add(V3(2.3, 2.5, 4.4)) : A.p.clone().add(V3(...shift)); put(3, r, bp.toArray(), [7.2, 2.6, 0.24], bad ? TINT.red : after ? TINT.steel : TINT.plate, bad ? 0.42 : after ? 0 : 0.2, bq);
    for (let j = 0; j < per; j++) {
      const i = REC + r * per + j, [x, y, side] = rim((j + 0.5) / per, 8.7, 4.1), z = side ? [0.2, 0.19, 0.62] : [0.19, 0.2, 0.62]; v.set(x, y, 0).applyQuaternion(A.q).add(A.p); put(2, i, v.toArray(), z, j % 19 === 0 ? TINT.gold : TINT.steel, j % 19 === 0 ? 0.5 : 0, A.q);
      if (bad) { const a = rnd() * TAU, u = rnd() * 2 - 1, d = 2.2 + Math.pow(rnd(), 0.6) * 5.2, w = Math.sqrt(1 - u * u); put(3, i, [A.p.x + 1.4 + x * 0.45 + d * w * Math.cos(a), A.p.y + 0.4 + y * 0.45 + d * u * 0.8, A.p.z + 1.5 + d * w * Math.sin(a) * 0.7], z, rnd() < 0.42 ? TINT.red : TINT.steel, 0.55, [rnd() * 6, rnd() * 6, rnd() * 6]); }
      else { v.set(x + shift[0], y + shift[1], 0).applyQuaternion(after ? bq : A.q).add(A.p); put(3, i, v.toArray(), z, j % 19 === 0 ? (after ? TINT.gold : TINT.mint) : TINT.steel, j % 19 === 0 ? (after ? 0.35 : 0.7) : 0, after ? bq : A.q); }
    }
  }
  /* 기록의 탑: 나선으로 쌓인 판과 바닥의 시계 눈금 */
  for (let r = 0; r < REC; r++) { const a = ((r - BAD) / 8) * TAU, R = 9.8; put(4, r, [Math.sin(a) * R, 3.1 + r * 0.44, Math.cos(a) * R], [7.2, 2.6, 0.24], r === BAD ? TINT.mint : TINT.plate, r === BAD ? 0.35 : 0.14, [0, a, 0]); }
  { const rings = 9, rad = (i) => 13.4 + i * 2.05, all = Array.from({ length: rings }, (_, i) => rad(i)).reduce((a, b) => a + b); let i = REC; for (let k = 0; k < rings; k++) { const n = k === rings - 1 ? N - i : Math.round(((N - REC) * rad(k)) / all); for (let j = 0; j < n; j++, i++) { const a = (j / n) * TAU, big = j % 12 === 0, lit = big && k % 3 === 0; put(4, i, [Math.sin(a) * rad(k), big ? 0.12 : 0, Math.cos(a) * rad(k)], [big ? 0.14 : 0.08, big ? 0.4 : 0.16, big ? 1.6 : 1.0], lit ? TINT.gold : TINT.steel, lit ? 0.5 : 0, [0, a, 0]); } } }
  /* 금고: 둥근 문, 빗장 32개, 둘레의 벽 */
  for (let r = 0; r < REC; r++) { const a = ((r + 0.5) / REC) * TAU; put(5, r, [Math.sin(a) * 11.5, Math.cos(a) * 11.5, 0.9], [0.62, 3.6, 0.62], TINT.gold, 0.12, [0, 0, -a]); }
  { let i = REC; const door = [[0.9, 12, 1.2, 2.4], [2.2, 40, 0.5, 1.2], [3.4, 24, 1.2, 1.9], [4.75, 60, 1.2, 1.0], [6.1, 90, 1.2, 1.5], [7.3, 72, 0.9, 0.9], [8.4, 150, 1.0, 1.7], [9.6, 120, 1.1, 1.1], [10.7, 220, 0.8, 2.0]]; for (const [R, n, len, dep] of door) for (let j = 0; j < n; j++, i++) { const a = (j / n) * TAU, lit = (R === 2.2) || (R === 7.3 && j % 6 === 0); put(5, i, [Math.sin(a) * R, Math.cos(a) * R, dep / 2 - 0.4], [((TAU * R) / n) * 0.94, len, dep], lit ? TINT.mint : TINT.steel, lit ? 0.8 : 0, [0, 0, -a]); }
    for (const [R, n, z, dep] of [[12.6, 260, 0.9, 2.6], [13.5, 260, 0.35, 3.2]]) for (let j = 0; j < n; j++, i++) { const a = (j / n) * TAU; put(5, i, [Math.sin(a) * R, Math.cos(a) * R, z - dep / 2], [((TAU * R) / n) * 0.96, 0.82, dep], TINT.steel, 0, [0, 0, -a]); }
    const left = N - i, wall = []; for (let y = -26; y <= 26; y++) for (let x = -44; x <= 44; x++) { const X = x * 1.36, Y = y * 1.36, d = Math.hypot(X, Y); if (d > 14.3) wall.push([d, X, Y]); } wall.sort((a, b) => a[0] - b[0]); for (let j = 0; j < left; j++, i++) { const [, X, Y] = wall[j], lit = rnd() < 0.008; put(5, i, [X, Y, -1.5 + rnd() * 0.5], [1.26, 1.26, 1.4], lit ? TINT.gold : TINT.steel, lit ? 0.3 : 0); } }
  return D;
}

/* 모서리가 둥근 상자: 모서리 부호 + 법선. 크기가 달라도 모따기 폭이 같다 */
function boxGeometry() {
  const P = [], C = [], I = [], us = [[-1, -1], [-1, 0], [1, 0], [1, 1]]; const axes = [[0, 1, 2, 1], [1, 0, 2, -1], [2, 1, 0, 1], [1, 2, 0, -1], [0, 2, 1, -1], [2, 0, 1, 1]];
  for (const [a, b, c, sgn] of axes) { const o = P.length / 3; for (const [sv, ov] of us) for (const [su, ou] of us) { const n = [0, 0, 0], k = [0, 0, 0]; n[a] = ou; n[b] = ov; n[c] = sgn; k[a] = su; k[b] = sv; k[c] = sgn; const l = Math.hypot(...n); P.push(...n.map((x) => x / l)); C.push(...k); } for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const i = o + y * 4 + x; I.push(i, i + 1, i + 5, i, i + 5, i + 4); } }
  const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("corner", new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.instanceCount = N; return g;
}

const VERT = `precision highp float; precision highp int; precision highp sampler2D;
  in vec3 corner; uniform sampler2D uD; uniform float uV, uTime, uTower, uDoor, uPulse; out vec3 vN, vW, vL; out vec4 vC; flat out vec4 vI; out vec2 vUv;
  vec4 qm(vec4 a, vec4 b){ return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); } vec3 qr(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  float hs(float n){ return fract(sin(n * 127.1) * 43758.5453); }
  vec3 tint(float k){ return k < .5 ? vec3(.2, .2, .21) : k < 1.5 ? vec3(.74, .76, .8) : k < 2.5 ? vec3(.2, .86, .64) : k < 3.5 ? vec3(.95, .6, .25) : k < 4.5 ? vec3(.86, .1, .06) : vec3(.085, .086, .095); }
  void load(int f, int i, float id, out vec3 p, out vec3 z, out vec4 q, out vec4 c){
    vec4 a = texelFetch(uD, ivec2(i, f * 3), 0), b = texelFetch(uD, ivec2(i, f * 3 + 1), 0); q = texelFetch(uD, ivec2(i, f * 3 + 2), 0); p = a.xyz; z = b.xyz; c = vec4(tint(b.w), a.w);
    if (f == 0) { float w = 1. + .3 * sin(uTime * .8 + p.x * .33 + p.z * .21) + .14 * sin(uTime * 1.7 + p.x * .9 - p.z * .5); z.y *= w; p.y = z.y; }
    if (f == 1) p.y += .22 * sin(uTime * .7 + p.x * .16 + p.z * .4);
    if (f == 2) { float r = id < ${REC}. ? id : floor((id - ${REC}.) / ${(N - REC) / REC}.), g = exp(-pow(r - uPulse, 2.) * 1.6); c.w += g * (id < ${REC}. ? .35 : .5); c.rgb = mix(c.rgb, vec3(.24, .95, .72), id < ${REC}. ? 0. : g * .8); }
    if (f == 3 && c.w > .5 && b.w != 2.) { p += .25 * vec3(sin(uTime * .6 + id), cos(uTime * .5 + id * 2.), sin(uTime * .4 + id * 3.)); q = normalize(qm(vec4(sin(uTime * .1 + id) * vec3(.6, .5, .6), 1.), q)); }
    if (f == 4) { float a2 = (id < ${REC}. ? uTower : -uTower * .35) * .5; vec4 g = vec4(0., sin(a2), 0., cos(a2)); p = qr(g, p); q = qm(g, q); }
    if (f == 5 && length(p.xy) < 11.2) { float a2 = uDoor * (length(p.xy) > 5.4 ? -.5 : 1.) * .5; vec4 g = vec4(0., 0., sin(a2), cos(a2)); p = qr(g, p); q = qm(g, q); }
    if (f == 5 && id < ${REC}.) p.xy *= 1. + .085 * smoothstep(4.55, 4.95, uV);
  }
  void main(){
    int i = gl_InstanceID; float id = float(i), v = clamp(uV, 0., ${FORMS - 1}.), f = min(floor(v), ${FORMS - 2}.), h = hs(id); vec3 pa, pb, za, zb; vec4 qa, qb, ca, cb; load(int(f), i, id, pa, za, qa, ca); load(int(f) + 1, i, id, pb, zb, qb, cb);
    float rec = id < ${REC}. ? 1. : 0., lag = rec > .5 ? id * .008 : h * .42, k = clamp((v - f) * 1.45 - lag, 0., 1.); k = k * k * (3. - 2. * k); if (dot(qa, qb) < 0.) qb = -qb;
    float arc = sin(k * 3.14159); vec3 dir = vec3(hs(id + 3.) - .5, hs(id + 7.) - .3, hs(id + 11.) - .5); vec3 p = mix(pa, pb, k) + dir * arc * (rec > .5 ? 2. : f == 2. ? 1.2 : f == 4. ? 1.4 : 5.), z = mix(za, zb, k); vec4 q = normalize(mix(qa, qb, k) + vec4(dir * arc * (rec > .5 ? .25 : f == 0. ? .5 : f == 4. ? .2 : 1.4), 0.)); vC = mix(ca, cb, k); vC.a += arc * .08;
    float r = min(min(z.x, min(z.y, z.z)) * .42, .055); vec3 loc = corner * (z - r) + position * r, w = p + qr(q, loc); vL = loc; vN = qr(q, position); vW = w; vI = vec4(id, rec * smoothstep(1.55, 1.95, v) * (1. - smoothstep(4.1, 4.4, v)), h, z.y * 2.); vUv = loc.xy / z.xy * .5 + .5; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
  }`;
const FRAG = `precision highp float; precision highp int; in vec3 vN, vW, vL; in vec4 vC; flat in vec4 vI; in vec2 vUv; out vec4 o; uniform sampler2D uText; uniform float uV, uTime, uFog; uniform vec3 uLamp;
  float bx(vec2 q, vec2 b, float s){ vec2 e = smoothstep(b + s, b - s, abs(q)); return e.x * e.y; }
  float lamp(vec3 d, vec3 L, vec3 U, vec2 b, float s){ float k = dot(d, L); if (k <= .02) return 0.; vec3 V = cross(L, U); return bx(vec2(dot(d, U), dot(d, V)) / k, b, s); }
  vec3 env(vec3 d, float s){ vec3 c = mix(vec3(.01, .0095, .009), vec3(.1, .1, .108), smoothstep(-.4, 1., d.y));
    c += vec3(2.3, 2.2, 2.05) * lamp(d, normalize(vec3(.2, 1., -.35)), vec3(1., 0., 0.), vec2(1.3, .3), s); c += vec3(1.5, 1.5, 1.56) * lamp(d, normalize(vec3(-.8, .3, .6)), vec3(0., 1., 0.), vec2(1.1, .22), s);
    c += vec3(3., 1.55, .55) * lamp(d, normalize(vec3(.95, .12, .1)), vec3(0., 1., 0.), vec2(.9, .22), s); c += vec3(.5, .58, .74) * lamp(d, normalize(vec3(.1, .1, -1.)), vec3(1., 0., 0.), vec2(1.6, .16), s); return c; }
  vec3 spot(vec3 L, vec3 c, vec3 n, vec3 v, vec3 F){ vec3 l = L - vW; float d = length(l); l /= d; float h = max(dot(n, normalize(l + v)), 0.); return c * F * (pow(h, 14.) * 1.1 + max(dot(n, l), 0.) * .16) / (1. + d * d * .0022); }
  void main(){
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW), r = reflect(-v, n); float nv = max(dot(n, v), 0.), id = vI.x; vec3 base = vC.rgb; float plate = smoothstep(.02, .0, abs(base.b - .095) + abs(base.r - .085)); vec2 bq = abs(n.y) > .7 ? vL.xz : abs(n.x) > .7 ? vL.zy : vL.xy; float gr = fract(sin(dot(floor(bq * vec2(9., 210.)), vec2(12.99, 78.23))) * 43758.5) - .5, gf = clamp(26. / length(cameraPosition - vW) - .35, 0., 1.); n = normalize(n + vec3(.0, gr * .05, gr * .03) * gf * (1. - plate)); r = reflect(-v, n); float metal = mix(.2 + .1 * fract(vI.z * 7.3), .07, plate);
    vec3 f0 = base * mix(.55, 1.05, vI.z); vec3 F = f0 + (1. - f0) * pow(1. - nv, 5.) * .6; vec3 col = (env(r, metal) * .85 + env(normalize(mix(r, n, .6)), .7) * .35) * F + f0 * (.03 + .07 * max(n.y, 0.));
    col += spot(uLamp + vec3(-13., 15., 13.), vec3(2.3, 2.2, 2.1), n, v, F) + spot(uLamp + vec3(17., 5., 9.), vec3(3.2, 1.75, .7), n, v, F);
    float ground = uV < 1. ? mix(smoothstep(-.2, 3.2, vW.y), 1., clamp(uV * 1.6, 0., 1.)) : 1.; col *= mix(.12, 1., ground); float top = uV < 1. ? smoothstep(-.35, .0, vL.y - vI.w * .5 + .1) : 1.; col += base * vC.a * mix(1.35, mix(.25, 1.6, top), step(uV, .6));
    if (vI.y > .01) { float cell = abs(id - ${BAD}.) < .5 && uV > 2.45 && uV < 3.6 ? ${REC}. : id; vec2 c = vec2(mod(cell, ${ACROSS}.), floor(cell / ${ACROSS}.)), g = vec2(${ACROSS}., ${Math.ceil((REC + 1) / ACROSS)}.); float face = step(.5, dot(n, n) * step(.11, abs(vL.z))) * step(.9, vL.z / max(abs(vL.z), 1e-3)); vec3 t = texture(uText, vec2((c.x + vUv.x) / g.x, 1. - (c.y + 1. - vUv.y) / g.y)).rgb; col = mix(col, col * .55, face * vI.y); col += (vec3(1.) * t.r + vec3(.6, .59, .58) * t.g + vec3(.3, 1.25, .9) * t.b) * face * vI.y * 1.15; }
    float d = length(cameraPosition - vW), fog = exp(-pow(d / uFog, 2.4)); o = vec4(col * fog, 1.); }`;

export function createStage(host, opt = {}) {
  let gl; try { gl = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); } catch { return null; }
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, canvas = gl.domElement; host.append(canvas); gl.autoClear = false; gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping;
  const cam = new T.PerspectiveCamera(30, 1, 1, 400), scene = new T.Scene(), HF = { type: T.HalfFloatType }, rt = new T.WebGLRenderTarget(4, 4, { ...HF, samples: 4, depthTexture: new T.DepthTexture(4, 4, T.UnsignedIntType) }), half = new T.WebGLRenderTarget(4, 4, HF), blur = [new T.WebGLRenderTarget(4, 4, HF), new T.WebGLRenderTarget(4, 4, HF)];
  const data = new T.DataTexture(forms(), N, FORMS * 3, T.RGBAFormat, T.FloatType); data.needsUpdate = true;
  const sheet = document.createElement("canvas"); sheet.width = CELL[0] * ACROSS; sheet.height = CELL[1] * Math.ceil((REC + 1) / ACROSS); const text = new T.CanvasTexture(sheet); text.anisotropy = 8;
  const U = { uD: { value: data }, uText: { value: text }, uV: { value: 0 }, uTime: { value: 0 }, uTower: { value: 0 }, uDoor: { value: 0 }, uPulse: { value: 0 }, uFog: { value: 60 }, uLamp: { value: V3(0, 0, 0) } };
  const mesh = new T.Mesh(boxGeometry(), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: T.DoubleSide })); mesh.frustumCulled = false; scene.add(mesh);

  /* 후처리: 틈새 그늘, 초점 흐림, 번짐 */
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; const vs = `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
  const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: vs, fragmentShader }), K = { near: { value: 1 }, far: { value: 400 }, tan: { value: new T.Vector2() }, px: { value: new T.Vector2() } }, LIN = `uniform float near, far; float lin(float z){ return near * far / (far - z * (far - near)); }`;
  const aoP = pass({ d: { value: rt.depthTexture }, c: { value: rt.texture }, ...K }, `uniform sampler2D d, c; uniform vec2 tan, px; varying vec2 v; ${LIN} vec3 at(vec2 u){ return vec3((u * 2. - 1.) * tan, -1.) * lin(textureLod(d, u, 0.).x); }
    void main(){ float z0 = texture2D(d, v).x; vec3 col = vec3(0.); for (int i = 0; i < 4; i++) col += min(texture2D(c, v + px * (vec2(float(i / 2), mod(float(i), 2.)) - .5)).rgb, 6.) * .25; if (z0 > .9999) { gl_FragColor = vec4(col, 1.); return; } vec3 p = at(v), a = at(v + vec2(px.x, 0.)) - p, a2 = p - at(v - vec2(px.x, 0.)), b = at(v + vec2(0., px.y)) - p, b2 = p - at(v - vec2(0., px.y)); if (abs(a2.z) < abs(a.z)) a = a2; if (abs(b2.z) < abs(b.z)) b = b2; vec3 n = normalize(cross(a, b));
      float o = 0., t = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.2832, R = 1.5; for (int i = 0; i < 10; i++) { float s = (float(i) + .5) / 10., g = t + float(i) * 2.4; vec2 w = vec2(cos(g), sin(g)) * s * R / (-p.z * tan); vec3 q = at(v + w * .5) - p; float l = length(q); o += max(0., dot(q, n) / (l + .02) - .1) * smoothstep(R * 1.7, 0., l); } gl_FragColor = vec4(col, clamp(1. - o * .22, 0., 1.)); }`);
  const blP = pass({ t: { value: null }, dir: { value: new T.Vector2() } }, `uniform sampler2D t; uniform vec2 dir; varying vec2 v; void main(){ vec4 c = texture2D(t, v) * .2; for (int i = 1; i < 5; i++) { float f = float(i) * 1.6, w = i == 1 ? .17 : i == 2 ? .12 : i == 3 ? .07 : .04; c += (texture2D(t, v + dir * f) + texture2D(t, v - dir * f)) * w; } gl_FragColor = c; }`);
  const outP = pass({ c: { value: rt.texture }, h: { value: half.texture }, b: { value: blur[0].texture }, d: { value: rt.depthTexture }, focus: { value: 20 }, soft: { value: 1 }, asp: { value: 1 }, warn: { value: 0 }, ...K }, `uniform sampler2D c, h, b, d; uniform vec2 px; uniform float focus, soft, asp, warn; varying vec2 v; ${LIN}
    vec3 tone(vec3 x){ x = max(x, 0.); x = x * (1. + x * .1) / (1. + x * .66) * 1.24; float g = dot(x, vec3(.3, .59, .11)); x = mix(x, x * mix(vec3(.94, .98, 1.08), vec3(1.05, 1., .92), smoothstep(.02, .5, g)), .7); x = mix(x, x * x * (3. - 2. * x), .28); return pow(max(x, 0.), vec3(.4545)); }
    void main(){ float z = texture2D(d, v).x, l = lin(z); vec4 s = texture2D(c, v), B = texture2D(b, v); float ao = 0., w = 0.; for (int i = 0; i < 9; i++) { vec2 q = (vec2(mod(float(i), 3.), float(i / 3)) - 1.) * px * 2.; float e = 1. / (.06 * l + abs(lin(textureLod(d, v + q, 0.).x) - l)); ao += textureLod(h, v + q, 0.).a * e; w += e; } ao /= w; float coc = clamp((abs(l - focus) - focus * .16) / (focus * .9), 0., 1.) * soft; if (z > .9999) coc = .55; vec3 col = s.rgb * mix(ao, 1., .1); vec3 far = B.rgb * mix(B.a, 1., .3); col = mix(col, far, coc * .9);
      col += max(B.rgb - .2, 0.) * .46; vec2 q = (v - vec2(.64, .56)) * vec2(asp, 1.); col += (1. - s.a) * mix(mix(vec3(.021, .019, .017), vec3(.05, .013, .01), warn), vec3(.0028, .0027, .0026), smoothstep(0., .9, length(q))); vec2 e = v - .5; col *= 1. - dot(e, e) * .7; vec3 o = tone(col); o += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) * .016; gl_FragColor = vec4(o, 1.); }`);

  /* 카메라: 장면마다 눈과 시선, 넓은 화면과 긴 화면 */
  const WIDE = [[[-17, 11.5, 31], [3, 1.4, -6], 78], [[-15, 7.4, 23], [5, 6, -2], 52], [[11.5, 4.8, 17.5], [-3.6, 0.5, -6], 80], [[6.8, 5.6, 12.6], [-2, 2.4, -8], 60], [[9, 17.5, 38], [0, 4.6, 0], 86], [[-23, 10, 54], [0, -1.5, 0], 120]], TALL = [[[-15, 15, 40], [1, 1, -6], 92], [[-13, 12, 40], [3, 6.4, -4], 84], [[11.6, 8.5, 34], [-4.2, 1.4, -5], 100], [[8, 8, 31], [-1.9, 2.4, -6], 86], [[10, 24, 58], [0, 4, 0], 120], [[-26, 13, 84], [0, 0, 0], 170]];
  const tall = () => cam.aspect < 0.9, eye = V3(0, 0, 0), look = V3(0, 0, 0), e2 = V3(0, 0, 0), l2 = V3(0, 0, 0), ease = (x) => x * x * (3 - 2 * x); let v = 0, goal = 0, raw = 0, rawS = 0, clock = 0, pad = [0.12, 0.05], pw = 0, ph = 0, dead = false, live = false, seen = true, id = 0, last = 0, fine = 1, lag = 0, mx = 0, my = 0, sx = 0, sy = 0, first = true;
  const draw = (dt) => {
    clock += dt; const k = still || first ? 1 : 1 - Math.exp(-dt * 7), slow = still || first ? 1 : 1 - Math.exp(-dt * 2.4); v += (goal - v) * k; rawS += (raw - rawS) * k; sx += (mx - sx) * slow; sy += (my - sy) * slow; const f = Math.min(FORMS - 2, Math.floor(v)), t = ease(Math.min(1, v - f)), C = tall() ? TALL : WIDE, A = C[f], B = C[f + 1];
    e2.fromArray(A[0]).lerp(l2.fromArray(B[0]), t); eye.copy(e2); e2.fromArray(A[1]).lerp(l2.fromArray(B[1]), t); look.copy(e2); const part = rawS - Math.round(rawS), out = Math.sin(t * Math.PI); l2.copy(eye).sub(look); const yaw = part * -0.3 + sx * -0.05, dist = 1 + out * 0.12 - part * 0.12, c = Math.cos(yaw), s = Math.sin(yaw); eye.set(look.x + (l2.x * c + l2.z * s) * dist, look.y + l2.y * (dist - sy * 0.12) + out * 1.2, look.z + (l2.z * c - l2.x * s) * dist);
    cam.position.copy(eye); cam.lookAt(look); cam.setViewOffset(pw, ph, -pad[0] * pw, pad[1] * ph, pw, ph); U.uLamp.value.copy(look); U.uLamp.value.x += sx * 9; U.uLamp.value.y -= sy * 6; U.uV.value = v; U.uTime.value = clock; U.uTower.value = -(rawS - 4) * 3.4 * (Math.abs(rawS - 4) > 0.06 ? 1 : 0.4) + (still ? 0 : Math.sin(clock * 0.35) * 0.05); U.uDoor.value = (rawS - 5) * 3 + clock * 0.05; U.uPulse.value = still ? 5 : (clock * 5.5) % 40; U.uFog.value = A[2] + (B[2] - A[2]) * t;
    const O = outP.uniforms; O.focus.value = l2.length() * dist * (f + t > 1.6 && f + t < 3.6 ? 0.86 : 0.98); O.soft.value = 0.85; O.asp.value = cam.aspect; O.warn.value = Math.max(0, 1 - Math.abs(v - 3) * 1.6); const th = Math.tan((cam.fov * Math.PI) / 360); K.tan.value.set(th * cam.aspect, th); K.px.value.set(1 / rt.width, 1 / rt.height);
    const full = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(quad, flat); }; gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); full(aoP, half); blP.uniforms.t.value = half.texture; blP.uniforms.dir.value.set(1 / blur[0].width, 0); full(blP, blur[1]); blP.uniforms.t.value = blur[1].texture; blP.uniforms.dir.value.set(0, 1 / blur[0].height); full(blP, blur[0]); full(outP, null); first = false;
  };
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h || dead) return; const r = fine * Math.min(devicePixelRatio || 1, 1.75, Math.sqrt((w < 768 ? 8e5 : 1.6e6) / (w * h))); pw = w; ph = h; gl.setPixelRatio(r); gl.setSize(w, h, false); const W = Math.round(w * r), H = Math.round(h * r); rt.setSize(W, H); half.setSize(W >> 1, H >> 1); blur.forEach((b) => b.setSize(W >> 2, H >> 2)); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!live) draw(0); };
  const loop = (t) => { id = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; draw(dt); lag = Math.max(0, lag + (dt > 0.024 ? 1 : -0.6)); if (lag > 40 && fine > 0.55) { fine *= 0.82; lag = 0; size(); } }, run = (on) => { on = on && !document.hidden && !still && !dead; if (on === live) return; live = on; if (on) { last = performance.now(); id = requestAnimationFrame(loop); } else cancelAnimationFrame(id); };
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; run(seen); }).observe(host); document.addEventListener("visibilitychange", () => run(seen)); new ResizeObserver(size).observe(host);
  if (matchMedia("(hover: hover)").matches) host.parentElement.addEventListener("pointermove", (e) => { const b = host.getBoundingClientRect(); mx = ((e.clientX - b.left) / b.width) * 2 - 1; my = ((e.clientY - b.top) / b.height) * 2 - 1; });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; run(false); opt.onLost?.(); });

  /** 판에 적는 글. 빨강 채널은 본문, 초록은 작은 글, 파랑은 봉인값 */
  const setText = (rows) => { const g = sheet.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, sheet.width, sheet.height); g.globalCompositeOperation = "lighter"; g.textBaseline = "alphabetic"; const face = "Pretendard Variable, Pretendard, sans-serif"; rows.forEach((r, i) => { const x = (i % ACROSS) * CELL[0] + 40, y = Math.floor(i / ACROSS) * CELL[1]; g.fillStyle = "#0f0"; g.font = `500 27px ${face}`; g.fillText(r.small, x, y + 58); g.fillStyle = "#f00"; let s = 47; do g.font = `500 ${s--}px ${face}`; while (g.measureText(r.text).width > CELL[0] - 80 && s > 24); g.fillText(r.text, x, y + 122); g.fillStyle = "#0f0"; g.font = "500 25px ui-monospace, Consolas, monospace"; g.fillText(r.prev, x, y + 200); g.fillStyle = r.bad ? "#f00" : "#00f"; g.fillText(r.now, x + 300, y + 200); }); g.globalCompositeOperation = "source-over"; text.needsUpdate = true; if (!live) draw(0); };
  size();
  return { canvas, REC, BAD, setText, draw, get fine() { return fine; }, setPad: (x, y) => { pad = [x, y]; if (!live) draw(0); }, setStep: (n, r) => { goal = n; raw = r; if (!live) { v = n; rawS = r; draw(0); } } };
}

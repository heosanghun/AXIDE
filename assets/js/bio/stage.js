// 바이오·신물질 연구 장면. 스크롤 값 0~4가 카메라를 사슬, 앙상블, 단백질 포켓, 에너지 지형, 결정으로 옮긴다.
import * as T from "../../vendor/three/three.module.min.js";
import { chain, dipeptide, random, surface } from "./molecule.js?v=20261229f";

export const STATES = { beta: [-72.8, 153.4], alphaR: [-77.6, -15], alphaL: [52.3, 32.8] };
const V3 = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v) => { v = clamp(v); return v * v * (3 - 2 * v); }, bell = (s, a, b, c, d) => ease((s - a) / (b - a)) * (1 - ease((s - c) / (d - c))), wrap = (v) => ((((v + 180) % 360) + 360) % 360) - 180;

const LIGHT = /* glsl */ `
  #ifndef SPEC
  #define SPEC .22
  #endif
  uniform float uMood, uFog0, uFog1; uniform vec3 uBg;
  // 0 파랑, 1 옅은 파랑, 2 민트, 3 흰색에 가까운 수소, 4 짙은 남색
  vec3 tone(float t) { return t < .5 ? vec3(.46,.55,1.) : t < 1.5 ? vec3(.74,.80,1.) : t < 2.5 ? vec3(.22,1.,.70) : t < 3.5 ? vec3(.92,.94,1.) : vec3(.20,.20,.95); }
  vec3 shade(vec3 n, vec3 v, vec3 base, float ao, float dist) {
    vec3 key = normalize(vec3(-.5,.74,.46)), back = normalize(vec3(.8,-.15,-.35)); float d = clamp(dot(n,key)*.56+.44, 0., 1.), nv = max(dot(n,v),0.), rim = pow(1.-nv,3.2), sp = pow(max(dot(n,normalize(key+v)),0.),46.), sat = smoothstep(.02,.5,base.b-base.r);
    vec3 low = mix(vec3(.002,.004,.03), base*base*base*.10, .5), mid = base * base * mix(vec3(.30), vec3(.16,.24,.78), sat * step(base.g, base.b)), c = mix(low, mid, smoothstep(.02,.52,d)); c = mix(c, base*.92, smoothstep(.42,1.02,d));
    c *= mix(.16,1.,ao*ao); c += base * base * rim * (.22 + .75*max(dot(n,back),0.)) * mix(.3,1.,ao) + sp*SPEC*ao;
    float g = dot(c, vec3(.3,.45,.25)); c = mix(g * g * .55 + g * vec3(.30,.31,.34), c, uMood);
    return mix(c, uBg, smoothstep(uFog0, uFog1, dist)); }`;

/** @returns null이면 이 브라우저는 WebGL을 쓸 수 없다 */
export function createStage(host, opt = {}) {
  let gl; try { gl = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance", alpha: false }); } catch { return null; }
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = innerWidth < 768, canvas = gl.domElement, scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 1, 0.5, 700), BG = new T.Color(0x090a0f); gl.setClearColor(BG, 1); gl.autoClear = true; host.append(canvas);
  const U = { uMood: { value: 0 }, uFog0: { value: 20 }, uFog1: { value: 80 }, uBg: { value: BG } };

  /* ---------- 공과 막대 ---------- */
  function model(at, bonds, seg, rod = 0.3) {
    const ball = new T.InstancedBufferGeometry(), src = new T.SphereGeometry(1, seg, Math.round(seg * 0.66)), pos = new Float32Array(at.length * 4), tones = new Float32Array(at.length); ball.index = src.index; ball.setAttribute("position", src.attributes.position); at.forEach((a, i) => (tones[i] = a[2])); const iP = new T.InstancedBufferAttribute(pos, 4); iP.setUsage(T.DynamicDrawUsage); ball.setAttribute("iP", iP); ball.setAttribute("iT", new T.InstancedBufferAttribute(tones, 1)); ball.instanceCount = at.length;
    const stick = new T.InstancedBufferGeometry(), cyl = new T.CylinderGeometry(1, 1, 1, Math.max(8, seg >> 1), 1, true).translate(0, 0.5, 0); stick.index = cyl.index; stick.setAttribute("position", cyl.attributes.position); const A = new T.InstancedBufferAttribute(new Float32Array(bonds.length * 4), 4), B = new T.InstancedBufferAttribute(new Float32Array(bonds.length * 4), 4); A.setUsage(T.DynamicDrawUsage); B.setUsage(T.DynamicDrawUsage); stick.setAttribute("iA", A); stick.setAttribute("iB", B); stick.instanceCount = bonds.length;
    const own = { uGrow: { value: 1 }, uDim: { value: 1 } }, uniforms = { ...U, ...own };
    const frag = (n) => `${LIGHT} varying vec3 vN, vV; varying float vT; uniform float uDim; void main(){ vec3 n = normalize(vN); gl_FragColor = vec4(mix(uBg, shade(n, normalize(-vV), ${n}, 1., length(vV)), uDim), 1.); }`;
    const balls = new T.Mesh(ball, new T.ShaderMaterial({ uniforms, vertexShader: `attribute vec4 iP; attribute float iT; uniform float uGrow; varying vec3 vN, vV; varying float vT; void main(){ vT = iT; vec4 p = modelViewMatrix * vec4(iP.xyz + position * iP.w * uGrow, 1.); vV = p.xyz; vN = mat3(modelViewMatrix) * position; gl_Position = projectionMatrix * p; }`, fragmentShader: frag("tone(vT)") }));
    const rods = new T.Mesh(stick, new T.ShaderMaterial({ uniforms, vertexShader: `attribute vec4 iA, iB; uniform float uGrow; varying vec3 vN, vV; varying float vT; void main(){ vec3 d = iB.xyz - iA.xyz, y = normalize(d), x = normalize(cross(y, abs(y.y) < .9 ? vec3(0,1,0) : vec3(1,0,0))), z = cross(x, y), n = x * position.x + z * position.z; vT = mix(iA.w, iB.w, position.y); vec4 p = modelViewMatrix * vec4(iA.xyz + d * position.y + n * ${rod.toFixed(3)} * uGrow, 1.); vV = p.xyz; vN = mat3(modelViewMatrix) * n; gl_Position = projectionMatrix * p; }`, fragmentShader: frag("mix(tone(0.), tone(1.), .5)") }));
    balls.frustumCulled = rods.frustumCulled = false; const group = new T.Group(); group.add(balls, rods); scene.add(group);
    const set = (list) => { for (let i = 0; i < list.length; i++) { const [p, r] = list[i]; pos[i * 4] = p[0]; pos[i * 4 + 1] = p[1]; pos[i * 4 + 2] = p[2]; pos[i * 4 + 3] = r; } bonds.forEach(([a, b], i) => { A.array.set([...list[a][0], 0], i * 4); B.array.set([...list[b][0], 1], i * 4); }); iP.needsUpdate = A.needsUpdate = B.needsUpdate = true; }; set(at);
    return { group, set, grow: own.uGrow, dim: own.uDim };
  }

  /* ---------- 1. 무질서 사슬과 앙상블 ---------- */
  const N = 26, R = random(41), kinds = Array.from({ length: N }, (_, i) => "aflaalaf"[i % 8]), basin = (r) => { const v = r(); return v < 0.36 ? STATES.beta : v < 0.95 ? STATES.alphaR : STATES.alphaL; };
  // 사슬이 자기 몸을 뚫지 않는 모양만 고른다
  const pick = (r, keep) => { let best = null, least = 1e9, found = 0; for (let k = 0; k < 900 && found < 40; k++) { const t = Array.from({ length: N }, (_, i) => { if (keep && Math.abs(i - N / 2) < 1.5) return [...keep[i]]; const b = basin(r); return [b[0] + (r() - 0.5) * 34, b[1] + (r() - 0.5) * 34]; }), c = chain(t, kinds, true).at.filter((_, i) => i % 3 === 1).map((a) => a[0]); let ok = true; for (let i = 0; ok && i < c.length; i++) for (let j = i + 2; j < c.length; j++) if (Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1], c[i][2] - c[j][2]) < 5.4) { ok = false; break; } if (ok) { found++; const far = Math.max(...c.map((p) => Math.hypot(...p))); if (far < least) { least = far; best = t; } } } return best || Array.from({ length: N }, () => [...STATES.beta]); };
  const wobble = (t, time, k, amp) => t.map(([a, b], i) => [a + amp * Math.sin(time * 0.42 + i * 1.7 + k), b + amp * Math.sin(time * 0.35 + i * 2.3 + k * 2)]);
  const tMain = pick(R), first = chain(tMain, kinds), main = model(first.at, first.bonds, phone ? 22 : 32), ghosts = Array.from({ length: phone ? 4 : 7 }, (_, k) => { const t = pick(random(100 + k * 13), tMain), c = chain(t, kinds, true); return { t, k, m: model(c.at, c.bonds, 10, 0.34) }; });

  /* ---------- 2. 단백질 표면과 약 후보 ---------- */
  const ZS = -110, ZL = -240, ZX = -370, uShut = { value: 1 }, skin = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, uShut }, vertexShader: `attribute float ao; uniform float uShut; varying vec3 vN, vV; varying float vA; void main(){ vec3 q = position; float r = length(q.xy); q.xy *= 1. - .62 * uShut * (1. - smoothstep(9., 25., r)); vA = ao; vec4 p = modelViewMatrix * vec4(q, 1.); vV = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }`, fragmentShader: `${LIGHT} varying vec3 vN, vV; varying float vA; void main(){ vec3 n = normalize(vN), v = normalize(-vV); if (dot(n, v) < 0.) n = -n; gl_FragColor = vec4(shade(n, v, mix(vec3(.30,.38,1.), vec3(.66,.73,1.), smoothstep(.3,.95,vA)), vA, length(vV)), 1.); }` })); skin.position.z = ZS; skin.visible = false; scene.add(skin); let skinned = false;
  const lig = chain([[-72, 150], [-78, -15], [-70, 140]], ["f", "a", "f"]); lig.at.forEach((a) => (a[2] = 2)); { const c = [0, 1, 2].map((i) => lig.at.reduce((s, a) => s + a[0][i], 0) / lig.at.length); lig.at.forEach((a) => { a[0] = a[0].map((v, i) => v - c[i]); a[1] *= 1.1; }); } const drug = model(lig.at, lig.bonds, 24, 0.36); drug.group.position.set(0, 0.5, ZS + 9);

  /* ---------- 3. 에너지 지형과 디펩타이드 ---------- */
  const ANG = 27 / 180, DEEP = 15, MID = 60, zOf = (b) => -wrap(b - MID) * ANG, wells = [[...STATES.beta, 40, 46, 1], [...STATES.alphaR, 34, 34, 0.86], [...STATES.alphaL, 21, 25, 0.62]], depth = (a, b) => { let h = 0; for (const [x, y, sx, sy, k] of wells) h += k * Math.exp(-(wrap(a - x) ** 2) / (2 * sx * sx) - wrap(b - y) ** 2 / (2 * sy * sy)); return h + 0.05 * Math.sin(a * 0.05) * Math.cos(b * 0.06); };
  const landG = new T.PlaneGeometry(54, 54, phone ? 110 : 170, phone ? 110 : 170).rotateX(-Math.PI / 2), lp = landG.attributes.position; for (let i = 0; i < lp.count; i++) lp.setY(i, -DEEP * depth(lp.getX(i) / ANG, MID - lp.getZ(i) / ANG)); landG.computeVertexNormals();
  const land = new T.Mesh(landG, new T.ShaderMaterial({ defines: { SPEC: ".0" }, uniforms: { ...U, uIn: { value: 0 }, uHot: { value: V3(0, 0, 0) } }, vertexShader: `uniform float uIn; varying vec3 vN, vV, vP; void main(){ vP = position; vec3 q = position; q.y *= uIn; vec4 p = modelViewMatrix * vec4(q, 1.); vV = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }`, fragmentShader: `${LIGHT} uniform float uIn; uniform vec3 uHot; varying vec3 vN, vV, vP; void main(){ vec3 n = normalize(vN), v = normalize(-vV); if (dot(n,v) < 0.) n = -n; float h = -vP.y / ${DEEP.toFixed(1)}, l = h * 13., w = fwidth(l) + 1e-4, line = 1. - smoothstep(w * .6, w * 1.7, abs(fract(l - .5) - .5)), edge = smoothstep(27., 19., max(abs(vP.x), abs(vP.z))); vec3 base = mix(vec3(.035,.045,.16), vec3(.22,.27,.9), smoothstep(.05, .9, h)), c = shade(n, v, base, .9, length(vV)); c += line * mix(vec3(.10,.13,.42), vec3(.42,.52,1.), h) * .75; float d = distance(vP.xz, uHot.xz); c += vec3(.10,.72,.5) * exp(-d * d / 14.) * .55; gl_FragColor = vec4(mix(uBg, c, edge * uIn), 1.); }` })); land.position.set(0, -6, ZL); scene.add(land);
  let phi = STATES.beta[0], psi = STATES.beta[1], goal = "beta", hold = 0, turn = 0; const cycle = ["alphaR", "alphaL", "alphaR", "beta"], dp = dipeptide(phi, psi), pep = model(dp.at, dp.bonds, phone ? 22 : 30, 0.17); pep.group.position.set(1, 8, ZL - 4); pep.group.scale.setScalar(2.35);
  const pearl = model([[[0, 0, 0], 1.15, 2]], [], 28);

  /* ---------- 4. 이온이 지나는 결정 ---------- */
  const cell = 15, xa = [], xb = [], span = phone ? [1, 2, 2] : [2, 2, 2]; for (let i = -span[0]; i <= span[0]; i++) for (let j = -span[1]; j <= span[1]; j++) for (let k = -span[2]; k <= span[2]; k++) for (const [ox, oy, oz] of [[0, 0, 0], [0.5, 0.5, 0.5]]) { const c = [(i + ox) * cell, (j + oy) * cell, (k + oz) * cell], f = (i + j + k) & 1 ? 1 : -1, c0 = xa.push([c, 1.25, 4]) - 1; for (const s of [[1, 1, f], [1, -1, -f], [-1, 1, -f], [-1, -1, f]]) { xb.push([c0, xa.length]); xa.push([[c[0] + s[0] * 1.9, c[1] + s[1] * 1.9, c[2] + s[2] * 1.9], 1.12, i + j + k & 1 ? 0 : 1]); } }
  const crystal = model(xa, xb, phone ? 14 : 20, 0.38); crystal.group.position.z = ZX; const ions = Array.from({ length: phone ? 36 : 70 }, () => ({ x: (Math.floor(R() * (span[0] * 2 + 1)) - span[0] + 0.5) * cell, y: (Math.floor(R() * (span[1] * 2 + 1)) - span[1]) * cell, o: R(), v: 0.018 + R() * 0.02, w: R() * 6 })), flow = model(ions.map((i) => [[i.x, i.y, 0], 0.72, 2]), [], 16); flow.group.position.z = ZX;

  /* ---------- 카메라 ---------- */
  // [위치, 바라보는 곳, 초점 거리, 흐림, 안개 시작, 안개 끝]
  const keys = [[V3(5.5, 4.5, 16.5), V3(0.5, 0.5, 0), 15, 1, 14, 50], [V3(-9, 9, 56), V3(0, 0, 0), 55, 0.55, 46, 96], [V3(0, 2, ZS + 78), V3(0, 0, ZS), 74, 0.62, 66, 128], [V3(-9, 29, ZL + 80), V3(2, -2, ZL), 84, 0.26, 76, 128], [V3(17, 12, ZX + 74), V3(0, 0, ZX), 62, 0.8, 58, 122]];
  const look = V3(0, 0, 0), tmp = V3(0, 0, 0), dof = { focus: 20, blur: 1 }; let s = 0, aim = 0, mx = 0, my = 0, ex = 0, ey = 0, pad = [0.18, 0.02], pw = 1, ph = 1;
  function placeCam(time) {
    const i = Math.min(3, Math.floor(s)), k = s - i, e = ease(k), A = keys[i], B = keys[i + 1], L = (n) => A[n] + (B[n] - A[n]) * e, tall = cam.aspect < 1 ? 1.32 : cam.aspect < 1.25 ? 1.16 : 1;
    cam.position.lerpVectors(A[0], B[0], e); if (i === 2) cam.position.y = A[0].y + (B[0].y - A[0].y) * e * e * e; look.lerpVectors(A[1], B[1], i === 2 ? e * e : e); if (i === 2) look.z = Math.min(look.z, cam.position.z - 14);
    tmp.subVectors(cam.position, look); const inside = i === 2 ? Math.sin(Math.PI * k) : 0; tmp.multiplyScalar(1 + (tall - 1) * (1 - inside)); const a = (ex * 0.1 + Math.sin(time * 0.11) * 0.05) * (1 - inside), c = Math.cos(a), d = Math.sin(a); cam.position.set(look.x + tmp.x * c + tmp.z * d, look.y + tmp.y - ey * 2.2 * (1 - inside), look.z + tmp.z * c - tmp.x * d); cam.lookAt(look);
    dof.focus = L(2) * (1 + (tall - 1) * (1 - inside)); dof.blur = L(3); U.uFog0.value = L(4) * tall; U.uFog1.value = L(5) * tall; U.uMood.value = ease(s / 0.8); cam.setViewOffset(pw, ph, -pad[0] * pw * (1 - inside), pad[1] * ph * (1 - inside), pw, ph);
  }

  /* ---------- 초점 흐림과 마무리 ---------- */
  // 흐린 그림은 절반 크기로 만들고, 초점이 맞는 곳은 원본을 그대로 쓴다
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: phone ? 2 : 4, depthTexture: new T.DepthTexture(4, 4) }), soft = new T.WebGLRenderTarget(2, 2, { type: T.HalfFloatType, depthBuffer: false }), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), P = { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, tS: { value: soft.texture }, uPx: { value: new T.Vector2() }, uF: { value: 20 }, uK: { value: 1 }, uMax: { value: 20 }, uBg: U.uBg };
  const head = `varying vec2 v; uniform sampler2D tC, tD, tS; uniform vec2 uPx; uniform float uF, uK, uMax; float dist(vec2 u){ float z = texture2D(tD, u).x * 2. - 1.; return 700. / (700.5 - z * 699.5); } float coc(float d){ return clamp(abs(1. / uF - 1. / d) * uF * uK - .035, 0., 1.) * uMax; } float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;
  const pass = (frag) => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: P, vertexShader: `varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: head + frag })); m.frustumCulled = false; return new T.Scene().add(m); }, taps = phone ? 24 : 36;
  const blur = pass(`void main(){ float d0 = dist(v), c0 = coc(d0), a = 0., tot = 1., near = c0; vec3 c = texture2D(tC, v).rgb;
    for (int i = 1; i < ${taps}; i++) { float r = pow(float(i) / ${taps}., .82) * uMax; a += 2.39996; vec2 u = v + vec2(cos(a), sin(a)) * r * uPx; vec3 q = texture2D(tC, u).rgb; float d = dist(u), k = coc(d); if (d > d0) k = min(k, c0 * 2.); float m = smoothstep(r - 2.5, r + 2.5, k); c += mix(c / tot, q, m); tot += 1.; if (d < d0) near = max(near, k * m); }
    gl_FragColor = vec4(c / tot, near); }`);
  const finish = pass(`void main(){ vec4 b = texture2D(tS, v); vec3 c = mix(texture2D(tC, v).rgb, b.rgb, smoothstep(.6, 3., max(b.a, coc(dist(v))))); float e = length((v - .5) * vec2(1.05, 1.)); c *= 1. - .38 * smoothstep(.42, .86, e); c = c / (1. + max(max(c.r, c.g), c.b) * .16); c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (hash(gl_FragCoord.xy + 7.) - .5) / 170.; gl_FragColor = vec4(c, 1.); }`);

  /* ---------- 진행 ---------- */
  let time = 0, id = 0, last = 0, live = false, seen = false, dead = false; const names = Object.keys(STATES), spots = {};
  const move = (dt) => { hold += dt; const [a, b] = STATES[goal], da = wrap(a - phi), db = wrap(b - psi), k = 1 - Math.exp(-dt * 1.9); phi = wrap(phi + da * k); psi = wrap(psi + db * k); if (hold > 4.2 && !still && aim > 2.4 && aim < 3.6) { goal = cycle[turn++ % 4]; hold = 0; opt.onState?.(goal); } };
  function draw(dt) {
    time += dt; s += (aim - s) * (dt ? 1 - Math.exp(-dt * 5) : 1); if (Math.abs(aim - s) < 1e-4) s = aim; ex += (mx - ex) * Math.min(1, dt * 2.4); ey += (my - ey) * Math.min(1, dt * 2.4); placeCam(time);
    const gA = 1 - ease((s - 1.3) / 0.35); main.group.visible = gA > 0.01; if (main.group.visible) { main.set(chain(wobble(tMain, time, 0, 7), kinds).at); main.grow.value = gA * (1 - 0.1 * ease(s)); }
    const lean = cam.aspect < 1 ? -1.05 * ease(s) : 0; main.group.rotation.z = lean;
    const gB = bell(s, 0.35, 0.95, 1.25, 1.6); ghosts.forEach(({ t, k, m }) => { m.group.visible = gB > 0.01; if (gB > 0.01) { m.set(chain(wobble(t, time, k * 1.3, 9), kinds, true).at); m.grow.value = gB; m.dim.value = 0.5; m.group.rotation.z = lean; } });
    skin.visible = skinned && s > 1.15 && s < 2.96; uShut.value = 1 - ease((s - 1.55) / 0.5) * (0.9 + 0.1 * Math.sin(time * 0.9)); const gD = bell(s, 1.5, 1.9, 2.12, 2.4); drug.group.visible = gD > 0.01; drug.grow.value = gD; drug.group.rotation.set(0.5 + Math.sin(time * 0.3) * 0.2, time * 0.16, 0.4);
    const gL = bell(s, 2.45, 2.95, 3.25, 3.7); land.visible = pep.group.visible = pearl.group.visible = gL > 0.01; if (land.visible) { move(dt); pep.set(dipeptide(phi, psi).at); pep.grow.value = pearl.grow.value = gL; pep.group.rotation.set(-0.35, time * 0.22, 0.1); land.material.uniforms.uIn.value = gL; land.material.uniforms.uHot.value.set(phi * ANG, 0, zOf(psi)); pearl.group.position.set(phi * ANG, land.position.y - DEEP * depth(phi, psi) * gL + 1.1, ZL + zOf(psi)); }
    const gX = ease((s - 3.35) / 0.55); crystal.group.visible = flow.group.visible = gX > 0.01; if (crystal.group.visible) { crystal.grow.value = gX; flow.grow.value = gX; const len = (span[2] * 2 + 1.6) * cell; flow.set(ions.map((i) => { const u = (i.o + time * i.v) % 1; return [[i.x + Math.sin(u * 40 + i.w) * 0.5, i.y + Math.cos(u * 34 + i.w) * 0.5, (u - 0.5) * len], 1.2 * Math.min(1, u * 12, (1 - u) * 12)]; })); }
    if (opt.onSpots) { for (const n of names) { const [a, b] = STATES[n]; tmp.set(a * ANG, land.position.y + 1.2, ZL + zOf(b)).project(cam); spots[n] = [tmp.x * 0.5 + 0.5, 0.5 - tmp.y * 0.5]; } opt.onSpots(spots, ease((gL - 0.7) / 0.3)); }
    P.uF.value = dof.focus; P.uK.value = dof.blur * 1.15; gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(soft); gl.render(blur, flat); gl.setRenderTarget(null); gl.render(finish, flat);
  }
  // 느린 기기에서는 해상도를 단계로 낮춘다
  let fine = 1, lag = 0;
  const size = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h || dead) return; const r = fine * Math.min(devicePixelRatio || 1, 1.75, Math.sqrt((phone ? 1.1e6 : 1.9e6) / (w * h))); pw = w; ph = h; gl.setPixelRatio(r); gl.setSize(w, h, false); rt.setSize(Math.round(w * r), Math.round(h * r)); soft.setSize(Math.round(w * r / 2), Math.round(h * r / 2)); cam.aspect = w / h; cam.updateProjectionMatrix(); P.uPx.value.set(1 / (w * r), 1 / (h * r)); P.uMax.value = Math.min(w, h) * r * 0.021; draw(0); };
  const loop = (t) => { id = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; draw(dt); lag = Math.max(0, lag + (dt > 0.024 ? 1 : -0.6)); if (lag > 45 && fine > 0.6) { fine *= 0.82; lag = 0; size(); } }, run = (on) => { on = on && !document.hidden && !still && !dead; if (on === live) return; live = on; if (on) { last = performance.now(); id = requestAnimationFrame(loop); } else cancelAnimationFrame(id); };
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; run(seen); }).observe(host); document.addEventListener("visibilitychange", () => run(seen)); new ResizeObserver(size).observe(host); if (matchMedia("(hover: hover)").matches) host.parentElement.addEventListener("pointermove", (e) => { const b = host.getBoundingClientRect(); mx = ((e.clientX - b.left) / b.width) * 2 - 1; my = ((e.clientY - b.top) / b.height) * 2 - 1; });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; run(false); opt.onLost?.(); });
  const ready = surface(phone ? 1.7 : 1.4).then((g) => { const b = skin.geometry; b.setAttribute("position", new T.BufferAttribute(g.position, 3)); b.setAttribute("normal", new T.BufferAttribute(g.normal, 3)); b.setAttribute("ao", new T.BufferAttribute(g.ao, 1)); b.setIndex(new T.BufferAttribute(g.index, 1)); skinned = true; if (!live) draw(0); }); size();
  return { ready, canvas, get step() { return s; }, get state() { return goal; }, get angles() { return [phi, psi]; }, setStep(v, hard) { aim = v; if (hard || still) { s = v; draw(0); } }, setPad(x, y) { pad = [x, y]; if (!live) draw(0); },
    /** 방문자가 고른 상태로 두고 한동안 자동 전환을 멈춘다 */ setState(n) { goal = n; hold = -12; if (still) { [phi, psi] = STATES[n]; draw(0); } opt.onState?.(n); }, draw };
}

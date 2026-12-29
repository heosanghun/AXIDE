// 금융 장면의 렌즈: 초점 밖은 둥글게 흐려지고, 밝은 금속은 번지고, 어두운 곳은 따뜻하게 가라앉는다.
import * as THREE from "../../vendor/three/three.module.min.js";

const VS = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }", LIN = "uniform float near, far; float lin(float z){ return near * far / (far - z * (far - near)); }";
export function createLens(gl, samples = 4) {
  const T = { type: THREE.HalfFloatType }, target = () => new THREE.WebGLRenderTarget(4, 4, T), rt = new THREE.WebGLRenderTarget(4, 4, { ...T, samples, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), half = target(), soft = target(), a = target(), b = target(), c = target(), d = target();
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const K = { near: { value: 1 }, far: { value: 90 }, focus: { value: 20 }, range: { value: 4 }, px: { value: new THREE.Vector2() } }, mat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...K, ...uniforms }, vertexShader: VS, fragmentShader });
  /* 반 크기로 줄이며 초점에서 벗어난 정도를 함께 담는다 */
  const down = mat({ t: { value: rt.texture }, z: { value: rt.depthTexture } }, `uniform sampler2D t, z; uniform float focus, range; uniform vec2 px; varying vec2 v; ${LIN} void main(){ vec3 s = vec3(0.); float m = 0.; for (int i = 0; i < 4; i++) { vec2 q = v + px * (vec2(float(i / 2), mod(float(i), 2.)) - .5) * 1.4; s += min(texture2D(t, q).rgb, 5.) * .25; float l = lin(texture2D(z, q).x); m += clamp((abs(l - focus) - range) / (focus * .42), 0., 1.) * .25; } gl_FragColor = vec4(s, m); }`);
  const bokeh = mat({ t: { value: half.texture }, r: { value: 0.012 }, asp: { value: 1 } }, `uniform sampler2D t; uniform float r, asp; varying vec2 v; void main(){ vec4 o = texture2D(t, v); vec3 s = o.rgb; float w = 1., g = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.2832; for (int i = 1; i < 26; i++) { float k = sqrt(float(i) / 25.), th = float(i) * 2.39996 + g * .16; vec4 q = texture2D(t, v + vec2(cos(th) / asp, sin(th)) * k * r * max(o.a, .15)); float e = max(q.a, o.a * .25) + .001; s += q.rgb * e; w += e; } gl_FragColor = vec4(s / w, o.a); }`);
  const blur = mat({ t: { value: null }, dir: { value: new THREE.Vector2() }, cut: { value: 0 } }, `uniform sampler2D t; uniform vec2 dir; uniform float cut; varying vec2 v; vec3 g(vec2 u){ return max(texture2D(t, u).rgb - cut, 0.); } void main(){ vec3 s = g(v) * .2; s += (g(v + dir * 1.4) + g(v - dir * 1.4)) * .18; s += (g(v + dir * 3.2) + g(v - dir * 3.2)) * .12; s += (g(v + dir * 5.) + g(v - dir * 5.)) * .07; s += (g(v + dir * 7.) + g(v - dir * 7.)) * .03; gl_FragColor = vec4(s, 1.); }`);
  const out = mat({ t: { value: rt.texture }, s: { value: soft.texture }, g1: { value: b.texture }, g2: { value: d.texture }, z: { value: rt.depthTexture }, gain: { value: 1 }, warn: { value: 0 } }, `uniform sampler2D t, s, g1, g2, z; uniform float focus, range, gain, warn; varying vec2 v; ${LIN}
    void main(){ float l = lin(texture2D(z, v).x), m = clamp((abs(l - focus) - range) / (focus * .42), 0., 1.); vec4 q = texture2D(s, v); vec3 x = mix(texture2D(t, v).rgb, q.rgb, smoothstep(.02, .3, max(m, q.a * .6))); vec3 h = texture2D(g1, v).rgb * .34 + texture2D(g2, v).rgb * .3; x += mix(h, vec3(dot(h, vec3(.45, .45, .1))) * vec3(1., .82, .62), .55); x *= gain; vec2 e = v - .5; x *= 1. - dot(e, e) * .85; x += vec3(.05, .004, .0) * warn * dot(e, e);
      x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); float k = dot(x, vec3(.3, .59, .11)); x = mix(x, x * mix(vec3(.95, .98, 1.07), vec3(1.05, 1., .93), smoothstep(.02, .5, k)), .7); x = pow(clamp(x, 0., 1.), vec3(.4545)); x += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 43758.5) - .5) * .015; gl_FragColor = vec4(x, 1.); }`);
  const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(quad, flat); }, wash = (from, w, h, x, y, k, cut) => { blur.uniforms.t.value = from.texture; blur.uniforms.cut.value = cut; blur.uniforms.dir.value.set(k / w, 0); pass(blur, x); blur.uniforms.t.value = x.texture; blur.uniforms.cut.value = 0; blur.uniforms.dir.value.set(0, k / h); pass(blur, y); };
  let W = 4, H = 4;
  return {
    size(w, h) { W = Math.max(8, Math.round(w)); H = Math.max(8, Math.round(h)); rt.setSize(W, H); half.setSize(W >> 1, H >> 1); soft.setSize(W >> 1, H >> 1); a.setSize(W >> 2, H >> 2); b.setSize(W >> 2, H >> 2); c.setSize(W >> 3, H >> 3); d.setSize(W >> 3, H >> 3); },
    render(scene, cam, { focus, range = 3, blur: r = 0.012, gain = 1, warn = 0 }) { K.near.value = cam.near; K.far.value = cam.far; K.focus.value = focus; K.range.value = range; K.px.value.set(1 / W, 1 / H); bokeh.uniforms.r.value = r; bokeh.uniforms.asp.value = W / H; out.uniforms.gain.value = gain; out.uniforms.warn.value = warn; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, cam); pass(down, half); pass(bokeh, soft); wash(half, W >> 2, H >> 2, a, b, 1, 0.75); wash(b, W >> 3, H >> 3, c, d, 1.6, 0); pass(out, null); },
  };
}

/** 어두운 촬영장: 위의 긴 등, 왼쪽 흰 등, 오른쪽 따뜻한 등이 금속에 비친다 */
export function studio(gl, scene, k = 1) {
  const e = new THREE.Scene(), lamp = (w, h, x, y, z, c, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(p), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  e.background = new THREE.Color(0x18181a); lamp(15, 2.6, -1, 9, -1, 0xfff8ee, 9); lamp(2.4, 11, -10, 3, 4, 0xf2f5ff, 7); lamp(2.6, 9, 10, 2.5, 3, 0xffcb98, 5); lamp(8, 5, -3, 3, 11, 0xfff4e4, 0.9); lamp(16, 1.2, 0, 2.4, -10, 0xc8d6ff, 4); lamp(9, 1.6, 2, 6, 9, 0xffffff, 5);
  const p = new THREE.PMREMGenerator(gl); scene.environment = p.fromScene(e, 0.02).texture; p.dispose(); scene.environmentIntensity = k;
}
/** 모서리를 깎은 상자 */
export function block(w, h, d, r = 0.06, seg = 3) { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: seg }); g.translate(0, 0, -(d - r * 2) / 2); return g; }
/** 결이 있는 금속 */
let grain = null;
export function metal(color, rough = 0.32, m = 0.92, more = {}) {
  if (!grain) { const c = document.createElement("canvas"); c.width = c.height = 512; const x = c.getContext("2d"); x.fillStyle = "#b4b4b4"; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const v = 130 + Math.random() * 125 | 0; x.fillStyle = `rgba(${v},${v},${v},.22)`; x.fillRect(Math.random() * 512 - 90, Math.random() * 512, 60 + Math.random() * 240, 1); } grain = new THREE.CanvasTexture(c); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(0.5, 0.5); }
  return new THREE.MeshStandardMaterial({ color, roughness: Math.min(1, rough * 1.35), metalness: m, roughnessMap: grain, ...more });
}

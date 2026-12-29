// 화면: 부품 보기, 글 지시, 가상 절삭, G코드, 검증. 모든 계산은 브라우저 안에서만 한다.
import * as THREE from "three";
import { OrbitControls } from "../../vendor/three/OrbitControls.js";
import { RoomEnvironment } from "../../vendor/three/RoomEnvironment.js";
import { PARTS, drawing, featuresOf, num, problem, readDims, sizeOf, solid, volumeOf } from "./part.js?v=20261229b";
import { Block, MATERIALS, STOCK, along, inspect, plan, post, read } from "./cam.js?v=20261229b";

const $ = (id) => document.getElementById(id), KEY = "axide_site_lang_v1", IDS = Object.keys(PARTS), SPEEDS = [1, 5, 10, 20, 40, 80, 160];
// 받침에 맞는 조사. 숫자와 영문 소재 이름은 읽는 소리를 따른다.
const jong = (w) => { const c = String(w).trim().at(-1), k = c.charCodeAt(0) - 0xac00; if (k >= 0 && k < 11172) return k % 28; return { 0: 21, 1: 8, 3: 16, 6: 1, 7: 8, 8: 8, V: 0, C: 0 }[c] ?? 0; };
const josa = (w, a, b) => (jong(w) ? a : b), ro = (w) => (jong(w) && jong(w) !== 8 ? "으로" : "로");
const HUES = ["#a9b2ff", "#57c7ff", "#57e6b8", "#ffd166", "#ff9f6b", "#ff8fc7", "#c08bff", "#9be36b"];
const TEXT = {
  ko: { codeAt: "G코드를 만들었습니다. 위의 G코드 탭에서 볼 수 있고, 파일은 이 도면을 승인하면 받을 수 있습니다.", studio: "가공 스튜디오", tabPart: "도면", tabCut: "가공 시뮬레이션", tabCode: "G코드", tabCheck: "검증", demo: "현장 데모 신청", original: "원본 도면 보기", own: "내 도면 넣어 보기", views: "3면도", sizes: "치수", edges: "모서리선", spin: "돌리기", fit: "화면 맞춤", approveNote: "승인은 도면 확인만 기록합니다. 기계로 전송하지 않습니다.", follow: "공구 가까이", paths: "공구 경로", tool: "공구", spindle: "주축", feed: "이송", simNote: "화면 시뮬레이션 전용입니다. 실제 기계에서 검증되지 않았습니다.", restart: "처음부터", skip: "완성까지", copy: "복사", save: "파일 받기", material: "소재", controller: "제어기", toolList: "공구와 절삭 조건", ncNote: "절삭 조건은 초경 공구의 일반값입니다. 실제 기계에 쓰기 전에 담당자가 검토해야 합니다.", thItem: "항목", thSpec: "도면", thGot: "깎은 뒤 잰 값", thDiff: "차이", howto: "G코드를 0.25 mm 격자의 가상 소재에 그대로 실행하고, 깎인 모양을 잰 값입니다. 실물 측정값이 아닙니다.", needs: "사람이 확인할 것", sealed: "확인 기록", demo2: "내 도면으로 현장 데모 신청", demoNote: "실제 도면 판독은 외부 인터넷이 끊긴 현장 장비(Field Vault)에서 보여 드립니다.", close: "닫기", aTabs: "화면", aPart: "치수와 소재", aPrev: "이전 도면", aNext: "다음 도면", aView: "보기", aSend: "보내기", aPanel: "조작반", aSlow: "느리게", aFast: "빠르게", aSeek: "가공 시각",
    L: "가로", W: "세로", H: "두께", Hb: "높이", D: "외경", weight: "무게", rev: (a, b) => `${a}번 도면 / ${b}개`, changed: "치수를 바꾼 도면", approve: "이 도면 승인", approved: "승인했습니다", busy: "계산하는 중", wait: "승인 대기", ok: "승인됨", bad: "확인 필요", play: "가공 시작", pause: "멈춤", again: "다시 보기", me: "나", bot: "스튜디오", ph: "글로 지시하기", min: "분", x: "배속", copied: "복사했습니다", needOk: "도면 탭에서 승인하면 받을 수 있습니다", lines: "줄", est: "예상 가공",
    open: (c, n, s) => `${c} ${n}${josa(n, "을", "를")} 열었습니다. ${s} mm.`, made: (r) => `공구 경로를 만들고 가상으로 깎아 봤습니다. 측정 ${r.n}개 항목이 모두 도면과 맞고, 과삭 ${r.over} mm, 급속이송 충돌 ${r.crash}건, 예상 가공 ${r.min}분입니다.`, failed: "가상으로 깎아 보니 도면과 맞지 않는 곳이 있습니다. 검증 탭에서 확인해 주세요.", first: "치수를 글로 바꾸거나 화면을 움직여 보세요.", set: (t) => `${t}${ro(t)} 바꿔 다시 만들었습니다.`, back: "도면의 원래 치수로 되돌렸습니다.", undo: "원래 치수로 되돌려 줘", same: "이미 그 치수입니다.", mat: (m) => `소재를 ${m}${ro(m)} 바꾸고 절삭 조건을 다시 계산했습니다.`, onlyButton: "승인은 버튼으로만 할 수 있습니다. 치수를 확인한 뒤 “이 도면 승인”을 눌러 주세요.", what: "공개 체험에서는 정해진 말만 알아듣습니다. 이렇게 말해 보세요.", view: { top: "위에서 본 모습입니다.", bottom: "아래에서 본 모습입니다.", front: "앞에서 본 모습입니다.", side: "옆에서 본 모습입니다.", spin: "돌려서 보여 드립니다.", stop: "멈췄습니다.", in: "확대했습니다.", out: "축소했습니다.", fit: "화면에 맞췄습니다.", d2: "3면도입니다.", d3: "3D입니다.", cut: "G코드대로 깎는 과정입니다.", code: "G코드입니다.", check: "깎은 뒤 잰 결과입니다." },
    approvedMsg: (h) => `도면을 승인했습니다. 확인 기록 ${h}`, file: (f) => `“${f}” 파일은 전송하지도, 읽지도 않았습니다. 공개 화면은 샘플 3종만 다룹니다. 실제 도면은 외부 인터넷이 끊긴 현장 장비에서 보여 드립니다.`, sealNone: "아직 승인하지 않았습니다.", seal: "승인한 G코드(Fanuc)의 SHA-256", op: (n) => `공구 교체 ${n}회`, over: "과삭", under: "덜 깎임", crash: "급속이송 충돌", count: "건", yes: "일치", no: "불일치",
    n1: "도면의 재질 표기는 SS400이지만, 이 체험은 알루미늄 A6061을 기본으로 계산합니다.", n2: (d) => `Ø${d} 벽 구멍은 옆에서 뚫는 다음 공정입니다. 이 프로그램에는 들어 있지 않습니다.`, n3: (r) => `포켓 안쪽 모서리에 R${r}이 남습니다. 도면에는 R 표기가 없으니 허용되는지 확인해야 합니다.`, n4: `바이스에 물린 바닥 ${STOCK.grip} mm는 뒤집어서 깎는 다음 공정에서 없앱니다.`, n5: "절삭 조건, 공구 길이, 고정 방법은 실제 기계에 맞게 담당자가 검토해야 합니다." },
  en: { codeAt: "The G-code is ready in the G-code tab. Approve this drawing to download the file.", studio: "CAM Studio", tabPart: "Drawing", tabCut: "Simulation", tabCode: "G-code", tabCheck: "Inspection", demo: "Book a Demo", original: "Open the original drawing", own: "Try my own drawing", views: "3 views", sizes: "Sizes", edges: "Edges", spin: "Spin", fit: "Fit", approveNote: "Approval only records that you checked the drawing. Nothing is sent to a machine.", follow: "Follow tool", paths: "Toolpath", tool: "Tool", spindle: "Spindle", feed: "Feed", simNote: "On-screen simulation only. Not proven on a real machine.", restart: "Restart", skip: "Finish", copy: "Copy", save: "Download", material: "Material", controller: "Controller", toolList: "Tools and cutting data", ncNote: "Cutting data are generic carbide values. An engineer must review them before any real use.", thItem: "Feature", thSpec: "Drawing", thGot: "Measured after cutting", thDiff: "Difference", howto: "The G-code is run as written on a virtual block with a 0.25 mm grid, and the cut shape is measured. These are not measurements of a real part.", needs: "Needs a person", sealed: "Sign-off record", demo2: "Book a demo with my drawing", demoNote: "Real drawings are read on site, on a machine with no internet connection (Field Vault).", close: "Close", aTabs: "Screens", aPart: "Sizes and material", aPrev: "Previous drawing", aNext: "Next drawing", aView: "View", aSend: "Send", aPanel: "Controls", aSlow: "Slower", aFast: "Faster", aSeek: "Machining time",
    L: "Length", W: "Width", H: "Thickness", Hb: "Height", D: "Diameter", weight: "Weight", rev: (a, b) => `Drawing ${a} of ${b}`, changed: "Sizes changed", approve: "Approve this drawing", approved: "Approved", busy: "Calculating", wait: "Awaiting approval", ok: "Approved", bad: "Needs attention", play: "Start cutting", pause: "Pause", again: "Watch again", me: "You", bot: "Studio", ph: "Type an instruction", min: "min", x: "×", copied: "Copied", needOk: "Approve the drawing first to download", lines: "lines", est: "Estimated",
    open: (c, n, s) => `Opened ${c}, ${n}. ${s} mm.`, made: (r) => `Toolpaths made and cut virtually. All ${r.n} measurements match the drawing, with ${r.over} mm of gouging, ${r.crash} rapid collisions and an estimated ${r.min} min of machining.`, failed: "The virtual cut does not match the drawing everywhere. See the Inspection tab.", first: "Change a size in words, or move the view.", set: (t) => `Rebuilt with ${t}.`, back: "Restored the original sizes.", undo: "Restore the original sizes", same: "It already has that size.", mat: (m) => `Material is now ${m}. Cutting data recalculated.`, onlyButton: "Approval works by button only. Check the sizes, then press “Approve this drawing”.", what: "The public demo understands a fixed set of phrases. Try one of these.", view: { top: "Seen from above.", bottom: "Seen from below.", front: "Seen from the front.", side: "Seen from the side.", spin: "Spinning the part.", stop: "Stopped.", in: "Zoomed in.", out: "Zoomed out.", fit: "Fitted to the screen.", d2: "Here are the three views.", d3: "Back to 3D.", cut: "Cutting exactly as the G-code says.", code: "Here is the G-code.", check: "Measured after the virtual cut." },
    approvedMsg: (h) => `Drawing approved. Record ${h}`, file: (f) => `“${f}” was neither sent nor read. This public page only handles the three samples. Real drawings are shown on site, on a machine with no internet connection.`, sealNone: "Not approved yet.", seal: "SHA-256 of the approved G-code (Fanuc)", op: (n) => `${n} tool changes`, over: "Gouge", under: "Left uncut", crash: "Rapid collisions", count: "", yes: "Match", no: "Mismatch",
    n1: "The drawing calls out SS400, but this demo calculates with aluminium A6061 by default.", n2: (d) => `The Ø${d} wall hole is drilled from the side in a later setup. It is not in this program.`, n3: (r) => `The pocket keeps R${r} inside corners. The drawing gives no radius, so check that this is acceptable.`, n4: `The ${STOCK.grip} mm held in the vise is removed in a later, flipped setup.`, n5: "An engineer must review cutting data, tool lengths and workholding for the actual machine." },
};
const HINTS = { bracket: { ko: ["두께 10으로 바꿔 줘", "위에서 보여 줘", "가공 과정 보여 줘"], en: ["Set thickness to 10", "Show the top", "Show the cutting"] }, flange: { ko: ["중심 구멍 36으로 바꿔 줘", "3면도 보여 줘", "가공 과정 보여 줘"], en: ["Set center bore to 36", "Show 3 views", "Show the cutting"] }, pocket: { ko: ["포켓 깊이 12로 바꿔 줘", "소재를 S45C로 바꿔 줘", "가공 과정 보여 줘"], en: ["Set pocket depth to 12", "Change material to S45C", "Show the cutting"] } };

let lang = "ko"; try { if (localStorage.getItem(KEY) === "en") lang = "en"; } catch {}
const t = (k) => TEXT[lang][k], icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const store = Object.fromEntries(IDS.map((id) => [id, { dims: { ...PARTS[id].dims }, mat: PARTS[id].mat, seal: null }]));
let id = "bracket", tab = "part", flat = false, showSizes = true, showEdges = true, job = null, turn = 0;
const cur = () => store[id], original = () => Object.entries(PARTS[id].dims).every(([k, v]) => cur().dims[k] === v);

/* ---------- 3D ---------- */
const stage = $("stage"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, V = (x, y, z) => new THREE.Vector3(x, y, z);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.domElement.setAttribute("role", "img"); stage.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 1, 6000); camera.up.set(0, 0, 1);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentRotation.set(Math.PI / 2, 0, 0); scene.environmentIntensity = 0.7;
const lamp = new THREE.DirectionalLight(0xffffff, 0.9); lamp.position.set(1.4, 1.2, 0.6); camera.add(lamp); scene.add(camera);
const orbit = new OrbitControls(camera, renderer.domElement); orbit.enableDamping = !calm; orbit.dampingFactor = 0.12; orbit.addEventListener("change", () => wake());
// 바닥: 멀어질수록 사라지는 10 mm 눈금과 부품 밑의 그늘
const bench = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { size: { value: 700 }, half: { value: new THREE.Vector2(1, 1) }, disc: { value: 0 }, shade: { value: 0.6 } },
  vertexShader: "uniform float size; varying vec2 p; void main() { p = position.xy * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy * size, 0.0, 1.0); }",
  fragmentShader: `uniform float size, disc, shade; uniform vec2 half; varying vec2 p;
    float rule(float s) { vec2 g = abs(fract(p / s - 0.5) - 0.5) * s / fwidth(p); return 1.0 - min(min(g.x, g.y), 1.0); }
    void main() { float fade = 1.0 - smoothstep(0.2, 1.0, length(p) / size * 2.0), a = (rule(10.0) * 0.09 + rule(50.0) * 0.13) * fade; vec2 q = abs(p) - half;
      float d = mix(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0), length(p) - half.x, disc), k = shade * exp(-max(d, 0.0) / 14.0); gl_FragColor = vec4(vec3(a / max(a + k, 0.001)), a + k); }`.replace(/\bhalf\b/g, "halfs") })); bench.material.uniforms.halfs = bench.material.uniforms.half; bench.renderOrder = -1; scene.add(bench);
const metal = new THREE.MeshStandardMaterial({ metalness: 0.95, roughness: 0.36 }); metal.polygonOffset = true; metal.polygonOffsetFactor = metal.polygonOffsetUnits = 1;
const part = new THREE.Group(), mesh = new THREE.Mesh(new THREE.BufferGeometry(), metal), wires = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x0b0d0e })); part.add(mesh, wires); scene.add(part);
const triangulate = (o, h) => THREE.ShapeUtils.triangulateShape(o.map((p) => new THREE.Vector2(...p)), h.map((q) => q.map((p) => new THREE.Vector2(...p))));

// 가공 장면: 소재, 공구, 바이스, 경로
const rig = new THREE.Group(); rig.visible = false; scene.add(rig);
const steel = (c, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: r });
const stock = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ metalness: 0.85, roughness: 0.42, flatShading: true, vertexColors: true })); stock.frustumCulled = false;
const vise = new THREE.Group(), cutter = new THREE.Group(), cutLine = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xa9b2ff, transparent: true, opacity: 0.55 })), fastLine = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffb83d, transparent: true, opacity: 0.4 })); cutLine.visible = fastLine.visible = false; cutLine.frustumCulled = fastLine.frustumCulled = false; rig.add(stock, vise, cutter, cutLine, fastLine);

let free = { l: 0, t: 0, r: 1, b: 1 }, dirty = true, anim = 0, glide = null;
const at = V(0, 0, 0), project = (p) => { at.set(...p).project(camera); return [((at.x + 1) / 2) * stage.clientWidth, ((1 - at.y) / 2) * stage.clientHeight]; };
function wake() { dirty = true; if (!anim) anim = requestAnimationFrame(frame); }
function measure() {
  const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; const s = stage.getBoundingClientRect(), f = $("free").getBoundingClientRect();
  free = { l: f.left - s.left, r: f.right - s.left, t: f.top - s.top, b: f.bottom - s.top - (tab === "part" ? 64 : 0) }; const cx = (free.l + free.r) / 2, cy = (free.t + free.b) / 2;
  stage.style.setProperty("--cx", `${cx}px`); stage.style.setProperty("--cy", `${cy}px`); renderer.setSize(w, h); camera.aspect = w / h; camera.setViewOffset(w, h, w / 2 - cx, h / 2 - cy, w, h); camera.updateProjectionMatrix(); wake();
}
const reach = (k = 1) => { const s = sizeOf(id, cur().dims), extra = tab === "cut" ? [26, 26, 58] : [0, 0, 0], r = Math.hypot(...s.map((v, i) => v + extra[i])); return (k * r * stage.clientHeight) / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.max(80, Math.min((free.r - free.l) * (tab === "cut" ? 1 : 0.86), (free.b - free.t) * 1.05))); };
const DIRS = { iso: [0.78, -1, 0.72], top: [0, -0.002, 1], bottom: [0.35, -0.6, -0.9], front: [0, -1, 0.02], side: [1, 0, 0.02] };
function look(dir = "iso", fast) {
  const H = cur().dims.H, to = V(0, 0, H / 2), eye = V(...DIRS[dir]).normalize().multiplyScalar(reach()).add(to); if (fast || calm) { camera.position.copy(eye); orbit.target.copy(to); orbit.update(); glide = null; return wake(); }
  glide = { a: camera.position.clone().sub(orbit.target), b: eye.sub(to), p: orbit.target.clone(), q: to, k: 0 }; wake();
}
function zoom(k) { camera.position.sub(orbit.target).multiplyScalar(k).add(orbit.target); orbit.update(); wake(); }
function spin(on) { orbit.autoRotate = on; orbit.autoRotateSpeed = 2.4; $("spin").setAttribute("aria-pressed", on); wake(); }

let before = 0;
function frame(now) {
  anim = 0; const dt = Math.min(0.05, (now - before) / 1000 || 0.016); before = now; let more = false;
  if (glide) { glide.k = Math.min(1, glide.k + dt / 0.55); const e = 1 - (1 - glide.k) ** 3, a = new THREE.Spherical().setFromVector3(V(glide.a.x, glide.a.z, -glide.a.y)), b = new THREE.Spherical().setFromVector3(V(glide.b.x, glide.b.z, -glide.b.y)); let d = b.theta - a.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); const s = new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + d * e), v = V(0, 0, 0).setFromSpherical(s); orbit.target.lerpVectors(glide.p, glide.q, e); camera.position.set(v.x, -v.z, v.y).add(orbit.target); if (glide.k >= 1) glide = null; more = true; }
  if (sim.play && tab === "cut") { sim.to(sim.time + dt * SPEEDS[sim.speed]); if (sim.time >= job.total) sim.stop(); more = true; }
  if (sim.follow && tab === "cut" && job) { const p = cutter.position, g = V(p.x, p.y, Math.min(p.z, cur().dims.H + 8)), k = calm ? 1 : Math.min(1, dt * 4), gap = g.sub(orbit.target).multiplyScalar(k); orbit.target.add(gap); camera.position.add(gap); }
  if (orbit.update() || orbit.autoRotate) more = true;
  if (dirty || more) { renderer.render(scene, camera); callouts(); } dirty = false; if (more && !anim) anim = requestAnimationFrame(frame);
}

/* ---------- 부품 위의 치수와 이름표 ---------- */
let tags = [], spans = [];
function label() {
  const d = cur().dims, box = $("labels"), make = (cls, html) => { const e = document.createElement("span"); e.className = cls; e.innerHTML = html; return e; }, s = sizeOf(id, d);
  spans = (id === "flange" ? [`Ø${num(s[0])}`, null, num(s[2])] : s.map((v) => num(v))).map((v) => v && make("size", v)); tags = featuresOf(id, d).filter((f) => f.points).map((f) => ({ f, e: make("tag", `<b>${f[lang]}</b><span>${f.text[lang]}</span>`) })); box.replaceChildren(...spans.filter(Boolean), ...tags.map((g) => g.e)); tags.forEach((g) => (g.w = g.e.offsetWidth)); // 다른 탭에서는 0이라 다시 보일 때 잰다
}
function callouts() {
  const on = tab === "part" && !flat && showSizes; $("lines").style.display = $("labels").style.display = on ? "" : "none"; if (!on) return;
  const [L, W, H] = sizeOf(id, cur().dims), out = [], c = camera.position, sx = Math.sign(c.x) || 1, sy = Math.sign(c.y) || -1, off = Math.hypot(L, W, H) * 0.07, f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`, line = (a, b, k = "") => out.push(`<path class="${k}" d="M${f(a)}L${f(b)}"/>`);
  const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * L / 2, b * W / 2]).reduce((m, p) => (project([...p, 0])[0] < project([...m, 0])[0] ? p : m)), e = camera.matrixWorld.elements, flatlen = Math.hypot(e[0], e[1]) || 1, rx = e[0] / flatlen, ry = e[1] / flatlen, ox = [-rx * off, -ry * off], round = id === "flange", R = L / 2;
  const sets = [round ? [[-rx * R, -ry * R, 0], [rx * R, ry * R, 0], [ry * (R + off), -rx * (R + off), 0]] : [[-L / 2, sy * W / 2, 0], [L / 2, sy * W / 2, 0], [0, sy * off, 0]], id === "flange" ? null : [[sx * L / 2, -W / 2, 0], [sx * L / 2, W / 2, 0], [sx * off, 0, 0]], round ? [[-rx * R, -ry * R, 0], [-rx * R, -ry * R, H], [...ox, 0]] : [[...corner, 0], [...corner, H], [...ox, 0]]];
  sets.forEach((s, i) => { const e = spans[i]; if (!s || !e) return; const sh = (p, k) => p.map((v, j) => v + s[2][j] * k), a = project(sh(s[0], 1)), b = project(sh(s[1], 1)), far = Math.hypot(a[0] - b[0], a[1] - b[1]) >= 26; e.hidden = !far; if (!far) return; line(a, b); line(project(s[0]), project(sh(s[0], 1.3)), "ext"); line(project(s[1]), project(sh(s[1], 1.3)), "ext"); e.style.transform = `translate(${((a[0] + b[0]) / 2).toFixed(1)}px,${((a[1] + b[1]) / 2).toFixed(1)}px) translate(-50%,-50%)`; });
  tags.forEach((g) => (g.w ||= g.e.offsetWidth)); const room = free.r - free.l > 540 && c.z > 0; tags.forEach((g) => (g.e.hidden = !room));
  if (room) {
    let high = Infinity; for (const x of [-L / 2, L / 2]) for (const y of [-W / 2, W / 2]) high = Math.min(high, project([x, y, H])[1]);
    const list = tags.map((g) => ({ g, p: g.f.points.map(project) })).map((q) => ({ ...q, m: q.p.reduce((a, b) => (b[1] < a[1] ? b : a)) })).sort((a, b) => a.m[0] - b.m[0]), total = list.reduce((s, q) => s + q.g.w + 8, -8), wide = free.r - free.l - 16, rows = total > wide ? [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2)] : [list], top = Math.max(free.t + 8, high - 40 - rows.length * 46);
    rows.forEach((row, r) => { let x = free.l + 8; for (const q of row) { q.x = Math.max(x, q.m[0] - q.g.w / 2); x = q.x + q.g.w + 8; } let edge = free.r - 8; for (const q of [...row].reverse()) { q.x = Math.min(q.x, edge - q.g.w); edge = q.x - 8; const y = top + r * 46; q.g.e.style.transform = `translate(${q.x.toFixed(1)}px,${y.toFixed(1)}px)`; line([Math.max(q.x + 12, Math.min(q.x + q.g.w - 12, q.m[0])), y + 37], q.m); for (const p of q.p) out.push(`<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5"/>`); } });
  }
  $("lines").innerHTML = `<g class="under">${out.join("").replace(/<path class="ext"[^>]*>/g, "")}</g>${out.join("")}`;
}

/* ---------- 계산: 경로 → G코드 → 가상 절삭 → 측정 ---------- */
const rest = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
async function compute() {
  const mine = ++turn, d = { ...cur().dims }, p = plan(id, d, cur().mat), text = post(p, "fanuc", PARTS[id].code), { segs, time } = read(text, p), block = new Block(id, d), shots = []; state("busy"); job = null; sim.stop(); let due = 0, clock = performance.now();
  for (let i = 0; i < segs.length; i++) { if (segs[i].t0 >= due) { shots.push({ i, h: block.h.slice() }); due += time / 12; } block.cut(segs[i]); if (performance.now() - clock > 24) { await rest(); if (mine !== turn) return null; clock = performance.now(); } }
  const result = inspect(block, p); await rest(); if (mine !== turn) return null;
  job = { p, text, lines: text.split("\n"), segs, total: time, shots, final: block.h, result, block: new Block(id, d) }; sim.load(); state(); paintCode(); paintCheck(); $("approve").disabled = !result.ok; return job;
}
const sim = {
  play: false, follow: false, time: 0, i: 0, k: 0, speed: 4, stride: 1,
  load() {
    const { block: b, segs, p, total } = job, H = p.H, s = (this.stride = matchMedia("(pointer: coarse)").matches ? 2 : 1), nx = Math.ceil(b.nx / s), ny = Math.ceil(b.ny / s), n = nx * ny; this.nx = nx; this.ny = ny; rig.position.z = H;
    const rim = []; for (let i = 0; i < nx; i++) rim.push(i); for (let j = 1; j < ny; j++) rim.push(j * nx + nx - 1); for (let i = nx - 2; i >= 0; i--) rim.push((ny - 1) * nx + i); for (let j = ny - 2; j > 0; j--) rim.push(j * nx); this.rim = rim;
    const pos = new Float32Array((n + rim.length) * 3), col = new Float32Array(pos.length), idx = new Uint32Array((nx - 1) * (ny - 1) * 6 + rim.length * 6); let q = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pos[k] = b.x0 + i * s * b.res; pos[k + 1] = b.y0 + j * s * b.res; if (i < nx - 1 && j < ny - 1) { const a = j * nx + i; idx.set([a, a + 1, a + nx + 1, a, a + nx + 1, a + nx], q); q += 6; } }
    rim.forEach((a, i) => { const k = (n + i) * 3; pos[k] = pos[a * 3]; pos[k + 1] = pos[a * 3 + 1]; pos[k + 2] = b.bottom; col.fill(0.2, k, k + 3); const e = rim[(i + 1) % rim.length], u = n + i, v = n + ((i + 1) % rim.length); idx.set([a, u, v, a, v, e], q); q += 6; });
    stock.geometry.dispose(); const g = (stock.geometry = new THREE.BufferGeometry()); g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute("color", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(new THREE.BufferAttribute(idx, 1)); this.tone = new THREE.Color(MATERIALS[p.mat].color);
    const [L, W] = sizeOf(p.id, p.d), jaw = (y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L + 34, 26, 26), steel(0x4b5156, 0.55)); m.position.set(0, y, -H - 1.6 - 13); return m; }, y = W / 2 + STOCK.side + 13; vise.children.forEach((m) => m.geometry.dispose()); vise.clear(); const base = new THREE.Mesh(new THREE.BoxGeometry(L + 34, W + 90, 14), steel(0x33383c, 0.6)); base.position.set(0, 0, -H - 1.6 - 33); vise.add(jaw(y), jaw(-y), base);
    const slow = [], quick = []; for (const e of segs) { if (e.change) continue; const m = e.arc ? Math.max(6, Math.ceil(Math.abs(e.arc.da) / 0.2)) : 1, to = e.rapid ? quick : slow; for (let i = 0; i < m; i++) { const a = along(e, i / m), c = along(e, (i + 1) / m); to.push(a.x, a.y, a.z, c.x, c.y, c.z); } } for (const [o, v] of [[cutLine, slow], [fastLine, quick]]) { o.geometry.dispose(); o.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); }
    this.speed = Math.max(0, SPEEDS.findIndex((v) => total / v < 45)); if (total / SPEEDS.at(-1) >= 45) this.speed = SPEEDS.length - 1; this.last = null; this.paintPlan(); this.jump(0); this.to(0); $("speed").textContent = `${SPEEDS[this.speed]}${t("x")}`; buttons();
  },
  jump(i) { const s = job.shots[i]; job.block.reset(s.h); this.i = s.i; this.k = 0; },
  /** 시각 T(초)까지 깎는다. 뒤로 가거나 멀리 갈 때는 저장해 둔 중간 모양에서 이어 간다. */
  to(T) {
    const { segs, shots, total, block } = job; T = Math.max(0, Math.min(total, T)); let s = 0; while (s + 1 < shots.length && segs[shots[s + 1].i].t0 <= T) s++; if (T < this.time || shots[s].i > this.i + 1) this.jump(s); this.time = T;
    while (this.i < segs.length) { const e = segs[this.i], k = T >= e.t1 ? 1 : Math.max(this.k, (T - e.t0) / (e.dt || 1)); if (k > this.k) block.cut(e, this.k, k); this.k = k; if (k < 1 || this.i === segs.length - 1) break; this.i++; this.k = 0; }
    this.paint(); wake();
  },
  paint() {
    const { block: b, segs } = job, { nx, ny, stride: s } = this, P = stock.geometry.attributes.position, C = stock.geometry.attributes.color, { r, g, b: bl } = this.tone; let k = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) { const h = b.h[j * s * b.nx + i * s], raw = h > STOCK.top - 0.01; P.array[k * 3 + 2] = h; C.array[k * 3] = raw ? 0.24 : r; C.array[k * 3 + 1] = raw ? 0.26 : g; C.array[k * 3 + 2] = raw ? 0.28 : bl; } P.needsUpdate = C.needsUpdate = true;
    const e = segs[this.i], q = along(e, this.k), l = e.tool; cutter.position.set(q.x, q.y, q.z); if (l !== this.last) { this.last = l; this.shape(l); $("tool").textContent = `T${l.n} Ø${num(l.D)}`; $("rpm").textContent = `${l.s} rpm`; } cutter.rotation.z = calm ? 0 : this.time * 9;
    $("dx").textContent = q.x.toFixed(3); $("dy").textContent = q.y.toFixed(3); $("dz").textContent = q.z.toFixed(3); $("feed").textContent = e.change ? "-" : e.rapid ? (lang === "en" ? "Rapid" : "급속") : `${e.f} mm/min`;
    const full = this.time / job.total; $("head").style.left = `${full * 100}%`; $("seek").value = Math.round(full * 1000); $("clock").textContent = `${clockOf(this.time)} / ${clockOf(job.total)}`;
    if (e.op !== this.op) { this.op = e.op; [...$("ops").children].forEach((o, i) => (o.className = i === e.op ? "now" : i < e.op ? "past" : "")); } if (e.line !== this.line) { this.line = e.line; const a = Math.max(0, e.line - 3); $("run").innerHTML = job.lines.slice(a, a + 40).map((v, i) => (a + i === e.line ? `<b>${esc(v)}</b>` : esc(v) + "\n")).join(""); }
  },
  shape(l) {
    cutter.traverse((m) => m.geometry?.dispose()); cutter.clear(); const add = (geo, z, c, r) => { const m = new THREE.Mesh(geo.rotateX(Math.PI / 2), steel(c, r)); m.position.z = z; cutter.add(m); }, R = l.R, tip = l.kind === "mill" ? 0 : l.kind === "spot" ? R : R * 0.6, long = Math.max(30, cur().dims.H + 8);
    if (tip) add(new THREE.ConeGeometry(R, tip, 40).rotateX(Math.PI), tip / 2, 0xd9b45a, 0.35); add(new THREE.CylinderGeometry(R, R, long - tip, 40), tip + (long - tip) / 2, l.kind === "mill" ? 0xc9ced2 : 0xd9b45a, 0.3); for (let i = 0; i < (l.kind === "mill" ? 3 : 2); i++) { const a = (i * 2 * Math.PI) / (l.kind === "mill" ? 3 : 2), m = new THREE.Mesh(new THREE.BoxGeometry(R * 0.36, R * 0.36, long * 0.7), steel(0x3a3f42, 0.6)); m.position.set(Math.cos(a) * R * 0.92, Math.sin(a) * R * 0.92, tip + long * 0.35 + 0.3); cutter.add(m); }
    add(new THREE.CylinderGeometry(R + 9, R + 7, 24, 48), long + 12, 0x2f3437, 0.45); add(new THREE.CylinderGeometry(R + 15, R + 15, 14, 48), long + 31, 0x4b5156, 0.4);
  },
  paintPlan() {
    const { p, segs, total } = job, name = (o) => o[lang], time = p.ops.map(() => 0); segs.forEach((e) => (time[e.op] += e.dt)); $("planbar").innerHTML = p.ops.map((o, i) => `<span style="flex:${(time[i] / total).toFixed(4)};--c:${HUES[i % 8]}">${name(o)}</span>`).join(""); $("ops").innerHTML = p.ops.map((o, i) => `<li style="--c:${HUES[i % 8]}">${name(o)}<small>T${o.tool.n}</small></li>`).join(""); this.op = this.line = -1; $("which").textContent = `${PARTS[id].name[lang]}, ${MATERIALS[p.mat][lang]}`;
  },
  start() { if (!job) return; if (this.time >= job.total) this.to(0); this.play = true; buttons(); wake(); }, stop() { this.play = false; buttons(); },
};
const clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function buttons() { const end = job && sim.time >= job.total; $("play").innerHTML = `${icon(sim.play ? "pause" : "play")}<span>${t(sim.play ? "pause" : end ? "again" : "play")}</span>`; $("play").disabled = !job; }

/* ---------- 글자로 된 화면 ---------- */
function state(kind) { const k = kind || (!job ? "busy" : !job.result.ok ? "bad" : cur().seal ? "ok" : "wait"), e = $("state"); e.className = `state ${k}`; e.innerHTML = `${icon({ busy: "turn", wait: "wait", ok: "ok", bad: "alert" }[k])}<span>${t(k)}</span>`; }
function paintPart() {
  const s = cur(), d = s.dims, size = sizeOf(id, d), i = IDS.indexOf(id); $("code").textContent = `${PARTS[id].code}${original() ? "" : ` · ${t("changed")}`}`; $("name").textContent = PARTS[id].name[lang];
  $("outer").innerHTML = (id === "flange" ? [[t("D"), size[0]], [t("H"), size[2]]] : [[t("L"), size[0]], [t("W"), size[1]], [t(id === "bracket" ? "Hb" : "H"), size[2]]]).map(([k, v]) => `<div><dt>${k}</dt><dd>${num(v)}</dd></div>`).join("");
  const w = (volumeOf(id, d) / 1000) * MATERIALS[s.mat].rho; $("facts").innerHTML = [[t("material"), MATERIALS[s.mat][lang]], ...featuresOf(id, d).map((f) => [f[lang], f.text[lang]]), [t("weight"), w >= 1000 ? `${(w / 1000).toFixed(2)} kg` : `${w.toFixed(1)} g`]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join("");
  $("rev").textContent = TEXT[lang].rev(i + 1, IDS.length); $("approve").textContent = t(s.seal ? "approved" : "approve"); $("approve").classList.toggle("done", !!s.seal); $("approve").disabled = !!s.seal || !job || !job.result.ok; $("mat").value = s.mat; $("drawing").innerHTML = drawing(id, d, lang); renderer.domElement.setAttribute("aria-label", `${PARTS[id].name[lang]} 3D`);
}
function build() {
  const d = cur().dims, g = solid(id, d, triangulate), geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(g.pos, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(g.nrm, 3)); mesh.geometry.dispose(); mesh.geometry = geo; wires.geometry.dispose(); wires.geometry = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(g.edge, 3)); const m = MATERIALS[cur().mat], s = sizeOf(id, d); metal.color.set(m.color); metal.roughness = m.rough; const u = bench.material.uniforms; u.halfs.value.set(s[0] / 2, s[1] / 2); u.disc.value = id === "flange" ? 1 : 0; label(); wake();
}
let nc = "";
function paintCode() {
  if (!job) return; const c = $("ctrl").value, ext = { fanuc: "NC", siemens: "MPF", heidenhain: "H" }[c]; nc = post(job.p, c, PARTS[id].code); const lines = nc.split("\n"); $("ncname").textContent = `${PARTS[id].code}_${cur().mat.toUpperCase()}.${ext}`; $("ncmeta").textContent = `${lines.length} ${t("lines")} · ${t("est")} ${(job.total / 60).toFixed(1)}${lang === "en" ? " min" : "분"} · ${TEXT[lang].op(job.p.tools.length)}`;
  $("nc").innerHTML = lines.map((l) => `<div class="${/^\(OP|; OP/.test(l) ? "op" : /^\(|^;|^\d+ ;/.test(l) ? "r" : ""}">${esc(l) || " "}</div>`).join(""); const kind = { mill: { ko: "엔드밀", en: "End mill" }, drill: { ko: "드릴", en: "Drill" }, spot: { ko: "자리 드릴", en: "Spot drill" } }; $("toolRows").innerHTML = job.p.tools.map((o) => `<div><span>T${o.n} ${kind[o.kind][lang]} Ø${num(o.D)}</span><b>S${o.s} F${o.f}</b></div>`).join(""); $("save").disabled = !cur().seal; $("save").title = cur().seal ? "" : t("needOk");
}
function paintCheck() {
  if (!job) return; const r = job.result, d = cur().dims, v = (a, k) => a.map((q) => (k ? q.toFixed(2) : num(q))).join(" × "), mm = (q) => `<strong class="${q < 0.01 ? "good" : "bad"}">${q.toFixed(3)} <small>mm</small></strong>`;
  $("verdict").innerHTML = `<div><span>${t("over")}</span>${mm(r.over)}</div><div><span>${t("under")}</span>${mm(r.under)}</div><div><span>${t("crash")}</span><strong class="${r.crash ? "bad" : "good"}">${r.crash} <small>${t("count")}</small></strong></div><div><span>${t("est")}</span><strong>${(job.total / 60).toFixed(1)} <small>${t("min")}</small></strong></div>`;
  $("rows").innerHTML = r.rows.map((q) => { const e = Math.max(...q.spec.map((s, i) => Math.abs(s - q.got[i]))); return `<tr><td>${q[lang]}</td><td>${v(q.spec)}</td><td>${v(q.got, 1)}</td><td>${e.toFixed(2)}</td><td class="${q.ok ? "" : "bad"}">${t(q.ok ? "yes" : "no")}</td></tr>`; }).join("");
  const x = TEXT[lang]; $("needs").innerHTML = [id === "bracket" && cur().mat === "al6061" ? x.n1 : "", id === "bracket" ? x.n2(num(d.wd)) : "", job.p.corner ? x.n3(num(job.p.corner)) : "", x.n4, x.n5].filter(Boolean).map((s) => `<li>${s}</li>`).join(""); $("seal").innerHTML = cur().seal ? `${x.seal}<code>${cur().seal}</code>` : x.sealNone;
}
function say(who, text, cls = "") { const p = document.createElement("p"), w = document.createElement("span"); p.className = `${who === "me" ? "me" : ""} ${cls}`; w.className = "who"; w.textContent = t(who); p.append(w, text); $("log").append(p); while ($("log").children.length > 60) $("log").firstChild.remove(); $("log").scrollTop = 1e6; }
function hints() { $("log").querySelectorAll(".hints").forEach((e) => e.remove()); const b = document.createElement("div"); b.className = "hints"; b.append(...(original() ? HINTS[id][lang] : [t("undo"), ...HINTS[id][lang].slice(1)]).map((h) => { const e = document.createElement("button"); e.textContent = h; e.onclick = () => obey(h); return e; })); $("log").append(b); $("log").scrollTop = 1e6; }
const report = () => { const r = job.result; if (r.ok) say("bot", TEXT[lang].made({ n: r.rows.length, over: r.over.toFixed(3), crash: r.crash, min: (job.total / 60).toFixed(1) })); else say("bot", t("failed"), "bad"); };

async function open(next, quiet) { id = next; spin(false); if (flat) views(false); build(); paintPart(); if (!quiet) look("iso"); const p = sizeOf(id, cur().dims); say("bot", TEXT[lang].open(PARTS[id].code, PARTS[id].name[lang], id === "flange" ? `Ø${num(p[0])} × ${num(p[2])}` : p.map((v) => num(v)).join(" × "))); if (!(await compute())) return false; paintPart(); report(); return true; }
async function remake() { cur().seal = null; build(); paintPart(); if (!(await compute())) return false; paintPart(); report(); return true; }
function views(on) { flat = on; $("drawing").hidden = !on; part.visible = bench.visible = !on; $("show2d").setAttribute("aria-pressed", on); $("show3d").setAttribute("aria-pressed", !on); wake(); }
function show(next) {
  tab = next; document.body.dataset.tab = next; document.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-selected", b.dataset.tab === next)); const cut = next === "cut"; rig.visible = cut; part.visible = !cut && !flat; bench.visible = cut || !flat; bench.position.z = cut ? -41.6 : 0; bench.material.uniforms.shade.value = cut ? 0.35 : 0.6; if (!cut) sim.stop(); if (cut || next === "part") { measure(); spin(false); look("iso", true); }
}

/* ---------- 글 지시. 정해진 말만 알아듣고, 밖으로 보내지 않는다. ---------- */
const MATWORD = [["al7075", /7075/], ["al6061", /6061|알루미늄|aluminii?um/i], ["s45c", /s45c|탄소강|carbon/i], ["scm440", /scm\s*440|합금강/i], ["sus304", /sus|스테인|스텐|stainless/i], ["ti64", /티타늄|titanium|ti-?6/i]];
const VIEW = [["stop", /멈춰|멈추|정지|stop|pause/i], ["top", /위에서|윗면|평면으로|top|above/i], ["bottom", /아래에서|밑에서|밑면|bottom|below/i], ["front", /앞에서|정면|front/i], ["side", /옆에서|측면|side/i], ["spin", /돌려|회전|spin|rotate/i], ["d2", /3\s*면도|삼면도|three.?views?|3 views?/i], ["d3", /3d|입체/i], ["in", /확대|크게|가까이|zoom in|closer/i], ["out", /축소|작게|멀리|zoom out/i], ["fit", /맞춰|맞춤|처음 화면|fit|reset/i]];
const WORDS = { bracket: /벽|바닥|wall|base/i, flange: /중심|자리\s*파기|외경|볼트|bore|bolt|diameter/i, pocket: /포켓|pocket/i };
async function obey(text, quiet) {
  text = text.trim(); if (!text) return; say("me", text); $("log").querySelectorAll(".hints").forEach((e) => e.remove()); const T = TEXT[lang]; let next = /브라?[래레라]?[킷켓]|bracket|dwg-?0?1/i.test(text) ? "bracket" : /플랜지|flange|dwg-?0?2/i.test(text) ? "flange" : /포켓\s*(플레이트|판)|pocket plate|dwg-?0?3/i.test(text) ? "pocket" : null, did = false;
  if (/승인|approve/i.test(text)) { say("bot", T.onlyButton, "ask"); return hints(); }
  const mat = MATWORD.find(([, r]) => r.test(text))?.[0], words = text.replace(/S45C|SCM\s*440|SUS\s*304|A?L?\s*[67]0[67][15]|DWG-?\d+|[35]\s*축|3\s*면도|3\s*D|Ti-?6\S*/gi, " "), back = /원래|초기화|되돌|처음 치수|original|undo|revert/i.test(text); let dims = readDims(id, words), aim = next || id; if (next) dims = readDims(next, words); else if (!dims.length || !WORDS[id].test(text)) { const other = IDS.find((k) => k !== id && WORDS[k].test(text) && readDims(k, words).length); if (other) { aim = other; dims = readDims(other, words); } } const was = store[aim];
  if (back && !dims.length) { if (Object.entries(PARTS[aim].dims).every(([k, v]) => was.dims[k] === v)) say("bot", T.same); else { was.dims = { ...PARTS[aim].dims }; was.seal = null; say("bot", T.back); if (tab !== "part") show("part"); if (aim !== id ? !(await open(aim)) : !(await remake())) return; look("iso"); } return hints(); }
  if (dims.length) {
    const d = { ...was.dims }; dims.forEach((q) => (d[q.key] = q.value)); const no = problem(aim, d); if (no) { if (aim !== id) await open(aim); say("bot", no[lang], "ask"); return hints(); }
    if (dims.some((q) => was.dims[q.key] !== q.value)) { was.dims = d; was.seal = null; if (mat && was.mat !== mat) { was.mat = mat; say("bot", T.mat(MATERIALS[mat][lang])); } if (tab !== "part") show("part"); say("bot", T.set([...new Map(dims.map((q) => [q[lang === "en" ? "en" : "ko"], `${q[lang === "en" ? "en" : "ko"]} ${num(q.value)}`])).values()].join(", "))); if (aim !== id) { if (!(await open(aim))) return; } else if (!(await remake())) return; look("iso"); } else say("bot", T.same); did = true;
  } else if (next && next !== id) { if (mat) was.mat = mat; if (tab !== "part") show("part"); if (!(await open(next))) return; did = true; } else if (mat && was.mat !== mat) { was.mat = mat; say("bot", T.mat(MATERIALS[mat][lang])); if (!(await remake())) return; did = true; }
  if (/g\s*-?\s*(코드|code)|지코드/i.test(text)) { if (quiet) say("bot", T.codeAt); else { show("code"); say("bot", T.view.code); } did = true; }
  else if (/시뮬|가공\s*(과정|시작|보여)|깎(는|아)|simulat|cutting/i.test(text) && !quiet) { show("cut"); sim.start(); say("bot", T.view.cut); did = true; }
  else if (/검증|측정|결과|inspect|measure/i.test(text) && !quiet) { show("check"); say("bot", T.view.check); did = true; }
  else { const v = VIEW.find(([, r]) => r.test(words + (/(3\s*면도|3\s*d)/i.exec(text)?.[0] ?? "")))?.[0]; if (v) { if (tab !== "part") show("part"); if (DIRS[v]) { views(false); spin(false); look(v); } else if (v === "spin") { views(false); spin(true); } else if (v === "stop") { spin(false); sim.stop(); } else if (v === "d2") views(true); else if (v === "d3") views(false); else if (v === "in") zoom(0.75); else if (v === "out") zoom(1.33); else look("iso"); say("bot", T.view[v]); did = true; } }
  if (!did) say("bot", T.what); hints();
}

function language(next) { lang = next; try { localStorage.setItem(KEY, next); } catch {} document.documentElement.lang = next; $("ko").setAttribute("aria-pressed", next === "ko"); $("en").setAttribute("aria-pressed", next === "en"); document.querySelectorAll("[data-t]").forEach((e) => (e.textContent = t(e.dataset.t))); document.querySelectorAll("[data-a]").forEach((e) => e.setAttribute("aria-label", t(e.dataset.a))); $("text").placeholder = t("ph"); $("text").setAttribute("aria-label", t("ph")); $("mat").innerHTML = Object.entries(MATERIALS).map(([k, m]) => `<option value="${k}">${m[lang]}</option>`).join(""); state(); paintPart(); label(); paintCode(); paintCheck(); if (job) { sim.paintPlan(); sim.paint(); $("speed").textContent = `${SPEEDS[sim.speed]}${t("x")}`; } if ($("log").querySelector(".hints")) hints(); buttons(); wake(); }

/* ---------- 버튼 ---------- */
document.querySelectorAll(".tabs button").forEach((b) => (b.onclick = () => { show(b.dataset.tab); if (b.dataset.tab === "cut" && !calm && sim.time === 0) sim.start(); }));
const step = (k) => async () => { if (await open(IDS[(IDS.indexOf(id) + k + IDS.length) % IDS.length])) hints(); }; $("prev").onclick = step(-1); $("next").onclick = step(1);
$("show3d").onclick = () => views(false); $("show2d").onclick = () => views(true); $("fit").onclick = () => { views(false); look("iso"); }; $("spin").onclick = () => { views(false); spin(!orbit.autoRotate); };
$("sizes").onclick = () => { showSizes = !showSizes; $("sizes").setAttribute("aria-pressed", showSizes); wake(); }; $("edges").onclick = () => { showEdges = !showEdges; wires.visible = showEdges; $("edges").setAttribute("aria-pressed", showEdges); wake(); };
$("ko").onclick = () => language("ko"); $("en").onclick = () => language("en"); $("form").onsubmit = (e) => { e.preventDefault(); const v = $("text").value; $("text").value = ""; obey(v); };
$("approve").onclick = async () => { if (!job?.result.ok) return; const mine = turn, b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(job.text)); if (mine !== turn) return; cur().seal = [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join(""); say("bot", TEXT[lang].approvedMsg(cur().seal.slice(0, 12)), "ok"); paintPart(); paintCode(); paintCheck(); state(); };
$("play").onclick = () => (sim.play ? sim.stop() : sim.start()); $("restart").onclick = () => { if (job) { sim.to(0); sim.start(); } }; $("skip").onclick = () => { if (job) { sim.stop(); sim.to(job.total); buttons(); } }; $("seek").oninput = (e) => { if (job) { sim.to((e.target.value / 1000) * job.total); buttons(); } };
const faster = (k) => () => { sim.speed = Math.max(0, Math.min(SPEEDS.length - 1, sim.speed + k)); $("speed").textContent = `${SPEEDS[sim.speed]}${t("x")}`; }; $("slower").onclick = faster(-1); $("faster").onclick = faster(1);
$("paths").onclick = (e) => { const on = !cutLine.visible; cutLine.visible = fastLine.visible = on; e.currentTarget.setAttribute("aria-pressed", on); wake(); }; $("follow").onclick = (e) => { sim.follow = !sim.follow; e.currentTarget.setAttribute("aria-pressed", sim.follow); if (sim.follow) zoom(0.5); else look("iso"); };
$("mat").onchange = async (e) => { cur().mat = e.target.value; say("bot", TEXT[lang].mat(MATERIALS[cur().mat][lang])); await remake(); hints(); }; $("ctrl").onchange = paintCode;
$("copy").onclick = async () => { try { await navigator.clipboard.writeText(nc); const s = $("copy").querySelector("span"); s.textContent = t("copied"); setTimeout(() => (s.textContent = t("copy")), 1400); } catch {} };
$("save").onclick = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([nc + "\n"], { type: "text/plain" })); a.download = $("ncname").textContent; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
$("origin").onclick = () => { $("paper").src = PARTS[id].img; $("paper").alt = PARTS[id].name[lang]; $("viewer").showModal(); }; $("closeViewer").onclick = () => $("viewer").close(); $("viewer").onclick = (e) => { if (e.target === $("viewer")) $("viewer").close(); };
const refuse = (f) => { if (!f) return; if (tab !== "part") show("part"); say("bot", TEXT[lang].file(f.name), "ask"); }; $("own").onclick = () => $("file").click(); $("file").onchange = (e) => { refuse(e.target.files[0]); e.target.value = ""; };
addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("drop"); }); addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("drop"); }); addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("drop"); refuse(e.dataTransfer.files[0]); });
let wide = 0; new ResizeObserver(() => { measure(); if (Math.abs(stage.clientWidth - wide) > 40) { wide = stage.clientWidth; look("iso", true); } }).observe(stage); document.addEventListener("visibilitychange", () => { if (document.hidden) sim.stop(); });

/* ---------- 시작: ?sample=bracket|flange|pocket &run=1 &q=지시 ---------- */
const ask = new URLSearchParams(location.search); if (PARTS[ask.get("sample")]) id = ask.get("sample"); if (/^(ko|en)$/.test(ask.get("lang") || "")) lang = ask.get("lang");
build(); language(lang); measure(); look("iso", true); document.fonts?.ready.then(() => { label(); wake(); });
(async () => { const q = (ask.get("q") || "").slice(0, 300); if (!(await open(id, true))) return; if (q.trim()) return obey(q, true); say("bot", t("first")); hints(); })();

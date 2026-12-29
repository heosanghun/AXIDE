// 봉인 사슬 장면. 고리 하나가 기록 한 줄이다. 글자를 고치면 그 고리가 실제로 끊어져 늘어지고, 되돌리면 다시 붙는다.
import * as THREE from "../../vendor/three/three.module.min.js";
import { createLens, studio, block, metal } from "./lens.js?v=20261230f";

const N = 6, LONG = 2.3, SHORT = 0.86, BAR = 0.19, WIDE = 0.68, TINT = { ok: 0x55e6b8, bad: 0xff3a1e, after: 0xf0a848 };

/** 둥근 고리의 가운데 선. from~to 만큼만 그린다 */
class Ring extends THREE.Curve {
  constructor(half, r, from, to) { super(); Object.assign(this, { half, r, from, to }); }
  getPoint(t, p = new THREE.Vector3()) { const { half: h, r } = this, arc = Math.PI * r, L = 4 * h + 2 * arc; let d = (((this.from + (this.to - this.from) * t) % 1) + 1) % 1 * L; if (d < h) return p.set(d, r, 0); d -= h; if (d < arc) return p.set(h + Math.sin(d / r) * r, Math.cos(d / r) * r, 0); d -= arc; if (d < 2 * h) return p.set(h - d, -r, 0); d -= 2 * h; if (d < arc) return p.set(-h - Math.sin(d / r) * r, -Math.cos(d / r) * r, 0); return p.set(-h + d - arc, r, 0); }
}

export function createChain(host, { onLost } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }), cv = gl.domElement, lens = createLens(gl), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; host.append(cv);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 2, 2, 90); scene.background = new THREE.Color(0x050505); studio(gl, scene, 0.85);
  const key = new THREE.DirectionalLight(0xffe6c6, 2.4); key.position.set(-6, 9, 11); key.castShadow = true; key.shadow.mapSize.set(1536, 768); Object.assign(key.shadow.camera, { left: -13, right: 13, top: 7, bottom: -7, near: 2, far: 34 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; scene.add(key);
  const wash = new THREE.SpotLight(0xff9a3c, 90, 40, 0.8, 1, 1.5); wash.position.set(7, 6.5, -1.2); wash.target.position.set(1, -1, -5); scene.add(wash, wash.target);
  const put = (g, m, to = scene) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };

  /* 뒷벽: 세로로 골이 진 강철 */
  { const n = 64, m = new THREE.InstancedMesh(block(0.62, 18, 0.5, 0.09), metal(0x1d1d20, 0.42), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set((i - n / 2 + 0.5) * 0.7, 0, -4.4 + (i % 2) * 0.12); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.receiveShadow = true; scene.add(m); }

  /* 고리: 기록 고리는 왼쪽 반과 오른쪽 반으로 나뉘어 있다 */
  const brass = metal(0xcf9f62, 0.27, 1), steel = metal(0x6d6e74, 0.24, 1), dark = metal(0x141416, 0.3, 0.9), hotCol = new THREE.Color(0xff3a12), h1 = LONG / 2 + BAR - WIDE, tube = (a, b, seg) => new THREE.TubeGeometry(new Ring(h1, WIDE, a, b), seg, BAR, 20, false);
  const left = tube(0.5, 1, 60), right = tube(0, 0.5, 60), near = new THREE.TubeGeometry(new Ring(SHORT / 2 + BAR - 0.44, 0.44, 0, 1), 72, BAR * 0.92, 18, true);
  const plate = block(1.24, 0.94, 0.3, 0.05), stub = new THREE.CylinderGeometry(0.1, 0.13, 0.3, 16), cut = new THREE.CircleGeometry(BAR * 0.99, 24);
  const recs = Array.from({ length: N }, (_, i) => {
    const L = new THREE.Group(), R = new THREE.Group(), mL = brass.clone(), mR = brass.clone(); scene.add(L, R); put(left, mL, L); put(right, mR, R); put(plate, dark, L); for (const s of [-1, 1]) { const o = put(stub, mL, L); o.position.y = s * 0.52; }
    const c = document.createElement("canvas"); c.width = 640; c.height = 480; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const f = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.87), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); f.position.z = 0.153; L.add(f);
    const lit = new THREE.MeshBasicMaterial({ toneMapped: false }); const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.026, 0.02), lit); bar.position.set(0, -0.385, 0.155); L.add(bar);
    const hot = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide }), caps = [[L, 1], [L, -1], [R, 1], [R, -1]].map(([g, s]) => { const o = new THREE.Mesh(cut, hot); o.rotation.y = Math.PI / 2; o.position.set(0, s * WIDE, 0); g.add(o); return o; });
    return { L, R, mL, mR, c, t, lit, hot, caps, heat: 0, state: "ok", glow: 0, name: "", hash: "" };
  });
  const joints = Array.from({ length: N + 1 }, () => put(near, steel)), ends = [-1, 1].map(() => put(near, steel));

  /* 움직임: 점과 길이 약속(베를레). 고리마다 양 끝 두 점과 가운데 갈라지는 두 점 */
  const P = [], add = (x, y) => { P.push({ x, y, z: 0, px: x, py: y, pz: 0, fix: false }); return P.length - 1; }, bonds = [], tie = (a, b, len, k = 1, own = -1) => bonds.push({ a, b, len, k, own });
  const X0 = -(N * LONG + (N - 1) * SHORT) / 2, node = Array.from({ length: N }, (_, i) => { const x = X0 + i * (LONG + SHORT), y = Math.pow((x + LONG / 2) / 9, 2) * 0.7 - 0.35; return [add(x, y), add(x + LONG / 2, y), add(x + LONG / 2, y), add(x + LONG, y)]; });
  node.forEach(([a, m, w, b], i) => { tie(a, m, LONG / 2); tie(w, b, LONG / 2); tie(m, w, 0, 1, i); tie(a, b, LONG, 1, i); if (i) tie(node[i - 1][3], a, SHORT); });
  const tipL = add(P[node[0][0]].x - SHORT, P[node[0][0]].y + 0.12), tipR = add(P[node[N - 1][3]].x + SHORT, P[node[N - 1][3]].y + 0.12); P[tipL].fix = P[tipR].fix = true; tie(tipL, node[0][0], SHORT); tie(node[N - 1][3], tipR, SHORT);
  const wires = []; for (let i = 0; i < N - 1; i++) { const a = node[i][3], b = node[i + 1][0], top = add((P[a].x + P[b].x) / 2, 7.5); P[top].fix = true; for (const q of [a, b]) { tie(top, q, Math.hypot(P[top].x - P[q].x, P[top].y - P[q].y - 0.2)); wires.push([top, q]); } }
  const cable = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 6), metal(0x8f9096, 0.3), wires.length); scene.add(cable);
  const broken = new Set(), G = 13; let still = 0;
  const step = (dt, wind) => {
    for (const p of P) { if (p.fix) continue; const vx = (p.x - p.px) * 0.992, vy = (p.y - p.py) * 0.992, vz = (p.z - p.pz) * 0.985; p.px = p.x; p.py = p.y; p.pz = p.z; p.x += vx; p.y += vy - G * dt * dt; p.z += vz + (wind * Math.sin(p.x * 0.6 + still) - p.z * 3) * dt * dt; }
    for (let n = 0; n < 16; n++) for (const b of bonds) { if (b.own >= 0 && broken.has(b.own)) continue; const p = P[b.a], q = P[b.b], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l = Math.hypot(dx, dy, dz) || 1e-6, w = (p.fix ? 0 : 1) + (q.fix ? 0 : 1); if (!w) continue; const s = b.len ? ((l - b.len) / l / w) * b.k : (1 / w) * (b.soft ?? 1); if (!p.fix) { p.x += dx * s; p.y += dy * s; p.z += dz * s; } if (!q.fix) { q.x -= dx * s; q.y -= dy * s; q.z -= dz * s; } }
  };
  for (let i = 0; i < 400; i++) step(1 / 90, 0); for (const p of P) { p.px = p.x; p.py = p.y; p.pz = p.z; }

  /* 불꽃 */
  const S = 130, sparks = Array.from({ length: S }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })), sm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.022, 0.022), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.42, 0.12).multiplyScalar(5), toneMapped: false }), S); sm.frustumCulled = false; scene.add(sm);
  const burst = (i, n, k) => { const m = P[node[i][1]]; let c = 0; for (const s of sparks) { if (s.l > 0 || c >= n) continue; c++; s.l = 0.5 + Math.random() * 0.9; s.p.set(m.x, m.y + (Math.random() < 0.5 ? WIDE : -WIDE), m.z + 0.1); const a = Math.random() * 6.283, v = (1.5 + Math.random() * 5.5) * k; s.v.set(Math.cos(a) * v, Math.sin(a) * v + 1.6, (Math.random() - 0.3) * 4); } };

  const face = "'Pretendard Variable', Pretendard, sans-serif", write = (r, i) => { const x = r.c.getContext("2d"); x.clearRect(0, 0, 640, 480); x.textBaseline = "alphabetic"; x.fillStyle = "#f4f2ee"; const fit = (s, w, f, y, ff = face) => { do x.font = `${w} ${f--}px ${ff}`; while (x.measureText(s).width > 560 && f > 24); x.fillText(s, 40, y); }; x.fillStyle = "#a9a7a3"; fit(String(i + 1), 500, 80, 104); x.fillStyle = "#fff"; fit(r.name, 600, 138, 244); x.fillStyle = r.state === "bad" ? "#ff8f7c" : r.state === "after" ? "#f6c67e" : "#8df0cf"; fit(r.hash, 600, 104, 352, "ui-monospace, Consolas, monospace"); r.t.needsUpdate = true; };
  const dirv = new THREE.Vector3(), mid = new THREE.Vector3(), Xv = new THREE.Vector3(1, 0, 0), Yv = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), roll = new THREE.Quaternion().setFromAxisAngle(Xv, Math.PI / 2), dummy = new THREE.Object3D(), C = new THREE.Color();
  const lay = (o, a, b, cx, turn) => { dirv.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = dirv.length() || 1; dirv.divideScalar(l); o.quaternion.setFromUnitVectors(Xv, dirv); if (turn) o.quaternion.multiply(roll); if (cx === null) o.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); else o.position.set(cx.x, cx.y, cx.z); };
  let W = 0, H = 0, fine = 1, lag = 0, t = 0, focus = -1, look = 0, mx = 0, sx = 0, my = 0, sy = 0, hover = -1, pulse = -2, shake = 0, dead = false;
  const size = () => { W = host.clientWidth; H = host.clientHeight; if (!W || !H || dead) return; const r = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(1.9e6 / (W * H))) * fine; gl.setPixelRatio(r); gl.setSize(W, H, false); lens.size(W * r, H * r); cam.aspect = W / H; cam.updateProjectionMatrix(); if (!run) draw(0); };
  function draw(dt) {
    if (!W || !H || dead) return; t += dt; still = t; const ease = (k) => (dt ? 1 - Math.exp(-dt * k) : 1); if (dt) { lag = Math.max(0, lag + (dt > 0.024 ? 1 : -0.6)); if (lag > 40 && fine > 0.55) { fine *= 0.82; lag = 0; size(); } }
    const n = dt ? Math.max(1, Math.min(4, Math.round(dt * 90))) : 0; for (let i = 0; i < n; i++) step(1 / 90, 1.1 + Math.abs(mx - sx) * 14); sx += (mx - sx) * ease(3); sy += (my - sy) * ease(3); shake = Math.max(0, shake - dt * 2.2); pulse += dt * 4.2; if (pulse > 15) pulse = -2;
    recs.forEach((r, i) => { const [a, m, w, b] = node[i].map((k) => P[k]), off = broken.has(i); lay(r.L, a, off ? m : b, m, false); lay(r.R, off ? w : a, b, w, false); if (!off) { r.R.quaternion.copy(r.L.quaternion); r.R.position.copy(r.L.position); }
      r.heat = Math.max(0, r.heat - dt * (off ? 0.16 : 0.9)); const g = Math.exp(-Math.pow(pulse - i, 2) * 2.4) * (r.state === "ok" ? 1 : 0); r.glow += ((hover === i ? 1 : 0) - r.glow) * ease(8); C.set(TINT[r.state]); r.lit.color.copy(C).multiplyScalar(0.9 + g * 2.6 + r.glow * 1.6 + (off ? 0.8 + (calm ? 0 : Math.sin(t * 5) * 0.4) : 0)); const he = r.heat; for (const mm of [r.mL, r.mR]) { mm.emissive.copy(hotCol); mm.emissiveIntensity = he * 0.5; } r.hot.color.setRGB(1, 0.32 + he * 0.3, 0.08 + he * 0.2).multiplyScalar(0.5 + he * 5); r.caps.forEach((c) => (c.visible = off)); });
    for (let i = 0; i < N - 1; i++) lay(joints[i], P[node[i][3]], P[node[i + 1][0]], null, true); joints[N - 1].visible = joints[N].visible = false; lay(ends[0], P[tipL], P[node[0][0]], null, true); lay(ends[1], P[node[N - 1][3]], P[tipR], null, true);
    wires.forEach(([a, b], i) => { const p = P[a], o = P[b]; dirv.set(p.x - o.x, p.y - o.y, p.z - o.z); const l = dirv.length(); dummy.quaternion.setFromUnitVectors(Yv, dirv.divideScalar(l)); dummy.position.set((p.x + o.x) / 2, (p.y + o.y) / 2, (p.z + o.z) / 2); dummy.scale.set(1, l, 1); dummy.updateMatrix(); cable.setMatrixAt(i, dummy.matrix); }); cable.instanceMatrix.needsUpdate = true;
    sparks.forEach((s, i) => { if (s.l > 0) { s.l -= dt; s.v.y -= 9 * dt; s.p.addScaledVector(s.v, dt); dirv.copy(s.v).normalize(); dummy.quaternion.setFromUnitVectors(Xv, dirv); dummy.position.copy(s.p); dummy.scale.set(Math.min(0.5, s.v.length() * 0.05), Math.max(0, Math.min(1, s.l * 2)), 1); } else dummy.scale.setScalar(0); dummy.updateMatrix(); sm.setMatrixAt(i, dummy.matrix); }); sm.instanceMatrix.needsUpdate = true;
    const a = cam.aspect, tan = Math.tan((cam.fov * Math.PI) / 360), full = -X0 + SHORT * 0.7, half = Math.min(full * 0.8, Math.max(3, a * 3.5)), k = 1 - half / full, idx = focus < 0 ? (k > 0.3 ? 1 : 2.5) : focus, goal = (X0 + LONG / 2 + idx * (LONG + SHORT)) * Math.min(1, k * 1.9) + (k < 0.4 ? sx * 1.5 : 0); look += (goal - look) * ease(2.6); const dist = half / (tan * a), yaw = 0.16 + sx * 0.12 + (calm ? 0 : Math.sin(t * 0.2) * 0.03), sh = calm ? 0 : shake * 0.05;
    cam.position.set(look - Math.sin(yaw) * dist + Math.sin(t * 61) * sh, 0.7 - sy * 0.9 + Math.cos(t * 53) * sh, Math.cos(yaw) * dist); cam.lookAt(look, -0.15, 0); lens.render(scene, cam, { focus: dist, range: 2.2, blur: 0.017, gain: 1.05, warn: broken.size ? 1 : 0 });
  }
  let run = false, id = 0, last = 0, seen = false; const loop = (ms) => { id = requestAnimationFrame(loop); const dt = Math.min(0.05, (ms - last) / 1000); last = ms; draw(dt); }, go = (on) => { on = on && !document.hidden && !calm && !dead; if (on === run) return; run = on; if (on) { last = performance.now(); id = requestAnimationFrame(loop); } else cancelAnimationFrame(id); };
  new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; go(seen); }).observe(host); document.addEventListener("visibilitychange", () => go(seen)); new ResizeObserver(size).observe(host);
  if (matchMedia("(hover: hover)").matches) host.addEventListener("pointermove", (e) => { const b = host.getBoundingClientRect(); mx = ((e.clientX - b.left) / b.width) * 2 - 1; my = ((e.clientY - b.top) / b.height) * 2 - 1; });
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dead = true; go(false); onLost?.(); }); size();
  return {
    canvas: cv, draw, get fine() { return fine; }, get broken() { return broken; },
    hover(i) { hover = i; if (i >= 0 && !broken.size) focus = i; if (!run) draw(0); },
    /** rows: {name, hash, state: ok | bad | after} */
    set(rows) { rows.forEach((v, i) => { const r = recs[i]; if (!r) return; Object.assign(r, v); write(r, i); const bad = v.state === "bad", had = broken.has(i); if (bad && !had) { broken.add(i); r.heat = 1; shake = 1; const [, m, w] = node[i]; P[m].px = P[m].x + 0.05; P[w].px = P[w].x - 0.05; P[m].pz = P[m].z - 0.03; if (!calm) burst(i, 80, 1); } else if (!bad && had) { broken.delete(i); r.heat = 0.8; if (!calm) burst(i, 36, 0.6); } }); focus = broken.size ? [...broken][0] : focus < 0 ? -1 : focus; if (!run) { if (calm) { for (let i = 0; i < 700; i++) step(1 / 90, 0); } draw(0); } },
  };
}

// 자동매매 통제 장면. 주문 더미의 높이가 금액이고, 한도 막대보다 높으면 실제로 걸려 멈춘다.
import * as THREE from "../../vendor/three/three.module.min.js";

export const GATE_X = [-7.6, -3.9, 0, 3.9, 7.6], STOP = { limit: -5.02, person: -1.3, stamp: 7.6 }, topOf = (man) => 0.34 + man * 0.0027;
const MINT = 0x55e6b8, GOLD = 0xf0b65a, RED = 0xff4a36, IRIS = 0x6a55ff, STEEL = 0x555b75;

export function createGates(host, { onLost } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }), cv = gl.domElement;
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; host.append(cv);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 2, 1, 90); scene.background = new THREE.Color(0x090a10); scene.fog = new THREE.Fog(0x090a10, 30, 58);

  /* 촬영장 조명: 천장 등과 옆 등이 금속에 비친다 */
  { const e = new THREE.Scene(), lamp = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
    e.background = new THREE.Color(0x1b1e2c); lamp(13, 7, -2, 9, 1, 0xffffff, 6); lamp(6, 9, -10, 3, 5, 0xcfdcff, 3.4); lamp(6, 9, 10, 4, 3, 0x7a68ff, 4.2); lamp(16, 2, 0, 3, -10, 0x9fffe0, 1.6); lamp(12, 5, 2, 4, 10, 0xfff0dc, 2.6);
    const p = new THREE.PMREMGenerator(gl); scene.environment = p.fromScene(e, 0.035).texture; p.dispose(); scene.environmentIntensity = 0.95; }
  const key = new THREE.DirectionalLight(0xfff4e6, 3.4); key.position.set(-7, 13, 9); key.castShadow = true; key.shadow.mapSize.set(1536, 768); Object.assign(key.shadow.camera, { left: -15, right: 15, top: 9, bottom: -9, near: 2, far: 36 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; scene.add(key);

  /* 재료와 모양 */
  const box = (w, h, d, r = 0.06) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3 }); g.translate(0, 0, -(d - r * 2) / 2); return g; };
  const metal = (color, rough = 0.34, m = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: m }), glow = (c, k = 1.6) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), toneMapped: false });
  const put = (g, m, x = 0, y = 0, z = 0, to = scene, sh = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sh; to.add(o); return o; };
  const dot = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(0.3, "rgba(255,255,255,.28)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const halo = (c, s, x, y, z, to = scene, sy = s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.4 })); m.scale.set(s, sy, 1); m.position.set(x, y, z); to.add(m); return m; };
  const sign = (w, h, px = 1024) => { const c = document.createElement("canvas"); c.width = px; c.height = Math.round((px * h) / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); o.write = (f) => { const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height); f(x, c.width, c.height); t.needsUpdate = true; }; return o; };
  const face = (n, s) => `${n} ${s}px "Pretendard Variable", Pretendard, sans-serif`;

  /* 바닥, 뒤쪽 블록, 굴림대 */
  put(new THREE.PlaneGeometry(120, 70).rotateX(-Math.PI / 2), metal(0x232636, 0.36, 0.45), 0, -0.36, 0).castShadow = false;
  { const n = 34 * 9, m = new THREE.InstancedMesh(box(0.98, 1, 0.98, 0.05), metal(0x34384e, 0.4, 0.55), n), o = new THREE.Object3D(); let i = 0; for (let a = 0; a < 34; a++) for (let b = 0; b < 9; b++) { const h = 0.35 + (1 + Math.sin(a * 0.52 + b * 0.7) * Math.cos(b * 0.9 - a * 0.21)) * (0.35 + b * 0.24) + ((a * 7 + b * 13) % 5) * 0.09; o.position.set(-19 + a * 1.16, h / 2 - 0.36, -4.9 - b * 1.16); o.scale.set(1, h, 1); o.updateMatrix(); m.setMatrixAt(i++, o.matrix); } m.receiveShadow = true; scene.add(m); }
  const lane = metal(0x6a7090, 0.3); for (const z of [-1.02, 1.02]) { put(box(27, 0.2, 0.16, 0.04), lane, 0, -0.06, z); put(new THREE.BoxGeometry(27, 0.02, 0.03), glow(IRIS, 1.1), 0, 0.05, z + 0.09, scene, false); }
  { const n = 74, m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 1.84, 14).rotateX(Math.PI / 2), metal(0x8d94b0, 0.26), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(-13.2 + i * 0.362, -0.14, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.receiveShadow = true; scene.add(m); }
  const dash = Array.from({ length: 9 }, (_, i) => put(new THREE.BoxGeometry(0.5, 0.025, 0.05), glow(MINT, 1.5), i, 0.06, 1.11, scene, false));

  /* 신호가 나오는 곳: 모의 시세 막대 */
  const bars = Array.from({ length: 13 }, (_, i) => { const up = i % 3 !== 1, c = up ? MINT : IRIS, m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.3, emissive: c, emissiveIntensity: 0.34 }), g = new THREE.Group(); put(box(0.3, 1, 0.3, 0.04), m, 0, 0, 0, g); put(new THREE.BoxGeometry(0.05, 1.7, 0.05), m, 0, 0, 0, g); g.position.set(-12.4 + i * 0.5, 1.6, -2.7); scene.add(g); return g; });

  /* 문 다섯 개 */
  const posts = metal(STEEL, 0.28), gates = GATE_X.map((x, i) => {
    const g = new THREE.Group(), lit = glow(MINT, 0.5), H = i === 1 ? 4.1 : 3.5; g.position.x = x; scene.add(g);
    for (const z of [-1.36, 1.36]) { put(box(0.42, H, 0.3), posts, 0, H / 2 - 0.36, z, g); put(new THREE.BoxGeometry(0.05, H - 0.5, 0.02), lit, -0.12, H / 2 - 0.36, z + (z > 0 ? 0.16 : 0.16), g, false); put(box(0.8, 0.14, 0.62, 0.04), posts, 0, -0.28, z, g); }
    put(box(0.5, 0.4, 3.1), posts, 0, H - 0.3, 0, g); put(new THREE.BoxGeometry(0.02, 0.05, 2.5), lit, -0.27, H - 0.42, 0, g, false);
    const label = sign(2.5, 0.66); label.rotation.x = -0.95; label.position.set(0, -0.02, 2.35); g.add(label); return { g, lit, label, H, aura: halo(MINT, 3.4, -0.2, H - 0.5, 0.2, g, 1.5), heat: 0, tint: MINT };
  });
  /* 2 한도 막대 */
  const beam = new THREE.Group(), ray = glow(MINT, 1.8); gates[1].g.add(beam); put(new THREE.CylinderGeometry(0.045, 0.045, 2.5, 12).rotateX(Math.PI / 2), ray, 0, 0, 0, beam, false); for (const z of [-1.36, 1.36]) put(box(0.62, 0.3, 0.44, 0.05), metal(0x8b90a8, 0.24), 0, 0, z, beam); const shine = halo(MINT, 3.6, 0, 0, 0, beam, 0.7), tag = sign(1.9, 0.46, 768); tag.position.set(0.1, 0.0, 1.62); tag.position.x = -1.34; beam.add(tag);
  /* 3 차단봉 */
  const arm = new THREE.Group(), armLit = glow(GOLD, 1.3); arm.position.set(-0.24, 0.86, 1.3); gates[2].g.add(arm); put(box(0.14, 0.17, 2.5, 0.04), metal(0xc9cddd, 0.3), 0, 0, -1.22, arm); for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(0.15, 0.175, 0.24), armLit, 0, 0, -0.36 - i * 0.46, arm, false); put(new THREE.CylinderGeometry(0.2, 0.2, 0.34, 24).rotateZ(Math.PI / 2), metal(0x8b90a8, 0.24), 0, 0, 0, arm);
  /* 5 봉인 도장 */
  const press = new THREE.Group(); gates[4].g.add(press); put(box(1.3, 0.34, 1.3, 0.07), metal(0x9aa0b8, 0.22), 0, 0.17, 0, press); put(new THREE.CylinderGeometry(0.17, 0.17, 2, 20), metal(0xc9cddd, 0.18), 0, 1.3, 0, press); put(new THREE.TorusGeometry(0.4, 0.035, 10, 40).rotateX(Math.PI / 2), glow(MINT, 1.8), 0, -0.01, 0, press, false);

  /* 주문: 받침 위에 금액만큼 쌓은 금괴 */
  const slab = box(1.4, 0.115, 1.06, 0.025), base = box(1.7, 0.2, 1.42, 0.05), live = new Map(); let L = { gates: [], tag: "" };
  const plate = (o, v) => o.write((x, w, h) => { x.fillStyle = "#10121c"; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.textBaseline = "middle"; const fit = (s, n, f, y) => { x.font = face(n, f); const tw = x.measureText(s).width, r = w - h * 0.4; if (tw > r) x.font = face(n, (f * r) / tw); x.fillText(s, h * 0.2, y); }; fit(v.name, 600, h * 0.36, h * 0.3); x.fillStyle = "#f3c987"; fit(v.cost, 700, h * 0.42, h * 0.72); });
  function build(o) {
    const g = new THREE.Group(), gold = metal(0xe9b563, 0.27, 0.85), n = Math.max(1, Math.round((topOf(o.man) - 0.34) / 0.135)); put(base, metal(0x737a99, 0.3), 0, 0.12, 0, g); for (let i = 0; i < n; i++) put(slab, gold, ((i * 37) % 7) * 0.008 - 0.024, 0.34 + i * 0.135 - 0.04, ((i * 53) % 7) * 0.008 - 0.024, g).rotation.y = (((i * 29) % 9) - 4) * 0.008;
    const s = sign(2, 0.66, 768); s.position.set(0, 0.34, 1.16); s.rotation.x = -0.38; s.renderOrder = 3; g.add(s); plate(s, o); const cap = put(box(1.44, 0.07, 1.1, 0.025), glow(MINT, 1.05), 0, topOf(o.man) + 0.02, 0, g, false); cap.visible = false; const au = halo(MINT, 3, 0, topOf(o.man), 0, g, 1.6); au.material.opacity = 0; scene.add(g); const v = { g, gold, s, cap, au, bad: 0 }; live.set(o, v); return v;
  }
  const drop = (o) => { const v = live.get(o); if (!v) return; scene.remove(v.g); v.gold.dispose(); v.s.material.map.dispose(); v.s.material.dispose(); v.au.material.dispose(); live.delete(o); };

  let W = 0, H = 0, fine = 1, lag = 0, look = 0, limitY = 1.7, open = 0, t = 0; const C = new THREE.Color(), dir = new THREE.Vector3(-0.3, 0.4, 0.86).normalize(), hot = new THREE.Color(0xd23a28), pure = new THREE.Color(0xe9b563);
  const size = () => { W = host.clientWidth; H = host.clientHeight; if (!W || !H) return; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2.2e6 / (W * H))) * fine); gl.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(host); size(); cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onLost?.(); });
  return {
    canvas: cv, get fine() { return fine; },
    setText(v) { L = v; gates.forEach((g, i) => g.label.write((x, w, h) => { x.textBaseline = "middle"; x.textAlign = "center"; x.fillStyle = "#e9ebf6"; const s = `${i + 1}  ${v.gates[i]}`; let f = h * 0.62; x.font = face(600, f); const tw = x.measureText(s).width; if (tw > w * 0.98) x.font = face(600, (f *= (w * 0.98) / tw)); x.fillText(s, w / 2, h / 2); })); this.setTag(v.tag); for (const [o, k] of live) plate(k.s, o); },
    setTag(s) { tag.write((x, w, h) => { x.fillStyle = "rgba(9,10,16,.86)"; x.beginPath(); x.roundRect(0, 0, w, h, h * 0.24); x.fill(); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#9ff5d8"; let f = h * 0.52; x.font = face(700, f); const tw = x.measureText(s).width; if (tw > w * 0.9) x.font = face(700, (f * w * 0.9) / tw); x.fillText(s, w / 2, h * 0.53); }); },
    flash(i, bad) { gates[i].heat = 1; gates[i].tint = bad ? RED : MINT; },
    /** 주문의 상태를 그대로 그린다. orders: {man,x,z,held,sealed,out} */
    draw(dt, { orders, limit, armOpen, waiting, stamp, calm }) {
      if (!W || !H) return; t += dt; lag = Math.max(0, lag + (dt > 0.024 ? 1 : -0.6)); if (lag > 40 && fine > 0.55) { fine *= 0.82; lag = 0; size(); } const ease = (k) => (calm ? 1 : 1 - Math.exp(-dt * k)); for (const o of live.keys()) if (!orders.includes(o)) drop(o);
      let lead = null; for (const o of orders) { const v = live.get(o) || build(o); v.g.position.set(o.x, 0, o.z); v.bad += ((o.held ? 1 : 0) - v.bad) * ease(5); v.gold.color.copy(pure).lerp(hot, v.bad); v.cap.visible = !!o.sealed; v.au.material.opacity = Math.max(o.sealed ? 0.35 : 0, v.bad * 0.3); v.au.material.color.set(o.held ? RED : MINT); v.g.scale.setScalar(Math.max(0.001, 1 - (o.out || 0))); if (o.hit > 0) v.g.rotation.z = Math.sin(o.hit * 26) * o.hit * 0.05; else v.g.rotation.z = 0; if (!o.held && !o.sealed && (!lead || o.x > lead.x)) lead = o; }
      limitY += (topOf(limit) + 0.06 - limitY) * ease(9); beam.position.y = limitY; open += (armOpen - open) * ease(6); arm.rotation.x = open * 1.4;
      gates.forEach((g, i) => { g.heat = Math.max(0, g.heat - dt * 0.75); const w = i === 2 && waiting ? 0.55 + Math.sin(t * 4) * (calm ? 0 : 0.35) : 0, k = Math.max(g.heat, w); C.set(w > g.heat ? GOLD : g.tint); g.lit.color.set(MINT).multiplyScalar(0.42).lerp(C.multiplyScalar(1.9), k); g.aura.material.color.set(w > g.heat ? GOLD : g.tint); g.aura.material.opacity = 0.05 + k * 0.5; });
      const warn = gates[1].tint === RED ? gates[1].heat : 0; ray.color.set(MINT).lerp(C.set(RED), Math.min(1, warn * 1.6)).multiplyScalar(1.8); shine.material.color.set(warn > 0.2 ? RED : MINT); shine.material.opacity = 0.35 + warn * 0.5; armLit.color.set(waiting ? GOLD : open > 0.5 ? MINT : 0x8a6a34).multiplyScalar(1.4);
      const up = gates[4].H - 0.9, dn = stamp.top + 0.07; press.position.y = up + (dn - up) * stamp.k;
      bars.forEach((b, i) => { const q = calm ? i : i + t * 0.35, h = 0.55 + Math.abs(Math.sin(q * 1.7)) * 0.75; b.scale.y = h; b.position.y = 1.5 + Math.sin(q * 0.55) * 0.55 + i * 0.05; }); dash.forEach((d, i) => { d.position.x = -13 + ((i * 2.95 + (calm ? 0 : t * 1.7)) % 26.5); });
      const a = cam.aspect, tan = Math.tan((cam.fov * Math.PI) / 360), half = Math.max(3.9, Math.min(9.7, a * 5.2)), k = Math.max(0, Math.min(1, (9.7 - half) / 5)), goal = (lead ? Math.max(-7.2, Math.min(7.2, lead.x)) : 0) * (0.07 + k * 0.93); look += (goal - look) * ease(2.2); const dist = Math.min(40, half / (tan * a)) * 1.03, sway = calm ? 0 : Math.sin(t * 0.22) * 0.35; cam.position.set(look + dir.x * dist + sway, 1.1 + dir.y * dist, 0.6 + dir.z * dist); cam.lookAt(look + (1 - k) * 0.3, a < 1.1 ? 1.2 : 1.15, 0.6); scene.fog.near = dist + 5; scene.fog.far = dist + 27; gl.render(scene, cam);
    },
  };
}

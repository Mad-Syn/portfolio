import { DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial } from "three";
import { weld } from "../../film/fuse";
import { canvasTexture } from "../../film/world";
import { CYAN, matte, part, slab, solid, type Thing } from "./kit";

const W = 4.1, H = 2.6;
const bar = (g: CanvasRenderingContext2D, w: number, title: string) => { g.fillStyle = "#222b30"; g.fillRect(0, 0, w, 46); g.fillStyle = "#9aa6ac"; g.font = '500 21px "Plus Jakarta Sans Variable", sans-serif'; g.fillText(title, 22, 31); };
const code = () => canvasTexture(1000, 640, (g, w, h) => { g.fillStyle = "#12181b"; g.fillRect(0, 0, w, h); bar(g, w, "genie.frag"); g.font = '500 27px "JetBrains Mono Variable", monospace'; ["// pinch closes before the tip lands", "float pinch = smoothstep(0.0, 0.36, p);", "float yBot  = mix(wy + wh, tyBot,", "              smoothstep(0.0, 0.40, p));", "", "// stationary S-curve funnel", "float s = (uv.y - wy) / (tyTop - wy);", "float sCurve = 0.5 - 0.5 * cos(PI * s);", "float xL = mix(wx, tx - mouthHalf,", "              pinch * sCurve);"].forEach((t, i) => { g.fillStyle = t.startsWith("//") ? "#76848b" : "#e8eef0"; g.fillText(t, 40, 112 + i * 50); if (t.startsWith("float")) { g.fillStyle = "#5cc7de"; g.fillText("float", 40, 112 + i * 50); } }); });
const chart = () => canvasTexture(640, 430, (g, w, h) => { g.fillStyle = "#12181b"; g.fillRect(0, 0, w, h); bar(g, w, "frame time"); g.strokeStyle = "#2a3034"; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(34, 110 + i * 66); g.lineTo(w - 34, 110 + i * 66); g.stroke(); } g.strokeStyle = "#5cc7de"; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 90; i++) g.lineTo(34 + i * 6.35, 292 + 16 * Math.sin(i * 0.7) + 10 * Math.sin(i * 1.9)); g.stroke(); g.fillStyle = "#e8eef0"; g.font = '500 58px "JetBrains Mono Variable", monospace'; g.fillText("144 Hz", 34, 176); });
const clock = () => canvasTexture(420, 300, (g, w, h) => { g.fillStyle = "#1f9ab8"; g.fillRect(0, 0, w, h); g.fillStyle = "#06161b"; g.font = '500 118px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("15:03", 34, 176); g.font = '600 27px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("Surabaya", 40, 236); });

/** His desktop, taken apart: the panel, three windows floating before it, and one that keeps pouring itself into the dock. */
export function windows(): Thing {
  const group = new Group(), set = new Group(), panel = solid(new Mesh(slab(W, H, 0.07, 0.12, 0.014), new MeshStandardMaterial({ color: "#3a444a", roughness: 0.30, metalness: 0.7, envMapIntensity: 1.8 })));
  const dock = new Mesh(slab(1.7, 0.24, 0.05, 0.07, 0.008), matte("#20262a", 0.35, 0.3)); dock.position.set(0, -H / 2 + 0.24, 0.10);
  const keys = new Group(); for (let i = 0; i < 6; i++) { const key = new Mesh(slab(0.16, 0.16, 0.03, 0.04, 0.005), i === 4 ? matte(CYAN, 0.4) : matte("#56626a", 0.4)); key.position.set(-0.62 + i * 0.248, -H / 2 + 0.24, 0.145); keys.add(key); }
  weld(keys, [...keys.children] as Mesh[]); set.add(keys);
  // The wallpaper is only light: the cyan of the film, coming up from below.
  const wall = new Mesh(new PlaneGeometry(W - 0.12, H - 0.12), new MeshBasicMaterial({ toneMapped: false, map: canvasTexture(900, 550, (g, w, h) => { const r = g.createRadialGradient(w * 0.62, h * 1.15, 20, w * 0.62, h * 1.15, h * 1.55); r.addColorStop(0, "#5cc7de"); r.addColorStop(0.32, "#1f86a1"); r.addColorStop(0.70, "#0c323d"); r.addColorStop(1, "#071418"); g.fillStyle = r; g.fillRect(0, 0, w, h); }) })); wall.position.z = 0.037; set.add(wall);
  const flat = (w: number, h: number, map: ReturnType<typeof code>) => { const g = new Group(), back = solid(new Mesh(slab(w, h, 0.03, 0.05, 0.006), matte("#0b0e10", 0.4))), face = new Mesh(new PlaneGeometry(w - 0.05, h - 0.05), new MeshStandardMaterial({ map, roughness: 0.5, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.55 })); face.position.z = 0.0165; g.add(back, face); return g; };
  const graph = flat(1.42, 0.95, chart()), time_ = flat(0.98, 0.70, clock()); graph.position.set(1.28, 0.52, 0.62); time_.position.set(1.36, -0.40, 0.40);
  // The window that pours: the desktop's own curve, bent in space.
  const u = { uP: { value: 0 }, uMap: { value: code() }, uTip: { value: 0.372 } }, pour = new Mesh(new PlaneGeometry(2.3, 1.47, 40, 60), new ShaderMaterial({ uniforms: u, side: DoubleSide, transparent: true, vertexShader: `uniform float uP, uTip; varying vec2 vUv; varying float vD; void main() { vUv = uv; float w = 2.3, h = 1.47, top = h * 0.5, dockY = -1.42; float pinch = smoothstep(0.0, 0.36, uP), yB = mix(-h * 0.5, dockY, smoothstep(0.0, 0.40, uP)), yT = mix(top, dockY + 0.04, pow(smoothstep(0.20, 1.0, uP), 1.24)); float y = mix(yB, yT, uv.y), s = clamp((top - y) / (top - dockY), 0.0, 1.0), c = 0.5 - 0.5 * cos(3.14159 * s); float x = mix(position.x, uTip + (uv.x - 0.5) * 0.15 + 0.55, pinch * c); vD = pinch * c; gl_Position = projectionMatrix * modelViewMatrix * vec4(x, y, mix(0.0, -0.34, pinch * c), 1.0); }`, fragmentShader: `uniform sampler2D uMap; uniform float uP; varying vec2 vUv; varying float vD; void main() { vec3 t = texture2D(uMap, vUv).rgb * (1.0 - 0.25 * vD) + vD * vec3(0.01, 0.10, 0.13); vec2 q = abs(vUv - 0.5) * vec2(2.3, 1.47) - vec2(1.10, 0.685); float d = length(max(q, 0.0)) - 0.05, f = fwidth(d), round_ = 1.0 - smoothstep(-f, f, d); if (round_ < 0.01) discard; gl_FragColor = vec4(t, (1.0 - smoothstep(0.93, 1.0, uP)) * round_); #include <colorspace_fragment>\n}`.replace("#include", "\n#include") }));
  pour.position.set(-0.92, 0.28, 0.50);
  set.add(panel, dock, graph, time_, pour); set.position.y = 1.62; group.add(set);
  return {
    group, frame: [-1.98, 2.13, -0.08, 2.99],
    update(time, on) {
      const apart = part(on, 0.05, 0.6); set.rotation.set(0, -0.34 + 0.07 * Math.sin(time * 0.3), 0); graph.position.z = 0.10 + 0.62 * apart; time_.position.z = 0.10 + 0.34 * apart; pour.position.z = 0.10 + 0.46 * apart; set.position.y = 1.62 + 0.025 * Math.sin(time * 0.8);
      const c = (time * 0.22) % 1, p = c < 0.42 ? 0 : c < 0.60 ? (c - 0.42) / 0.18 : c < 0.74 ? 1 : c < 0.90 ? 1 - (c - 0.74) / 0.16 : 0; u.uP.value = 0.5 - 0.5 * Math.cos(Math.PI * p);
    },
  };
}

import { Box3, Group, type Camera, Mesh, MeshBasicMaterial, type MeshStandardMaterial, type Object3D, PlaneGeometry, ShaderMaterial, type Texture, Vector3 } from "three";
import { underPicture } from "../../arrive";
import { at } from "../pace";
import { canvasTexture, casts, closed, type Film, find, type Scene, shadows } from "../world";

/** The window of the chip in metres, as the model builder cut it, and one metre of the desk in metres of the film. */
const WINDOW = { w: 0.054, d: 0.0076 }, BODY = 0.0230, BED = 0.735 + 0.0030 + 0.0028, K = 5600;
/** Where the chip lies on the desk, where he sits behind it, and where on the die the hall stands. */
const CHIP = new Vector3(0.30, 0, 0.20), SITS = new Vector3(0, 0, -0.36), HALL = 0.27, MID = 6.2, SUNK = 14;
/** The laptop waits this long, as a share of its turn, until his hands have left the keys and hold it: 0.16 of 0.95 seconds, as in build_clips.py. */
const HANDS = 0.16 / 0.95;

/** What is on his screen: a few honest lines of his own transport script. */
const code = () => canvasTexture(1024, 640, (g, w, h) => {
  g.fillStyle = "#0f0f0f"; g.fillRect(0, 0, w, h);
  g.font = '500 30px "JetBrains Mono Variable", monospace';
  ["import kwant", "", "lead = zigzag_ribbon(phase='1T', n=12)", "sys  = junction(lead, channel='2H', L=12)", "", "for E in energies:", "    S = kwant.smatrix(sys, E)", "    T.append(S.transmission(1, 0))"].forEach((t, i) => { g.fillStyle = i === 2 || i === 3 ? "#5cc4dd" : "#e9eef0"; g.fillText(t, 60, 96 + i * 58); });
});

/** The model counts the picture from the top, a canvas from the bottom. */
const upright = (t: Texture) => { t.flipY = false; return t; };
/** What is on it when he turns it round: the Work page, his things in a ring around him. */
const ring = () => canvasTexture(1024, 640, (g, w, h) => {
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); const tone = ["#5cc4dd", "#15191c", "#dfe5e7", "#1f9ab8", "#c4d1d6", "#15191c", "#5cc4dd", "#dfe5e7", "#1f9ab8"];
  g.fillStyle = "#c4d1d6"; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(w / 2 - 90 + i * 30, 268 + (i % 2) * 16, 20, 0, 7); g.fill(); } g.fillStyle = "#15191c"; g.beginPath(); g.roundRect(w / 2 - 30, 172, 60, 92, 24); g.fill(); g.beginPath(); g.arc(w / 2, 148, 27, 0, 7); g.fill();
  tone.forEach((c, i) => { const a = (i / 9) * Math.PI * 2, z = 0.72 + 0.28 * Math.cos(a), x = w / 2 + Math.sin(a) * 370, y = 270 + Math.cos(a) * 140; g.fillStyle = c; g.beginPath(); g.roundRect(x - 72 * z, y - 42 * z, 144 * z, 84 * z, 12 * z); g.fill(); });
  g.fillStyle = "#0f0f0f"; g.fillRect(w / 2 - 170, 506, 340, 30); g.fillRect(w / 2 - 110, 560, 220, 12);
});

/** The die: the white floor of the hall, seen from far enough away to be a circuit. The hall itself is one block of it. */
const die = () => canvasTexture(4096, 576, (g, w, h) => {
  g.fillStyle = "#f7fafb"; g.fillRect(0, 0, w, h);
  const rand = (i: number) => { const s = Math.sin(i * 78.233) * 43758.5; return s - Math.floor(s); }, hall = w * (0.5 + HALL);
  g.lineCap = "round"; g.lineJoin = "round";
  // Traces run from the pads to the hall and turn by forty-five degrees, as they do on real silicon masks.
  for (let i = 0; i < 74; i++) {
    const up = i % 2 ? 1 : -1, x0 = 60 + rand(i) * (w - 120), y0 = h / 2 + up * (h / 2 - 34), lane = h / 2 + up * (128 + rand(i + 50) * 96), to = hall + (x0 < hall ? -1 : 1) * (122 + rand(i + 90) * 60), bend = Math.abs(lane - y0) * (x0 < to ? 1 : -1);
    if (Math.abs(x0 - hall) < 260) continue;
    g.strokeStyle = i % 5 === 0 ? "#1f9ab8" : i % 3 === 0 ? "#26343b" : "#a9bac1"; g.lineWidth = i % 5 === 0 ? 7 : 4.5;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + bend, lane); g.lineTo(to, lane); g.stroke();
  }
  for (let i = 0; i < 56; i++) for (const y of [16, h - 34]) { g.fillStyle = i % 7 === 3 ? "#1f9ab8" : "#8b9ba2"; g.fillRect(40 + i * ((w - 98) / 55), y, 30, 18); }
  g.fillStyle = "#1f9ab8"; g.textBaseline = "middle"; g.font = '800 214px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("MUHAMMAD", w * 0.085, h / 2 + 10);
  for (let i = 0; i < 9; i++) { g.fillStyle = ["#26343b", "#1f9ab8", "#c4d1d6"][i % 3]; g.fillRect(w * 0.435 + (i % 3) * 118, h / 2 - 104 + Math.floor(i / 3) * 74, 96, 54); }
  g.strokeStyle = "#1f9ab8"; g.lineWidth = 6; g.strokeRect(hall - 108, h / 2 - 112, 216, 224);
});

/** The camera keeps pulling back until the floor of the hall is a die, the die sits in a chip, and the chip lies on his desk. */
export function chip(f: Film): Scene & { scale: number; origin: Vector3; middle: Vector3; laptopAt(lens: Camera, x: number, y: number): boolean; reach: boolean } {
  const { last: hall, floor } = f.plan, group = new Group(), { twin } = f, middle = new Vector3(hall - HALL * WINDOW.w * K, floor, MID);
  // The die lies a little below the rim of the window.
  const origin = new Vector3(middle.x, floor - SUNK, middle.z).sub(new Vector3(CHIP.x, BED, CHIP.z).multiplyScalar(K));
  group.position.copy(origin); group.scale.setScalar(K); group.visible = false;
  const uInk = { value: 0 };
  const plate = new Mesh(new PlaneGeometry(WINDOW.w * K * 1.004, WINDOW.d * K * 1.02), new ShaderMaterial({ uniforms: { uInk, uMap: { value: die() } }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform sampler2D uMap; uniform float uInk; varying vec2 vUv; void main() { gl_FragColor = vec4(mix(vec3(1.0), texture2D(uMap, vUv).rgb, uInk), 1.0);\n#include <colorspace_fragment>\n}" }));
  plate.rotation.x = -Math.PI / 2; plate.position.copy(middle); plate.position.y -= 0.08; plate.visible = false;
  // As long as the floor covers the whole picture it is drawn first, and what lies under it costs nothing.
  plate.renderOrder = -1;
  const all = new Group(); all.add(group, plate);
  // The floor under the desk is only a soft shade, the same on both sides. From above, where the camera comes from, the desk hides it.
  const under = new Mesh(new PlaneGeometry(2.2, 1.3), new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTexture(256, 160, (g, w, h) => { g.setTransform(1, 0, 0, h / w, 0, 0); const c = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); c.addColorStop(0, "rgba(20, 45, 55, 0.20)"); c.addColorStop(0.45, "rgba(20, 45, 55, 0.12)"); c.addColorStop(1, "rgba(20, 45, 55, 0)"); g.fillStyle = c; g.fillRect(0, 0, w, w); }) }));
  under.rotation.x = -Math.PI / 2; under.position.set(0, 0.002, -0.05); under.renderOrder = 2; group.add(under);
  const ray = new Vector3();
  let inked = false, laptop: Object3D | null = null, turn = 0, near = 0, leaving = false; const box = new Box3(), corner = new Vector3(); const screen = new MeshBasicMaterial({ toneMapped: false }), HOME = new Vector3(SITS.x, 0.735 + 0.0075, SITS.z + 0.185);
  /** He turns the laptop round to the visitor; film-page.ts changes the page while it turns. `false` puts it back, for somebody who returns. */
  addEventListener("film-leave", (e) => { leaving = (e as CustomEvent<boolean>).detail; screen.map = upright(leaving ? ring() : code()); turn = leaving ? -HANDS : 0; if (leaving) twin.play("TurnLaptop", { fade: 0.14 }); else twin.play("DeskType", { fade: 0 }); });
  const sit = () => { twin.size = K; twin.grounded = false; twin.pos.copy(SITS).multiplyScalar(K).add(origin); twin.yaw = twin.aim = 0; };
  sit(); twin.play("DeskType", { fade: 0 }); twin.group.visible = false;
  return {
    group: all, scale: K, origin, middle, reach: false,
    /** Whether his laptop lies under this point of the picture (-1 to 1). It is a way to Work, like the words next to it. */
    laptopAt(lens, x, y) {
      if (!laptop || !group.visible || leaving) return false;
      box.setFromObject(laptop); let l = 9, r = -9, lo = 9, hi = -9;
      for (let i = 0; i < 8; i++) { corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(lens); l = Math.min(l, corner.x); r = Math.max(r, corner.x); lo = Math.min(lo, corner.y); hi = Math.max(hi, corner.y); }
      return x > l && x < r && y > lo && y < hi;
    },
    props(_f, props) {
      laptop = find(props, "Laptop").clone(); const put = (n: string, x: number, y: number, z: number, turn = 0) => { const o = find(props, n).clone(); o.position.set(x, y, z); o.rotation.y = turn; shadows(o); group.add(o); return o; };
      shadows(laptop);
      laptop.position.copy(HOME); laptop.rotation.y = Math.PI;
      find(laptop, "LidPivot").rotation.x = -1.90;
      (find(laptop, "ScreenPlane") as Mesh).material = screen; screen.map = upright(code()); screen.needsUpdate = true;
      group.add(laptop);
      // The desk fills the picture behind everything else: drawn last, it only costs what is left to see of it.
      closed(put("Desk", 0, 0, 0)).traverse((o) => { o.renderOrder = 1; }); put("Chair", SITS.x, 0, SITS.z - 0.33); put("Lamp", 0.54, 0.735, -0.20, 2.7); put("Mug", -0.5, 0.735, 0.02, 2.4);
      closed(put("Chip", CHIP.x, 0.735, CHIP.z)).traverse((o) => { const m = (o as Mesh).material as MeshStandardMaterial | undefined; if (m) m.envMapIntensity = 1.4; });
    },
    beats: [{
      name: "chip", from: at("chip", 1.42),
      *play() {
        sit(); yield* underPicture(twin); twin.gaze = 0; twin.mood.smile = 0.4;
        yield* twin.wait(0.5);
        twin.gaze = 1; twin.mood.smile = 1; twin.mood.up = 0.5; twin.nod = 1; yield* twin.wait(0.9); twin.nod = 0; twin.mood.up = 0;
        yield* twin.act("DeskWave", { fade: 0.25 });
        // From here on he works, and looks up now and then.
        for (;;) { twin.play("DeskType", { fade: 0.35 }); twin.gaze = 0; twin.mood.smile = 0.4; yield* twin.wait(3.4); twin.gaze = 1; twin.mood.smile = 1; yield* twin.wait(1.8); }
      },
      end() { sit(); twin.play("DeskType", { fade: 0 }); twin.gaze = 0.6; twin.mood.smile = 0.7; },
    }],
    update({ S, cam }, dt) {
      if (laptop) {
        turn = Math.min(1, turn + (leaving ? dt / 0.95 : 0)); near += (+(this.reach && !leaving) - near) * (1 - Math.exp(-dt * 8)); const t = Math.max(0, turn), k = t * t * (3 - 2 * t);
        // It slides out from between his arms first, so the lid passes in front of them.
        laptop.rotation.y = Math.PI * (1 - k) - 0.12 * k - 0.13 * near * (1 - k); laptop.position.set(HOME.x + 0.03 * k, HOME.y, HOME.z + 0.25 * Math.min(1, k * 1.7));
        // Whatever he was about to do at the desk: from here on he turns it round and offers it.
        if (leaving) { if (twin.clip.name !== "TurnLaptop") twin.play("TurnLaptop", { fade: 0.12, at: (turn + HANDS) * 0.95 }); twin.gaze = turn > 0.5 ? 1 : 0.35; twin.nod = 0; twin.mood.smile = 1; twin.mood.up = turn > 0.6 ? 0.5 : 0; }
      }
      const far = cam.now.far, on = S > at("class", 1.54);
      plate.visible = on && far > 16; under.visible = far > K * 1.2;
      // The rim of the window comes in from the edges of the picture: it is only drawn once it lies outside of it.
      group.visible = twin.group.visible = on && far > 27; f.him.group.visible = far < 2000;
      // The sun shines either on the hall or on the desk, as in Film.ts: whatever stands in the other one is kilometres away from the light.
      if (laptop) { casts(group, far > 60); casts(twin.group, far > 60); casts(f.him.group, far <= 60); }
      const t = Math.min(1, Math.max(0, (far - 60) / 190)); uInk.value = t * t * (3 - 2 * t);
      // For a moment the header lies on the black body of the chip. Then it is white.
      let dark = false;
      if (group.visible) { ray.set(0, 0.96, 0.5).unproject(cam.lens).sub(cam.lens.position); const z = cam.lens.position.z + ray.z * ((floor + 5 - cam.lens.position.y) / ray.y); dark = ray.y < 0 && Math.abs(z - MID) > (WINDOW.d * K) / 2 && Math.abs(z - MID) < (BODY * K) / 2; }
      if (dark !== inked) document.documentElement.toggleAttribute("data-head-dark", (inked = dark));
      if (S < at("chip", 1.22) && twin.clip.name !== "DeskType") { twin.play("DeskType", { fade: 0.3 }); twin.gaze = 0; twin.nod = 0; }
    },
  };
}

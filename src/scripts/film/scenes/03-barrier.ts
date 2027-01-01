import { AdditiveBlending, BoxGeometry, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, type Texture, Vector2 } from "three";
import { mend } from "../../quantum-model";
import { bodyUniforms, RIGHT } from "../Actor";
import { at } from "../pace";
import { canvasTexture, CYAN, type Film, type Scene } from "../world";
import { engine } from "../../wasm";

const HIGH = 5.4, WIDE = 10.5;

/** The curve of the thesis' own device, n = 12 and L = 12, from the solver that also drives the lab. */
async function curve(): Promise<Texture> {
  const core = await engine, line = mend(Float32Array.from(core.sweep("12", 12, -0.06, 0.06, 241)), "12", -0.06, 0.06, (e) => core.solve("12", 12, e).t);
  await document.fonts.ready;
  return canvasTexture(1536, 790, (g, w, h) => {
    const L = 120, B = h - 104, T = 90, top = 2.2, y = (t: number) => B - (t / top) * (B - T), x = (i: number) => L + (i / 240) * (w - L - 70);
    g.strokeStyle = "rgba(255,255,255,.34)"; g.lineWidth = 3;
    g.beginPath(); g.moveTo(L, T - 20); g.lineTo(L, B); g.lineTo(w - 60, B); g.stroke();
    g.fillStyle = "rgba(255,255,255,.80)"; g.font = '500 32px "JetBrains Mono Variable", monospace'; g.textAlign = "center";
    for (const e of [-60, -30, 0, 30, 60]) g.fillText(e === 0 ? "E" + "F" : `${e > 0 ? "+" : "−"}${Math.abs(e)}`, x((e + 60) * 2), B + 52);
    g.textAlign = "right"; for (const t of [0, 1, 2]) g.fillText(String(t), L - 22, y(t) + 11);
    g.textAlign = "left"; g.fillText("T(E)", L + 20, T + 4); g.textAlign = "right"; g.fillText("meV", w - 66, B - 20);
    g.lineJoin = "round"; g.lineCap = "round";
    for (const [width, color] of [[26, "rgba(31,154,184,.30)"], [9, "#ffffff"]] as const) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); line.forEach((t, i) => (i ? g.lineTo(x(i), y(t)) : g.moveTo(x(i), y(t)))); g.stroke(); }
    g.fillStyle = "#ffffff"; g.beginPath(); g.arc(x(120), y(line[120]), 15, 0, 7); g.fill();
  });
}

/** The channel of his thesis as a wall. He runs into it, gets up, runs again and passes as a wave of points; then the wall shows its curve. */
export function barrier(f: Film): Scene {
  const group = new Group(), u = { uTime: { value: 0 }, uHit: { value: 0 }, uShow: { value: 0 }, uCyan: { value: CYAN }, uSize: { value: new Vector2(WIDE, HIGH) }, uCurve: { value: null as Texture | null }, uAlpha: { value: 1 } };
  const { wall, thick } = f.plan, open = wall + thick + 3.3;
  const box = new Mesh(new BoxGeometry(thick, HIGH, WIDE), new ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }));
  box.position.y = HIGH / 2 - 0.15; box.renderOrder = 3;
  const chart = new Mesh(new PlaneGeometry(WIDE * 0.94, WIDE * 0.94 * 790 / 1536), new ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: CHART, transparent: true, depthWrite: false, blending: AdditiveBlending }));
  chart.rotation.y = RIGHT; chart.position.set(thick / 2 + 0.03, HIGH / 2 - 0.15, 0); chart.renderOrder = 4;
  group.position.x = wall + thick / 2;
  group.add(box, chart);
  void curve().then((t) => { u.uCurve.value = t; });

  const passed = () => { f.fx.to("curve", 1, 0.75); f.sound("pass"); };
  return {
    group,
    beats: [
      {
        name: "wall", from: at("its", 1.5),
        *play({ him, fx, cam, sound, staying }) {
          him.grounded = true; him.gaze = 0;
          fx.to("trail", 500, 0); fx.to("curve", 0, 4);
          while (him.step(yield, wall - 0.05, 0, 9.5) > 0.52);
          him.pos.x = wall - 0.55; him.grounded = false; him.speed = 0;
          u.uHit.value = 1; cam.shake = 1.3; sound("hit"); fx.to("weight", 0, 4); him.mood.up = 1; him.mood.smile = 0;
          him.play("Knock", { fade: 0.05 });
          const from = him.pos.x;
          for (let t = 0; t < 0.72; ) { t = Math.min(0.72, t + (yield)); const w = t / 0.72; him.pos.x = from - 2.3 * (1 - (1 - w) ** 2); him.pos.y = Math.sin(w * Math.PI) * 0.34; }
          him.pos.y = 0; fx.to("weight", 1, 9); cam.shake = 0.5; sound("land");
          yield* him.wait(staying() ? 0.7 : 0.25);
          him.mood.up = 0; him.mood.down = 0.7;
          yield* him.act("GetUp", { fade: 0.12, rate: 1.25 });
          if (staying()) yield* him.act("Look", { fade: 0.25, rate: 1.15, until: 3.0, during: staying });
          him.play("Idle", { fade: 0.3 }); him.grounded = true;
        },
        end({ him, fx }) {
          him.grounded = true; him.gaze = 0; him.mood.smile = 0.1; him.mood.up = 0; him.mood.down = 0.7;
          him.place(wall - 2.85, 0, 0, RIGHT, "Idle");
          fx.to("weight", 1, 0); fx.to("trail", 500, 0); fx.to("curve", 0, 4);
        },
      },
      {
        name: "through", from: at("barrier", 1.05),
        *play({ him, fx }) {
          him.gaze = 0; him.mood.down = 1; him.mood.smile = 0; him.grounded = true;
          yield* him.wait(0.2);
          let told = false;
          for (;;) {
            const inside = him.pos.x > wall - 0.35 && him.pos.x < wall + thick + 0.2;
            const left = him.step(yield, open, 0, inside ? 1.9 : 7.5);
            if (inside) him.speed = Math.min(him.speed, 1.9);
            if (!told && him.pos.x > wall + thick * 0.75) { told = true; passed(); him.mood.down = 0; him.mood.smile = 1; }
            if (left < 0.03) break;
          }
          him.speed = 0; him.gait();
          if (!told) passed();
          fx.to("weight", 1, 5); him.gaze = 0.8;
        },
        end({ him, fx }) {
          him.grounded = true; him.mood.down = 0; him.mood.smile = 1; him.gaze = 0.8;
          him.place(open, 0, 0, RIGHT, "Idle");
          fx.to("curve", 1, 4);
        },
      },
    ],
    update({ him, fx }, dt, time) {
      // Behind him it fades, so that it never stands under the titles of the levels.
      u.uAlpha.value += ((him.pos.y > 0.9 && him.pos.x > wall ? 0 : 1) - u.uAlpha.value) * (1 - Math.exp(-dt * 3.6));
      group.visible = Math.abs(him.pos.x - wall) < 42 && u.uAlpha.value > 0.01;
      u.uTime.value = time; u.uHit.value *= Math.exp(-dt * 2.6); u.uShow.value = fx.get("curve");
      bodyUniforms.uSlab.value.set(wall, wall + thick);
      him.refresh(him.pos.x > wall - 1.6 && him.pos.x < wall + thick + 1.6);
    },
  };
}

const V = `varying vec3 vP, vN, vW; varying vec2 vUv; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const F = /* glsl */ `
uniform float uTime, uHit, uAlpha; uniform vec3 uCyan; varying vec3 vP, vN, vW; varying vec2 vUv;
float hex(vec2 p) { p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
void main() {
  vec3 eye = normalize(cameraPosition - vW);
  float edge = 1.0 - abs(dot(eye, vN));
  vec2 q = abs(vN.x) > 0.5 ? vP.zy : abs(vN.z) > 0.5 ? vP.xy : vP.xz;
  float mesh = smoothstep(0.10, 0.0, hex(q * 1.9));
  vec2 b = min(vUv, 1.0 - vUv);
  float frame = smoothstep(0.016, 0.0, min(b.x, b.y));
  float r = length(vec3(vP.x + 1.2, vP.y + 1.35, vP.z));
  float ring = uHit > 0.002 ? uHit * exp(-pow(r - (1.0 - uHit) * 6.0, 2.0) * 2.5) * 2.4 : 0.0;
  // Fermi's sea never sleeps: slow bands run through the slab.
  float band = 0.5 + 0.5 * sin(vP.y * 2.1 - uTime * 1.6 + sin(vP.z * 0.9 + uTime * 0.7) * 1.4);
  float a = 0.085 + 0.10 * pow(edge, 2.0) + mesh * (0.10 + 0.22 * band + ring) + frame * 0.75 + ring * 0.25 + 0.05 * band;
  gl_FragColor = vec4(mix(uCyan, vec3(0.75, 0.95, 1.0), frame * 0.5 + ring * 0.3), a * uAlpha);
  #include <colorspace_fragment>
}`;
const CHART = /* glsl */ `
uniform sampler2D uCurve; uniform float uShow, uTime, uAlpha; varying vec2 vUv;
void main() {
  vec4 c = texture2D(uCurve, vUv);
  float on = smoothstep(vUv.x - 0.02, vUv.x + 0.02, uShow * 1.06 - 0.02), tip = exp(-pow((vUv.x - uShow) * 40.0, 2.0)) * step(uShow, 0.99) * step(0.01, uShow);
  float a = c.a * on * (0.85 + 0.15 * sin(uTime * 2.0));
  gl_FragColor = vec4(c.rgb + tip, (a + tip * 0.12) * uAlpha);
}`;

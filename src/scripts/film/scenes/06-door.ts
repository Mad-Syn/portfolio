import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { at } from "../pace";
import { canvasTexture, closed, CYAN, type Film, find, type Scene, shadows } from "../world";

const W = 1.16, H = 2.44, BACK = -1.25, NEAR = BACK + 0.62;
/** Eleven reports, four of them accepted. */
const LINES = 11, ACCEPTED = [2, 4, 7, 9];

const sign = (words: string[]) => new MeshBasicMaterial({ transparent: true, map: canvasTexture(512, 512, (g, w) => { g.fillStyle = "#fff"; g.textAlign = "center"; g.font = '500 92px "Plus Jakarta Sans Variable", sans-serif'; words.forEach((t, i) => g.fillText(t, w / 2, 220 + i * 104)); }) });

/** Two doors. At the first his hand is already on its way to the handle when he reads the sign: he takes it back, shakes his head and goes on. The second he opens; the light behind it draws eleven lines, and four turn cyan. */
export function door(f: Film): Scene {
  const group = new Group(), { shut, open, floor } = f.plan, leaves: Group[] = [], BY = shut + 0.98;
  const u = { uGrow: { value: 0 }, uYes: { value: 0 }, uTime: { value: 0 }, uCyan: { value: CYAN } };
  const pos: number[] = [], along: number[] = [], index: number[] = [];
  for (let i = 0; i < LINES; i++) {
    const s = (i / (LINES - 1)) * 2 - 1, x0 = s * W * 0.40, a = s * 0.62 - (f.plan.tall ? 0 : 0.08 + 0.15 * Math.max(0, s)), far = 9.5 - Math.abs(s) * 1.6, dx = Math.sin(a), dz = Math.cos(a), n = pos.length / 3;
    for (const [t, side] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { const w = side * (0.014 + 0.030 * t); pos.push(x0 + dx * far * t + dz * w, 0, dz * far * t - dx * w); along.push(t, i, +ACCEPTED.includes(i)); }
    index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)).setAttribute("aWay", new BufferAttribute(new Float32Array(along), 3)).setIndex(index);
  const lines = new Mesh(g, new ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: V, fragmentShader: F }));
  lines.position.set(open, 0.012, BACK + 0.05); lines.renderOrder = 2; lines.frustumCulled = false;
  // A little wider and higher than the opening: from the side the white page showed between the light and the frame.
  const light = new Mesh(new PlaneGeometry(W + 0.12, H + 0.05), new ShaderMaterial({ uniforms: u, vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: /* glsl */ `uniform vec3 uCyan; uniform float uTime; varying vec2 vUv; void main() { float b = 0.5 + 0.5 * sin(vUv.y * 5.0 - uTime * 1.4); gl_FragColor = vec4(mix(uCyan * 1.15, vec3(0.86, 0.97, 1.0), smoothstep(0.9, 0.0, vUv.y) * 0.85 + 0.12 * b), 1.0);\n#include <colorspace_fragment>\n}` }));
  light.position.set(open, H / 2 + 0.025, BACK - 0.13);
  // What waits behind the door he may open.
  const rank = new Mesh(new PlaneGeometry(1.02, 1.02), new MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTexture(512, 512, (g, w) => { g.fillStyle = "#0f0f0f"; g.textAlign = "center"; g.font = '600 62px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("TryHackMe", w / 2, 150); g.font = '500 172px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("Top", w / 2, 316); g.fillText("15%", w / 2, 478); }) }));
  rank.position.set(open, H * 0.60, BACK - 0.115);
  group.add(lines, light, rank);
  group.position.y = floor;
  const opened = () => { f.fx.to("lines", 1, 0.62); f.sound("line"); setTimeout(() => f.fx.to("yes", 1, 0.9), 900); };
  return {
    group,
    props(_f, props) {
      for (const [x, words] of [[shut, ["not in", "scope"]], [open, ["in", "scope"]]] as const) {
        const frame = closed(find(props, "DoorFrame").clone()), hinge = new Group(), leaf = closed(find(props, "DoorLeaf").clone()), text = new Mesh(new PlaneGeometry(0.92, 0.92), sign([...words]));
        shadows(frame); shadows(leaf);
        frame.position.set(x, 0, BACK); hinge.position.set(x - W / 2, 0, BACK); leaf.position.set(0, 0, 0);
        text.position.set(W / 2, H * 0.80, 0.027);
        hinge.add(leaf, text); group.add(frame, hinge); leaves.push(hinge);
      }
    },
    beats: [
      {
        name: "refuse", from: at("ring", 3.2), hold: at("door", 0.36), hurry: 1.35, late: 1.5,
        *play({ him, staying }) {
          him.grounded = true; him.gaze = 0; him.mood.smile = 0.2; f.fx.to("level", 4, 0); f.fx.to("weight", 0, 0);
          yield* him.go(BY, NEAR, staying() ? 6.8 : 9);
          him.pos.y = floor;
          him.aim = -2.35; him.watch = new Vector3(shut + 0.45, floor + 1.02, BACK); him.gaze = 0.9;
          yield* him.wait(staying() ? 0.24 : 0.06);
          // The hand stops short of the handle.
          yield* him.act("Interact", { fade: 0.18, rate: 1.4, until: staying() ? 0.62 : 0.52 }); him.rate = 0;
          him.watch = new Vector3(shut, floor + 1.95, BACK); him.mood.up = 1; him.mood.smile = 0;
          yield* him.wait(staying() ? 0.55 : 0.12);
          him.watch = null; him.aim = 0.10; him.gaze = 0.35; him.mood.up = 0; him.mood.down = 0.7;
          yield* him.act("No", { fade: 0.26, until: staying() ? 2.3 : 1.35 });
          him.play("Idle", { fade: 0.3 }); him.mood.down = 0; him.mood.smile = 0.5; him.gaze = 0.8;
        },
        end({ him, fx }) {
          him.grounded = true; him.gaze = 0.8; him.mood.smile = 0.2; him.mood.down = 0;
          him.place(BY, floor, NEAR, 0.10, "Idle");
          fx.to("level", 4, 0); fx.to("weight", 0, 0); fx.to("door", 0, 3); fx.to("lines", 0, 5); fx.to("yes", 0, 5);
        },
      },
      {
        name: "door", from: at("door", 0.56),
        *play({ him, fx, sound }) {
          him.grounded = true; him.gaze = 0; him.mood.down = 0;
          yield* him.go(open - 0.30, BACK + 0.95, 5.2);
          him.aim = Math.PI; yield* him.wait(0.28);
          yield* him.act("Interact", { fade: 0.2, rate: 1.35, until: 1.55, cues: [[0.75, () => { fx.to("door", 1, 1.5); sound("door"); }], [1.15, opened]] });
          him.mood.smile = 0.8;
          yield* him.go(open - 1.35, 0.35, 2.6);
          him.aim = 0.35; him.gaze = 0.7;
        },
        end({ him, fx }) {
          him.grounded = true; him.gaze = 0.7; him.mood.smile = 0.8; him.mood.down = 0;
          him.place(open - 1.35, floor, 0.35, 0.35, "Idle");
          fx.to("door", 1, 3); fx.to("lines", 1, 2); fx.to("yes", 1, 2);
        },
      },
    ],
    update({ fx, S }, _dt, time) {
      group.visible = S > at("ring", 2.9) && S < at("class", 0.4);
      const d = fx.get("door"), e = d * d * (3 - 2 * d);
      // Seen from above, the open leaf stuck out over the frame like a splinter. Behind the light nobody sees that it is a little lower.
      if (leaves[1]) { leaves[1].rotation.y = e * 1.85; leaves[1].scale.y = 1 - 0.16 * e; }
      light.visible = rank.visible = d > 0.001;
      u.uGrow.value = fx.get("lines"); u.uYes.value = fx.get("yes"); u.uTime.value = time;
    },
  };
}
const V = `attribute vec3 aWay; varying vec3 vWay; void main() { vWay = aWay; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const F = /* glsl */ `
uniform float uGrow, uYes, uTime; uniform vec3 uCyan; varying vec3 vWay;
void main() {
  float head = clamp(uGrow * 1.7 - abs(vWay.y - 5.0) * 0.12, 0.0, 1.0);
  if (vWay.x > head) discard;
  float yes = vWay.z * smoothstep(0.0, 0.25, uYes * 1.2 - vWay.x), run = exp(-pow(fract(vWay.x - uTime * 0.35 + vWay.y * 0.17) * 9.0 - 1.0, 2.0));
  vec3 c = mix(vec3(0.006), uCyan, yes);
  gl_FragColor = vec4(mix(c, uCyan * 1.3, run * 0.55), 1.0 - smoothstep(0.72, 1.0, vWay.x) * 0.9);
  #include <colorspace_fragment>
}`;

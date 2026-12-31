import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type PerspectiveCamera, PlaneGeometry, ShaderMaterial, Vector3 } from "three";
import { fuse } from "../fuse";
import { at } from "../pace";
import { page, words } from "../Timeline";
import { canvasTexture, closed, CYAN, type Film, find, type Scene, shadows } from "../world";

const W = 1.16, H = 2.44, BACK = -1.25, NEAR = BACK + 0.62;
/** Eleven reports, four of them accepted. */
const LINES = 11, ACCEPTED = [2, 4, 7, 9];

const sign = (words: string[]) => new MeshBasicMaterial({ transparent: true, map: canvasTexture(512, 512, (g, w) => { g.fillStyle = "#fff"; g.textAlign = "center"; g.font = '500 92px "Plus Jakarta Sans Variable", sans-serif'; words.forEach((t, i) => g.fillText(t, w / 2, 220 + i * 104)); }) });

/**
 * All the doors that are not his to open. They stand in rows behind the two that count, up to where the page is white.
 * Each one comes up out of the floor as soon as it covers no word from where the camera is, and goes down again when it would: so they rise behind him while he walks along.
 */
function others(f: Film) {
  const { shut, open, floor, tall } = f.plan, at: { x: number; z: number; up: number }[] = [], ROW = 2.7, GAP = 1.95;
  for (let j = 0; j < (tall ? 2 : 6); j++) for (let i = 0; i < 16; i++) { const x = open - 1.5 - i * GAP - (j % 2) * GAP * 0.5; if (x > shut - 7.5 - j * 0.8) at.push({ x, z: BACK - 2.7 - j * ROW, up: 0 }); }
  const doors = new InstancedMesh(new BufferGeometry(), new MeshStandardMaterial({ roughness: 0.75 }), at.length), m = new Matrix4(), c = new Color(), ink = new Color("#2a2d30"), air = new Color("#ffffff"), v = new Vector3();
  // The sun comes from the front right. Its shadow map does not reach this far, so the shadows are laid on the floor by hand.
  const flat = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array([-0.64, 0, 0, 0.64, 0, 0, 0.64 - 1.28, 0, -1.52, -0.64 - 1.28, 0, -1.52]), 3)).setIndex([0, 1, 2, 0, 2, 3]), shade = new InstancedMesh(flat, new MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }), at.length);
  at.forEach(({ z }, i) => { const far = Math.min(0.86, 0.30 + Math.max(0, BACK - 2.7 - z) * 0.044); doors.setColorAt(i, c.copy(ink).lerp(air, far * far)); shade.setColorAt(i, c.set("#cfd3d5").lerp(air, far * 0.9)); });
  doors.frustumCulled = shade.frustumCulled = false; shade.renderOrder = -1; doors.visible = shade.visible = false;
  /** Whether a whole door at this place would leave the words alone: it stands beside them, or below them. */
  const free = (x: number, z: number, lens: PerspectiveCamera, left: number, low: number) => {
    v.set(x + 0.70, floor + H + 0.1, z).project(lens); if (v.z > 1) return false; const right = v.x, top = v.y; v.set(x + 0.70, floor, z).project(lens);
    return Math.max(right, v.x) < left || top < low;
  };
  return {
    doors, shade,
    dress(frame: Mesh, leaf: Mesh) { doors.geometry = fuse([[frame.geometry, new Matrix4()], [leaf.geometry, new Matrix4().makeTranslation(-W / 2, 0, 0)]]); },
    update(dt: number, lens: PerspectiveCamera, here: boolean, told: boolean) {
      // Both in the lens's own numbers, from -1 to 1: where the words begin, and where they end.
      const left = tall ? -9 : 0.435 * 2 - 1 - 0.03, low = 1 - (((words[told ? "reports" : "scope"]?.[1] ?? page.h * 0.45) + 14) / page.deep) * 2; let any = false, moved = false;
      at.forEach((d, i) => {
        const up = here && free(d.x, d.z, lens, left, low), was = d.up; d.up = Math.min(1, Math.max(0, d.up + (up ? dt / 0.55 : -dt / 0.22))); any ||= d.up > 0; if (d.up === was) return; moved = true;
        const e = 1 - (1 - d.up) ** 3, wide = d.up > 0 ? 1 : 0; doors.setMatrixAt(i, m.makeScale(wide, e, wide).setPosition(d.x, 0, d.z)); shade.setMatrixAt(i, m.makeScale(wide, 1, e).setPosition(d.x, 0.004, d.z));
      });
      if (moved) doors.instanceMatrix.needsUpdate = shade.instanceMatrix.needsUpdate = true; doors.visible = shade.visible = any;
    },
    /** Nothing is up at the beginning. */
    clear() { at.forEach((_, i) => { doors.setMatrixAt(i, m.makeScale(0, 0, 0)); shade.setMatrixAt(i, m); }); },
  };
}

/** Two doors that count, among many that do not. At the first his hand is already on its way to the handle when he reads the sign: he takes it back, shakes his head and goes on. The second he opens; the light behind it draws eleven lines, and four turn cyan. */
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
  const rest = others(f); rest.clear(); group.add(rest.doors, rest.shade);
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
      const solid = (name: string) => { let found: Mesh | null = null; find(props, name).traverse((o) => { if (!found && (o as Mesh).isMesh) found = o as Mesh; }); return found! as Mesh; };
      rest.dress(solid("DoorFrame"), solid("DoorLeaf"));
    },
    beats: [
      {
        name: "refuse", from: at(4, 1.28), hold: at(5, 0.36), hurry: 1.35, late: 1.5,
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
        name: "door", from: at(5, 0.56),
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
    update({ fx, S, cam }, dt, time) {
      group.visible = S > at(4, 1.2) && S < at(6, 0.4);
      // They wait until the page is white.
      rest.update(dt, cam.lens, S > at(4, 1.5) && S < at(5, 2.0), S > at(5, 0.80));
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

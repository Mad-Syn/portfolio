import { CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { at } from "../pace";
import { canvasTexture, casts, type Film, find, type Scene } from "../world";
import { Board } from "../board";

/** Nine rows of eleven. */
export const ROWS = 9, SEATS = 11;
const PACE = 0.26, FIRST = 3.4, GAP = 1.12;

/** He writes on a board on wheels, and between him and the visitor the hall fills up row by row until all ninety-nine sit there and look at it. */
export function hall(f: Film): Scene {
  const group = new Group(), { hall: x, floor } = f.plan, grown = { uFilled: { value: 0 }, uTime: { value: 0 } }, board = new Board();
  group.add(board.group); board.group.position.set(1.76, 0, -0.60);
  group.position.set(x, floor, 0);
  let crowd: InstancedMesh | null = null, shade: InstancedMesh | null = null;
  const seat = (i: number, out: Vector3) => {
    const row = Math.floor(i / SEATS), n = i % SEATS, wide = f.plan.tall ? 0.92 : 1.06;
    return out.set((n - (SEATS - 1) / 2) * wide + (row % 2 ? 0.24 : -0.24) + 1.2, 0, FIRST + row * GAP);
  };
  return {
    group,
    props(_f, props) {
      const one = find(props, "Student") as Mesh, m = (one.material as MeshStandardMaterial).clone(), v = new Vector3();
      // Every figure grows out of the floor when its row is called, and none of them sits quite still.
      m.onBeforeCompile = (s) => {
        s.uniforms.uFilled = grown.uFilled; s.uniforms.uTime = grown.uTime;
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uFilled, uTime; varying vec3 vOwn;").replace("#include <begin_vertex>", `#include <begin_vertex>
          vOwn = position;
          float id = float(gl_InstanceID), row = floor(id / ${SEATS}.0), seat = mod(id, ${SEATS}.0);
          float k = clamp((uFilled - row) * 2.2 - abs(seat - 5.0) * 0.12, 0.0, 1.0), up = 1.0 - pow(1.0 - k, 3.0);
          float lean = smoothstep(0.5, 1.2, position.y), own = id * 2.399;
          transformed.x += lean * 0.055 * sin(uTime * 1.3 + own); transformed.z += lean * 0.045 * sin(uTime * 0.9 + own * 1.7);
          transformed *= up * (1.0 + 0.12 * sin(k * 3.14159));`);
        // The cyan collar of the jacket: only what is dark takes the colour, so the heads stay white.
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vOwn;").replace("#include <color_fragment>", `#include <color_fragment>
          float collar = smoothstep(1.024, 1.030, vOwn.y + 0.10 * vOwn.z) * step(length(vOwn.xz) , 0.118) * step(diffuseColor.r, 0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.014, 0.323, 0.479), collar);`);
      };
      crowd = new InstancedMesh(one.geometry, m, ROWS * SEATS);
      shade = new InstancedMesh(new CircleGeometry(0.62, 20), new MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5, map: canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, "rgba(15,15,15,.75)"); r.addColorStop(1, "rgba(15,15,15,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) }), ROWS * SEATS);
      const M = new Matrix4(), flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), up = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI), size = new Vector3(1, 1, 1);
      for (let i = 0; i < ROWS * SEATS; i++) {
        seat(i, v);
        crowd.setMatrixAt(i, M.compose(v, up, size));
        shade.setMatrixAt(i, M.compose(v.clone().setY(v.y + 0.01), flat, size));
      }
      crowd.frustumCulled = shade.frustumCulled = false; crowd.receiveShadow = true;
      group.add(shade, crowd);
    },
    beats: [
      {
        name: "class", from: at("door", 1.91), hold: at("class", 0.22), hurry: 2.4,
        *play({ him, fx, sound, staying, free }) {
          him.grounded = true; him.gaze = 0; him.mood.smile = 0.6; him.mood.down = 0;
          if (him.pos.x < x - 16) him.pos.x = x - 16;
          // The board rolls in from the other side and stops where he does.
          for (let called = false, left = 99; left > 0.02; ) { left = him.step(yield, x, 0, 11); if (!called && left < 5.5) { called = true; fx.to("board", 1, 0.85); } }
          him.aim = Math.PI * 0.94; yield* him.wait(0.22);
          him.play("Write", { fade: 0.3 }); fx.to("chalk", 1, staying() ? 0.62 : 1.1);
          let row = 0; const next = function* (s: number) { for (let t = 0; t < s; t += PACE) { if (row < ROWS) { fx.to("crowd", ++row, 1 / PACE); sound("row"); } yield* him.wait(PACE); } };
          yield* next(staying() ? 0.75 : 0.5); free(); fx.to("swing", 1, 1.2); yield* next(staying() ? 0.85 : 0.4);
          him.aim = 0.24; him.gaze = 0.7; him.mood.smile = 1; him.play("Show", { fade: 0.4 });
          yield* next((ROWS - row) * PACE - 0.01);
        },
        end({ him, fx }) {
          him.grounded = true; him.gaze = 0.7; him.mood.smile = 1; him.mood.down = 0;
          him.place(x, floor, 0, 0.24, "Show"); fx.to("crowd", ROWS, 9); fx.to("board", 1, 3); fx.to("chalk", 1, 3); fx.to("swing", 1, 3);
        },
      },
      {
        name: "wave", from: at("class", 1.28),
        *play({ him, sound, staying }) {
          him.grounded = true; him.gaze = 1; him.mood.smile = 1; him.aim = 0; sound("wave");
          yield* him.act("Wave", { fade: 0.3 });
          if (staying()) yield* him.act("Wave", { fade: 0.2, at: 0.1, during: staying });
          him.play("Idle", { fade: 0.3 });
        },
        end({ him, fx }) { him.grounded = true; him.gaze = 1; him.mood.smile = 1; him.place(x, floor, 0, 0, "Idle"); fx.to("crowd", ROWS, 9); fx.to("board", 1, 3); fx.to("chalk", 1, 3); fx.to("swing", 1, 3); },
      },
    ],
    update({ fx, S, cam }, dt, time) {
      // From two kilometres away one of them is smaller than a pixel, and the die shows the hall as one of its blocks.
      group.visible = S > at("door", 1.66) && S < at("gallery", 0.45) && cam.now.far < 2000;
      if (!group.visible) return;
      // Nobody grows out of the floor in front of the lens: a row waits until the camera has passed its place, or flies over it.
      casts(board.group, cam.now.far <= 60);
      const eye = cam.lens.position, room = (eye.z - (f.plan.tall ? 6.6 : 3.4) - FIRST) / GAP + Math.max(0, eye.y - floor - 2.7) * 7;
      const filled = Math.min(fx.get("crowd"), Math.max(0, room));
      grown.uFilled.value = filled; grown.uTime.value = time;
      if (shade) shade.count = Math.min(ROWS, Math.floor(filled + 0.35)) * SEATS;
      board.update(dt, fx.get("board"), fx.get("chalk"), fx.get("swing"));
    },
  };
}

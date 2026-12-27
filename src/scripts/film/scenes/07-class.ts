import { CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, type MeshStandardMaterial, Quaternion, Vector3 } from "three";
import { at } from "../pace";
import { canvasTexture, type Film, find, type Scene } from "../world";

/** Nine rows of eleven. */
export const ROWS = 9, SEATS = 11;
const PACE = 0.26;

/** He talks, and behind him the hall fills up row by row until all ninety-nine are there. */
export function hall(f: Film): Scene {
  const group = new Group(), { hall: x, floor } = f.plan, grown = { uFilled: { value: 0 }, uTime: { value: 0 } };
  group.position.set(x, floor, 0);
  let crowd: InstancedMesh | null = null, shade: InstancedMesh | null = null;
  const seat = (i: number, out: Vector3) => {
    const row = Math.floor(i / SEATS), n = i % SEATS, wide = f.plan.tall ? 0.92 : 1.18;
    return out.set((n - (SEATS - 1) / 2) * wide + (row % 2 ? 0.24 : -0.24), row * 0.34, -2.9 - row * 1.22);
  };
  return {
    group,
    props(_f, props) {
      const one = find(props, "Student") as Mesh, m = (one.material as MeshStandardMaterial).clone(), v = new Vector3();
      // Every figure grows out of the floor when its row is called, and none of them sits quite still.
      m.onBeforeCompile = (s) => {
        s.uniforms.uFilled = grown.uFilled; s.uniforms.uTime = grown.uTime;
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uFilled, uTime;").replace("#include <begin_vertex>", `#include <begin_vertex>
          float id = float(gl_InstanceID), row = floor(id / ${SEATS}.0), seat = mod(id, ${SEATS}.0);
          float k = clamp((uFilled - row) * 2.2 - abs(seat - 5.0) * 0.12, 0.0, 1.0), up = 1.0 - pow(1.0 - k, 3.0);
          float lean = smoothstep(0.5, 1.2, position.y), own = id * 2.399;
          transformed.x += lean * 0.055 * sin(uTime * 1.3 + own); transformed.z += lean * 0.045 * sin(uTime * 0.9 + own * 1.7);
          transformed *= up * (1.0 + 0.12 * sin(k * 3.14159));`);
      };
      crowd = new InstancedMesh(one.geometry, m, ROWS * SEATS);
      shade = new InstancedMesh(new CircleGeometry(0.62, 20), new MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0.5, map: canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, "rgba(15,15,15,.75)"); r.addColorStop(1, "rgba(15,15,15,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }) }), ROWS * SEATS);
      const M = new Matrix4(), flat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), up = new Quaternion(), size = new Vector3(1, 1, 1);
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
        name: "class", from: at(5, 1.76),
        *play({ him, fx, sound }) {
          him.grounded = true; him.gaze = 0; him.mood.smile = 0.6; him.mood.down = 0;
          if (him.pos.x < x - 16) him.pos.x = x - 16;
          yield* him.go(x, 0, 8.5);
          him.aim = 0.1; yield* him.wait(0.2);
          him.play("Talk", { fade: 0.3 }); him.gaze = 0.5;
          for (let r = 1; r <= ROWS; r++) { fx.to("crowd", r, 1 / PACE); sound("row"); yield* him.wait(PACE); }
        },
        end({ him, fx }) {
          him.grounded = true; him.gaze = 0.5; him.mood.smile = 0.6; him.mood.down = 0;
          him.place(x, floor, 0, 0.1, "Talk"); fx.to("crowd", ROWS, 9);
        },
      },
      {
        name: "wave", from: at(6, 1.27),
        *play({ him, sound, staying }) {
          him.grounded = true; him.gaze = 1; him.mood.smile = 1; sound("wave");
          yield* him.act("Wave", { fade: 0.3 });
          if (staying()) yield* him.act("Wave", { fade: 0.2, at: 0.1, during: staying });
          him.play("Idle", { fade: 0.3 });
        },
        end({ him, fx }) { him.grounded = true; him.gaze = 1; him.mood.smile = 1; him.place(x, floor, 0, 0, "Idle"); fx.to("crowd", ROWS, 9); },
      },
    ],
    update({ fx, S }, _dt, time) {
      group.visible = S > at(5, 1.5);
      grown.uFilled.value = fx.get("crowd"); grown.uTime.value = time;
      if (shade) shade.count = Math.min(ROWS, Math.floor(fx.get("crowd") + 0.35)) * SEATS;
    },
  };
}

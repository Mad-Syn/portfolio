import { Group, Vector3 } from "three";
import { fromMenu } from "../../arrive";
import { find, type Scene, shadows } from "../world";

const SEAT = new Vector3(0.78, 0.50, -0.28), LAP = new Vector3(0, 0.668, 0.035);
const p = new Vector3(), q = new Vector3();

/** He falls out of the sky, lands, sits down on a flake of the second layer and opens his laptop. The landing lifts the headline. */
export function fall(): Scene {
  const group = new Group();
  let lid: Group | null = null;
  return {
    group,
    props(_f, props) {
      const laptop = find(props, "Laptop").clone();
      shadows(laptop);
      lid = find(laptop, "LidPivot") as Group;
      group.add(laptop); group.visible = false;
    },
    beats: [{
      name: "fall", from: 0,
      *play(f) {
        const { him, fx } = f;
        him.grounded = false; him.gaze = 0; him.mood.up = 1;
        him.place(0, 12, 0, 0, "Fall", 0); f.cam.grip = 26;
        yield* fromMenu(him, f.cam.lens);
        for (let t = 0; t < 0.95; ) { t += yield; him.pos.y = 12 * Math.max(0, 1 - Math.pow(t / 0.95, 1.7)); }
        him.pos.y = 0; f.cam.grip = 6.5;
        land(f);
        yield* him.act("Land", { fade: 0.06, until: 0.95 });
        him.mood.up = 0;
        yield* him.act("SitDown", { fade: 0.18, rate: 1.1, cues: [[0.75, () => { fx.to("lap", 1, 2.4); }], [1.0, () => { fx.to("lid", 1, 2.2); }]] });
        him.play("Type", { fade: 0.3 }); him.gaze = 0.35;
      },
      end(f) {
        f.him.grounded = false; f.him.gaze = 0.35; f.him.mood.up = 0; f.cam.grip = 6.5;
        f.him.place(0, 0, 0, 0, "Type");
        document.documentElement.dataset.landed = "1"; f.fx.to("lap", 1, 6); f.fx.to("lid", 1, 6); f.fx.to("weight", 1, 0); f.fx.to("trail", -5, 0);
      },
    }],
    update(f) {
      if (!lid) return;
      const laptop = group.children[0], lap = f.fx.get("lap"), e = lap * lap * (3 - 2 * lap);
      group.visible = f.S < 2;
      q.copy(LAP).applyAxisAngle(p.set(0, 1, 0), f.him.yaw).add(f.him.pos);
      laptop.position.lerpVectors(SEAT, lap > 0 ? q : SEAT, e); laptop.position.y += Math.sin(e * Math.PI) * 0.22;
      laptop.rotation.set(0.03 * e, Math.PI + (1 - e) * 0.5, 0);
      lid.rotation.x = -f.fx.get("lid") * 1.92;
    },
  };
}

function land(f: Parameters<NonNullable<Scene["update"]>>[0]) {
  f.fx.to("weight", 1, 0); f.lattice.u.uWave.value = 0; f.cam.shake = 1; document.documentElement.dataset.landed = "1"; f.sound("land"); f.fx.to("trail", -5, 0);
}

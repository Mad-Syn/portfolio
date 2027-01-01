import { RIGHT } from "../Actor";
import { Medal } from "../medal";
import { at } from "../pace";
import type { Film, Scene } from "../world";

/** The podium: he pulls himself up onto the picture of the day itself and holds the silver medal over his team. */
export function medal(f: Film): Scene {
  const { levels } = f.plan, top = levels[3], spot = top.x + 2.5, it = new Medal();
  return {
    group: it.group,
    beats: [{
      name: "medal", from: at("levels", 3.56),
      *play({ him, sound, fx, cam }) {
        fx.to("chest", 1, 1.15); him.grounded = true; him.gaze = 0; him.mood.smile = 0.7;
        yield* him.go(top.x - 0.52, 0, 7);
        him.aim = him.yaw = RIGHT; fx.to("level", 0, 0); sound("hop"); him.mood.down = 0.8;
        yield* him.climb(() => { fx.to("level", 4, 0); fx.to("weight", 0, 0); cam.shake = 0.3; sound("level"); });
        him.mood.down = 0;
        yield* him.go(spot, 0, 3.4);
        him.aim = 0.10; him.gaze = 0.4; him.mood.smile = 1;
        him.play("Cheer", { fade: 0.42 }); fx.to("medal", 1, 2.4); sound("chip");
        yield* him.wait(0.6);
      },
      end({ him, fx }) {
        him.grounded = true; him.gaze = 0.4; him.mood.smile = 1; him.mood.down = 0;
        him.place(spot, top.top, 0, 0.10, "Cheer"); fx.to("level", 4, 0); fx.to("weight", 0, 0); fx.to("medal", 1, 4); fx.to("chest", 1, 0);
      },
    }],
    update({ him, fx, S }, _dt, time) {
      // It leaves with the moment: put away before he walks on.
      if (him.clip.name !== "Cheer" && fx.aim("medal")) fx.to("medal", 0, 5);
      it.hold(him, S < at("ring", 0) ? fx.get("medal") : 0, time);
    },
  };
}

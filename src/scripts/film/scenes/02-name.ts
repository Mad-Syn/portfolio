import { RIGHT } from "../Actor";
import { at } from "../pace";
import { map, type Scene } from "../world";

/** He gets up and runs. Every atom he has passed that belongs to a letter stays lit, and from above the trail is his name. */
export function name(): Scene {
  const goal = (S: number, p: { start: number; long: number }) => map(S, at("name", 0), at("name", 0.88), 0, p.start + p.long + 1.2);
  return {
    beats: [{
      name: "name", from: at("fall", 0.95),
      *play(f) {
        const { him, fx, plan } = f;
        him.gaze = 0; him.mood.smile = 0.5;
        fx.to("lid", 0, 4); fx.to("lap", 0, 3);
        yield* him.act("StandUp", { fade: 0.2, rate: 1.25 });
        him.grounded = true;
        do {
          const x = goal(f.S, plan);
          him.step(yield, x, 0, 12.5);
          if (Math.abs(x - him.pos.x) < 0.05 && f.S < at("name", 0.03)) him.aim = 0.5;
          fx.to("trail", Math.max(fx.aim("trail"), him.pos.x + 0.25), 0);
        } while (f.staying());
        while (him.step(yield, plan.start + plan.long + 1.2, 0, 13) > 0.6) fx.to("trail", Math.max(fx.aim("trail"), him.pos.x + 0.25), 0);
        fx.to("trail", 500, 0);
      },
      end(f) {
        f.him.grounded = true; f.him.mood.smile = 0.5; f.him.gaze = 0;
        f.him.place(goal(f.S, f.plan), 0, 0, RIGHT, "Idle");
        f.fx.to("lid", 0, 6); f.fx.to("lap", 0, 6); f.fx.to("trail", f.S > at("name", 0.88) ? 500 : f.him.pos.x + 0.25, 0);
      },
    }],
  };
}

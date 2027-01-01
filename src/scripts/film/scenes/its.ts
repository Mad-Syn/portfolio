import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from "three";
import { RIGHT } from "../Actor";
import { at } from "../pace";
import { canvasTexture, type Film, find, picture, type Scene, shade, shadows } from "../world";

/** How high its floor lies over the atoms, half its depth with the steps, and how much larger it is built than it was drawn. */
const STEP = 0.16, HALF = 5.07, K = 1.3, SUNK = 0.16 * K - STEP;

/** His university. From above his name the camera comes down to the sheet of atoms, and at the end of it stands the rectorate. He runs there, looks up at it, and goes through: behind it the thesis begins. */
export function its(f: Film): Scene {
  const group = new Group(), { campus } = f.plan, STOP = campus - 12.5; group.position.set(campus, -SUNK, 0); group.rotation.y = -Math.PI / 2;
  const name = new Mesh(new PlaneGeometry(6.1, 0.58), new MeshBasicMaterial({ transparent: true, toneMapped: false, map: canvasTexture(1220, 116, (g, w, h) => { g.fillStyle = "#15191c"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '700 84px "Plus Jakarta Sans Variable", sans-serif'; g.letterSpacing = "26px"; g.fillText("REKTORAT", w / 2 + 13, h / 2 + 4); }) }));
  name.position.set(0, 2.56 * K, 3.895 * K); group.add(name);
  /* The emblem keeps its own colours. */ const mark = new Mesh(new PlaneGeometry(1.86 * K, 1.86 * K), new MeshBasicMaterial({ transparent: true, toneMapped: false, visible: false })); mark.position.set(0, 5.60 * K, 3.375 * K); group.add(mark);
  void picture("media/logos/its.webp").then((t) => { const m = mark.material; m.map = t; m.visible = true; m.needsUpdate = true; });
  /** He steps up onto its floor and down again behind it. */
  const rise = (x: number) => STEP * Math.max(0, Math.min(1, (HALF + 0.25 - Math.abs(x - campus)) / 0.4));
  function* run(x: number, speed: number) { const { him } = f; for (let left = 99; left > 0.06; ) { left = him.step(yield, x, 0, speed); him.pos.y = rise(him.pos.x); } }
  return {
    group,
    props(_f, props) { const house = find(props, "Rektorat"); shade(house, "models/rektorat-shade.webp"); shadows(house); group.add(house); },
    beats: [
      {
        name: "its", from: at("name", 1.22),
        *play({ him, fx, staying }) {
          him.grounded = true; him.gaze = 0; him.mood.smile = 0.5; fx.to("trail", 500, 0);
          yield* run(STOP, 11.5);
          him.watch = new Vector3(campus - 4, 7.2, 0); him.gaze = 1; him.mood.up = 0.6; him.play("Idle", { fade: 0.3 }); yield* him.wait(staying() ? 1.2 : 0.2);
          him.watch = null; him.mood.up = 0; him.mood.smile = 1; him.aim = -0.9; if (staying()) yield* him.act("Yes", { fade: 0.3, during: staying }); him.play("Idle", { fade: 0.3 });
        },
        end({ him, fx }) { him.grounded = true; him.watch = null; him.gaze = 1; him.mood.smile = 1; him.mood.up = 0; him.place(STOP, 0, 0, -0.9, "Idle"); fx.to("trail", 500, 0); },
      },
      {
        name: "through-its", from: at("its", 1.28),
        *play({ him, fx }) { him.grounded = true; him.watch = null; him.gaze = 0; him.mood.up = 0; him.mood.smile = 0.5; fx.to("trail", 500, 0); yield* run(campus + 8.5, 10.5); },
        end({ him, fx }) { him.grounded = true; him.watch = null; him.gaze = 0; him.mood.smile = 0.5; him.mood.up = 0; him.place(campus + 8.5, 0, 0, RIGHT, "Idle"); fx.to("trail", 500, 0); },
      },
    ],
    // Once the camera has come through there is nothing behind it that anybody could see.
    update({ S, cam }) { group.visible = S > at("name", 1.0) && S < at("barrier", 0.3) && cam.lens.position.x < campus + 4.2; },
  };
}

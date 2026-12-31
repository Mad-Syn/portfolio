import { Vector3 } from "three";
import type { Act, Actor } from "../film/Actor";
import type { SceneName } from "./pace";

/** What he can do in a scene. `q` is how many screens into it the reader is; `tall` is the cut for phones. */
export interface Stagehand {
  him: Actor; readonly q: number; readonly tall: boolean; readonly down: boolean; readonly entered: boolean; readonly left: number;
  sound(kind: "land" | "step" | "wave" | "hop" | "string"): void; shake(k: number): void; pluck(): void;
  /** A place in front of the camera, so that he can fall through the picture whatever the camera does. */
  front(x: number, y: number, far: number, out: Vector3): Vector3;
}
export interface Part { play(f: Stagehand): Act; /** Height of what he stands on. */ ground?(x: number, z: number): number }

const v = new Vector3();
function* walk(f: Stagehand, x: number, z: number, top = 3.2, ground?: Part["ground"]): Act {
  const { him } = f; him.grounded = true; him.gaze = 0; him.watch = null;
  while (him.step(yield, x, z, top) > 0.03) if (ground) him.pos.y += (ground(him.pos.x, him.pos.z) - him.pos.y) * 0.35;
  him.speed = 0; him.gait();
}
/** He stands: his feet come together, and he looks at the visitor or at something. */
function* stand(f: Stagehand, turn: number, at?: Vector3, seconds = 0.45): Act { const { him } = f; him.grounded = false; him.aim = turn; him.watch = at ?? null; him.gaze = 1; him.play("Idle", { fade: 0.3 }); yield* him.wait(seconds); }
function* until(f: Stagehand, ok: () => boolean): Act { while (!ok()) yield; }
function* drop(f: Stagehand, x: number, y: number, z: number, from: number, seconds: number): Act { const { him } = f; for (let t = 0; t < seconds; ) { t += yield; him.pos.set(x, y + from * Math.max(0, 1 - (t / seconds) ** 1.7), z); } him.pos.set(x, y, z); }

/** The gate stands a little turned; `g` counts from its middle. */
export const G = { x: -2.3, z: -8.6, a: 0.16 };
export const gate = (x: number, z: number) => [G.x + x * Math.cos(G.a) + z * Math.sin(G.a), G.z - x * Math.sin(G.a) + z * Math.cos(G.a)] as const;
const steps = (x: number, z: number) => { const l = (x - G.x) * Math.sin(G.a) + (z - G.z) * Math.cos(G.a); return l > 2.42 ? 0 : l > 1.18 ? Math.min(0.56, Math.ceil((2.42 - l) / 0.3) * 0.14) : 0.56; };
/** The free compartment of the shelf: its floor, with a stool in it. */
export const NOOK = { x: 4.077, y: 0.46, z: 0.12 };
export const SEAT = { x: 0.32, y: 0.262, z: -5.62 };

export const STORY: Record<Exclude<SceneName, "riwayat" | "dinding">, Part> = {
  awal: {
    *play(f) {
      const { him, tall } = f, x = tall ? -1.45 : -3.0, z = tall ? 2.0 : 0.2;
      if (f.down) {
        him.grounded = false; him.gaze = 0; him.mood.up = 1; him.place(x, 15, z, 0, "Fall", 0); yield* until(f, () => f.entered); yield* drop(f, x, 0, z, 15, 1.05);
        f.shake(1); f.sound("land"); document.documentElement.dataset.landed = "1"; yield* him.act("Land", { fade: 0.06 }); him.mood.up = 0; him.mood.smile = 0.8; him.gaze = 1; f.sound("wave"); yield* him.act("Wave", { fade: 0.3 });
      } else { document.documentElement.dataset.landed = "1"; him.place(x, 0, z, 0, "Idle"); }
      yield* stand(f, 0.12); yield* until(f, () => f.left < 0.62); yield* walk(f, 14, z + 1.2, 8.5);
    },
  },
  sandi: {
    ground: steps,
    *play(f) {
      const { him, tall } = f, [ax, az] = gate(tall ? 0.4 : 1.2, tall ? 3.1 : 4.3), [bx, bz] = gate(0, 2.7), [cx, cz] = gate(0, -9);
      if (f.down) { him.place(tall ? 1.6 : 4.6, 0, tall ? 1.4 : -0.6, Math.PI * 1.15, "Idle", 0); yield* walk(f, ax, az, 4.2); } else him.place(ax, 0, az, Math.PI, "Idle");
      him.mood.smile = 0.5; yield* stand(f, Math.PI * 0.93, new Vector3(G.x, 5.2, G.z)); yield* until(f, () => f.left < 1.3);
      yield* walk(f, bx, bz, 3.4); yield* walk(f, cx, cz, 3.0, steps);
    },
  },
  kota: {
    *play(f) {
      const { him, tall } = f, x = tall ? 0.2 : -1.72, z = tall ? 3.7 : 0.55, to = Math.atan2(1.9 - x, -0.4 - z), tray = new Vector3(1.9, 0.4, -0.4);
      if (f.down) { him.place(tall ? -3 : -5.4, 0, z + 0.4, Math.PI / 2, "Idle", 0); yield* walk(f, x, z, 4); } else him.place(x, 0, z, to, "Idle");
      him.mood.smile = 0.6; yield* stand(f, to - 0.35, tray, 0.3);
      while (f.left > 0.62) { yield* him.act("Interact", { fade: 0.3, during: () => f.left > 0.62 }); him.play("Idle", { fade: 0.35 }); him.watch = null; yield* him.wait(1.6); him.watch = tray; yield* him.act("Yes", { fade: 0.3, during: () => f.left > 0.62 }); him.play("Idle", { fade: 0.35 }); yield* him.wait(1.4); }
      f.sound("hop"); him.watch = null; him.grounded = false; yield* him.act("Hop", { fade: 0.12, at: 0.05, until: 0.3, rate: 1.25 }); him.play("Fall", { fade: 0.2 }); him.mood.up = 1;
      for (let t = 0; ; t += yield) { f.front(0, 0.02 + 0.03 * Math.sin(t * 2), 8.5, v); him.pos.lerp(v, Math.min(1, t * 2.4)); him.aim = Math.PI * 0.1; }
    },
  },
  rak: {
    *play(f) {
      const { him } = f; him.grounded = false;
      if (f.down) { him.place(0, 40, 0, 0, "Fall", 0); him.mood.up = 1; for (; f.q < 0.24; yield) { f.front(0, 0.02, 9, v); him.pos.copy(v); } const from = him.pos.clone(); for (let t = 0; t < 0.55; ) { t += yield; const w = Math.min(1, t / 0.55), e = w * w; him.pos.set(from.x + (NOOK.x - from.x) * w, from.y + (NOOK.y - from.y) * e + 1.1 * Math.sin(Math.PI * w) * (1 - w), from.z + (1.1 - from.z) * w); } him.pos.set(NOOK.x, NOOK.y, 0.5); f.sound("land"); f.shake(0.4); him.mood.up = 0; yield* him.act("HopLand", { fade: 0.08, at: 0.34, until: 0.95 }); for (let t = 0; t < 0.3; ) { t += yield; him.pos.z = 0.5 - 0.38 * Math.min(1, t / 0.3); } yield* him.act("SitDown", { fade: 0.2, rate: 1.15 }); }
      him.place(NOOK.x, NOOK.y, NOOK.z, -0.22, "SitIdle", 0.3); him.mood.smile = 0.7; him.gaze = 1; yield* until(f, () => false);
    },
  },
  mos2: {
    *play(f) {
      const { him, tall } = f, x = tall ? 0.1 : 0.15, z = tall ? 0.2 : -0.1; const up = 0.13;
      if (f.down) { him.place(x - 4.6, up, z + 0.75, Math.PI / 2, "Idle", 0); yield* walk(f, x, z, 3.2, () => up); } else him.place(x, up, z, 0, "Idle");
      him.mood.smile = 0.4; yield* stand(f, 0.5, new Vector3(1.4, 0.5, -1.4), 1.6); yield* him.act("Look", { fade: 0.3, during: () => f.left > 0.62 }); yield* stand(f, -0.35); yield* until(f, () => f.left < 0.6); yield* walk(f, x + 7, z + 0.75, 7.5, () => up);
    },
  },
  brin: {
    *play(f) {
      const { him, tall } = f, x = tall ? -1.6 : 2.75, z = tall ? 1.95 : 1.55, to = tall ? 2.35 : -2.35, wire = new Vector3(0.4, 1.3, 0);
      if (f.down) { him.place(x + (tall ? -3 : 3.4), 0, z + 0.8, tall ? 1.6 : -1.6, "Idle", 0); yield* walk(f, x, z, 3.4); } else him.place(x, 0, z, to, "Idle");
      yield* stand(f, to, wire, 0.3); while (f.left > 0.4) { yield* him.act("Interact", { fade: 0.25, cues: [[0.55, () => f.pluck()]], during: () => f.left > 0.4 }); him.play("Idle", { fade: 0.35 }); him.watch = null; him.gaze = 1; yield* him.wait(2.6); him.watch = wire; } yield* until(f, () => false);
    },
  },
  pimnas: {
    *play(f) {
      const { him, tall } = f, x = tall ? 0.98 : 3.05, z = tall ? 1.75 : 1.1, to = tall ? -0.35 : -0.55;
      if (f.down) { him.place(x + 3, 0, z + 0.4, -Math.PI / 2, "Idle", 0); yield* walk(f, x, z, 4); } else him.place(x, 0, z, to, "Idle");
      yield* stand(f, to, undefined, 0.25); him.mood.smile = 1; f.sound("wave"); yield* him.act("Cheer", { fade: 0.25 }); him.play("Idle", { fade: 0.4 }); yield* until(f, () => false);
    },
  },
  rektorat: {
    *play(f) {
      const { him, tall } = f, x = tall ? -2.3 : -5.35, z = tall ? 1.9 : 6.9, y = tall ? 0.07 : 0.07;
      if (f.down) { him.place(x - (tall ? 0 : 0.4), y, z - 4.5, 0, "Idle", 0); yield* walk(f, x, z, 2.6, () => y); } else him.place(x, y, z, 0.4, "Idle");
      him.mood.smile = 0.7; yield* stand(f, 0.42, undefined, 0.3); while (f.left > 0.4) { yield* him.act("Talk", { fade: 0.35, during: () => f.left > 0.4 }); him.play("Idle", { fade: 0.4 }); yield* him.wait(1.3); } yield* until(f, () => false);
    },
  },
  temu: {
    *play(f) {
      const { him } = f; him.grounded = false; him.place(SEAT.x, SEAT.y, SEAT.z, -0.42, "Type", 0); him.mood.smile = 0.7; him.gaze = 0.4; yield* until(f, () => f.q > 0.35);
      him.gaze = 1; him.mood.smile = 1; f.sound("wave"); yield* him.act("DeskWave", { fade: 0.3 }); him.play("Type", { fade: 0.35 }); for (;;) { him.gaze = 0.35; yield* him.wait(6); him.gaze = 1; yield* him.wait(2.4); }
    },
  },
};

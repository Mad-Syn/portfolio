import { Euler, Group, Quaternion, Vector3 } from "three";
import { $, $$, clamp } from "../../util";
import type { Thing } from "../../work/things/kit";
import { Wheel } from "../../work/Wheel";
import { RIGHT } from "../Actor";
import { at } from "../pace";
import { page, rooms, scrollToY, yOf } from "../Timeline";
import { casts, type Film, map, type Plan, type Scene } from "../world";

/** The ring is measured as on the Work page: at its middle the picture is ten metres high. `Q` makes those metres the film's, so that he is as large as everywhere else. */
const VIEW = 10, FOV = 30, FAR = VIEW / 2 / Math.tan((FOV * Math.PI) / 360), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
/** When the nine come and go, and the stretch of the page on which the ring turns once round, in screens. */
const COME = [0.0, 0.75], GO = [3.0, 3.45], TURN = [0.95, 2.95];
/** Where the camera stands for the ring and what it looks at. The keys of the film hold these two, and they follow when the words leave another room. */
const EYE: [number, number, number] = [0, 0, 0], AIM: [number, number, number] = [0, 0, 0];
export function round(p: Plan) {
  const wide = page.w / page.h, { tall } = p, R = clamp(wide * (VIEW / 2) * 0.725, 2.0, 6.9), size = Math.min(1, R / 5.3), k = mix(0.86, 1.52, clamp((size - 0.38) / 0.62, 0, 1)), Q = 1 / k, deep = clamp(R, 3.4, 5.6), el = tall ? 0.68 : 0.44, /* What stands in front stands just above its name. */ foot = rooms["ring-foot"]?.top, base = foot ? clamp((0.5 - (foot - 10) / page.h) * VIEW + (tall ? 0.38 : 0.66), -3.1, -0.4) : tall ? -1.95 : -2.5;
  const floor = ((base * (FAR - deep * Math.cos(el))) / FAR + deep * Math.sin(el)) / Math.cos(el), seat = (tall ? base + 3.1 : Math.min(1.75, base + 3.75)) - 0.485 * k + 0.25, mid = new Vector3(p.ring, p.floor - floor * Q, 0);
  EYE[0] = AIM[0] = mid.x; AIM[1] = mid.y; AIM[2] = mid.z; EYE[1] = mid.y + Math.sin(el) * FAR * Q; EYE[2] = mid.z + Math.cos(el) * FAR * Q;
  return { R, size, k, Q, deep, tall, floor, seat, mid, eye: EYE, aim: AIM, mm: 12 / Math.tan((FOV * Math.PI) / 360) };
}
interface Item { id: string; thing: Thing; group: Group; hover: number; x: number; y: number; r: number; z: number }
const a = new Vector3(), turned = new Euler(), q = new Quaternion();

/** Everything he made stands around him, and he sits in the middle. Scrolling turns the ring once round; a hand may turn it too, and a click opens the project over the film. */
export function ring(f: Film): Scene {
  const group = new Group(), items: Item[] = [], names = $$("[data-name-of]"), ids = names.map((n) => n.dataset.nameOf!), wheel = new Wheel(ids.length), box = $("[data-ring]"), step = (Math.PI * 2) / ids.length;
  let seat: Thing | null = null, asked = false, front = -1, over = -1, came = 0, ready = 0; const seatGroup = new Group(); group.add(seatGroup); group.visible = false;
  /** They are built one by one long before they are seen, each in a moment in which the page lies still: to draw the windows of one of them takes as long as four frames. */
  const build = async () => {
    asked = true; const { MAKERS } = await import("../../work/things"), pause = async () => { let still = 0; while (still < 3 && page.S < at("levels", 3)) { await new Promise(requestAnimationFrame); still = Math.abs(page.S - page.soft) < 0.002 ? still + 1 : 0; } await new Promise((ok) => setTimeout(ok, 40)); };
    seat = MAKERS.about(); seatGroup.add(seat.group); await pause();
    for (const id of ids) { const thing = MAKERS[id](), g = new Group(); g.add(thing.group); g.visible = false; group.add(g); items.push({ id, thing, group: g, hover: 0, x: 0, y: 0, r: 0, z: 0 }); thing.update(0, 1); await pause(); }
    f.stage.warm(); f.prepare(seatGroup); for (const it of items) f.prepare(it.group); ready = 1;
  };
  const under = (x: number, y: number) => { let best = -1; items.forEach((it, i) => { if (it.group.visible && Math.hypot(x - it.x, (y - it.y) * 1.25) < it.r && (best < 0 || it.z > items[best].z)) best = i; }); return best; };
  const open = (i: number) => { if (i >= 0) dispatchEvent(new CustomEvent("open-case", { detail: ids[i] })); };
  /* ── The hand ── */
  let hand: { x: number; from: number; t: number; v: number } | null = null; const angle = (px: number) => { const l = round(f.plan); return px / (l.R * (page.h / VIEW)) / 1.1; };
  if (box && !box.dataset.bound) {
    box.dataset.bound = "1";
    box.addEventListener("pointerdown", (e) => { if (e.button || (e.target as Element).closest("a, button") || came < 0.5) return; hand = { x: e.clientX, from: e.clientX, t: performance.now(), v: 0 }; });
    addEventListener("pointermove", (e) => {
      if (!hand) { over = e.pointerType === "mouse" && came > 0.5 && (e.target as Element).closest?.("[data-ring]") && !(e.target as Element).closest("a, button") ? under(e.clientX, e.clientY) : -1; box.classList.toggle("is-over", over >= 0); return; }
      const dx = e.clientX - hand.x, now = performance.now(); hand.v = hand.v * 0.6 + (dx / Math.max(1, now - hand.t)) * 0.4; hand.x = e.clientX; hand.t = now; wheel.drag(angle(dx)); if (Math.abs(e.clientX - hand.from) > 6) box.classList.add("is-held");
    }, { passive: true });
    for (const type of ["pointerup", "pointercancel"] as const) addEventListener(type, (e) => {
      if (!hand) return; const { from, t, v } = hand, tap = Math.abs(e.clientX - from) < 6 && type === "pointerup"; hand = null; box.classList.remove("is-held"); wheel.rest(angle(!tap && performance.now() - t < 80 ? v * 1000 : 0)); if (!tap) box.classList.add("is-known"); else open(under(e.clientX, e.clientY));
    });
    for (const b of $$("[data-ring-by]", box)) b.addEventListener("click", () => { wheel.by(Number(b.dataset.ringBy)); box.classList.add("is-known"); });
    $("[data-ring-open]", box)?.addEventListener("click", () => open(front));
    // Somebody who reads with the keyboard is taken to the ring, wherever the page is.
    box.addEventListener("focusin", (e) => { if ((e.target as Element).matches(":focus-visible") && (came < 0.5)) scrollToY(yOf(at("ring", 1.1))); });
  }
  const lay = () => round(f.plan), SIT = (l = lay()) => a.set(l.mid.x + 0.02, l.mid.y + l.seat * l.Q, 0.34).clone();
  return {
    group,
    beats: [
      {
        name: "ring", from: at("medal", 1.36), late: 1.2,
        *play({ him, sound, fx, cam }) {
          him.grounded = true; him.gaze = 0; him.mood.smile = 0.8; him.mood.down = 0; fx.to("level", 4, 0); fx.to("weight", 0, 0);
          const s = SIT(); yield* him.go(s.x - 2.6, 0.2, 9); him.pos.y = f.plan.floor; fx.to("seat", 1, 1.4); sound("hop");
          yield* him.hop(s.x, s.y, s.z, () => { sound("level"); cam.shake = 0.15; }, 0.45);
          him.aim = 0.12; yield* him.act("SitDown", { fade: 0.2, rate: 1.15 }); him.play("SitIdle", { fade: 0.3 }); him.gaze = 1; him.mood.smile = 1;
          yield* him.wait(0.4); yield* him.act("DeskWave", { fade: 0.3 }); him.play("SitIdle", { fade: 0.35 });
        },
        end({ him, fx }) { const s = SIT(); him.grounded = false; him.gaze = 1; him.mood.smile = 1; him.mood.down = 0; him.place(s.x, s.y, s.z, 0.12, "SitIdle"); fx.to("seat", 1, 0); fx.to("level", 4, 0); fx.to("medal", 0, 0); },
      },
      {
        name: "off", from: at("ring", 3.02),
        *play({ him, fx, sound }) { him.gaze = 0; him.grounded = false; yield* him.act("StandUp", { fade: 0.2, rate: 1.5 }); sound("hop"); yield* him.hop(SIT().x + 2.2, f.plan.floor, 0.3, () => sound("land"), 0.25); him.grounded = true; him.aim = RIGHT; fx.to("seat", 0, 2); },
        end({ him, fx }) { him.grounded = true; him.gaze = 0; him.mood.smile = 0.5; him.place(SIT().x + 2.2, f.plan.floor, 0.3, RIGHT, "Idle"); fx.to("seat", 0, 3); },
      },
    ],
    update({ S, fx, him, cam }, dt, time) {
      if (!asked && (S > at("its", 0.3) || (window.__film?.ready && time > 5))) void build();
      const q0 = (S - at("ring", 0)) * (at("ring", 1) > at("ring", 0) ? 1 / (at("ring", 1) - at("ring", 0)) : 1), l = lay(), soft = (r: number) => 1 - Math.exp(-dt * r), enter = map(q0, COME[0], COME[1], 0, 1), leave = map(q0, GO[0], GO[1], 0, 1);
      came = enter * (1 - leave); group.visible = S > at("medal", 1.3) && S < at("door", 0.6) && !!seat; if (!group.visible) { if (over >= 0) box?.classList.remove("is-over"); over = -1; return; }
      group.position.copy(l.mid); group.scale.setScalar(l.Q);
      // He sits on a flake of the sheet he ran on. It forms when he is about to jump.
      const s = fx.get("seat"); seatGroup.visible = s > 0.01; seatGroup.position.set(0, l.seat, 0); seatGroup.scale.setScalar(l.k); seat!.update(time, s);
      // One turn while the page goes by, resting at every place; what the hand turned is added.
      wheel.update(soft(5.5)); const u = map(q0, TURN[0], TURN[1], 0, ids.length - 1), w = Math.floor(u), rest = clamp((u - w - 0.55) / 0.45, 0, 1), turn = wheel.turn + (w + rest * rest * (3 - 2 * rest)) * step, n = ids.length, now = ((Math.round(turn / step) % n) + n) % n;
      if (now !== front) { front = now; names.forEach((e, i) => e.classList.toggle("is-on", i === front)); }
      const { R, size, deep, tall, floor } = l, p = page.pointer;
      items.forEach((it, i) => {
        const [L, Rr, lo, hi] = it.thing.frame, W = Rr - L, H = hi - lo; let place = i * step - turn; place -= Math.PI * 2 * Math.round(place / (Math.PI * 2));
        const e = ease((enter - 0.02 - (i % 3) * 0.06) / 0.82), g = ease((leave - (i % 3) * 0.05) / 0.8), c = ready * e * (1 - g), ang = place + (tall ? 0.2 : 0.12) * Math.sin(place) + (1 - e) * 1.5 - g * 1.5, close = clamp((Math.cos(ang) - 0.7) / 0.3, 0, 1);
        it.hover += (+(over === i) - it.hover) * soft(8); it.group.visible = c > 0.004; casts(it.group, it.group.visible); if (!it.group.visible) { it.r = 0; return; }
        const k = Math.min((tall ? 1.72 : 1.85) / W, Math.sqrt(3.1 / (W * H))) * mix(0.54, 1, clamp((size - 0.38) / 0.62, 0, 1)) * c * (1 + 0.08 * it.hover + (tall ? 0.7 : 0.5) * ease(close)), far = R * (1 + (1 - c) * 1.3);
        it.group.position.set(Math.sin(ang) * far - ((L + Rr) / 2) * k, floor - lo * k + 0.03 + 0.05 * Math.sin(time * 0.9 + i * 1.7) * +(c > 0.99) + 0.1 * it.hover, Math.cos(ang) * deep * (far / R)); it.group.scale.setScalar(Math.max(1e-4, k));
        it.group.quaternion.copy(q.setFromEuler(turned.set(0, -Math.sin(ang) * 0.35 + it.hover * 0.16 + 0.10 * it.hover * p.x, 0))); it.thing.update(time, 1);
        a.set(it.group.position.x + ((L + Rr) / 2) * k, it.group.position.y + ((lo + hi) / 2) * k, it.group.position.z); it.z = a.z; const d = FAR / (FAR - a.z); a.multiplyScalar(l.Q).add(l.mid).project(cam.lens); it.x = ((a.x + 1) / 2) * page.w; it.y = ((1 - a.y) / 2) * page.deep; it.r = Math.max(W, H) * 0.46 * k * d * (page.h / VIEW);
      });
      if (him.clip.name === "SitIdle" || him.clip.name === "DeskWave") { const s1 = SIT(l); him.pos.set(s1.x, s1.y + 0.012 * Math.sin(time * 1.1), s1.z); }
    },
  };
}

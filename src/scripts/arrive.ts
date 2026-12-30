/**
 * From the menu to a page. The menu ends on the plain ground of the page that comes, and he has jumped up and out of the picture. The page begins on that ground, and from its first
 * paint on he floats down into it, as a picture. Once the 3D is drawn it takes him over in the same place and pose, and there he falls and lands.
 * To the desk the whole desk is brought along. It glides to where the film shows it, among the words, and the film's own desk takes its place there.
 * js/intro.js puts all this in place before the first paint of a new page.
 */
import type { Camera } from "three";
import type { Act, Actor } from "./film/Actor";
import { $ } from "./util";
/** A picture, its size, and where its upper left corner lies and how large it is. `view`: the part of the film's picture that is on it. `ref`: where the ground under him and a point above it lie on it. */
export interface Carried { picture: string; size: number[]; at: number[]; view?: number[]; ref?: number[][] }
interface End { size: number; slide: number; drop: number; w: number; h: number }
const root = document.documentElement, KEY = "via", FLAGS = ["data-via", "data-via-over", "data-via-air", "data-via-glide", "data-via-off"], SIZES = ["--via", "--via-at", "--via-w", "--via-h", "--via-y"];
let way: Carried | null = null, turn = 0, spot = "", begun = 0;

function lie(x: number, y: number, k: number) { const to = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})`; if (to === spot) return; spot = to; begun = performance.now(); root.style.setProperty("--via-at", to); }
/** On the same page: the desk, or for the beginning of the film its sky, lies over the stage until the film is there. */
export function cover(id: string, p: Carried | null) {
  uncover(); way = p; if (p) { root.style.setProperty("--via", `url(${p.picture})`); root.style.setProperty("--via-w", `${p.size[0]}px`); root.style.setProperty("--via-h", `${p.size[1]}px`); lie(p.at[0], p.at[1], p.at[2]); }
  root.dataset.via = id; root.dataset.viaOver = "";
}
/** For the page that comes next. Without storage it simply begins. */
export function send(id: string, p: Carried | null) { try { sessionStorage.setItem(KEY, JSON.stringify({ ...p, id, time: Date.now() })); } catch { /* full or forbidden */ } }
export function uncover() { turn++; way = null; window.__via = undefined; spot = ""; for (const k of FLAGS) root.removeAttribute(k); for (const k of SIZES) root.style.removeProperty(k); }
function give(ms: number) { const mine = ++turn; root.dataset.viaOff = ""; setTimeout(() => { if (mine === turn) uncover(); }, ms); }

/** Where the desk lies in the film's last picture: Camera.ts moves and scales that picture into the room the words leave. */
function glide({ size: [w, h], view }: Carried, e: End) {
  const [x, y, k] = view!, tall = e.h * e.size; lie(e.w / 2 + e.slide + ((x - 0.5) * w / h) * tall, e.drop + y * tall, (k / h) * tall);
}
const falling = () => document.body.getAnimations({ subtree: true }).some((a) => (a as CSSAnimation).animationName === "air-in" && a.playState !== "finished");
/** To build a stage keeps the graphics card busy for a while, and nothing glides in that time. So the stage waits until he has floated down, or the desk has come to its place. */
export async function ready(end?: () => End) {
  const from = performance.now(), it = way ?? window.__via, desk = root.dataset.viaOver !== undefined && it?.view && end; if (desk) glide(it, end()); else if (root.dataset.viaAir === undefined) return;
  while (performance.now() - from < 850 && (desk || falling())) await new Promise((r) => setTimeout(r, 30));
}
/** Lifts what was brought along as soon as the page can do without it. */
export function lift() {
  const { via, viaOver: over, viaAir: air } = root.dataset; if (!via) return;
  const mine = ++turn, from = performance.now(); way ??= window.__via ?? null;
  // Nothing was brought along.
  if (over === undefined && air === undefined) return void setTimeout(() => { if (mine === turn) uncover(); }, 1200);
  const look = () => {
    if (mine !== turn) return; const now = performance.now(), f = window.__film;
    if (air !== undefined) { /* fromMenu() takes him over. He goes on his own where there is no 3D, and when somebody scrolls on. */ if (now - from > 6000 || scrollY > innerHeight * 0.3 || root.matches(".no-shelf, [data-page=film]:not(.is-film)")) return give(300); return void requestAnimationFrame(look); }
    if (way && f && Number(f.S) > 7.5) glide(way, f.end as End);
    if ((way ? f?.set && Number(f.S) > 7.5 && now - begun > 820 : now - from > 700) || now - from > 6000) give(460); else requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}

/** The desk was brought along as a picture. Under it he sits just as he does on it (scripts/menu_stills.mjs), until it is gone. */
export function* underPicture(him: Actor): Act {
  if (root.dataset.viaOver === undefined) return;
  him.gaze = 1; him.mood.smile = 1; him.mood.up = 0; while (root.dataset.viaOver !== undefined) { him.play("DeskType", { fade: 0, rate: 0 }); him.at = 0.41; yield; }
  him.play("DeskType", { rate: 1 });
}
/** He is on his way here from the menu, as a picture. */
export const coming = () => root.dataset.viaAir !== undefined && root.dataset.viaOff === undefined && !!(way ?? window.__via)?.ref;
/** The stage has him in the air, unseen, exactly as on the picture. Once it runs evenly the picture glides the last bit to where he is, and he takes over. */
export function* fromMenu(him: Actor, lens: Camera): Act {
  if (!coming()) return;
  const carried = (way ?? window.__via)!, body = document.body, screen = $("canvas", $("[data-stage], [data-shelf]")!)!;
  him.play("Fall", { fade: 0, rate: 0 }); him.model.visible = false;
  // The first pictures of a stage are slow. He floats until they come one after the other, and until he has come to rest.
  for (let even = 0, last = performance.now(), from = last; coming() && (even < 4 || falling()) && last - from < 3000; ) { yield; const now = performance.now(); even = now - last < 42 ? even + 1 : 0; last = now; }
  if (coming()) {
    const on = (y: number) => { const p = him.pos.clone(); p.y += y * him.size; p.project(lens); return [((p.x + 1) / 2) * screen.clientWidth, ((1 - p.y) / 2) * screen.clientHeight]; };
    const aim = () => { const [low, high] = [on(0), on(1.6)], [a, b] = carried.ref!, k = (low[1] - high[1]) / (a[1] - b[1]); lie(low[0] - a[0] * k, low[1] - a[1] * k, k); };
    root.style.setProperty("--via-y", getComputedStyle(body, "::after").translate.split(" ")[1] ?? "0px"); root.dataset.viaGlide = ""; yield;
    aim(); root.style.setProperty("--via-y", "0px"); for (let t = 0; t < 0.3 && coming(); ) { t += yield; aim(); }
  }
  him.model.visible = true; him.play("Fall", { rate: 1 }); if (coming()) { give(90); yield* him.wait(0.05); }
}

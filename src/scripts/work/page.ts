import type { Pose } from "../../data/show";
import { ready } from "../arrive";
import { initLightbox } from "../lightbox";
import { tick } from "../SoundEngine";
import { $, $$, clamp, reducedMotion } from "../util";
import type { Band, Orbit } from "./Orbit";

initLightbox();
const root = document.documentElement, room = $("[data-room]")!, ring = $("[data-ring]")!, wall = $("[data-wall]")!, pick = $<HTMLButtonElement>("[data-pick]")!;
const shows = $$("[data-show-of]"), ids = shows.map((s) => s.dataset.showOf!), names = $$(".name", ring), titles = $$(".name", wall), doors = $$<HTMLAnchorElement>("[data-go]"), photos = $$("[data-photo]"), groups = $$<HTMLButtonElement>("[data-kind]");
const home = $<HTMLAnchorElement>("[data-shut]")!.href.split("#")[0], start = shows.findIndex((s) => !s.hidden), title = start < 0 ? document.title : "Work · Muhammad";
let orbit: Orbit | null = null, front = 0, open = -1, step = 0, later = 0;
/** Without 3D every link is an ordinary link, and every step of a project stands on its page. */
const flat = () => root.classList.contains("no-shelf"), dialog = () => !!$("dialog[open]") || $("[data-menu]")?.hidden === false;
const steps = () => $$("[data-step]", shows[open]), pose = (el: HTMLElement) => JSON.parse(el.dataset.pose!) as Pose;

/* ── On a tall screen the words lie above and below the things. Here the room between them is measured, whenever the layout changes and never in between ── */
/** Upper edge of an element inside `root`, whatever moves it at the moment. */
const topOf = (el: HTMLElement, root: HTMLElement) => { let y = 0; for (let e: HTMLElement | null = el; e && e !== root; e = e.offsetParent as HTMLElement | null) y += e.offsetTop; return y; }, endOf = (el: HTMLElement, root: HTMLElement) => topOf(el, root) + el.offsetHeight;
/** The margin of the page: where its words begin. */
const margin = () => parseFloat(getComputedStyle(bar).paddingLeft);
/** Around the photographs the air grows with the window. */
const air = () => Math.max(AIR, innerHeight * 0.026);
const AIR = 12, bar = $("[data-bar]")!, hi = $(".hi")!, head = $(".people-head")!;
const seat = (): [number, number, number] => { const back = $("[data-turn]", wall)!, r = back.getBoundingClientRect(); return [topOf(back, wall) - air(), endOf(back, wall) - 2, r.right]; };
const bands = () => ({ hello: [bar.offsetHeight, topOf(hi.firstElementChild as HTMLElement, hi) - AIR] as Band, ring: [endOf($(".hint", ring)!, ring) || bar.offsetHeight, topOf($(".names", ring)!, ring) - AIR] as Band, wall: [endOf(head, wall) + air(), topOf($(".names", wall)!, wall) - air()] as Band, seat: seat() });
const room4 = (el: HTMLElement): Band | undefined => { if (!orbit?.tall) return; const s = shows[open], above = $(".picture", el) ?? $(".show-name", el), below = $(".say, .show-lead", el)!; return [(above ? endOf(above, s) : bar.offsetHeight) + AIR, topOf(below, s) - AIR]; };
function measure() { if (!orbit) return; orbit.keep(bands(), margin()); if (open >= 0) { const el = steps()[step]; orbit.hold(pose(el), room4(el)); } }

/** The mark on the line at the lower edge: which one of how many. */
const mark = (el: HTMLElement, at: number, of: number) => { const line = $(".track", el)!; line.style.setProperty("--at", String(at)); line.style.setProperty("--of", String(of)); };

/* ── A short line says what a hand can do here. Whoever has done it once does not need it any more ── */
const known = (what: string) => { try { return localStorage.getItem(`knows-${what}`) === "yes"; } catch { return false; } };
function learn(what: "ring" | "show") { if (root.classList.contains(`knows-${what}`)) return; root.classList.add(`knows-${what}`); try { localStorage.setItem(`knows-${what}`, "yes"); } catch { /* Then it is said again next time. */ } }
for (const what of ["ring", "show"]) root.classList.toggle(`knows-${what}`, known(what));

/* ── One project, step by step ── */
function go(to: number, first = false) {
  const all = steps(), s = shows[open]; to = clamp(to, 0, all.length - 1); if (to === step && !first) return; step = to;
  all.forEach((e, i) => { e.classList.toggle("is-on", i === step); e.inert = i !== step; });
  $("[data-count]", s)!.textContent = `${step + 1} / ${all.length}`; $<HTMLButtonElement>("[data-prev]", s)!.disabled = step === 0; mark(s, step, all.length); const on = $("[data-next]", s)!, to_ = step === all.length - 1 ? names[(open + 1) % names.length].dataset.name! : ""; on.textContent = !to_ ? "Next" : orbit?.tall ? "Next project" : `Next: ${to_}`; if (to_) on.setAttribute("aria-label", `Next project: ${to_}`); else on.removeAttribute("aria-label");
  if (!first) learn("show"); if (!first) { orbit?.hold(pose(all[step]), room4(all[step])); tick("tab"); }
}
function show(i: number) {
  clearTimeout(later); if (open >= 0) shows[open].hidden = true;
  open = i; shows[i].hidden = false; room.inert = true; document.title = shows[i].dataset.title!; go(0, true); orbit?.take(i, pose(steps()[0]), room4(steps()[0])); shows[i].focus({ preventScroll: true });
}
function shut() { clearTimeout(later); if (open < 0) return; shows[open].hidden = true; open = -1; room.inert = false; document.title = title; orbit?.back(); pick.focus({ preventScroll: true }); }

/* ── Addresses: a project that is opened here can be left with the browser's own way back ── */
const enter = (i: number) => { learn("ring"); history.pushState({ inside: true }, "", doors[i].href); show(i); tick("open"); };
function leave() { if (history.state?.inside) history.back(); else { history.pushState(null, "", `${home}#projects`); shut(); } }
function next(id: string) { const i = ids.indexOf(id); history.replaceState(history.state, "", doors[i].href); shows[open].hidden = true; orbit?.back(); orbit?.ring.to(i); later = window.setTimeout(() => show(i), 620); }
addEventListener("popstate", () => { if (flat()) return; const i = ids.indexOf(location.pathname.replace(/\/$/, "").split("/").pop()!); if (i < 0) shut(); else if (i !== open) show(i); });

document.addEventListener("click", (e) => {
  const el = e.target as Element, on = (s: string) => el.closest<HTMLElement>(s); let hit: HTMLElement | null;
  if (on("[data-papers]")) return void $<HTMLButtonElement>("[data-vault] button")!.click();
  if (flat() || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
  if ((hit = on("[data-go]"))) { e.preventDefault(); enter(Number(hit.dataset.go)); } else if ((hit = on("[data-to]"))) { e.preventDefault(); next(hit.dataset.to!); } else if (on("[data-shut]")) { e.preventDefault(); leave(); }
  else if (on("[data-prev]")) go(step - 1); else if (on("[data-next]")) { if (step < steps().length - 1) go(step + 1); else next(ids[(open + 1) % ids.length]); } else if (on("[data-pick]")) enter(front);
  else if ((hit = on("[data-kind]"))) { orbit?.wall.wheel.to(photos.findIndex((p) => p.dataset.of === hit!.dataset.kind)); tick("tab"); }
  else if ((hit = on("[data-turn]"))) { (wall.contains(hit) ? orbit?.wall.wheel : orbit?.ring)?.by(Number(hit.dataset.turn)); if (ring.contains(hit)) learn("ring"); tick("tab"); }
});
doors.forEach((a, i) => a.addEventListener("focus", () => orbit?.ring.to(i))); photos.forEach((b, i) => b.addEventListener("focus", () => orbit?.wall.wheel.to(i)));

/* ── The hand turns the ring and the wall; a tap opens what lies under it ── */
let hand: { x: number; from: number; t: number; v: number; on: HTMLElement } | null = null;
for (const part of [ring, wall]) part.addEventListener("pointerdown", (e) => { if (!orbit || e.button || (e.target as Element).closest("a, button, dialog")) return; hand = { x: e.clientX, from: e.clientX, t: performance.now(), v: 0, on: part }; orbit.press(e.clientX, e.clientY, part === wall); });
addEventListener("pointermove", (e) => {
  if (!orbit) return;
  if (!hand) {
    const over = (e.target as Element).closest?.("a, button, dialog, .menu") || e.pointerType !== "mouse" || open >= 0 ? null : (e.target as Element).closest?.<HTMLElement>("[data-ring], [data-wall]");
    orbit.over = over === ring ? orbit.under(e.clientX, e.clientY) : -1; orbit.wall.over = over === wall ? orbit.wall.under(e.clientX, e.clientY) : -1;
    ring.classList.toggle("is-over", orbit.over >= 0); wall.classList.toggle("is-over", orbit.wall.over >= 0); return;
  }
  const dx = e.clientX - hand.x, now = performance.now(); hand.v = hand.v * 0.6 + (dx / Math.max(1, now - hand.t)) * 0.4; hand.x = e.clientX; hand.t = now; orbit.drag(dx, hand.on === wall); if (Math.abs(e.clientX - hand.from) > 6) hand.on.classList.add("is-held");
}, { passive: true });
for (const type of ["pointerup", "pointercancel"] as const) addEventListener(type, (e) => {
  if (!hand || !orbit) return; const { on, from, t, v } = hand, tap = Math.abs(e.clientX - from) < 6 && type === "pointerup"; hand = null; on.classList.remove("is-held"); if (!tap && on === ring) learn("ring");
  orbit.rest(!tap && performance.now() - t < 80 ? v : 0, on === wall); if (!tap) return;
  const i = on === wall ? orbit.wall.under(e.clientX, e.clientY) : orbit.under(e.clientX, e.clientY); if (i < 0) return;
  if (on === ring) enter(i); else if (i === orbit.wall.wheel.front) photos[i].click(); else { orbit.wall.wheel.to(i); tick("tab"); }
});

/* ── A thing that is held up close can be turned with the mouse; let go, it swings back. A finger turns the pages there ── */
let turning: { x: number; far: number } | null = null;
for (const s of shows) s.addEventListener("pointerdown", (e) => { if (!orbit || orbit.tall || e.pointerType !== "mouse" || e.button || (e.target as Element).closest("a, button, dialog, h1, h2, h3, p")) return; turning = { x: e.clientX, far: 0 }; s.classList.add("is-held"); });
addEventListener("pointermove", (e) => { if (!turning) return; const by = e.clientX - turning.x; turning.x = e.clientX; turning.far += Math.abs(by); orbit?.twist(by); if (turning.far > 40) learn("show"); }, { passive: true });
for (const type of ["pointerup", "pointercancel"] as const) addEventListener(type, () => { if (!turning) return; turning = null; orbit?.twist(); shows.forEach((s) => s.classList.remove("is-held")); });

/* ── Inside a project one turn of the wheel, one swipe or one arrow key is one step ── */
let quiet = 0, pull = 0, swipe: [number, number] | null = null;
addEventListener("wheel", (e) => { if (open < 0 || flat() || dialog()) return; const now = performance.now(); if (now < quiet) return; pull += e.deltaY; if (Math.abs(pull) < 40) return; go(step + Math.sign(pull)); pull = 0; quiet = now + 620; }, { passive: true });
addEventListener("touchstart", (e) => { swipe = open >= 0 && !flat() && !dialog() ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
addEventListener("touchend", (e) => { if (!swipe) return; const dx = e.changedTouches[0].clientX - swipe[0], dy = e.changedTouches[0].clientY - swipe[1]; swipe = null; if (Math.max(Math.abs(dx), Math.abs(dy)) > 46) go(step - Math.sign(Math.abs(dx) > Math.abs(dy) ? dx : dy)); }, { passive: true });
for (const s of shows) s.addEventListener("keydown", (e) => { if (flat() || dialog()) return; const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (e.key === "Escape") leave(); else if (by) { e.preventDefault(); go(step + by); } });

/* ── The words of a screen are only there while it is, so none of them passes over him on the way ── */
const eye = new IntersectionObserver((l) => l.forEach((e) => e.target.classList.toggle("is-here", e.intersectionRatio > 0.7)), { threshold: [0.7] });
$$(":scope > section", room).forEach((s) => eye.observe(s));

/* ── The floating cards: what a screen leaves out ── */
let card: HTMLElement | null = null;
const lean = (x: number, y: number) => { card?.style.setProperty("--lean-x", `${(-y * 3.2).toFixed(2)}deg`); card?.style.setProperty("--lean-y", `${(x * 4.2).toFixed(2)}deg`); };
/** Shows one leaf of a card. */
const unfold = (box: Element, n: number) => $$("[data-leaf]", box).forEach((t, i) => { t.setAttribute("aria-selected", String(i === n)); t.tabIndex = i === n ? 0 : -1; document.getElementById(t.getAttribute("aria-controls")!)!.toggleAttribute("data-folded", i !== n); if (i !== n) return; for (const e of [$("[data-card]", box)!, $("[data-pane]", box)]) if (e) e.scrollTop = 0; const row = t.parentElement!; row.scrollLeft = t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2; });
const lay = (id: string, n = 0) => { const box = document.getElementById(id) as HTMLDialogElement; card = $("[data-card]", box)!; lean(0, 0); box.showModal(); unfold(box, n); ($<HTMLElement>("[aria-selected=true]", box) ?? $("[data-card-shut]", box)!).focus({ preventScroll: true }); tick("open"); };
document.addEventListener("keydown", (e) => { const t = (e.target as Element).closest?.<HTMLElement>("[data-leaf]"); const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!t || !by) return; e.preventDefault(); e.stopPropagation(); const box = t.closest("dialog")!, all = $$("[data-leaf]", box).length, to = (Number(t.dataset.leaf) + by + all) % all; unfold(box, to); $(`[data-leaf="${to}"]`, box)!.focus(); }, true);
document.addEventListener("click", (e) => {
  const el = e.target as Element, ask = el.closest<HTMLElement>("[data-more]"), visit = el.closest<HTMLElement>("[data-visit]");
  const leaf = el.closest<HTMLElement>("[data-leaf]");
  if (ask) lay(ask.dataset.more!, Number(ask.dataset.at ?? 0));
  // A line of the profile leads to its project, and there straight to the abstract if that was asked for.
  else if (visit && !flat() && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.button) { e.preventDefault(); visit.closest("dialog")!.close(); enter(ids.indexOf(visit.dataset.visit!)); if (visit.dataset.at) setTimeout(() => { if (open === ids.indexOf(visit.dataset.visit!)) lay(`more-${ids[open]}`, 1); }, 900); }
  else if (leaf) { unfold(leaf.closest("dialog")!, Number(leaf.dataset.leaf)); tick("tab"); }
  else if (el.closest("[data-card-shut]") || (el as HTMLElement).matches("dialog.card")) el.closest("dialog")!.close();
});
// It leans towards the pointer a little, as a sheet of paper that hangs in the air would.
addEventListener("pointermove", (e) => { if (card && e.pointerType === "mouse" && card.closest("dialog")!.open && !reducedMotion()) lean((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); }, { passive: true });

/* ── The start ── */
/** Old names of parts of this page. */
const OLD: Record<string, string> = { bio: "about", story: "about", services: "about", process: "projects", roles: "people", teaching: "people", honors: "certificates", record: "certificates", vault: "certificates" };
const asked = location.hash.slice(1), leaves = $$("[data-leaf]", $("#profile")!), leafNamed = (name: string) => leaves.findIndex((t) => t.textContent!.toLowerCase() === name);
/** `#experience`, `#awards`, `#education` and the other leaves of the profile have an address of their own. Without 3D they stand on the page. */
const part = leafNamed(asked) > 0 ? "about" : OLD[asked] ?? asked;
function turnTo(name: string) { const n = leafNamed(name); if (n < 1) return; if (flat()) document.getElementById(`profile-leaf-${n}`)?.scrollIntoView({ behavior: "instant" }); else { scrollTo({ top: 0, behavior: "instant" }); if (!$<HTMLDialogElement>("#profile")!.open) lay("profile", n); } }
// From the menu, while this page is open already.
addEventListener("hashchange", () => { if (open < 0) turnTo(location.hash.slice(1)); });
document.addEventListener("click", (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>(".menu-ways a"); if (a && open < 0 && a.pathname === location.pathname && a.hash === location.hash) { e.preventDefault(); turnTo(a.hash.slice(1)); } });
if (start < 0 && part) requestAnimationFrame(() => { document.getElementById(part === "certificates" && !flat() ? "people" : part)?.scrollIntoView({ behavior: "instant" }); if (part === "certificates" && !flat()) $<HTMLButtonElement>("[data-papers]")!.click(); });
if (start < 0 && leafNamed(asked) > 0) requestAnimationFrame(() => turnTo(asked));
const calm = () => { root.classList.add("no-shelf"); $$("[data-step]").forEach((e) => (e.inert = false)); room.inert = start >= 0; };
if (reducedMotion()) calm();
else {
  if (start >= 0) { open = start; room.inert = true; go(0, true); scrollTo({ top: ring.offsetTop, behavior: "instant" }); }
  const small = Math.min(screen.width, screen.height) < 700;
  void Promise.all([import("./Orbit"), ready()]).then(([{ Orbit }]) => Orbit.mount($("[data-shelf]")!, ids, photos.map((p) => ({ src: small ? p.dataset.small! : p.dataset.photo!, w: Number(p.dataset.w), h: Number(p.dataset.h) })))).then((o) => {
    orbit = o; root.classList.remove("no-shelf"); measure(); addEventListener("resize", measure); void document.fonts.ready.then(measure);
    const name = (list: HTMLElement[]) => (i: number) => list.forEach((n, j) => n.classList.toggle("is-on", j === i));
    o.ring.onFront = (i) => { front = i; name(names)(i); mark(ring, i, names.length); pick.setAttribute("aria-label", `Open project: ${names[i].dataset.name}`); }; o.wall.wheel.onFront = (i) => { name(titles)(i); mark(wall, i, titles.length); groups.forEach((g) => g.setAttribute("aria-pressed", String(g.dataset.kind === photos[i].dataset.of))); $("[data-more-wall]")!.dataset.at = groups.find((g) => g.dataset.kind === photos[i].dataset.of)!.dataset.behind; };
    if (open >= 0) { o.start(open, pose(steps()[step]), room4(steps()[step])); if (asked === "abstract" && document.getElementById(`more-${ids[open]}-leaf-1`)) lay(`more-${ids[open]}`, 1); }
  }).catch((e: unknown) => { console.warn("The page shows pictures instead of the ring.", e); calm(); });
}

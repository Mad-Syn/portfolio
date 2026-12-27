import { initLightbox } from "../lightbox";
import { tick } from "../SoundEngine";
import { $, $$, reducedMotion } from "../util";
import type { Shelf } from "./Shelf";

initLightbox();
const index = $("[data-view=index]"), view = $("[data-view=case]")!, root = document.documentElement;
let shelf: Shelf | null = null, home = 0, title = document.title;

/** Old names of parts of this page. */
const OLD: Record<string, string> = { bio: "about", education: "about", story: "about", roles: "teaching", record: "awards", vault: "certificates", services: "about", process: "projects" };
if (index && OLD[location.hash.slice(1)]) { const el = document.getElementById(OLD[location.hash.slice(1)]); requestAnimationFrame(() => el?.scrollIntoView()); }

const pages = new Map<string, Promise<HTMLElement>>();
/** A case is a page of its own. Here only its article is fetched and laid in place, so the thing can travel from the shelf to its head. */
const fetchCase = (url: string) => { let p = pages.get(url); if (!p) { p = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.text(); }).then((t) => { const d = new DOMParser().parseFromString(t, "text/html"), a = d.querySelector<HTMLElement>("[data-case]")!; a.dataset.title = d.title; return a; }); pages.set(url, p); p.catch(() => pages.delete(url)); } return p; };

const settle = () => { shelf?.gather(); $$("[data-show]:not(.is-in)").forEach((e) => eye.observe(e)); };
async function open(url: string, push = true) {
  try {
    const article = document.importNode(await fetchCase(url), true);
    if (!index?.hidden) home = scrollY;
    view.replaceChildren(article); view.hidden = false; if (index) index.hidden = true;
    if (push) history.pushState({ case: url }, "", url);
    document.title = article.dataset.title ?? title; scrollTo({ top: 0, behavior: "instant" }); tick("tab"); settle(); article.focus({ preventScroll: true });
  } catch { location.href = url; }
}
function close() { if (!index) return void (location.href = $<HTMLAnchorElement>("[data-back]")!.href); view.hidden = true; view.replaceChildren(); index.hidden = false; document.title = title; scrollTo({ top: home, behavior: "instant" }); settle(); }

if (index) {
  document.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    if (a.matches("[data-open]")) { e.preventDefault(); void open(a.href); } else if (a.matches("[data-back]")) { e.preventDefault(); if (history.state?.case) history.back(); else close(); }
  });
  for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-open]"); if (a) void fetchCase(a.href).catch(() => {}); });
  addEventListener("popstate", () => { const url = history.state?.case as string | undefined; if (url) void open(url, false); else if (!view.hidden) close(); });
}
const eye = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); eye.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
$$("[data-show]").forEach((e) => eye.observe(e));

if (reducedMotion()) root.classList.add("no-shelf"); else void import("./Shelf").then(({ Shelf }) => Shelf.mount($("[data-shelf]")!)).then((s) => { shelf = s; }).catch((e: unknown) => { console.warn("The shelf shows pictures instead.", e); root.classList.add("no-shelf"); });

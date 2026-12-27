import { recommendCv } from "./cv";
import { refreshScroll } from "./ScrollDirector";
import { tick } from "./SoundEngine";
import { $, $$ } from "./util";

let apply: (id: string, instant?: boolean) => void = () => {}, current = "all", picks: string[] = [];
let rail: ((picks: string[], instant: boolean) => void) | null = null;
export const setLens = (id: string) => apply(id);
/** The rail mounts later than the pills; it picks up whatever lens is already chosen. */
export function connectRail(fn: typeof rail) { rail = fn; if (picks.length) fn!(picks, true); }

export function initLens() {
  const pills = $$<HTMLButtonElement>("[data-lens]"), list = $("[data-snap]")!, items = $$("[data-card]", list), note = $("[data-lens-note]")!;
  const rows = $("[data-index] tbody")!, lines = $$("[data-row]", rows);
  apply = (id, instant = false) => {
    const pill = pills.find((p) => p.dataset.lens === id);
    if (!pill || id === current) return;
    current = id;
    picks = pill.dataset.picks!.split(" ").filter(Boolean);
    pills.forEach((p) => p.setAttribute("aria-pressed", String(p === pill)));
    pill.scrollIntoView({ block: "nearest", inline: "center" });
    note.textContent = pill.dataset.note!;
    recommendCv(pill.dataset.cv!);
    const url = new URL(location.href);
    id === "all" ? url.searchParams.delete("lens") : url.searchParams.set("lens", id);
    history.replaceState(history.state, "", url);
    // Moves the real nodes, so reading and tab order follow what is on screen.
    const rank = (key: string) => { const i = picks.indexOf(key); return i < 0 ? picks.length : i; };
    const fit = (key: string) => (picks.length ? (picks.includes(key) ? "yes" : "no") : "");
    for (const [host, nodes, key] of [[list, items, "card"], [rows, lines, "row"]] as const) {
      host.append(...[...nodes].sort((a, b) => rank(a.dataset[key]!) - rank(b.dataset[key]!)));
      nodes.forEach((n) => (n.dataset.fit = fit(n.dataset[key]!)));
    }
    list.scrollTo({ left: 0 });
    rail?.(picks, instant);
    if (!instant) tick("tab");
  };
  pills.forEach((p) => p.addEventListener("click", () => apply(p.dataset.lens!)));
  const fromUrl = new URLSearchParams(location.search).get("lens");
  if (fromUrl) apply(fromUrl, true);

  const toggle = $<HTMLButtonElement>("[data-index-toggle]")!, fold = $("[data-index]")!, label = $("[data-index-label]")!;
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    label.textContent = open ? "All nine projects" : "Browse full 9-project index";
    fold.inert = !open;
    fold.classList.toggle("is-open", open);
  });
  fold.addEventListener("transitionend", (e) => { if (e.target === fold) refreshScroll(); });
}

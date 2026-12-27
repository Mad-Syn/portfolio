import { openArchive } from "./archive";
import { openCv } from "./cv";
import { closeSheets, onlyOverlay, openProject } from "./sheets";
import { playGenie } from "./genie-lab";
import { openLab } from "./lab";
import { setLens } from "./lens";
import { scrollToId, setSky, type Sky } from "./ScrollDirector";
import { toggleSound } from "./SoundEngine";
import { $, $$, copyText, finePointer, toggleMotion } from "./util";

const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every query word must match. Substrings beat scattered letters; labels beat keywords. 0 means no match. */
export function score(query: string, label: string, keys: string): number {
  let total = 0;
  for (const word of fold(query).split(/\s+/).filter(Boolean)) {
    const l = fold(label), k = fold(keys);
    const i = l.indexOf(word), j = k.indexOf(word);
    if (i === 0) total += 100;
    else if (i > 0) total += /\W/.test(l[i - 1]) ? 80 : 55;
    else if (j >= 0) total += j === 0 || /\W/.test(k[j - 1]) ? 40 : 22;
    else {
      let pos = -1, gaps = 0;
      for (const ch of word) {
        const nextPos = l.indexOf(ch, pos + 1);
        if (nextPos < 0) return 0;
        if (pos >= 0) gaps += nextPos - pos - 1;
        pos = nextPos;
      }
      if (word.length < 3 || gaps > word.length * 2) return 0;
      total += Math.max(1, 18 - gaps);
    }
  }
  return total;
}

export function initPalette() {
  const dialog = $<HTMLDialogElement>("#palette");
  const input = $<HTMLInputElement>("#palette-input");
  const list = $("#palette-list");
  const empty = $("[data-palette-empty]");
  if (!dialog || !input || !list || !empty) return;
  const options = $$("[role=option]", list);
  let shown = options, active = 0;

  const mark = (i: number) => {
    active = shown.length ? (i + shown.length) % shown.length : 0;
    options.forEach((o) => o.setAttribute("aria-selected", String(o === shown[active])));
    if (shown[active]) {
      input.setAttribute("aria-activedescendant", shown[active].id);
      shown[active].scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  };
  const search = () => {
    const q = input.value.trim();
    shown = q
      ? options.map((o) => ({ o, s: score(q, o.dataset.label!, o.dataset.keys ?? "") })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).map((r) => r.o)
      : options;
    options.forEach((o) => (o.hidden = !shown.includes(o)));
    list.append(...shown);
    empty.hidden = shown.length > 0;
    mark(0);
  };
  const open = () => {
    if (dialog.open) return dialog.close();
    input.value = "";
    search();
    onlyOverlay();
    dialog.showModal();
    // On touch the palette doubles as the menu, so the keyboard waits for a tap on the field.
    (finePointer() ? input : list).focus();
  };
  const run = (o?: HTMLElement) => {
    if (!o) return;
    const { action, value = "" } = o.dataset;
    dialog.close();
    if (action === "project") openProject(value);
    else if (action === "cv") openCv();
    else if (action === "archive") openArchive(value);
    else if (action === "copy") void copyText(value);
    else if (action === "link" && /^(https?:|mailto:)/.test(value)) value.startsWith("http") ? window.open(value, "_blank", "noopener,noreferrer") : (location.href = value);
    else if (action === "motion") toggleMotion();
    else if (action === "sound") toggleSound();
    else {
      closeSheets();
      if (action === "sky") setSky(value as Sky);
      // Closing a dialog hands focus back first; jump after that.
      setTimeout(() => {
        if (action === "lens") setLens(value);
        if (action === "lab") openLab(value);
        scrollToId(action === "lab" ? "lab" : action === "lens" ? "work" : action === "sky" ? "top" : value);
        if (value === "genie") setTimeout(playGenie, 1700);
      }, 40);
    }
  };

  addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); open(); }
  });
  $$("[data-palette-open]").forEach((b) => b.addEventListener("click", open));
  $("[data-palette-close]", dialog)?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  input.addEventListener("input", search);
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); mark(active + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); mark(active - 1); }
    else if (e.key === "Enter") { e.preventDefault(); run(shown[active]); }
  });
  list.addEventListener("pointermove", (e) => {
    const i = shown.indexOf((e.target as Element).closest<HTMLElement>("[role=option]")!);
    if (i >= 0 && i !== active) mark(i);
  });
  list.addEventListener("click", (e) => run((e.target as Element).closest<HTMLElement>("[role=option]") ?? undefined));
}

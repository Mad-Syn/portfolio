import { closeSheets } from "./sheets";
import { $, $$ } from "./util";

export function openCv() {
  const box = $<HTMLDialogElement>("#cv-modal");
  if (!box || box.open) return;
  closeSheets();
  box.showModal();
  $<HTMLInputElement>("input:checked", box)?.focus();
}

let recommend = (_track: string) => {};
/** Preselects a track and moves the "Recommended" mark to it. */
export const recommendCv = (track: string) => recommend(track);

export function initCv() {
  const box = $<HTMLDialogElement>("#cv-modal");
  if (!box) return;
  const get = $<HTMLAnchorElement>("[data-cv-download]", box)!, view = $<HTMLAnchorElement>("[data-cv-view]", box)!;
  const sync = () => {
    const on = $<HTMLInputElement>("input:checked", box)!;
    get.href = view.href = on.dataset.href!;
    get.download = on.dataset.file!;
    $$("[data-cv-page]", box).forEach((p) => p.toggleAttribute("data-on", p.dataset.cvPage === on.value));
  };
  recommend = (track) => {
    const input = $<HTMLInputElement>(`input[value="${track}"]`, box);
    if (!input) return;
    input.checked = true;
    $$("[data-cv-fit]", box).forEach((b) => (b.hidden = b.dataset.cvFit !== track));
    // Opening the link in a new tab skips the picker, so it has to carry the right file by itself.
    $$<HTMLAnchorElement>("a[data-cv-open]").forEach((a) => (a.href = input.dataset.href!));
    sync();
  };
  box.addEventListener("change", sync);
  sync(); // the browser may restore an earlier choice
  $("[data-cv-close]", box)!.addEventListener("click", () => box.close());
  box.addEventListener("click", (e) => { if (e.target === box) box.close(); });
  $$("[data-cv-open]").forEach((a) => {
    a.setAttribute("aria-haspopup", "dialog");
    a.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      openCv();
    });
  });
}

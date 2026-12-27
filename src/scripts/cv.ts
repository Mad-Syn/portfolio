import { $, $$, onlyOverlay } from "./util";

export function openCv() {
  const box = $<HTMLDialogElement>("#cv-modal");
  if (!box || box.open) return;
  onlyOverlay();
  box.showModal();
  $<HTMLInputElement>("input:checked", box)?.focus();
}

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

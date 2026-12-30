import { $, $$ } from "./util";

export function initLightbox() {
  const box = $<HTMLDialogElement>("#lightbox");
  if (!box) return;
  const view = $("[data-lb-view]", box)!, caption = $("[data-lb-caption]", box)!, title = $("[data-lb-title]", box)!, foot = $(".lb-foot", box)!, count = $("[data-lb-count]", box)!;
  const prev = $<HTMLButtonElement>("[data-lb-prev]", box)!, next = $<HTMLButtonElement>("[data-lb-next]", box)!;
  const full = $<HTMLButtonElement>("[data-lb-full]", box)!;
  let items: HTMLElement[] = [], at = 0;

  /** Fitted to the window, or at the size of the file so small print can be read. */
  const setFull = (on: boolean, fx = 0.5, fy = 0.5) => {
    view.classList.toggle("is-full", on);
    full.setAttribute("aria-pressed", String(on));
    if (on) view.scrollTo((view.scrollWidth - view.clientWidth) * fx, (view.scrollHeight - view.clientHeight) * fy);
  };

  const render = () => {
    const el = items[at], d = el.dataset;
    let node: Element;
    if (d.src) {
      const img = new Image(Number(d.w), Number(d.h));
      img.src = d.src;
      img.alt = d.alt ?? "";
      node = img;
      if (d.paper !== undefined) {
        node = document.createElement("div");
        node.className = "paper";
        node.append(img);
      }
    } else {
      node = $("svg", el)!.cloneNode(true) as Element;
    }
    view.replaceChildren(node);
    setFull(false);
    full.hidden = !d.src;
    title.textContent = d.title ?? ""; caption.textContent = d.caption ?? "";
    foot.style.setProperty("--at", String(at)); foot.style.setProperty("--of", String(items.length));
    count.textContent = `${at + 1} / ${items.length}`;
  };
  const go = (step: number) => { at = (at + step + items.length) % items.length; render(); };

  document.addEventListener("click", (e) => {
    const hit = (e.target as Element).closest<HTMLElement>("[data-zoom]");
    if (!hit) return;
    // Browse what belongs together: one group of figures, or the certificates the filter left visible.
    items = $$("[data-zoom]", hit.closest("[data-zoom-all], [data-zoom-group]") ?? document).filter((el) => el === hit || !el.closest("[hidden]"));
    at = items.indexOf(hit);
    prev.hidden = next.hidden = items.length < 2;
    render();
    box.showModal();
  });
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  $("[data-lb-close]", box)!.addEventListener("click", () => box.close());
  full.addEventListener("click", () => setFull(!view.classList.contains("is-full")));
  view.addEventListener("click", (e) => {
    const img = (e.target as Element).closest("img");
    if (!img) { if (e.target === view) box.close(); return; }
    const r = img.getBoundingClientRect();
    setFull(!view.classList.contains("is-full"), (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  });
  box.addEventListener("keydown", (e) => {
    if (items.length < 2 || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    go(e.key === "ArrowRight" ? 1 : -1);
  });
}

/** From the menu to a place: the scene that was picked lies over the page while it gets ready, then it gives way. js/intro.js puts it there before the first paint of a new page. */
const root = document.documentElement;
const KEY = "via";

export function cover(id: string, picture: string) { root.style.setProperty("--via", `url(${picture})`); root.dataset.via = id; }
/** For the page that comes next. Without storage it simply begins. */
export function send(id: string, picture: string) { try { sessionStorage.setItem(KEY, JSON.stringify({ id, picture, at: Date.now() })); } catch { /* full or forbidden */ } }
export function uncover() { delete root.dataset.via; root.removeAttribute("data-via-off"); root.style.removeProperty("--via"); }

/** Lifts the cover as soon as there is something under it: at the desk only once he sits there. */
export function lift() {
  const id = root.dataset.via; if (!id) return;
  const from = performance.now(), ready = () => id !== "contact" || (!!window.__film?.ready && Number(window.__film.S) > 7.5);
  const look = () => { const t = performance.now() - from; if (t > 260 && (ready() || t > 3600)) { root.setAttribute("data-via-off", ""); setTimeout(uncover, 760); } else requestAnimationFrame(look); };
  requestAnimationFrame(look);
}

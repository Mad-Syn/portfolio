import { initCv } from "./cv";
import { closeMenu, initMenu } from "./menu";
import { initPalette } from "./palette";
import { initPress } from "./press";
import { initSound, play } from "./SoundEngine";
import { $$, copyText } from "./util";

/** What every page has: the menu, sound, keys that give way, the CV picker, the command palette and the Copy links. */
initSound(); initPress(); initMenu(); initCv(); initPalette();
$$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
  if (!(await copyText(b.dataset.copy!))) return;
  play("copy"); b.textContent = "Copied";
  setTimeout(() => (b.textContent = "Copy"), 1800);
}));
// Any open dialog closes the menu, so two overlays never stack.
new MutationObserver(() => { if (document.querySelector("dialog[open]")) closeMenu(); dispatchEvent(new CustomEvent("overlay")); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });

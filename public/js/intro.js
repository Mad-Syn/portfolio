// Before first paint: arm the reveals, and run the once-per-session preloader without waiting for the main module bundle.
// Served as an external same-origin script so CSP can forbid inline script execution without hashes or 'unsafe-inline'.
(function () {
  var d = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  d.classList.replace("no-js", "js");
  // Phones and reduced motion keep the flat layout: no sticky stages, a snap carousel instead of the rail.
  d.classList.toggle("is-flat", calm || !matchMedia("(min-width: 48rem)").matches);
  // If the main bundle never arrives, show everything instead of leaving sections hidden.
  setTimeout(function () { if (!window.__engine) { d.classList.remove("js"); d.classList.add("no-js", "is-flat"); } }, 5000);
  var seen = "1";
  try { seen = sessionStorage.getItem("ryoku3d_intro"); sessionStorage.setItem("ryoku3d_intro", "1"); } catch (e) {}
  if (seen || calm || location.hash) return;
  d.classList.add("intro");
  var t0 = performance.now(), ready = false, shown = 0, over = false;
  window.__introReady = function () { ready = true; };
  function finish() {
    if (over) return;
    over = true;
    d.classList.add("intro-lift");
    dispatchEvent(new Event("intro:lift"));
    removeEventListener("pointerdown", finish); removeEventListener("keydown", key);
    setTimeout(function () { d.classList.remove("intro", "intro-lift"); }, 1000);
  }
  function key(e) { if (e.key === "Escape") finish(); }
  addEventListener("pointerdown", finish); addEventListener("keydown", key);
  // Counts towards 92 while the figure loads, then runs out. 1.45 s is the hard stop, whatever happens.
  function step(now) {
    var t = now - t0, goal = ready || t > 1200 ? 100 : Math.min(92, t / 11);
    shown = Math.min(goal, shown + Math.max(0.6, (goal - shown) * 0.16));
    var el = document.querySelector("[data-intro-count]"), bar = document.querySelector("[data-intro-bar]"), fog = document.querySelector("[data-intro-fog]");
    if (el) el.textContent = String(Math.round(shown)).padStart(3, "0");
    if (bar) bar.style.transform = "scaleX(" + shown / 100 + ")";
    if (fog) fog.style.opacity = String(1 - 0.92 * shown / 100);
    if (shown >= 99.9) return void setTimeout(finish, 120);
    if (!over) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
  setTimeout(finish, 1450);
})();

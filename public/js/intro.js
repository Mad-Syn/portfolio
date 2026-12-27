// Before first paint: pick the sky, arm the reveals, and run the once-per-session greeting without waiting for the main module bundle.
// Served as an external same-origin script so CSP can forbid inline script execution without hashes or 'unsafe-inline'.
(function () {
  var d = document.documentElement, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // The sky over the visitor's own roof: day from 6, sunset from 17, night from 19 o'clock. ?sky=day|sunset|night overrides it.
  var hour = new Date().getHours(), asked = null;
  try { asked = new URLSearchParams(location.search).get("sky"); } catch (e) {}
  d.dataset.sky = asked === "day" || asked === "sunset" || asked === "night" ? asked : hour >= 6 && hour < 17 ? "day" : hour >= 17 && hour < 19 ? "sunset" : "night";
  d.classList.replace("no-js", "js");
  // Phones and reduced motion keep the flat layout: no sticky stages, a snap carousel instead of the rail.
  d.classList.toggle("is-flat", calm || !matchMedia("(min-width: 48rem)").matches);
  // If the main bundle never arrives, show everything instead of leaving sections hidden.
  setTimeout(function () { if (!window.__engine) { d.classList.remove("js"); d.classList.add("no-js", "is-flat"); } }, 5000);
  var seen = "1";
  try { seen = sessionStorage.getItem("portfolio3d_intro"); sessionStorage.setItem("portfolio3d_intro", "1"); } catch (e) {}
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
    setTimeout(function () { d.classList.remove("intro", "intro-lift"); }, 700);
  }
  function key(e) { if (e.key === "Escape") finish(); }
  addEventListener("pointerdown", finish); addEventListener("keydown", key);
  // Counts towards 94 while the figure loads, then runs out. The mist is told to lift after 1 s at the latest, so that even a busy main
  // thread cannot hold it beyond 1.2 s.
  function step(now) {
    var t = now - t0, goal = ready || t > 800 ? 100 : Math.min(94, t / 8);
    shown = Math.min(goal, shown + Math.max(1, (goal - shown) * 0.2));
    var el = document.querySelector("[data-intro-count]"), bar = document.querySelector("[data-intro-bar]");
    if (el) el.textContent = String(Math.round(shown)).padStart(2, "0");
    if (bar) bar.style.transform = "scaleX(" + shown / 100 + ")";
    if (shown >= 99.9) return void setTimeout(finish, 60);
    if (!over) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
  setTimeout(finish, 1000);
})();

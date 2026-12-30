// Runs before the first paint: picks the sky, chooses between the film and its pictures, and sends old addresses to their new pages.
// An external same-origin script, so the Content-Security-Policy can forbid every inline one.
(function () {
  var d = document.documentElement, src = document.currentScript.src, base = src.slice(0, src.lastIndexOf("js/intro.js"));
  var film = d.dataset.page === "film", asked = null, lens = null, h = location.hash.slice(1);
  try { var q = new URLSearchParams(location.search); asked = q.get("sky"); lens = q.get("lens"); } catch (e) {}
  // The archive became part of Work. work/page.ts knows the old names of its parts.
  if (d.dataset.page === "archive") { location.replace(base + "work/" + (h ? "#" + h : "#about")); return; }
  if (film) {
    // Until V11 projects, the archive and the filters lived on the home page.
    var id = (h.match(/^case-([a-z0-9-]+)$/) || [])[1], to = null;
    if (id) to = "work/" + (/^r\w+ku-noir$/.test(id) ? "wayland-desktop" : id) + "/";
    else if (h === "honors") to = "work/#certificates";
    else if (h === "archive" || h === "about") to = "work/#about";
    else if (h === "lab") to = "lab/";
    else if (lens) to = "work/";
    if (to) { location.replace(base + to); return; }
  }
  // Somebody who comes from the menu brings its scene along: it lies over the page until arrive.ts lifts it.
  try {
    var via = JSON.parse(sessionStorage.getItem("via") || "null"); sessionStorage.removeItem("via");
    if (via && Date.now() - via.at < 8000 && /^data:image\/jpeg;base64,[\w+/=]+$/.test(via.picture)) {
      d.style.setProperty("--via", "url(" + via.picture + ")"); d.dataset.via = via.id;
      setTimeout(function () { delete d.dataset.via; d.style.removeProperty("--via"); }, 6000);
    }
  } catch (e) {}
  // The sky over the visitor's own roof: day from 6, sunset from 17, night from 19 o'clock. ?sky=day|sunset|night overrides it.
  var hour = new Date().getHours();
  d.dataset.sky = asked === "day" || asked === "sunset" || asked === "night" ? asked : hour >= 6 && hour < 17 ? "day" : hour >= 17 && hour < 19 ? "sunset" : "night";
  d.classList.replace("no-js", "js");
  // The things on the Work page are drawn live. If they never arrive, their pictures are shown.
  setTimeout(function () { if (!window.__work) d.classList.add("no-shelf"); }, 6000);
  if (!film || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  d.classList.add("is-film");
  d.dataset.scene = "1"; d.dataset.tone = d.dataset.sky === "night" ? "dark" : "light";
  // If the main bundle never arrives, the pictures and all words are shown instead.
  setTimeout(function () { if (!window.__engine) { d.classList.remove("is-film"); delete d.dataset.tone; } }, 6000);
})();

// Runs before the first paint: picks the sky, chooses between the film and its pictures, and sends old addresses to their new pages.
// An external same-origin script, so the Content-Security-Policy can forbid every inline one.
(function () {
  var d = document.documentElement, src = document.currentScript.src, base = src.slice(0, src.lastIndexOf("js/intro.js"));
  var film = d.dataset.page === "film", one = d.dataset.journey !== undefined, asked = null, lens = null, h = location.hash.slice(1);
  try { var q = new URLSearchParams(location.search); asked = q.get("sky"); lens = q.get("lens"); } catch (e) {}
  // The archive became part of Work. work/page.ts knows the old names of its parts.
  if (d.dataset.page === "archive") { location.replace(base + "work/" + (h ? "#" + h : "#about")); return; }
  if (film) {
    // Until V11 projects, the archive and the filters lived on the home page.
    var id = (h.match(/^case-([a-z0-9-]+)$/) || [])[1], to = null;
    if (id) to = "work/" + (/^r\w+ku-noir$/.test(id) ? "wayland-desktop" : id) + "/";
    else if (h === "honors") to = "work/#certificates";
    else if (h === "archive" || h === "about") to = "work/#about";
    else if (h === "lab" || h === "quantum" || h === "genie") to = "lab/";
    else if (lens) to = "work/";
    if (to) { location.replace(base + to); return; }
  }
  // The one-page film needs no sky, and nobody comes to it by way of a menu.
  if (one) {
    d.classList.replace("no-js", "js"); d.dataset.sky = "day";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    d.classList.add("is-film"); setTimeout(function () { if (!window.__engine) d.classList.remove("is-film"); }, 6000); return;
  }
  // Somebody comes from the menu. A picture comes along, of him in the air or of the desk: it lies over the stage until arrive.ts lifts it.
  try {
    var via = JSON.parse(sessionStorage.getItem("via") || "null"); sessionStorage.removeItem("via");
    if (via && Date.now() - via.time < 8000 && /^(film|work|lab|contact)$/.test(via.id)) {
      d.dataset.via = via.id;
      if (via.picture && /^data:image\/(jpeg|webp);base64,[\w+/=]+$/.test(via.picture)) {
        window.__via = via; var n = via.at.map(Number), s = d.style;
        s.setProperty("--via", "url(" + via.picture + ")"); s.setProperty("--via-w", Number(via.size[0]) + "px"); s.setProperty("--via-h", Number(via.size[1]) + "px");
        s.setProperty("--via-at", "translate(" + n[0] + "px, " + n[1] + "px) scale(" + n[2] + ")"); d.dataset[via.ref ? "viaAir" : "viaOver"] = "";
      }
      setTimeout(function () { ["data-via", "data-via-over", "data-via-air", "data-via-glide", "data-via-off"].forEach(function (k) { d.removeAttribute(k); }); d.style.removeProperty("--via"); }, 7000);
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
  var desk = d.dataset.via === "contact";
  d.dataset.scene = desk ? "8" : "1"; d.dataset.tone = d.dataset.sky === "night" && !desk ? "dark" : "light";
  // If the main bundle never arrives, the pictures and all words are shown instead.
  setTimeout(function () { if (!window.__engine) { d.classList.remove("is-film"); delete d.dataset.tone; } }, 6000);
})();

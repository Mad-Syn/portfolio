import { asset } from "../../lib/links";
import type { Card } from "../../lib/work";
import { $ } from "../util";
import latin from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2?url";
import greek from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-greek-wght-normal.woff2?url";
import signs from "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-extra-wght-normal.woff2?url";
import { pause } from "./kit";
import { canvasTexture, loadImage } from "./screens";

/** Every poster has the corners of the cards on the page. The plate it hangs on is cut to the same radius. */
export const COVER = { w: 1280, h: 800, r: 30 };
/** Photographs, with how far to zoom in and the point (0..1) that should sit in the middle of the poster. */
const PHOTO: Record<string, [src: string, zoom: number, x: number, y: number]> = { "mos2-thesis": ["media/mos2/cover-quantum.webp", 1.8, 0.79, 0.60], "ryoku-noir": ["media/ryoku/workspace-2.webp", 1, 0.5, 0.46] };

/** Product screens. They are bright, so they sit in an obsidian browser frame between the two bars, a stop darker than the app itself,
 *  and keep their top edge, where the figures are. */
const SCREEN: Record<string, string> = { urbanpulse: "media/urbanpulse/overview.webp" };

/** An SVG drawn through <img> sees neither the page's styles nor its fonts, so both travel inside it: the letters always, Greek and the
 *  mathematical signs only with the diagrams that write some. */
const FACES = [{ url: latin, range: "U+0-2FF,U+2000-22FF", used: /./ }, { url: greek, range: "U+370-3FF", used: /[\u0370-\u03ff]/ }, { url: signs, range: "U+2070-22FF", used: /[\u2070-\u209f\u2200-\u2211\u2213-\u22ff]/ }];
const faces = new Map<string, Promise<string>>();
const face = ({ url, range }: (typeof FACES)[number]) => faces.get(url) ?? faces.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => {
  let s = ""; for (const v of new Uint8Array(b)) s += String.fromCharCode(v);
  return `@font-face{font-family:"JetBrains Mono Variable";font-weight:100 800;unicode-range:${range};src:url(data:font/woff2;base64,${btoa(s)}) format("woff2")}`;
}).catch(() => "")).get(url)!;
const embedFonts = async (text: string) => (await Promise.all(FACES.filter((f) => f.used.test(text)).map(face))).join("");
const INLINE = ["fill", "stroke", "stroke-width", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity", "fill-opacity", "stroke-opacity", "font-family", "font-size", "font-weight", "letter-spacing", "text-anchor", "dominant-baseline", "stop-color", "stop-opacity", "transform", "display", "visibility"];

async function diagram(id: string): Promise<HTMLImageElement | null> {
  const src = $<SVGSVGElement>(`[data-visual="${id}"] svg`);
  if (!src) return null;
  const copy = src.cloneNode(true) as SVGSVGElement, a = [src, ...src.querySelectorAll("*")], b = [copy, ...copy.querySelectorAll("*")] as SVGElement[];
  for (let i = 0; i < a.length; i++) {
    if (i % 50 === 49) await pause();
    const css = getComputedStyle(a[i]);
    for (const k of INLINE) { const v = css.getPropertyValue(k); if (v && !(k === "transform" && v === "none") && !(k === "display" && v === "inline")) b[i].style.setProperty(k, v); }
    b[i].style.animation = "none";
  }
  const box = src.viewBox.baseVal;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(box.width * 2)); copy.setAttribute("height", String(box.height * 2));
  copy.style.display = "block";
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = await embedFonts(src.textContent ?? "");
  copy.prepend(style);
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`);
}

/** Subscript two and exponents need no glyph: draw plain runs, step the size for the raised or lowered ones. */
function line(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, font: string) {
  for (const run of text.split(/(₂|⁻³)/)) {
    if (!run) continue;
    const sub = run === "₂", sup = run === "⁻³";
    c.font = font.replace("%", String(sub || sup ? size * 0.6 : size));
    const t = sub ? "2" : sup ? "−3" : run;
    c.fillText(t, x, y + (sub ? size * 0.14 : sup ? -size * 0.36 : 0));
    x += c.measureText(t).width;
  }
  return x;
}

/** One poster per project: the art carries it, with the domain on top and the title below. The figures live in the HUD. */
export async function cover(card: Card) {
  const { w: W, h: H, r: Q } = COVER, { ctx: c, texture } = canvasTexture(W, H), M = 44;
  const paper = !!card.paper, ink = paper ? "#161614" : "#eef3f0", soft = paper ? "#52504a" : "#b4c0ba", gold = paper ? "#765718" : "#d4b475", bg = paper ? "#eae8e2" : "#0a100e";
  const photo = PHOTO[card.id], screen = SCREEN[card.id], head = 92, foot = 142;
  c.beginPath(); c.roundRect(0, 0, W, H, Q); c.clip();
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const art = photo || screen ? await loadImage(asset(photo?.[0] ?? screen)) : await diagram(card.id);
  if (art && screen) {
    const bar = 40, rim = 10, x = M + rim, y = head + 20 + bar, w = W - 2 * x, h = H - foot - 20 - rim - y, k = art.naturalWidth / w;
    c.save(); c.beginPath(); c.roundRect(M, head + 20, W - 2 * M, bar + h + rim, 18); c.clip();
    c.fillStyle = "#151b1e"; c.fillRect(M, head + 20, W - 2 * M, bar + h + rim);
    for (let i = 0; i < 3; i++) { c.fillStyle = i ? "#3a4449" : "#b8934f"; c.beginPath(); c.arc(M + 26 + i * 22, head + 20 + bar / 2, 5.5, 0, 7); c.fill(); }
    c.fillStyle = "#222a2e"; c.beginPath(); c.roundRect(W / 2 - 190, head + 20 + 10, 380, bar - 20, 10); c.fill();
    c.filter = "brightness(0.84) contrast(1.06)"; // where a browser has no canvas filters, the shade below does most of it
    c.drawImage(art, 0, 0, art.naturalWidth, h * k, x, y, w, h);
    c.filter = "none";
    const v = c.createRadialGradient(W / 2, y + h * 0.46, h * 0.36, W / 2, y + h * 0.5, w * 0.60);
    v.addColorStop(0, "rgba(9,14,13,.05)"); v.addColorStop(0.6, "rgba(9,14,13,.18)"); v.addColorStop(1, "rgba(9,14,13,.58)");
    c.fillStyle = v; c.fillRect(x, y, w, h);
    c.restore();
    c.strokeStyle = "rgba(212,180,117,.34)"; c.lineWidth = 2; c.beginPath(); c.roundRect(M, head + 20, W - 2 * M, bar + h + rim, 18); c.stroke();
  } else if (art) {
    // Photographs run to every edge; diagrams get the whole field between the two bars.
    const iw = art.naturalWidth || W, ih = art.naturalHeight || H, box = photo ? { y: 0, w: W, h: H } : { y: head + 6, w: W - 56, h: H - head - foot - 12 };
    const [, zoom, fx, fy] = photo ?? ["", 1, 0.5, 0.5], k = photo ? Math.max(box.w / iw, box.h / ih) * zoom : Math.min(box.w / iw, box.h / ih);
    const at = (room: number, size: number, f: number) => (photo ? Math.min(0, Math.max(room - size, room / 2 - size * f)) : (room - size) / 2);
    c.drawImage(art, photo ? at(W, iw * k, fx) : (W - iw * k) / 2, box.y + at(box.h, ih * k, fy), iw * k, ih * k);
  }
  if (photo) for (const [y0, y1, h] of [[0, 190, 190], [H, H - 300, 300]]) {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, "rgba(6,10,9,.95)"); g.addColorStop(0.5, "rgba(6,10,9,.78)"); g.addColorStop(1, "rgba(6,10,9,0)");
    c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), W, h);
  }
  c.textBaseline = "alphabetic";
  c.fillStyle = gold; const end = line(c, `${card.index} / 09`, M, 62, 31, '400 %px "JetBrains Mono Variable"');
  c.fillStyle = photo ? ink : soft; c.font = '500 33px "Plus Jakarta Sans Variable"'; c.fillText(`·  ${card.tag}`, end + 18, 62);
  const SANS = '600 %px "Plus Jakarta Sans Variable"';
  let size = 60;
  for (c.font = SANS.replace("%", String(size)); c.measureText(card.title).width > W - 2 * M && size > 30;) c.font = SANS.replace("%", String(--size));
  if (!photo) { c.fillStyle = paper ? "rgba(22,22,20,.18)" : "rgba(238,243,240,.18)"; c.fillRect(M, head, W - 2 * M, 2); c.fillRect(M, H - foot, W - 2 * M, 2); }
  c.fillStyle = ink; line(c, card.title, M, H - 71 + size * 0.34, size, SANS);
  c.strokeStyle = paper ? "rgba(22,22,20,.24)" : "rgba(212,180,117,.42)"; c.lineWidth = 3; c.beginPath(); c.roundRect(1.5, 1.5, W - 3, H - 3, Q - 1.5); c.stroke();
  texture.needsUpdate = true;
  return texture;
}

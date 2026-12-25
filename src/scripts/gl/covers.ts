import { asset } from "../../lib/links";
import type { Card } from "../../lib/work";
import { $ } from "../util";
import monoUrl from "@fontsource/space-mono/files/space-mono-latin-400-normal.woff2?url";
import { pause } from "./kit";
import { canvasTexture, loadImage } from "./screens";

export const COVER = { w: 1280, h: 800 };
/** Photographs, with how far to zoom in and the point (0..1) that should sit in the middle of the poster. */
const PHOTO: Record<string, [src: string, zoom: number, x: number, y: number]> = { "mos2-thesis": ["media/mos2/cover-quantum.webp", 1.8, 0.79, 0.60], "ryoku-noir": ["media/ryoku/workspace-2.webp", 1, 0.5, 0.46] };

/** Product screens. They are bright, so they sit in a dark frame between the two bars and keep their top edge, where the figures are. */
const SCREEN: Record<string, string> = { urbanpulse: "media/urbanpulse/overview.webp" };

/** An SVG drawn through <img> sees neither the page's styles nor its fonts, so both travel inside it. */
let fontCss: Promise<string> | undefined;
const embedFont = () => (fontCss ??= fetch(monoUrl).then((r) => r.arrayBuffer()).then((b) => {
  let s = ""; for (const v of new Uint8Array(b)) s += String.fromCharCode(v);
  return `@font-face{font-family:"Space Mono";src:url(data:font/woff2;base64,${btoa(s)}) format("woff2")}`;
}).catch(() => ""));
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
  style.textContent = await embedFont();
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
  const { w: W, h: H } = COVER, { ctx: c, texture } = canvasTexture(W, H), M = 44;
  const paper = !!card.paper, ink = paper ? "#171717" : "#eef3f0", soft = paper ? "#5a5853" : "#b4c0ba", gold = paper ? "#80611f" : "#d4b475", bg = paper ? "#f5f2eb" : "#0a100e";
  const photo = PHOTO[card.id], screen = SCREEN[card.id], head = 92, foot = 142;
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const art = photo || screen ? await loadImage(asset(photo?.[0] ?? screen)) : await diagram(card.id);
  if (art && screen) {
    const x = M, y = head + 18, w = W - 2 * M, h = H - head - foot - 36, k = art.naturalWidth / w;
    c.drawImage(art, 0, 0, art.naturalWidth, h * k, x, y, w, h);
    // Paper white next to the night posters would glare on the rail. A breath of green-black takes it down.
    c.fillStyle = "rgba(10,16,14,.10)"; c.fillRect(x, y, w, h);
    c.strokeStyle = "rgba(212,180,117,.55)"; c.lineWidth = 2; c.strokeRect(x, y, w, h);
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
  c.fillStyle = gold; const end = line(c, `${card.index} / 09`, M, 62, 32, '%px "Space Mono"');
  c.fillStyle = photo ? ink : soft; c.font = '32px "Space Mono"'; c.fillText(`· ${card.tag.toUpperCase()}`, end + 16, 62);
  const SANS = '500 %px "Space Grotesk Variable"';
  let size = 62;
  for (c.font = SANS.replace("%", String(size)); c.measureText(card.title).width > W - 2 * M && size > 30;) c.font = SANS.replace("%", String(--size));
  if (!photo) { c.fillStyle = paper ? "rgba(23,23,23,.16)" : "rgba(238,243,240,.18)"; c.fillRect(M, head, W - 2 * M, 2); c.fillRect(M, H - foot, W - 2 * M, 2); }
  c.fillStyle = ink; line(c, card.title, M, H - 71 + size * 0.34, size, SANS);
  c.strokeStyle = paper ? "rgba(23,23,23,.22)" : "rgba(212,180,117,.42)"; c.lineWidth = 3; c.strokeRect(1.5, 1.5, W - 3, H - 3);
  texture.needsUpdate = true;
  return texture;
}

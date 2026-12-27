import { CanvasTexture, LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace } from "three";
import { G0 } from "../quantum-model";
import type { Engine } from "../wasm";

const MONO = '"JetBrains Mono Variable", monospace', SANS = '"Plus Jakarta Sans Variable", sans-serif';
const GOLD = "#d4b475", BONE = "#eef3f0", MUTED = "#8fa09a", GREEN = "#45b48d";

export function canvasTexture(w: number, h: number, flipY = true) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = flipY;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 8;
  return { canvas, ctx: canvas.getContext("2d")!, texture };
}

const image = (src: string) => new Promise<HTMLImageElement | null>((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });
export const loadImage = image;

/** Draws T(E) of the thesis device in the given box. Returns a function that puts the cursor at an energy and reads T there. */
function curve(engine: Engine, c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, line: number) {
  const span = 0.6, N = 240, T = engine.sweep("12", 12, -span, span, N + 1).slice(), X = (v: number) => x + ((v / span + 1) / 2) * w, Y = (t: number) => y + h - (t / 3.2) * h;
  c.strokeStyle = "rgba(238,243,240,.14)"; c.lineWidth = 1;
  for (let i = 0; i <= 3; i++) { c.beginPath(); c.moveTo(x, Y(i)); c.lineTo(x + w, Y(i)); c.stroke(); }
  const trace = () => { c.beginPath(); for (let i = 0; i <= N; i++) { const v = (i / N) * 2 * span - span; i ? c.lineTo(X(v), Y(T[i])) : c.moveTo(X(v), Y(T[i])); } };
  trace(); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath();
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(212,180,117,.34)"); g.addColorStop(1, "rgba(212,180,117,.02)");
  c.fillStyle = g; c.fill();
  trace(); c.strokeStyle = GOLD; c.lineWidth = line; c.lineJoin = "round"; c.stroke();
  return (o: CanvasRenderingContext2D, e: number) => {
    const { t } = engine.solve("12", 12, e);
    o.strokeStyle = "rgba(238,243,240,.5)"; o.lineWidth = 1; o.beginPath(); o.moveTo(X(e), y); o.lineTo(X(e), y + h); o.stroke();
    o.fillStyle = BONE; o.beginPath(); o.arc(X(e), Y(t), line * 2.3, 0, 7); o.fill();
    return t;
  };
}

/** The small screen on the figure's lap. */
export function lapScreen(engine: Engine) {
  const { ctx: c, texture } = canvasTexture(640, 400, false);
  c.fillStyle = "#0a100e"; c.fillRect(0, 0, 640, 400);
  c.fillStyle = "#121b18"; c.fillRect(0, 0, 640, 34);
  c.font = `700 17px ${MONO}`; c.fillStyle = GOLD; c.fillText("mos2_transport.py", 18, 23);
  c.font = `17px ${MONO}`;
  ["import kwant", "syst = build(nw=12, nl=12)", "for e in energies:", "  S = kwant.smatrix(syst, e)", "  T.append(S.transmission(1, 0))"].forEach((l, i) => { c.fillStyle = i ? BONE : GREEN; c.fillText(l, 18, 70 + i * 27); });
  curve(engine, c, 20, 222, 600, 158, 3.5)(c, 0);
  texture.needsUpdate = true;
  return texture;
}

/** Where the live window sits on the 1600 by 1000 desktop. */
export const LIVE = { x: 880, y: 470, w: 640, h: 440 };

/** His own desktop on the portal laptop. The desktop uploads once; the small window running the thesis model refreshes on its own. */
export async function portalScreen(engine: Engine, src: string) {
  const W = 1600, H = 1000, desk = canvasTexture(W, H, false), live = canvasTexture(LIVE.w, LIVE.h, false), s = desk.ctx;
  const shot = await image(src);
  s.fillStyle = "#0a0f0d"; s.fillRect(0, 0, W, H);
  if (shot) { const k = W / shot.width, h = shot.height * k; s.drawImage(shot, 0, (H - h) / 2, W, h); }
  s.shadowColor = "rgba(0,0,0,.6)"; s.shadowBlur = 50; s.shadowOffsetY = 18;
  s.fillStyle = "#080d0b"; s.fillRect(LIVE.x, LIVE.y, LIVE.w, LIVE.h);
  desk.texture.needsUpdate = true;

  const { w: LW, h: LH } = LIVE, c = live.ctx, still = document.createElement("canvas");
  still.width = LW; still.height = LH;
  const b = still.getContext("2d")!;
  b.fillStyle = "#080d0b"; b.fillRect(0, 0, LW, LH);
  b.strokeStyle = "rgba(212,180,117,.75)"; b.lineWidth = 4; b.strokeRect(0, 0, LW, LH);
  b.font = `700 19px ${MONO}`; b.fillStyle = GOLD; b.fillText("MoS2", 28, 42); const sub = 28 + b.measureText("MoS2").width; b.fillStyle = MUTED; b.fillText("· live", sub + 12, 42); b.textAlign = "right"; b.fillText("68.057 µS peak", LW - 28, 42); b.textAlign = "left";
  const at = curve(engine, b, 28, 150, LW - 56, 218, 4);

  const draw = (time: number) => {
    const e = 0.46 * Math.sin(time * 0.55);
    c.drawImage(still, 0, 0);
    const t = at(c, e);
    c.textAlign = "left";
    c.font = `600 58px ${SANS}`; c.fillStyle = BONE; c.fillText(`${(t * G0).toFixed(3)} µS`, 26, 116);
    c.font = `18px ${MONO}`; c.fillStyle = MUTED;
    c.fillText(`E - EF ${e < 0 ? "-" : "+"}${Math.abs(e).toFixed(3)} eV`, 28, 408);
    c.textAlign = "right"; c.fillText(`T ${t.toFixed(3)}`, LW - 28, 408);
    live.texture.needsUpdate = true;
  };
  draw(0);
  return { desk: desk.texture, live: live.texture, draw };
}

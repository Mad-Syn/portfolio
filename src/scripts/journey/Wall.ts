import { CanvasTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace, type Texture, Vector3, type WebGLRenderer } from "three";
import { words } from "../../data/journey";
import wall from "../../data/wall.json";
import { asset } from "../../lib/asset";
import { type Look, picture, send } from "./Sets";

/** Where the title stands, before the first photograph. */
const TITLE = -1.6;
/** The long wall of the living room: a painted dado, tiles on the floor, and the photographs in their frames. It is walked along, so its pieces are laid side by side instead of being one picture. */
export class Wall {
  readonly group = new Group(); readonly long = wall.long; readonly frames = new Map<string, Mesh>(); private hot = ""; private maps: Texture[] = [];
  private constructor(private size: Record<string, [number, number, number]>) { this.group.visible = false; }
  static async load(look: Look) {
    const big = look === "tall" ? 0.8 : 1.02;
    const size = await (await fetch(asset("media/nusantara/film/frames.json"))).json() as Record<string, [number, number, number]>, w = new Wall(size), dir = "media/nusantara/film/";
    const [floor, dado, ...frames] = await Promise.all([picture(`${dir}floor.webp`), picture(`${dir}dado.webp`), ...wall.frames.map((f) => picture(`${dir}frame-${f.id}.webp`))]); w.maps = [floor, dado, ...frames]; const from = -14, to = w.long + 14, wide = to - from;
    const sheet = (map: Texture, width: number, height: number, x: number, y: number, z: number, order: number) => { const m = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); m.position.set(x, y, z); m.renderOrder = order; w.group.add(m); return m; };
    for (const [t, sx, sy] of [[floor, wide / 6, 2], [dado, wide / 3, 1]] as const) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(sx, sy); t.anisotropy = 8; t.needsUpdate = true; }
    const ground = sheet(floor, wide, 12, (from + to) / 2, 0, 6, 10); ground.rotation.x = -Math.PI / 2; sheet(dado, wide, 1.35, (from + to) / 2, 0.675, 0.005, 11);
    wall.frames.forEach((f, i) => { const [bw, bh, off] = size[f.id], m = sheet(frames[i], bw, bh, f.x, f.y + off, 0.02, 20 + i); m.name = f.id; w.frames.set(f.id, m); });
    for (const k of wall.kinds) { const t = sign(k.kind); w.maps.push(t.map); sheet(t.map, t.wide, 0.62, k.x + t.wide / 2, 5.28, 0.012, 12); }
    words.dinding.title.split(/ (?=did)/).forEach((line, i) => { const t = sign(line, big); w.maps.push(t.map); sheet(t.map, t.wide, big, TITLE + t.wide / 2, 4.35 - i * big * 0.845, 0.012, 12); });
    return w;
  }
  async warm(r: WebGLRenderer, breathe: () => Promise<void>) { for (const t of this.maps) if (t.image instanceof ImageBitmap) await send(r, t, breathe); else { r.initTexture(t); await breathe(); } }
  dispose() { this.group.removeFromParent(); this.group.traverse((o) => { const m = o as Mesh; m.geometry?.dispose(); (m.material as MeshBasicMaterial | undefined)?.dispose(); }); for (const t of this.maps) { (t.image as ImageBitmap).close?.(); t.dispose(); } }
  /** The frame under the hand comes a little nearer. */
  update(dt: number, hot: string) { this.hot = hot; const k = 1 - Math.exp(-dt * 12); for (const [id, m] of this.frames) { const to = id === this.hot ? 1.045 : 1, s = m.scale.x + (to - m.scale.x) * k; m.scale.setScalar(s); m.position.z = 0.02 + (s - 1) * 1.6; } }
  /** Which photograph a point of the wall lies on. */
  find(p: Vector3) { return wall.frames.find((f) => Math.abs(p.x - f.x) < f.w / 2 + 0.12 && Math.abs(p.y - f.y) < f.h / 2 + 0.12)?.id ?? null; }
}
/** Painted on the wall by hand, as the numbers of old houses are. */
function sign(text: string, high = 0.62) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, font = `${high > 0.7 ? 500 : 600} ${high > 0.7 ? 200 : 92}px "Plus Jakarta Sans Variable", sans-serif`, tall = high > 0.7 ? 256 : 128; g.font = font; g.letterSpacing = high > 0.7 ? "-10px" : "-3px"; const w = Math.ceil(g.measureText(text).width) + 16; c.width = w; c.height = tall; g.font = font; g.fillStyle = "#1d1613"; g.textBaseline = "middle"; g.letterSpacing = high > 0.7 ? "-10px" : "-3px"; g.fillText(text, 4, tall * 0.515);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.minFilter = LinearFilter; map.generateMipmaps = false; return { map, wide: (w / tall) * high };
}

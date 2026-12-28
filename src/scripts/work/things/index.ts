import { ShadowMaterial } from "three";
import { cell } from "./cell";
import { city } from "./city";
import { device } from "./device";
import { electrode } from "./electrode";
import { flake } from "./flake";
import type { Thing } from "./kit";
import { lens } from "./lens";
import { reports } from "./reports";
import { rooms } from "./rooms";
import { windows } from "./windows";
import { wire } from "./wire";

/** Every project as a thing, and the sheet of atoms he sits on. */
export const MAKERS: Record<string, () => Thing> = { about: flake, cvd: reports, "mos2-thesis": device, urbanpulse: city, "wayland-desktop": windows, "brin-andreev": wire, "thm-lab": rooms, pemfc: cell, "weak-lensing": lens, biosensor: electrode };
/** Shadow on nothing: it fades towards the edge, so a thing never throws one on its neighbour's place. */
export function ground() {
  const m = new ShadowMaterial({ opacity: 0.2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0;"); s.fragmentShader = s.fragmentShader.replace("void main() {", "varying vec2 vAt; void main() {").replace("opacity * (", "opacity * (1.0 - smoothstep(0.55, 1.0, length(vAt))) * (");
  };
  return m;
}

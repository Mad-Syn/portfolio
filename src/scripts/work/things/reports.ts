import { Color, Group, Mesh, MeshStandardMaterial } from "three";
import { canvasTexture } from "../../film/world";
import { part, slab, solid, type Thing } from "./kit";

const ACCEPTED = [2, 5, 7, 10];
const paper = (yes: boolean) => canvasTexture(384, 540, (g, w, h) => {
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h); g.fillStyle = "#0f0f0f"; g.globalAlpha = 0.9; g.fillRect(44, 58, 150, 20); g.globalAlpha = 0.30;
  [292, 262, 280, 214, 0, 288, 246, 270].forEach((l, i) => g.fillRect(44, 118 + i * 34, l, 11)); g.globalAlpha = 1;
  if (yes) { g.strokeStyle = "#0f0f0f"; g.lineWidth = 17; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(252, 458); g.lineTo(284, 490); g.lineTo(340, 424); g.stroke(); } else { g.globalAlpha = 0.3; g.fillRect(44, 452, 96, 11); }
});

/** Eleven reports stand in an arc. A wave runs through them, and the four that were accepted step forward in cyan. */
export function reports(): Thing {
  const group = new Group(), cards: { hinge: Group; skin: MeshStandardMaterial; yes: boolean; i: number }[] = [], body = slab(0.62, 0.87, 0.035, 0.03, 0.006), plain = paper(false), ticked = paper(true), white = new Color("#ffffff"), lit = new Color("#5cc7de");
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 1.75, hinge = new Group(), yes = ACCEPTED.includes(i), skin = new MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, map: yes ? ticked : plain });
    // The map covers the front from corner to corner.
    skin.map!.repeat.set(1 / 0.62, 1 / 0.87); skin.map!.offset.set(0.5, 0.5);
    const card = solid(new Mesh(body, [skin, new MeshStandardMaterial({ color: "#dfe4e6", roughness: 0.6 })])); card.position.y = 0.435;
    hinge.add(card); hinge.position.set(Math.sin(a) * 2.35, 0, Math.cos(a) * 2.0 - 2.2); hinge.rotation.y = a * 0.62; group.add(hinge); cards.push({ hinge, skin, yes, i });
  }
  return {
    group, middle: 0.72, wide: 5.0,
    update(time, on) {
      for (const c of cards) {
        const wave = part(on, 0.10 + c.i * 0.045, 0.30 + c.i * 0.045), bump = Math.sin(wave * Math.PI), step = c.yes ? part(on, 0.62, 0.95) : 0;
        c.hinge.rotation.x = -bump * 0.42; c.hinge.position.y = step * (0.30 + 0.035 * Math.sin(time * 1.5 + c.i)); c.hinge.scale.setScalar(1 + step * 0.14);
        c.skin.color.lerpColors(white, lit, step);
      }
    },
  };
}

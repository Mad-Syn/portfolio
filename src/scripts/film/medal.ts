import { CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, TorusGeometry, Vector3 } from "three";
import type { Actor } from "./Actor";
import { canvasTexture, CYAN } from "./world";

const HANG = 0.40, R = 0.150;
const hand = new Vector3(), sway = new Quaternion(), Z = new Vector3(0, 0, 1);

/** Both sides of the medal: what it was for, and nobody's logo. */
const face = () => canvasTexture(512, 512, (g, w) => {
  const c = w / 2; g.fillStyle = "#dfe5e8"; g.fillRect(0, 0, w, w);
  g.strokeStyle = "#8d979c"; g.lineWidth = 9; g.beginPath(); g.arc(c, c, 226, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(c, c, 206, 0, 7); g.stroke();
  g.fillStyle = "#4d575c"; g.textAlign = "center"; g.textBaseline = "middle";
  g.font = '700 64px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("PIMNAS", c, 176);
  g.font = '700 168px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("37", c, 290);
  g.font = '700 44px "Plus Jakarta Sans Variable", sans-serif'; g.fillText("SILVER", c, 400);
});

/** The silver medal of PIMNAS 37 on its ribbon. It hangs from his raised fist, in the film and on the work page. */
export class Medal {
  readonly group = new Group();
  private readonly disc = new Group();
  constructor() {
    const metal = new MeshStandardMaterial({ color: "#d5dce0", metalness: 0.92, roughness: 0.26, envMapIntensity: 2.6 }), print = new MeshStandardMaterial({ map: face(), metalness: 0.55, roughness: 0.34, envMapIntensity: 1.8, emissive: "#ffffff", emissiveIntensity: 0.06 });
    const coin = new Mesh(new CylinderGeometry(R, R, 0.022, 56), [metal, print, print]); coin.rotation.set(Math.PI / 2, Math.PI / 2, 0);
    const edge = new Mesh(new TorusGeometry(R, 0.0115, 10, 56), metal), ring = new Mesh(new TorusGeometry(0.024, 0.006, 8, 20), metal); ring.position.y = R + 0.026;
    for (const m of [coin, edge]) m.castShadow = true;
    this.disc.add(coin, edge, ring); this.disc.position.y = -HANG;
    const cloth = new MeshStandardMaterial({ color: CYAN, roughness: 0.7, side: DoubleSide });
    // Two bands of ribbon run from his fist down to the ring.
    for (const s of [-1, 1]) { const band = new Mesh(new PlaneGeometry(0.036, HANG - R - 0.03), cloth); band.position.set(s * 0.026, -(HANG - R - 0.03) / 2, 0.002 * s); band.rotation.z = s * 0.20; this.group.add(band); }
    this.group.add(this.disc); this.group.visible = false;
  }
  /** `shown` from 0 to 1: it unrolls from his hand, spinning. */
  hold(him: Actor, shown: number, time: number) {
    this.group.visible = shown > 0.01;
    if (!this.group.visible) return;
    const e = 1 - (1 - shown) ** 3;
    him.bones.middle_01_r.getWorldPosition(hand);
    this.group.position.copy(hand); this.group.scale.setScalar(Math.max(0.001, e));
    this.group.quaternion.copy(sway.setFromAxisAngle(Z, Math.sin(time * 2.1) * 0.13));
    this.disc.rotation.y = Math.sin(time * 1.3) * 0.55 + (1 - e) * 9;
  }
}

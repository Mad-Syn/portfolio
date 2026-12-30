import { type Case, cases } from "./cases";

/** How a thing is held up to the visitor: where on the screen (-1 to 1), how large, from which side, which point of it, and how far it has taken shape. */
export interface Pose { x: number; y: number; zoom: number; yaw: number; pitch: number; at?: [number, number]; on: number; split?: number; low?: number }
export interface Step { title: string; line: string; side: "l" | "r" | "lb" | "rb" | "lt" | "rt"; pose: Pose; picture?: string; pair?: Shot[] }
/** A photograph beside the words of a step. */
export interface Shot { src: string; w: number; h: number; alt: string }
export interface Show { item: Case; ask: string; first: Pose; steps: Step[]; last: Pose }
const p = (x: number, y: number, zoom: number, yaw: number, pitch: number, on: number, at?: [number, number], split?: number): Pose => ({ x, y, zoom, yaw, pitch, on, at, split });
const s = (title: string, line: string, side: Step["side"], pose: Pose, picture?: string): Step => ({ title, line, side, pose: picture ? { ...pose, low: 1 } : pose, picture });
/** The film says what came of a project. This says what the question was and how it was answered, one short line at a time. */
const LIST: Record<string, Omit<Show, "item">> = {
  cvd: { ask: "How do you test a stranger’s website without hurting it?", first: p(0.24, -0.24, 1.12, -0.10, 0.16, 1), last: p(0.40, 0.18, 0.92, 0.30, 0.22, 1), steps: [
    s("Read the scope.", "If a host is not listed, I do not touch it.", "l", p(0.34, 0, 1.22, 0.10, 0.06, 0.06)),
    s("Look quietly.", "Slow requests. Every result is logged with a hash.", "rb", p(-0.08, 0.14, 1.45, 0.95, 0.12, 0.40, [-0.1, 0])),
    s("Prove as little as possible.", "Enough to show the hole, never enough to use it.", "l", p(0.36, 0.02, 1.30, 0.30, 0.10, 0.52, undefined, 1)),
    s("Write for the fixer.", "What it is, how bad it is, and how to close it.", "r", p(-0.30, 0.02, 1.22, 0.34, 0.42, 1)),
  ] },
  "mos2-thesis": { ask: "Can current cross a semiconductor squeezed between two metals?", first: p(0.20, -0.06, 1.30, 0, 0.20, 1), last: p(0.38, 0.20, 0.90, 0.5, 0.35, 1), steps: [
    s("Relax the crystal.", "Quantum ESPRESSO finds where every atom wants to sit.", "l", p(0.25, 0.12, 3.6, 0.62, 0.05, 1, [-2.0, 0.15])),
    s("Make it small.", "Wannier90 keeps the physics and drops the weight.", "rb", p(-0.10, 0.16, 1.75, 0.55, -0.62, 1)),
    s("Build the device.", "Metal, semiconductor, metal. 1,920 atoms in this one.", "lb", p(0.06, 0.16, 1.12, 0.36, 0.30, 1, undefined, 1)),
    s("Measure twelve of them.", "Short and wide carries the most.", "lt", p(-0.54, -0.34, 0.64, 0.36, 0.42, 1), "thesis"),
  ] },
  urbanpulse: { ask: "Can one map keep an eye on a whole city?", first: p(0.30, -0.14, 1.05, 0, 0.18, 1), last: p(0.40, 0.22, 0.88, 0.6, 0.3, 1), steps: [
    s("Start from the city.", "It follows the traffic system Surabaya already runs.", "l", p(0.40, 0, 1.22, 0.75, 0.75, 1)),
    s("Teach the cameras.", "AI runs next to each camera, not in a far data centre.", "rb", p(-0.22, 0.20, 1.75, -0.55, 0.05, 1, [0, 0.1])),
    s("One place per report.", "Map, route and checklist, so nobody has to search.", "lt", p(-0.52, -0.36, 0.66, 0.4, 0.4, 1), "media/urbanpulse/ops.webp"),
  ] },
  "wayland-desktop": { ask: "Can a window pour like water?", first: p(0.30, -0.20, 1.02, 0, 0.06, 1), last: p(0.40, 0.22, 0.88, 0.6, 0.1, 1), steps: [
    s("Bend the window.", "One shader pours it into the dock along a curve.", "l", p(0.42, 0, 1.30, 0.30, 0.02, 1)),
    s("Draw it once.", "The picture is uploaded once and only bent after that.", "r", p(-0.24, 0, 1.25, 1.15, 0.10, 1)),
    s("Listen, don’t ask.", "Bluetooth reports by itself. No more checking every five seconds.", "r", p(-0.24, 0.14, 1.45, 0.50, 0.05, 1, [0.7, 0.05])),
    s("Let the big GPU sleep.", "Video wallpapers run on the small chip.", "rb", p(-0.24, 0.10, 1.10, -0.35, 0.30, 0.1)),
  ] },
  "brin-andreev": { ask: "What gets trapped between two superconductors?", first: p(0.30, -0.18, 1.0, 0, 0.18, 1), last: p(0.40, 0.22, 0.88, -0.5, 0.3, 1), steps: [
    s("Model the wire.", "Atom by atom, in Python and Kwant.", "l", p(0.42, 0, 1.45, 0.35, 0.10, 0.1)),
    s("Watch the states.", "They live in the gap, bound to the wire.", "rb", p(-0.20, 0.14, 1.45, -0.75, 0.10, 1)),
    s("Hand it over.", "Pipelines and datasets that the group can run again.", "lb", p(0.18, 0.10, 1.15, 0.5, 0.75, 1)),
  ] },
  "thm-lab": { ask: "Where do you learn to break things safely?", first: p(0.32, -0.18, 0.98, 0, 0.08, 1), last: p(0.40, 0.20, 0.88, 0.55, 0.1, 1), steps: [
    s("Attack.", "Web applications, privilege escalation, Metasploit.", "l", p(0.54, 0.04, 1.8, 0.42, 0, 0.2, [0, -0.2])),
    s("Listen.", "Packet capture with Wireshark.", "r", p(-0.30, 0.10, 1.30, 0.95, 0.05, 0.45)),
    s("Audit.", "Weak passwords, found with Hydra and John the Ripper.", "lb", p(0.20, 0.22, 1.25, -0.20, 0.12, 0.75)),
    s("Keep it at home.", "Stress tests run in my own lab and nowhere else.", "r", p(-0.28, 0, 1.05, 0.42, 0.02, 1)),
  ] },
  pemfc: { ask: "Can duck feathers carry protons?", first: p(0.32, -0.18, 1.05, 0, 0.12, 0), last: p(0.40, 0.22, 0.88, 0.9, 0.2, 1), steps: [
    s("Open the cell.", "Plate, electrode, membrane, electrode, plate.", "l", p(0.32, 0, 1.15, 0.05, 0.14, 1)),
    s("Swap the middle.", "Keratin becomes the layer that lets only protons through.", "r", p(-0.32, 0, 1.35, 0.42, 0.04, 1)),
    s("Look four ways.", "Bonds, structure, surface, conductivity.", "lb", p(0.26, 0.12, 1.30, -0.55, 0.30, 1)),
  ] },
  "weak-lensing": { ask: "How thick should a slice of the universe be?", first: p(0.30, -0.16, 1.05, 0, 0.16, 1), last: p(0.40, 0.22, 0.88, 0.5, 0.4, 1), steps: [
    s("Take a synthetic sky.", "CosmoDC2, a galaxy catalog where the answer is known.", "l", p(0.46, 0.10, 0.86, 0.4, 1.15, 0.1)),
    s("Blur it honestly.", "Distance errors leak galaxies from one slice to the next.", "rb", p(-0.22, 0.14, 1.7, -0.4, 0.30, 0.6)),
    s("Find the balance.", "Too thin is noise. Too thick hides the signal.", "lb", p(0.20, 0.10, 1.3, 0.2, 0.04, 1)),
  ] },
  biosensor: { ask: "Can gold pick one molecule out of blood plasma?", first: p(0.30, -0.16, 1.0, 0, 0.16, 1), last: p(0.40, 0.22, 0.88, 0.6, 0.3, 1), steps: [
    { ...s("Make the electrode.", "A carbon rod with a tip of gold. Then into the plasma.", "lt", { ...p(-0.52, -0.36, 0.62, 0.4, 0.4, 1), low: 1.05 }), pair: [
      { src: "media/lab/electrode.webp", w: 672, h: 896, alt: "A thin carbon rod with a gold-coloured tip" }, { src: "media/lab/plasma.webp", w: 900, h: 1200, alt: "Three electrodes dip into a beaker of yellow plasma" }] },
    s("Clean the data.", "Raw voltammetry and spectra from the lab.", "l", p(0.34, 0.02, 2.3, 0.5, 0.55, 0.05, [-1.0, -1.0])),
    s("Read the curve.", "The current answers when the voltage goes up and comes back.", "rb", p(-0.24, 0.20, 1.24, 0.05, 0, 1)),
    s("Check it.", "Compared with UPLC-PDA, the standard method.", "lb", p(0.20, 0.10, 1.2, -0.3, 0.6, 1)),
  ] },
};
// On a phone the first look leaves room for a name of two lines.
export const shows: Show[] = cases.map((item) => { const l = LIST[item.id]; return { item, ...l, first: { ...l.first, low: 0.5 } }; });

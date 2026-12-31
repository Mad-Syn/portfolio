import { film } from "./film";

/** The five chapters. The names are Indonesian, the rest of the page is English, so each name comes with what it stands for. `scene` is where it begins. */
export const chapters = [
  { id: "sandi", name: "Sandi", means: "Security", scene: 1 },
  { id: "karya", name: "Karya", means: "Projects", scene: 2 },
  { id: "riset", name: "Riset", means: "Research", scene: 4 },
  { id: "guyub", name: "Guyub", means: "Teaching and community", scene: 7 },
  { id: "temu", name: "Temu", means: "Contact", scene: 10 },
] as const;

const [brin, , urban] = film.levels;
/** What the film says, scene by scene. Every number repeats one from film.ts, which the audit compares with profile.ts. */
export const words = {
  title: film.title.join(" "), who: film.who, seeking: film.seeking,
  sandi: { title: film.scope, reports: film.reports },
  kota: { id: urban.id, title: urban.title.join(""), role: urban.role, made: urban.made, result: urban.result },
  rak: { title: ["Five more", "on the shelf."], hint: "Pick one up." },
  mos2: { id: "mos2-thesis", value: film.peak.value, unit: film.peak.unit, proof: film.peak.proof, more: film.peak.more, note: "Blue for molybdenum, yellow for sulfur. The red ends are metal, the bare middle is a semiconductor." },
  brin: { id: brin.id, title: "Research at BRIN.", role: brin.role, made: brin.made, note: "Between two superconductors only the waves that fit can stay. Touch the string." },
  pimnas: { id: film.medal.id, title: film.medal.title.join(" "), role: film.medal.role, made: film.medal.made, result: film.medal.result },
  rektorat: { title: film.class.title.join(" "), role: film.class.role, result: film.class.result },
  dinding: { title: "The people I did it with.", hint: "Pick a photograph." },
  riwayat: { title: "All of it, in writing." },
  temu: { title: film.build, open: film.open },
} as const;
/** The shelf, from the upper left on. */
export const shelf = [["cvd", "Vulnerability disclosure"], ["weak-lensing", "Weak lensing"], ["thm-lab", "Security lab"], ["wayland-desktop", "Wayland desktop"], ["biosensor", "Biosensor"]] as const;

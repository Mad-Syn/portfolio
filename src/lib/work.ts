import { lenses, projects, type Project } from "../data/profile";

/** What a panel and the index show at a glance. Every figure repeats a metric or an outcome from profile.ts. */
const glance: Record<string, { big: string; label: string; tag: string; paper?: boolean }> = {
  "mos2-thesis": { big: "68.057 µS", label: "peak conductance", tag: "Quantum transport" },
  "ryoku-noir": { big: "144 Hz", label: "window motion", tag: "Linux systems" },
  "brin-andreev": { big: "E(φ) = ±Δ", label: "Andreev levels at zero phase", tag: "Superconductivity", paper: true },
  cvd: { big: "4 / 11", label: "reports accepted", tag: "Responsible security" },
  "thm-lab": { big: "Top 15%", label: "global rank, 50 rooms", tag: "Security training", paper: true },
  urbanpulse: { big: "235", label: "intersections in scope", tag: "Edge AI" },
  "weak-lensing": { big: "Δz = 0.60", label: "optimal bin width", tag: "Cosmology", paper: true },
  pemfc: { big: "2.445×10⁻³", label: "S/cm proton conductivity", tag: "Energy materials", paper: true },
  biosensor: { big: "R² 0.973", label: "regression fit", tag: "Biosensing" },
};
export const cards = projects.map((p) => ({ id: p.id, index: p.index, title: p.title, kicker: p.kicker, period: p.period, ...glance[p.id] }));
export type Card = (typeof cards)[number];

const short: Record<string, string> = { all: "All (9)", japan: "Systems & Japan", security: "Cybersecurity", research: "Research", freelance: "Freelance" };
export const lensPills = lenses.map((l) => ({ ...l, short: short[l.id] }));
export const next = (p: Project) => projects[(projects.indexOf(p) + 1) % projects.length];

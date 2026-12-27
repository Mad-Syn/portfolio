import { certificates, projects } from "./profile";

/** The words of the film. Each number repeats one from profile.ts; `scripts/audit_3d.mjs` compares them. */
const project = (id: string) => projects.find((p) => p.id === id)!;
export const film = {
  title: ["From atoms", "to code."],
  who: "Muhammad. Cybersecurity, computational physics, AI systems.",
  /** One proof per scene: the short line first, what stands behind it below. */
  where: { proof: "Physics at ITS Surabaya.", more: "Interned at BRIN, Indonesia’s national research agency." },
  wall: "A wall.",
  peak: { value: "68.057", unit: "µS", proof: "Peak conductance through a 2H MoS₂ channel. My thesis.", more: "12 devices, modelled from first principles." },
  work: "Selected work.",
  /** What I was, what I made, what came of it. */
  levels: [
    { id: "brin-andreev", title: ["Research", "at BRIN"], role: "Research intern, quantum matter group.", made: "Models of Andreev states in superconducting nanowires.", result: "Reproducible simulations and datasets for the group." },
    { id: "wayland-desktop", title: ["Wayland", "desktop"], role: "Personal project, my daily Linux desktop.", made: "My own window shader in GLSL, six panels in Rust.", result: "Runs at 144 Hz." },
    { id: "urbanpulse", title: ["Urban", "Pulse"], role: "Led system and AI in a team of four.", made: "Open CCTV and AI navigation for 235 intersections.", result: "Top 20 of 210, GEMASTIK 18." },
  ].map((l) => ({ ...l, project: project(l.id) })),
  medal: { id: "pemfc", title: ["Silver at", "PIMNAS 37."], role: "Led one of 525+ teams from 118 universities.", made: "Turned keratin into a membrane for fuel cells.", result: "Silver medal for our presentation." },
  scope: ["Only where", "I’m allowed."],
  reports: [
    { proof: "4 of 11 reports accepted.", more: "Sent to CSIRTs and public programs. I check the scope before I test." },
    { proof: "Top\u00a015% worldwide on TryHackMe.", more: "50 hands-on rooms." },
  ],
  class: { title: ["99 assistants.", "158 classes."], role: "I coordinated them all for Fundamentals of Physics.", result: "450+ students in my own 7\u00a0classes." },
  certificates: `All ${certificates.length} certificates`,
  chip: ["It all fits", "on a chip."],
  build: ["Let’s build", "something."],
  open: "Open to 2027 roles, Japan or remote.",
} as const;

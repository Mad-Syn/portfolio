import { certificates, projects } from "./profile";

/** The words of the film. Each number repeats one from profile.ts; `scripts/audit_3d.mjs` compares them. */
const project = (id: string) => projects.find((p) => p.id === id)!;
export const film = {
  title: ["From atoms", "to code."],
  who: "Muhammad. Cybersecurity, computational physics, AI systems.",
  /** For a recruiter with ten seconds: what I look for, and when I can start. The same as `seeking` in more.ts. */
  seeking: "Looking for a junior security role. Remote or full-time, available now.",
  /** One proof per scene: the short line first, what stands behind it below. */
  its: { title: ["Physics", "at ITS."], where: "Institut Teknologi Sepuluh Nopember, Surabaya.", degree: "B.Sc., GPA\u00a03.48, thesis completed.", more: "Interned at BRIN, Indonesia’s national research agency." },
  wall: "A wall.",
  peak: { value: "68.057", unit: "µS", proof: "Peak conductance through a 2H MoS₂ channel. My thesis.", more: "12 devices, modelled from first principles." },
  work: "Selected work.",
  /** What I was, what I made, what came of it. */
  levels: [
    { id: "brin-andreev", title: ["Research", "at BRIN"], role: "Research intern, 2025 to 2026.", made: "Models of Andreev states in superconducting nanowires.", result: "Reproducible simulations and datasets for the group." },
    { id: "weak-lensing", title: ["Weak", "lensing"], role: "Led a team of six, 2025 to 2026.", made: "How wide to slice galaxy distances, so that a map keeps the most signal.", result: "Gold in Physics, January 2026." },
    { id: "urbanpulse", title: ["Urban", "Pulse"], role: "Led system and AI in a team of four, 2025.", made: "Open CCTV and AI navigation for 235 intersections.", result: "Top 20 of 210, GEMASTIK 18." },
  ].map((l) => ({ ...l, project: project(l.id) })),
  medal: { id: "pemfc", title: ["Silver at", "PIMNAS 37."], role: "Led one of 525+ teams from 118 universities, 2024.", made: "Turned keratin into a membrane for fuel cells.", result: "Silver medal for our presentation." },
  scope: ["Only where", "I’m allowed."],
  reports: [
    { proof: "4 of 11 reports accepted.", more: "Sent to CSIRTs and public programs. I check the scope before I test." },
    { proof: "Top\u00a015% worldwide on TryHackMe.", more: "50 hands-on rooms." },
  ],
  class: { title: ["I coordinated", "99 assistants."], role: "158 classes of Fundamentals of Physics, 2025.", result: "450+ students in my own 7\u00a0classes." },
  certificates: `All ${certificates.length} certificates`,
  people: ["The people", "I did it with."],
  record: "All of it, in writing.",
  chip: ["It all fits", "on a chip."],
  build: ["Let’s build", "something."],
  open: "Remote or full-time, available now.",
} as const;

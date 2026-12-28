import type { Logo } from "./cases";

/**
 * What the floating cards say: more than a screen should, for those who ask. The stories are Muhammad's own (his interview notes and what he
 * answered in December 2026), told only as far as he allowed; no agency, lecturer or team-mate is blamed or named in them. Everything else repeats profile.ts.
 */
export type Part = [title: string, text: string, logo?: Logo];
export interface More { parts: Part[]; facts: [label: string, text: string][] }

export const about = {
  parts: [
    ["The turning point", "In middle school I lost direction. Nobody else was going to fix that, so I rebuilt my habits from zero. They took me to Physics at ITS."],
    ["Why both", "Physics taught me to take a system apart and to test every guess. I read a web application the same way."],
    ["The assistants", "I coordinated 99 of them for Fundamentals of Physics, and drew the logo we taught under.", { src: "media/logos/assistants.webp", w: 188, h: 180, alt: "Logo of the physics assistants: an atom rising from an open book" }],
    ["After hours", "I keep tuning my Linux desktop, and I play Ghost of Tsushima, Fallout and Assassin’s Creed."],
  ] as Part[],
  seeking: { title: "What I’m looking for in 2027", facts: [["First", "Junior security engineer or penetration tester"], ["Also", "Scientific computing, data and AI"], ["Now", "Remote or part-time"], ["From April 2027", "Full-time, once I have graduated"], ["Where", "Surabaya, Tokyo or remote"]] as [string, string][] },
};

export const more: Record<string, More> = {
  cvd: { parts: [["How I decide what to send", "Every test starts with the written scope. I keep requests slow, store each result with its hash, and go through my own findings again before a report leaves my desk."]], facts: [["Role", "Independent security researcher"], ["Where", "Six government CSIRTs and public programs"], ["Accepted so far", "Information exposure, such as source maps left on a live site"]] },
  "mos2-thesis": { parts: [["The hard part", "Eight relaxation runs in a row did not converge, at about three days each. So we narrowed the question, I automated the queue, and all twelve devices were done in three weeks."]], facts: [["Role", "Researcher, with two advisors"], ["Machine", "A SLURM cluster, 8 to 32 processes per run"], ["Size", "810 to 2,880 atoms per device"], ["Each device", "25 energies, and current from −80 to +80 mV"]] },
  urbanpulse: { parts: [["The hard part", "Not the software. A city system only works when the city takes part, and that cooperation was harder to get than any line of code."], ["Three parts, one system", "UrbanAction is the control room, UrbanConnect the public portal with an open API, and UrbanCare keeps the cameras healthy. The video stays next to the camera; only counts, speeds and alerts travel."]], facts: [["Role", "System and AI lead, team of four"], ["Built with", "React, TypeScript, Vite, Tailwind CSS"], ["Registered", "Copyright No. 000998616"]] },
  "wayland-desktop": { parts: [["The hard part", "Only the idea. Once I knew that a window should pour like water, I knew what to build."], ["Small things you feel", "Every blur pass that did no work had to go. Together they had taken about half of the small GPU’s time for each frame."]], facts: [["A window falls in", "0.84 s, and comes back in 0.76 s"], ["To install", "One script with a dry run, backups and a way back"], ["Graphics", "Intel for the desktop, RTX 3050 asleep until needed"]] },
  "brin-andreev": { parts: [["The leap", "In my fifth semester I went from textbook problems to modelling a real superconducting device."], ["What stayed behind", "Python scripts and ordered datasets, so the group can run the same models again without me."]], facts: [["Role", "Research intern, on site"], ["Group", "Quantum Matter, Research Center for Quantum Physics"], ["Method", "Tight-binding models of Andreev bound states"]] },
  "thm-lab": { parts: [["What I practice", "Web security, networking, Linux, cryptography, privilege escalation and penetration testing, one hands-on room at a time."]], facts: [["Certificate", "Pre Security, THM-EI3FV8Q1Z6"], ["Now", "Cyber Security 101 path"], ["At home", "A closed network for traffic capture and stress tests"]] },
  pemfc: { parts: [["The hard part", "We were the youngest funded team at ITS, and many doubted us. No paper gave exact amounts, so we found the recipe by trial and error. When help with the poster fell away, we made it ourselves."]], facts: [["Team", "Quack.cell"], ["Role", "Team leader, five people from four departments"], ["Funding", "Rp 11,000,000 from Belmawa"], ["Conductivity", "2.445 mS/cm"]] },
  "weak-lensing": { parts: [["The hard part", "Filtering the catalog. Which galaxies stay in decides everything that comes after."], ["Where the balance lies", "Slices 0.60 wide in redshift kept the most signal. Thinner ones lost it to noise, thicker ones averaged it away."]], facts: [["Role", "Team leader, six people"], ["Data", "CosmoDC2, galaxies brighter than magnitude 25"], ["Distance error", "0.05 (1 + z)"]] },
  biosensor: { parts: [["The hard part", "Making the electrode. Sometimes its curve simply did not come out the way it should."], ["My part", "I turned raw curves into numbers one can argue with: the fit, its limits, and how it compares with the standard method on real plasma."]], facts: [["Team", "Sensing Aura"], ["Role", "Member, team of five"], ["Fit", "R² = 0.973"], ["Smallest amount it can tell", "0.24 mM"]] },
};

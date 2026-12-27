import { certificates, moments, projects } from "./profile";

/** What stands on the shelf and in the cases. Facts come from profile.ts; here they are only said shorter, and in an order that can be read. */
export type Chart = "thesis" | "genie" | "andreev" | "lensing" | "strip" | "conductivity" | "reports";
export interface Case {
  id: string; name: string; tag?: string; kind: string; line: string; figures: [value: string, label: string][];
  how: [title: string, text: string][]; look?: string; charts?: Chart[]; screens?: string[]; tools: string[]; people: string; photo?: string; proof?: string[]; links?: [label: string, href: string][];
}
const list: Case[] = [
  {
    id: "cvd", name: "Vulnerability disclosure", tag: "4 of 11 reports accepted", kind: "Security research, 2026 to present",
    line: "I look for holes in public web applications, only where I have permission, and report them to the people who can close them.",
    figures: [["11", "coordinated reports"], ["4", "accepted and triaged"], ["6", "CSIRTs and programs"]],
    how: [["Read the scope", "Written scope verification before anything else. If a host is not listed, I do not touch it."], ["Look quietly", "Rate-limited reconnaissance. Every result is logged with a SHA-256 hash."], ["Prove as little as possible", "Enough to show the exposure, never enough to use it. Someone else can repeat it from my notes."], ["Write for the fixer", "CWE, CVSS and a concrete fix. Two accepted findings were CWE-200 source-map exposures, CVSS 5.3."]],
    charts: ["reports"], tools: ["Burp Suite", "Nuclei", "ffuf", "katana", "Subfinder", "dnsx", "SQLMap", "Semgrep", "Python"], people: "I work alone. Names of agencies and targets stay out of this page on purpose.",
  },
  {
    id: "mos2-thesis", name: "MoS₂ thesis", kind: "Undergraduate thesis, 2026",
    line: "How well does current pass through a strip of MoS₂ when its middle is a semiconductor and both ends are metal?",
    figures: [["68.057 µS", "peak conductance"], ["12", "device geometries"], ["8–32", "MPI ranks"]],
    how: [["Relax the crystal", "DFT with Quantum ESPRESSO, up to 54 atoms at a time, on a SLURM cluster."], ["Make it small", "Wannier90 turns the result into a tight-binding model that keeps the physics and loses the weight."], ["Build the device", "Kwant joins metallic 1T, semiconducting 2H and metallic 1T. The ribbon above is one of them, 1,920 atoms. Blue marks where the electrons are."], ["Measure twelve of them", "Four widths, three lengths, 25 energies each. One script from input to figure."]],
    charts: ["thesis"], tools: ["Quantum ESPRESSO", "Wannier90", "Kwant", "Python", "SLURM", "MPI", "Bash", "Linux"], people: "Advised by Retno Asih, M.Si., Ph.D. (ITS) and Dr. Edi Suprayoga, M.Si. (BRIN).", links: [["Try the transistor in the Lab", "lab/#quantum"]],
  },
  {
    id: "urbanpulse", name: "UrbanPulse", kind: "GEMASTIK 18, Smart City, 2025",
    line: "A control room for Surabaya: open CCTV, incidents and AI navigation on one map.",
    figures: [["Top 20", "of 210 teams"], ["235", "intersections in scope"], ["3", "modules"]],
    how: [["Start from the city", "The design follows SITS and ATCS, the traffic system Surabaya already has."], ["Three modules", "Edge AI on the cameras, an open API, and the web platform for people."], ["One workspace per report", "A map, the priority route and a checklist, so nobody has to search."], ["My part", "System and AI architecture, in a team of four."]],
    look: "What it looks like", screens: ["media/urbanpulse/ops.webp", "media/urbanpulse/cctv.webp"], tools: ["React", "TypeScript", "Vite", "Tailwind CSS", "Edge AI", "Computer vision", "REST API"], people: "Three of the four of us at GEMASTIK 18. The software is a registered copyright, No. 000998616.", photo: "gemastik-18", proof: ["gemastik-2025", "hki-urbanpulse"],
  },
  {
    id: "wayland-desktop", name: "Wayland desktop", kind: "Personal system, 2026",
    line: "The Linux desktop I work on every day, with window motion I wrote myself.",
    figures: [["144 Hz", "window motion"], ["840 ms", "to pour into the dock"], ["6", "panels in one Rust binary"]],
    how: [["Bend the window", "One GLSL fragment shader pours a snapshot into the dock along an S-curve."], ["Keep it light", "Snapshots decode off the main thread and upload once, so nothing is redrawn per frame."], ["Replace polling", "Bluetooth moved from five-second polling to native D-Bus."], ["Let the big GPU sleep", "Video wallpapers decode on the Intel chip, so the RTX 3050 can power down."]],
    look: "Under the hood", charts: ["genie"], tools: ["Hyprland", "Wayland", "GLSL", "Rust", "Quickshell / QML", "D-Bus", "Lua", "Python", "VA-API"], people: "Built on Hyprland, Quickshell and the open-source Ambxst shell by Axenide.", links: [["Play with the shader in the Lab", "lab/#genie"]],
  },
  {
    id: "brin-andreev", name: "BRIN internship", kind: "Research intern, Dec 2025 to Feb 2026",
    line: "States that are trapped in a nanowire between two superconductors, modeled at Indonesia’s national research agency.",
    figures: [["3 months", "on site"], ["2", "kinds of datasets, spectral and transport"]],
    how: [["Model the wire", "Tight-binding models of Andreev bound states in Python and Kwant."], ["Make it repeatable", "Simulation pipelines that anyone in the group can run again."], ["Hand it over", "Structured spectral and transport datasets for the Quantum Matter Research Group."]],
    look: "The theory", charts: ["andreev"], tools: ["Python", "Kwant", "NumPy", "Tight-binding", "Linux"], people: "Supervised by Dr. Edi Suprayoga, M.Si., Research Center for Quantum Physics, BRIN.",
  },
  {
    id: "thm-lab", name: "Security lab", tag: "50 rooms, top 15% worldwide", kind: "TryHackMe and my own lab, 2026 to present",
    line: "Fifty hands-on rooms, and a private network where I can break things safely.",
    figures: [["50", "rooms completed"], ["Top 15%", "worldwide"]],
    how: [["Attack", "Web applications, privilege escalation, exploitation with Metasploit."], ["Listen", "Packet capture and analysis with Wireshark."], ["Audit", "Credential audits with Hydra and John the Ripper."], ["Keep it at home", "Resilience tests run in my own lab and nowhere else."]],
    tools: ["Wireshark", "Hydra", "John the Ripper", "Metasploit", "Nmap", "SlowHTTPTest", "Linux"], people: "Pre Security certificate THM-EI3FV8Q1Z6. Now on the Cyber Security 101 path.", links: [["TryHackMe profile", "https://tryhackme.com/p/muhammadsigarlaki"]],
  },
  {
    id: "pemfc", name: "Keratin fuel cell", tag: "Silver at PIMNAS 37", kind: "PKM-RE, PIMNAS 37, 2024",
    line: "Can keratin from duck feathers carry protons in a fuel cell?",
    figures: [["2.445×10⁻³", "S/cm proton conductivity"], ["Silver", "for our presentation at PIMNAS 37"], ["Rp 11M", "research grant"]],
    how: [["Win the grant", "A national student research grant from Belmawa, as team leader."], ["Make the membrane", "Keratin as the proton-exchange layer of a PEM fuel cell."], ["Look at it four ways", "FTIR, XRD, SEM and EIS: bonds, structure, surface, conductivity."], ["Defend it", "PIMNAS 37, 525+ finalist teams from 118 universities."]],
    charts: ["conductivity"], tools: ["FTIR", "XRD", "SEM", "EIS"], people: "Five of us, and the day it paid off. Published in the International Joint Conference on UNESA Proceeding, ISSN 3032-3762.", photo: "pimnas-37", proof: ["pimnas-2024", "pkm-2024", "isopa-2024"],
  },
  {
    id: "weak-lensing", name: "Weak lensing", kind: "GYIIF, 2025 to 2026",
    line: "How wide should you slice the universe so that a map of dark matter keeps the most signal?",
    figures: [["Δz = 0.60", "best slice"], ["6", "researchers I led"]],
    how: [["Take a synthetic sky", "CosmoDC2 galaxy catalogs, down to magnitude 25."], ["Blur it honestly", "Photometric error of 0.05(1 + z) leaks galaxies from one slice into the next."], ["Find the balance", "Covariance matrices give the signal-to-noise of every width."]],
    charts: ["lensing"], tools: ["Python", "NumPy", "SciPy", "Matplotlib", "Covariance modeling"], people: "A team of six. Gold in Physics at the 4th GYIIF.", photo: "gyiif-2026", proof: ["gyiif-2026"],
  },
  {
    id: "biosensor", name: "Biosensor", kind: "PKM-RE, 2025",
    line: "A gold electrode that recognizes one molecule in blood plasma, and the statistics that say how far to trust it.",
    figures: [["R² 0.973", "regression fit"], ["0.24 mM", "limit of detection"], ["0.831 mM", "limit of quantification"]],
    how: [["Clean the data", "FTIR, SEM-EDX and voltammetry datasets from the lab."], ["Fit it", "Regression and validation of the electrode’s answer."], ["Check it against the standard", "Benchmarked with UPLC-PDA on blood plasma samples."]],
    charts: ["strip"], tools: ["Python", "Regression", "FTIR", "SEM-EDX", "Voltammetry"], people: "Member of a team of five, with national funding of Rp 8.95M.",
  },
];
for (const c of list) if (!projects.some((p) => p.id === c.id)) throw new Error(`No project ${c.id}`);
export const cases = list;
export const after = (c: Case) => list[(list.indexOf(c) + 1) % list.length];

const certificate = (id: string) => certificates.find((c) => c.id === id)!;
export const proofs = (c: Case) => (c.proof ?? []).map(certificate);
export const moment = (id: string) => moments.find((m) => m.id === id)!;

/** Awards as a ledger, the weightiest first. The photograph belongs to the line and shows when it is touched. */
export const ledger: { year: string; title: string; detail: string; photo?: string; proof?: string }[] = [
  { year: "2024", title: "Silver, PIMNAS 37", detail: "National student science week. PKM-RE presentation, team leader.", photo: "pimnas-37", proof: "pimnas-2024" },
  { year: "2026", title: "4 vulnerability reports accepted", detail: "Government CSIRTs. One is verified fixed." },
  { year: "2025", title: "GEMASTIK 18 finalist", detail: "Smart City, top 20 of 210 teams.", photo: "gemastik-18", proof: "gemastik-2025" },
  { year: "2025", title: "Two registered copyrights", detail: "UrbanPulse and a nano-graphene fertilizer film. Rights held by ITS.", proof: "hki-urbanpulse" },
  { year: "2024", title: "Conference proceeding", detail: "International Joint Conference on UNESA, ISSN 3032-3762." },
  { year: "2026", title: "Top 15% worldwide, TryHackMe", detail: "50 rooms and the Pre Security certificate." },
  { year: "2026", title: "Gold, 4th GYIIF", detail: "Physics, team of six.", photo: "gyiif-2026", proof: "gyiif-2026" },
  { year: "2023", title: "Gold and a special award, 1st GYIIF", detail: "Environmental science, still in high school.", photo: "gyiif-2023", proof: "gyiif-2023" },
];
const first = ["pimnas-2024", "gemastik-2025", "hki-urbanpulse", "hki-nano-graphene", "pkm-2024", "isopa-2024"];
export const vault = [...first.map(certificate), ...certificates.filter((c) => !first.includes(c.id))];
export const teaching = [["99", "assistants I coordinated, in 158 classes"], ["450+", "students in my own 7 classes"], ["65", "pages of exam solutions I wrote"], ["Rp 27M", "grant managed for a literacy program"]] as const;

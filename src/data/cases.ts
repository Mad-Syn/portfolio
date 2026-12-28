import { certificates, moments, photographs, projects } from "./profile";
import leadership from "./leadership.generated.json";
import shots from "./moments.generated.json";

/** The nine projects of the Work page, in the order in which they stand around him. Facts come from profile.ts; show.ts says how each one is told. */
/** The sign a team gave itself, in its own colours. */
export interface Logo { src: string; w: number; h: number; alt: string }
export interface Case { id: string; name: string; when: string; kind: string; line: string; tools: string[]; people: string; photo?: string; proof?: string[]; logo?: Logo; links?: [label: string, href: string][] }
const list: Case[] = [
  {
    id: "cvd", name: "Vulnerability disclosure", when: "2026 to present", kind: "Security research",
    line: "I look for holes in public web applications, only where I have permission, and report them to the people who can close them.",
    tools: ["Burp Suite", "Nuclei", "ffuf", "katana", "Subfinder", "dnsx", "SQLMap", "Semgrep", "Python"], people: "I work alone. Names of agencies and targets stay out of this page on purpose.",
  },
  {
    id: "mos2-thesis", name: "MoS₂ thesis", when: "2026", kind: "Undergraduate thesis",
    line: "How well does current pass through a strip of MoS₂ when its middle is a semiconductor and both ends are metal?",
    tools: ["Quantum ESPRESSO", "Wannier90", "Kwant", "Python", "SLURM", "MPI", "Bash", "Linux"], people: "Advised by Retno Asih, M.Si., Ph.D. (ITS) and Dr. Edi Suprayoga, M.Si. (BRIN).", links: [["Try the transistor in the Lab", "lab/#quantum"]],
  },
  {
    id: "urbanpulse", name: "UrbanPulse", when: "2025", kind: "GEMASTIK 18, Smart City",
    line: "A control room for Surabaya: open CCTV, incidents and AI navigation on one map.",
    tools: ["React", "TypeScript", "Vite", "Tailwind CSS", "Edge AI", "Computer vision", "REST API"], people: "Three of the four of us at GEMASTIK 18. The software is a registered copyright, No. 000998616.", photo: "gemastik-18", proof: ["gemastik-2025", "hki-urbanpulse"], logo: { src: "media/logos/urbanpulse.svg", w: 70, h: 112, alt: "Logo of UrbanPulse: towers standing on a pulse" },
  },
  {
    id: "wayland-desktop", name: "Wayland desktop", when: "2026", kind: "Personal system",
    line: "The Linux desktop I work on every day, with window motion I wrote myself.",
    tools: ["Hyprland", "Wayland", "GLSL", "Rust", "Quickshell / QML", "D-Bus", "Lua", "Python", "VA-API"], people: "Built on Hyprland, Quickshell and the open-source Ambxst shell by Axenide.", links: [["Play with the shader in the Lab", "lab/#genie"]],
  },
  {
    id: "brin-andreev", name: "BRIN internship", when: "December 2025 to February 2026", kind: "Research internship",
    line: "States that are trapped in a nanowire between two superconductors, modeled at Indonesia’s national research agency.",
    tools: ["Python", "Kwant", "NumPy", "Tight-binding", "Linux"], people: "Supervised by Dr. Edi Suprayoga, M.Si., Research Center for Quantum Physics, BRIN.", photo: "brin-2026", logo: { src: "media/logos/prfk.webp", w: 480, h: 165, alt: "Logo of the BRIN Research Center for Quantum Physics" },
  },
  {
    id: "thm-lab", name: "Security lab", when: "2026 to present", kind: "TryHackMe and my own lab",
    line: "Fifty hands-on rooms, and a private network where I can break things safely.",
    tools: ["Wireshark", "Hydra", "John the Ripper", "Metasploit", "Nmap", "SlowHTTPTest", "Linux"], people: "Pre Security certificate THM-EI3FV8Q1Z6. Now on the Cyber Security 101 path.", links: [["TryHackMe profile", "https://tryhackme.com/p/muhammadsigarlaki"]],
  },
  {
    id: "pemfc", name: "Keratin fuel cell", when: "2024", kind: "PKM-RE, PIMNAS 37",
    line: "Can keratin from duck feathers carry protons in a fuel cell?",
    tools: ["FTIR", "XRD", "SEM", "EIS"], people: "Five of us, one grant. Published in the International Joint Conference on UNESA Proceeding, ISSN 3032-3762.", proof: ["pimnas-2024", "pkm-2024", "isopa-2024"], logo: { src: "media/logos/quackcell.webp", w: 188, h: 200, alt: "Logo of the team Quack.cell: a feather in front of the sun" },
  },
  {
    id: "weak-lensing", name: "Weak lensing", when: "2025 to 2026", kind: "4th GYIIF, Physics",
    line: "How wide should you slice the universe so that a map of dark matter keeps the most signal?",
    tools: ["Python", "NumPy", "SciPy", "Matplotlib", "Covariance modeling"], people: "A team of six. Gold in Physics at the 4th GYIIF.", photo: "gyiif-2026", proof: ["gyiif-2026"], logo: { src: "media/logos/lensing.webp", w: 159, h: 162, alt: "Emblem of the weak-lensing team: orbits around a blade, inside a gear" },
  },
  {
    id: "biosensor", name: "Biosensor", when: "2025", kind: "PKM-RE",
    line: "A gold electrode that recognizes one molecule in blood plasma, and the statistics that say how far to trust it.",
    tools: ["Python", "Regression", "FTIR", "SEM-EDX", "Voltammetry"], people: "Member of a team of five, with national funding of Rp 8.95M.", photo: "biosensor-2025", logo: { src: "media/logos/sensing-aura.webp", w: 240, h: 161, alt: "Logo of the team Sensing Aura: a drop of blood at the end of a pulse" },
  },
];
for (const c of list) if (!projects.some((p) => p.id === c.id)) throw new Error(`No project ${c.id}`);
export const cases = list;
export const after = (c: Case) => list[(list.indexOf(c) + 1) % list.length];

const certificate = (id: string) => certificates.find((c) => c.id === id)!;
export const proofs = (c: Case) => (c.proof ?? []).map(certificate);
export const moment = (id: string) => moments.find((m) => m.id === id)!;

/** All certificates, the weightiest first. */
const first = ["pimnas-2024", "gemastik-2025", "hki-urbanpulse", "hki-nano-graphene", "pkm-2024", "isopa-2024"];
export const vault = [...first.map(certificate), ...certificates.filter((c) => !first.includes(c.id))];
/** The photographs of the last screen, each with the size of its file. */
export { kinds } from "./profile";
export const photos = photographs.map((p) => { const { w, h } = [...leadership, ...shots].find((s) => s.slug === p.id)!; return { ...p, w, h }; });

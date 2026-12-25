/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  SINGLE SOURCE OF TRUTH for all site content.
 *
 *  Every fact below is taken from:
 *    • CV_Muhammad_Cybersecurity.pdf / CV_Muhammad_Data_AI_Research.pdf /
 *      CV_Muhammad_OilGas_MT.pdf  (CV Variants/)
 *    • Strategi Karir 2027.md
 *    • Freelance & Remote AI Kit 2027.md (Contra service packages)
 *    • Ryoku Noir: ~/.config/hypr/config/mojave.lua, ambxst/modules/effects/,
 *      ryoku-panels and the ryoku-noir-dotfiles README
 *    • MoS₂ figure values: labels printed on the thesis-defense figures
 *
 *  A link that must not go live yet carries the `PLACEHOLDER` prefix below.
 *  It is left out of the page until the prefix is replaced by a real URL.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/* ───────────────────────────── Placeholders ───────────────────────────── */

export const PLACEHOLDER = "PLACEHOLDER:";
export const isPlaceholder = (href: string) => href.startsWith(PLACEHOLDER);

export const LINKS = {
  linkedin: "https://linkedin.com/in/muhammadqck",
  tryhackme: "https://tryhackme.com/p/muhammadsigarlaki",
  github: "https://github.com/Mad-Syn",
  contra: "https://contra.com/muhammad_9rncr8il/services",
  /** Not public yet: on Dec 24, 2026 the district CSIRT's page did not list the name. Set the URL once it does. */
  csirtAcknowledgment: `${PLACEHOLDER}https://<csirt-acknowledgment-page>`,
} as const;

/* ───────────────────────────── Identity ───────────────────────────── */

export const profile = {
  name: "Muhammad",
  location: "Surabaya, Indonesia",
  email: "muhammadsigarlaki@gmail.com",
  /** Hero copy */
  availability: { lead: "Available for 2027 engineering & security roles", places: "Surabaya / Tokyo / Remote" },
  credentials: ["ITS Physics", "GPA 3.48", "Ex-BRIN Intern", "4× CSIRT Accepted"],
  /** `**…**` is emphasis: brighter in the hero, serif italic in the manifesto. */
  statement:
    "I’m **Muhammad** — an ITS Surabaya physics graduate candidate bridging **first-principles quantum simulation**, **responsible security research**, and **high-craft Linux & AI systems**.",
  manifesto:
    "I study how electrons move through atomic junctions on Linux clusters — and bring that same **first-principles rigor** to hunting real-world vulnerabilities, leading **99 teaching assistants** across 158 classes, and crafting software that feels **effortlessly alive**.",
  /** The digits count up when they scroll into view. */
  milestones: [
    { value: "12", label: "MoS₂ devices simulated on HPC" },
    { value: "4 / 11", label: "Coordinated disclosures accepted, all by CSIRTs" },
    { value: "99 TAs", label: "Coordinated across 158 classes" },
    { value: "PIMNAS · 2× HKI", label: "National honors and registered IP" },
  ],
  seo: {
    ogAlt: "Portrait of Muhammad beside the words: Computational Physics, Cybersecurity, AI Engineering. ITS Surabaya.",
    title: "Muhammad — Computational Physics · Cybersecurity · AI Engineering",
    description:
      "Portfolio of Muhammad, Physics (ITS) graduate candidate: quantum transport simulation on HPC, coordinated vulnerability disclosure, and Python/AI automation.",
  },
} as const;

/** Written by `scripts/build_media.py --cv`, which takes the phone number out of the public copies. */
export const cvTracks = [
  { id: "data", file: "Muhammad_CV_Data_AI_Research", label: "Data, AI & Research", note: "Quantum transport on HPC, statistical modeling, edge AI" },
  { id: "security", file: "Muhammad_CV_Cybersecurity", label: "Cybersecurity", note: "Vulnerability disclosure, web testing, lab practice" },
  { id: "engineering", file: "Muhammad_CV_Engineering_OilGas", label: "Engineering / Oil & Gas", note: "Energy materials, field projects, team leadership" },
] as const;

/** The manifesto after the hero says what I do; this says how I got here. Dates and results come from the CVs and certificates. */
export const story = [
  "In January 2023 I took gold at the 1st GYIIF as a high-school student in Bengkulu. Later that year I started physics at ITS Surabaya.",
  "Since then I have modeled superconducting nanowires at BRIN, led a five-member team to silver at PIMNAS and taught seven undergraduate classes. Next to physics I keep a private security lab and the Linux desktop I work on every day.",
];

export const education = {
  school: "Institut Teknologi Sepuluh Nopember (ITS), Surabaya",
  degree: "B.Sc. (S.Si.) in Physics",
  period: "2023 – Present",
  details: ["GPA 3.48 / 4.00", "126 credits", "Thesis completed", "Expected graduation April 2027"],
  coursework: [
    "Computational Physics (A)",
    "Introduction to Computational Physics (A)",
    "Special Topics in Quantum Physics (A)",
    "Statistical Physics",
    "Advanced Mathematical Physics",
    "Electromagnetics",
    "Laboratory Physics I–III (A)",
  ],
  language: "Indonesian (Native) · English (Professional Working Proficiency — ITS EFL 510)",
};

/* ───────────────────────────── Selected Work ───────────────────────────── */

export type Category = "quantum" | "security" | "systems";

/**
 * Recruiter lenses. Each one lifts its projects to the top of #work, preselects a CV and opens a skills tab.
 * Share a view with ?lens=<id>, for example /?lens=security.
 */
export type LensId = "all" | "japan" | "security" | "research" | "freelance";
export const lenses: { id: LensId; label: string; picks: string[]; cv: "data" | "security" | "engineering"; pillar: Category; note: string }[] = [
  { id: "all", label: "All", picks: [], cv: "data", pillar: "quantum", note: "Hiring for something specific? Pick a lens and the closest work moves up." },
  { id: "japan", label: "Systems & Japan", picks: ["ryoku-noir", "urbanpulse", "mos2-thesis"], cv: "data", pillar: "systems", note: "Systems work first. The Data, AI & Research CV is preselected." },
  { id: "security", label: "Cybersecurity", picks: ["cvd", "thm-lab", "urbanpulse"], cv: "security", pillar: "security", note: "Security work first. The Cybersecurity CV is preselected." },
  { id: "research", label: "Research & Physics", picks: ["mos2-thesis", "brin-andreev", "weak-lensing", "pemfc"], cv: "data", pillar: "quantum", note: "Research first. The Data, AI & Research CV is preselected." },
  { id: "freelance", label: "Freelance", picks: ["urbanpulse", "ryoku-noir", "biosensor"], cv: "data", pillar: "systems", note: "Web, automation and data work first. Prices are under Services." },
];

export interface Figure {
  /** Path under /public */
  src: string;
  w: number;
  h: number;
  alt: string;
  caption: string;
  /** Spans both gallery columns */
  full?: boolean;
  /** White-background scientific figure: re-toned to suit each theme */
  paper?: boolean;
}

export type Diagram = "andreev" | "disclosure" | "lab" | "lensing" | "fuelcell" | "voltammetry";

export type Visual =
  | { kind: "image"; figure: Figure; small: string }
  | { kind: "diagram"; name: Diagram; caption: string };

export interface Project {
  id: string;
  index: string;
  title: string;
  kicker: string;
  period: string;
  role: string;
  categories: Category[];
  summary: string;
  /** One or two short lines for the card grid. Flagship banners use `summary`. */
  blurb?: string;
  /** Card stage and sheet banner. Every project has one. */
  visual: Visual;
  /** Extra sheet figures, in reading order */
  figures?: Figure[];
  figuresNote?: string;
  /** Interactive exhibits linked or rendered inside the sheet */
  exhibits?: ("genie" | "compositor")[];
  /** Case-study sheet: Problem, Process, Outcomes */
  context: string;
  approach: string[];
  outcomes: string[];
  stack: string[];
  metrics?: { k: string; v: string }[];
  credits?: string;
  links?: { label: string; href: string }[];
}

export const projects: Project[] = [
  {
    id: "mos2-thesis",
    index: "01",
    title: "Quantum Transport in MoS₂ 1T/2H/1T Junctions",
    kicker: "Undergraduate Thesis",
    period: "2026",
    role: "Researcher",
    categories: ["quantum", "systems"],
    summary:
      "An automated DFT-to-device pipeline — Quantum ESPRESSO → Wannier90 → Kwant — run on SLURM HPC to screen MoS₂ nanoribbon junction geometries.",
    visual: {
      kind: "image",
      small: "media/mos2/ldos-n12-l12-800.webp",
      figure: {
        src: "media/mos2/ldos-n12-l12.webp", w: 1400, h: 875,
        alt: "MoS₂ nanoribbon drawn atom by atom. The 2H channel between two dashed phase boundaries is dark inside and glows gold along both edges.",
        caption: "Local density of states at the Fermi energy in the n = 12, L = 12 device, drawn from the thesis's own Kwant graph. In the 2H channel the electrons live on the edges. Sulfur heights are illustrative.",
      },
    },
    figures: [
      {
        src: "media/mos2/transmission-n12.webp", w: 1400, h: 766, paper: true,
        alt: "Line chart of total transmission against energy for junction lengths of 12, 24 and 36 cells.",
        caption: "Transmission T(E), n = 12. The L = 12 junction leads at the Fermi energy (1.757). At +15 meV the order flips: L = 24 climbs to 1.401 while L = 12 drops to 0.541.",
      },
      {
        src: "media/mos2/gdiff-n12.webp", w: 1400, h: 790, paper: true,
        alt: "Line chart of differential conductance against bias voltage from minus 80 to plus 80 millivolts.",
        caption: "Differential conductance G(V), n = 12. L = 12 peaks at 68.06 μS at zero bias. At ±40 mV both longer junctions overtake it.",
      },
      {
        src: "media/mos2/ribbon-bands.webp", w: 1400, h: 328, paper: true,
        alt: "Four band-structure panels for 2H and 1T zigzag nanoribbons of width 6 and 12.",
        caption: "Zigzag ribbon bands. Edge states cross the former 1.66 eV gap, so a 2H ribbon turns metallic.",
      },
      {
        src: "media/mos2/mode-edge-probability.webp", w: 1400, h: 1051, paper: true,
        alt: "Two panels: propagating mode count by width, and the share of each mode's probability at the ribbon edges.",
        caption: "Modes and edge weight. 2H modes keep 88.8–98.7% of their probability at the edges; 1T modes also spread through the interior.",
      },
      {
        src: "media/mos2/hpc-dft.webp", w: 695, h: 733,
        alt: "Illustration of a server rack releasing hexagonal lattices and a wavefunction.",
        caption: "Defense artwork: from cluster to lattice to wavefunction.",
      },
      {
        src: "media/mos2/cover-quantum.webp", w: 1400, h: 788,
        alt: "Defense cover: a gold and blue hexagonal ribbon on deep navy.",
        caption: "Defense cover artwork.",
      },
    ],
    figuresNote: "Chart labels are in Indonesian, the language of the thesis.",
    context:
      "Thesis on quantum transport across metallic-1T / semiconducting-2H / metallic-1T MoS₂ phase junctions, requiring multi-stage first-principles and tight-binding calculations to be chained reproducibly across many device geometries.",
    approach: [
      "Built and operated an end-to-end Linux HPC/SLURM workflow (8–32 MPI ranks, 16 CPUs, 64 GiB RAM).",
      "Automated multi-stage DFT (Quantum ESPRESSO), Wannierization (Wannier90) and transport (Kwant) computations.",
      "Ran up to 54-atom DFT relaxations and 432-site device simulations.",
      "Extracted quantitative conductance and I–V metrics for every geometry.",
    ],
    outcomes: [
      "12 device geometries screened across 25 energies each.",
      "Peak conductance of 68.057 μS; I–V characterized over −80 to +80 mV.",
      "Thesis completed; expected graduation April 2027.",
    ],
    stack: ["Quantum ESPRESSO", "Wannier90", "Kwant", "Python", "SLURM", "MPI", "Bash", "Linux"],
    metrics: [
      { k: "Geometries", v: "12" },
      { k: "Peak G", v: "68.057 μS" },
      { k: "MPI ranks", v: "8–32" },
    ],
    credits: "Advisors: Retno Asih, M.Si., Ph.D. (ITS) & Dr. Edi Suprayoga, M.Si. (BRIN)",
  },
  {
    id: "ryoku-noir",
    index: "02",
    title: "Ryoku Noir: a 144 Hz GPU Wayland Desktop",
    kicker: "Personal Systems Project",
    period: "2026",
    role: "Design & systems integration",
    categories: ["systems"],
    summary:
      "A Hyprland desktop with its own GLSL window shader, native Rust panels and a Quickshell interface, tuned for a 144 Hz laptop panel.",
    visual: {
      kind: "image",
      small: "media/ryoku/workspace-2-800.webp",
      figure: {
        src: "media/ryoku/workspace-2.webp", w: 1400, h: 788,
        alt: "Ryoku Noir desktop: dark glass widgets with gold and crimson corner brackets over an illustrated samurai dog at sunset.",
        caption: "Workspace 2, captured live. Agenda and media titles are blurred. Wallpaper art belongs to its artist.",
      },
    },
    figures: [
      {
        src: "media/ryoku/widgets.webp", w: 960, h: 644, full: true,
        alt: "Close-up of three desktop widgets: clock, weather and wallpaper switcher.",
        caption: "Quickshell widgets at native resolution: clock, weather and scene switcher.",
      },
      {
        src: "media/ryoku/dock.webp", w: 600, h: 80,
        alt: "Close-up of the desktop dock with app icons and the minimized-window vault.",
        caption: "The dock. The slot with the kanji for “vault” is where minimized windows pour in.",
      },
    ],
    exhibits: ["genie", "compositor"],
    context:
      "Ryoku Noir is my daily Linux desktop on CachyOS, built on Hyprland and a customized Ambxst / Quickshell shell. I wanted macOS-grade window motion on Wayland without keeping the discrete GPU awake.",
    approach: [
      "Genie minimize: one GLSL fragment shader pours a window snapshot into the dock along an S-curve, 840 ms down and 760 ms back, on Super + M or a three-finger swipe.",
      "Snapshot decoding runs off the GUI thread at 960 px or less, and the texture uploads once, so the source is never redrawn per frame.",
      "Six command-center panels (calendar, focus, clock, rain, gallery, visualizer) ship as one Rust binary with link-time optimization.",
      "Bluetooth moved from five-second bluetoothctl polling to Quickshell's native D-Bus bindings.",
      "Boot opens the desktop already locked, with no separate greeter to tear down. A guard ends the session if the lock never appears.",
      "Video wallpapers decode through VA-API on the Intel iGPU, so the RTX 3050 can power down.",
    ],
    outcomes: [
      "Window motion runs at the panel's native 144 Hz.",
      "Removed redundant blur passes that together took about half of the iGPU's frame time.",
      "Packaged as dotfiles with a dry-run installer, automatic backups and one-command rollback.",
    ],
    stack: ["Hyprland", "Wayland", "GLSL", "Rust", "Quickshell / QML", "D-Bus", "Lua", "Python", "VA-API", "Linux"],
    metrics: [
      { k: "Refresh", v: "144 Hz" },
      { k: "Genie", v: "840 ms" },
      { k: "Rust panels", v: "6" },
    ],
    credits: "Built on Hyprland, Quickshell and the open-source Ambxst shell by Axenide.",
  },
  {
    id: "brin-andreev",
    index: "03",
    title: "Andreev Bound States in Superconducting Nanowires",
    kicker: "Research Internship · BRIN",
    period: "Dec 2025 – Feb 2026",
    role: "Research Intern",
    categories: ["quantum"],
    summary:
      "Computational tight-binding analysis in Python/Kwant at the Quantum Matter Research Group, Research Center for Quantum Physics (PRFK), BRIN.",
    blurb: "Tight-binding models of superconducting nanowires, turned into reproducible datasets for BRIN’s Quantum Matter group.",
    visual: {
      kind: "diagram", name: "andreev",
      caption: "Schematic. An electron meets a superconductor and returns as a hole; the round trip binds a state inside the gap. Curves show the textbook short-junction result, E = ±Δ√(1 − τ sin²(φ/2)).",
    },
    context:
      "Onsite internship at Indonesia's National Research and Innovation Agency (BRIN), Research Center for Quantum Physics, within the Quantum Matter Research Group.",
    approach: [
      "Conducted tight-binding modeling of Andreev Bound States in superconducting nanowires using Python/Kwant.",
      "Developed reproducible Python simulation pipelines and automated dataset-generation workflows for quantum-transport modeling.",
    ],
    outcomes: [
      "Delivered reproducible simulation scripts.",
      "Produced structured spectral and transport datasets for the group.",
    ],
    stack: ["Python", "Kwant", "NumPy", "Tight-binding", "Linux"],
    credits: "Supervisor: Dr. Edi Suprayoga, M.Si.",
  },
  {
    id: "cvd",
    index: "04",
    title: "Coordinated Vulnerability Disclosure",
    kicker: "Independent Security Research",
    period: "2026 – Present",
    role: "Security Researcher & Bug Bounty Hunter",
    categories: ["security"],
    summary:
      "Authorized web application testing for government CSIRTs and public VDP / bug bounty programs, under strict scope and disclosure discipline.",
    blurb: "Eleven coordinated reports to government CSIRTs and public programs. Four accepted and triaged.",
    visual: {
      kind: "diagram", name: "disclosure",
      caption: "Eleven coordinated reports, four accepted and triaged (solid gold). Every one passes through the same path, from scope check to disclosure.",
    },
    context:
      "Independent, authorized testing of public web applications through national/regional government CSIRT disclosure programs and public VDP / bug bounty programs.",
    approach: [
      "Written scope verification before any testing.",
      "Rate-limited reconnaissance and minimal proof of impact.",
      "Automated Python reconnaissance with SHA-256 evidence logging.",
      "Internal triage before every submission.",
    ],
    outcomes: [
      "11 coordinated reports submitted across 6 authorized CSIRTs and programs — 4 accepted and triaged.",
      "Two accepted CWE-200 source-map exposures (CVSS 5.3) reported to a national government CSIRT.",
      "Two accepted information-exposure findings reported to a district CSIRT — one verified fixed.",
    ],
    stack: ["Burp Suite", "Nuclei", "ffuf", "katana", "Subfinder", "dnsx", "SQLMap", "Semgrep", "Python"],
    metrics: [
      { k: "Reports", v: "11" },
      { k: "Accepted", v: "4" },
      { k: "Programs", v: "6" },
    ],
    links: [{ label: "CSIRT acknowledgment", href: LINKS.csirtAcknowledgment }],
  },
  {
    id: "thm-lab",
    index: "05",
    title: "Structured Training & Controlled Lab",
    kicker: "TryHackMe · Personal Security Lab",
    period: "2026 – Present",
    role: "Practitioner",
    categories: ["security"],
    summary:
      "50 hands-on TryHackMe rooms (Top 15% global) and controlled-lab assessments across networking, exploitation and credential auditing.",
    blurb: "Fifty hands-on rooms and a private lab for networking, exploitation and credential auditing.",
    visual: {
      kind: "diagram", name: "lab",
      caption: "Fifty completed rooms, one cell each. The gold line is a schematic path from first foothold to root.",
    },
    context:
      "Structured, hands-on security training paired with a personal lab for safely practicing offensive and defensive techniques.",
    approach: [
      "Completed rooms covering web application security, networking, Linux fundamentals, cryptography, privilege escalation and penetration testing.",
      "Packet capture and analysis with Wireshark.",
      "Credential auditing with Hydra and John the Ripper; exploitation workflows with Metasploit.",
      "Server resilience testing with SlowHTTPTest — in a controlled lab only.",
    ],
    outcomes: [
      "Top 15% global ranking on TryHackMe.",
      "Pre Security certificate (THM-EI3FV8Q1Z6).",
      "Currently working through the Cyber Security 101 path.",
    ],
    stack: ["Wireshark", "Hydra", "John the Ripper", "Metasploit", "Nmap", "SlowHTTPTest", "Linux"],
    metrics: [
      { k: "Rooms", v: "50" },
      { k: "Ranking", v: "Top 15%" },
    ],
    links: [{ label: "TryHackMe profile", href: LINKS.tryhackme }],
  },
  {
    id: "urbanpulse",
    index: "06",
    title: "UrbanPulse — Open CCTV & AI Navigation",
    kicker: "GEMASTIK 18 · Smart City",
    period: "2025",
    role: "System & AI Lead (team of 4)",
    categories: ["systems", "security"],
    summary:
      "A 3-module edge-AI and open-API smart-city platform aligned with Surabaya's SITS/ATCS traffic system, built on React/TypeScript.",
    blurb: "Open CCTV meets AI navigation across Surabaya’s 235-intersection traffic network. Top 20 of 210 at GEMASTIK 18.",
    visual: {
      kind: "image", small: "media/urbanpulse/overview-800.webp",
      figure: { src: "media/urbanpulse/overview.webp", w: 1600, h: 1000, alt: "UrbanPulse overview: city pulse, camera health, incidents and response times above a map of Surabaya", caption: "Overview for the control room: city pulse, camera and edge health, incidents and response times over the city map. Demo data. Map © OpenStreetMap contributors." },
    },
    figures: [
      { src: "media/urbanpulse/ops.webp", w: 1600, h: 1000, alt: "UrbanPulse operations view with a triage queue, a tactical map and a response checklist", caption: "Operations: a report becomes a workspace with a tactical map, the priority route and a response checklist. Demo data. Map © OpenStreetMap contributors." },
      { src: "media/urbanpulse/cctv.webp", w: 1600, h: 1000, alt: "UrbanPulse camera table with status, health, uptime, latency and packet loss per camera", caption: "CCTV monitoring: status, health and latency for every camera, the weakest first. Demo data." },
      { src: "media/moments/gemastik-18.webp", w: 1280, h: 720, full: true, alt: "Three UrbanPulse team members in navy ITS jackets and headsets behind their laptops", caption: "The UrbanPulse team at GEMASTIK 18, Smart City division." },
    ],
    figuresNote: "Screens captured from the app’s own source code, running on its built-in demo data.",
    context:
      "Smart-city competition entry designed around Surabaya's SITS/ATCS network of 235 intersections, combining open CCTV feeds with AI-assisted navigation.",
    approach: [
      "Architected a 3-module edge-AI and public/open-API system.",
      "Built the web platform with React, TypeScript, Vite and Tailwind CSS.",
      "Led system and AI architecture for a four-person team.",
    ],
    outcomes: [
      "Top 20 of 210 national finalists — 18th GEMASTIK, Smart City division.",
      "Registered as DJKI Copyright No. 000998616.",
    ],
    stack: ["React", "TypeScript", "Vite", "Tailwind CSS", "Edge-AI", "Computer Vision", "REST API"],
    metrics: [
      { k: "Intersections", v: "235" },
      { k: "Rank", v: "Top 20/210" },
    ],
  },
  {
    id: "weak-lensing",
    index: "07",
    title: "Tomographic Binning for Weak Lensing",
    kicker: "Research Competition · GYIIF",
    period: "2025 – 2026",
    role: "Team Leader (team of 6)",
    categories: ["quantum", "systems"],
    summary:
      "Optimizing tomographic binning under photo-z uncertainties with covariance-matrix analysis of CosmoDC2 synthetic galaxy catalogs.",
    blurb: "How photo-z error leaks galaxies between bins, and the bin width that keeps the most signal. Gold at the 4th GYIIF.",
    visual: {
      kind: "diagram", name: "lensing",
      caption: "Schematic. Galaxies shear into arcs around unseen mass. Below, bins of Δz = 0.60 blur into each other under photo-z scatter σ = 0.05(1 + z).",
    },
    context:
      "Cosmology research project on how photometric-redshift error leaks galaxies between tomographic bins and degrades weak-lensing signal-to-noise.",
    approach: [
      "Modeled CosmoDC2 synthetic galaxy catalogs (m < 25).",
      "Quantified inter-bin leakage under photo-z error σ = 0.05(1 + z) via covariance matrix analysis.",
      "Led six researchers through statistical modeling and SNR optimization.",
    ],
    outcomes: [
      "Optimal signal-to-noise found at Δz = 0.60.",
      "Gold Medal, 4th GYIIF — 364 teams from 9 countries (Jan 2026).",
    ],
    stack: ["Python", "NumPy", "SciPy", "Matplotlib", "Covariance modeling"],
    metrics: [
      { k: "Optimal Δz", v: "0.60" },
      { k: "Award", v: "Gold" },
    ],
  },
  {
    id: "pemfc",
    index: "08",
    title: "Keratin Membrane for PEM Fuel Cells",
    kicker: "PKM-RE · PIMNAS 37",
    period: "2024",
    role: "Team Leader (team of 5)",
    categories: ["quantum"],
    summary:
      "Funded energy-materials research characterizing keratin-based proton-exchange membranes; Silver Medal at the 37th PIMNAS.",
    blurb: "A proton-exchange membrane made from keratin, measured with FTIR, XRD, SEM and EIS. Silver at PIMNAS 37.",
    visual: {
      kind: "diagram", name: "fuelcell",
      caption: "Schematic membrane-electrode assembly. Protons cross the keratin membrane while electrons take the outer circuit.",
    },
    figures: [
      {
        src: "media/pemfc/pemfc-cell.webp", w: 1244, h: 882, paper: true,
        alt: "Exploded fuel cell: anode, gas diffusion layers, proton-exchange membrane and cathode, with hydrogen, oxygen and water.",
        caption: "Project illustration: hydrogen splits at the anode, protons cross the membrane, water leaves at the cathode.",
      },
      {
        src: "media/pemfc/keratin-structure.webp", w: 496, h: 393, paper: true,
        alt: "Keratin structure from amino acids through alpha helix and beta sheet to intermediate filaments.",
        caption: "Project illustration: keratin from amino-acid chain to intermediate filament.",
      },
    ],
    figuresNote: "Some labels are in Indonesian.",
    context:
      "Belmawa-funded student research (PKM-RE) into alternative proton-exchange membranes for PEMFCs.",
    approach: [
      "Led a five-member team securing an Rp 11,000,000 Belmawa grant.",
      "Characterized keratin membranes via FTIR, XRD, SEM and EIS.",
    ],
    outcomes: [
      "Proton conductivity of 2.445 × 10⁻³ S/cm.",
      "Silver Medal, 37th PIMNAS — 525+ finalist teams, 118 universities.",
      "Published in the International Joint Conference on UNESA Proceeding (ISSN 3032-3762).",
    ],
    stack: ["FTIR", "XRD", "SEM", "EIS"],
    metrics: [{ k: "σ", v: "2.445×10⁻³ S/cm" }],
  },
  {
    id: "biosensor",
    index: "09",
    title: "Voltammetric Biosensor Data Analysis",
    kicker: "PKM-RE · MI-PANI Gold Electrode",
    period: "2025",
    role: "Member (team of 5)",
    categories: ["quantum", "systems"],
    summary:
      "Quantitative regression and validation of FTIR, SEM-EDX and voltammetry datasets, benchmarked against UPLC-PDA on blood plasma.",
    blurb: "The regression and validation behind a gold-electrode biosensor, checked against UPLC-PDA on blood plasma.",
    visual: {
      kind: "diagram", name: "voltammetry",
      caption: "Simulated cyclic voltammograms of a reversible couple at four concentrations. Shape only; the measured results are listed above.",
    },
    context: "Nationally funded (Rp 8.95M) research on a molecularly-imprinted polyaniline gold-electrode biosensor.",
    approach: [
      "Performed regression and validation on FTIR, SEM-EDX and voltammetry datasets.",
      "Benchmarked against UPLC-PDA on blood plasma samples.",
    ],
    outcomes: ["R² = 0.973", "LOD = 0.24 mM · LOQ = 0.831 mM"],
    stack: ["Python", "Regression", "FTIR", "SEM-EDX", "Voltammetry"],
    metrics: [
      { k: "R²", v: "0.973" },
      { k: "LOD", v: "0.24 mM" },
    ],
  },
];

/* ───────────────────────────── Services (Contra) ───────────────────────────── */

/** Prices and delivery times repeat the live Contra listings and their covers. Change all three together. */
export const services = {
  intro:
    "I help startups, researchers and small teams turn repetitive manual workflows into reliable Python automation, AI-powered pipelines and clean web dashboards.",
  items: [
    {
      title: "Python Automation & Data Processing",
      cover: "media/services/python-automation.webp",
      coverAlt: "Service cover: a Python pipeline from raw sources to clean outputs.",
      turnaround: "3 days",
      price: "From $150",
      href: "https://contra.com/s/qOZQkEk2-python-automation-and-data-processing-script",
      deliverables:
        "Clean Python script + requirements.txt + README + sample output — Excel/CSV/PDF processing, API sync, automated reports, publication or business charts.",
    },
    {
      title: "AI Workflow & Bot Automation",
      cover: "media/services/ai-workflows.webp",
      coverAlt: "Service cover: a webhook trigger, an LLM routing step and two automated actions.",
      turnaround: "4 days",
      price: "From $250",
      href: "https://contra.com/s/mmmrMvbc-ai-workflow-and-bot-automation-python-n8n-llm-api",
      deliverables:
        "End-to-end automated workflow (webhooks, Telegram / Email / Sheets / Notion + LLM API) with documentation and a deployment guide. Python, n8n or LLM APIs.",
    },
    {
      title: "Interactive Web Dashboard / MVP",
      cover: "media/services/web-dashboard.webp",
      coverAlt: "Service cover: an analytics dashboard interface.",
      turnaround: "5 days",
      price: "From $300",
      href: "https://contra.com/s/Qk2kmNUF-interactive-web-dashboard-mvp-react-type-script",
      deliverables:
        "Responsive React + TypeScript + Vite + Tailwind web app or dashboard connected to your API / CSV / JSON, with tidy source code.",
    },
  ],
};

/* ───────────────────────────── Stack & Research ───────────────────────────── */

/** Six tools per tab, no more. The full list is in `stack`, which the command palette searches. */
export const pillars: { domain: Category; title: string; body: string; tools: string[] }[] = [
  { domain: "quantum", title: "Computational Physics", body: "I take a material from first principles to a working device model, and keep every step reproducible.", tools: ["Quantum ESPRESSO", "Wannier90", "Kwant", "Tight-binding", "Python / SciPy", "SLURM HPC"] },
  { domain: "security", title: "Cybersecurity", body: "I test only what I am authorized to test, log the evidence, and write reports a triage team can act on.", tools: ["Burp Suite", "Nuclei", "Semgrep", "Wireshark", "OWASP / CWE / CVSS", "Coordinated disclosure"] },
  { domain: "systems", title: "AI & Linux Systems", body: "I build automation and interfaces on Linux, from LLM workflows down to window shaders.", tools: ["Linux / Bash", "Rust", "GLSL", "React + TypeScript", "LLM APIs", "n8n / webhooks"] },
];

/** What is on the desk now. Sources: Strategi Karir 2027.md and the TryHackMe profile. */
export const exploring: { title: string; note: string; open?: string }[] = [
  { title: "MoS₂ thesis defense", note: "Preparing", open: "mos2-thesis" },
  { title: "TryHackMe security track", note: "In progress", open: "thm-lab" },
  { title: "2027 roles in Japan and global remote", note: "Open to offers" },
];

/** Marquee rows. Every name also appears in `stack`, a project, or this repository. */
export const marquee: { name: string; domain: Category }[][] = [
  [
    { name: "Python", domain: "quantum" }, { name: "Quantum ESPRESSO", domain: "quantum" }, { name: "Rust", domain: "systems" }, { name: "Wannier90", domain: "quantum" },
    { name: "Burp Suite", domain: "security" }, { name: "Kwant", domain: "quantum" }, { name: "SLURM HPC", domain: "systems" }, { name: "Nuclei", domain: "security" },
    { name: "NumPy", domain: "quantum" }, { name: "GLSL", domain: "systems" }, { name: "Semgrep", domain: "security" }, { name: "MPI", domain: "systems" }, { name: "LaTeX", domain: "quantum" },
  ],
  [
    { name: "Hyprland", domain: "systems" }, { name: "TypeScript", domain: "systems" }, { name: "OWASP Top 10", domain: "security" }, { name: "Linux", domain: "systems" },
    { name: "SciPy", domain: "quantum" }, { name: "React", domain: "systems" }, { name: "Wireshark", domain: "security" }, { name: "Quickshell", domain: "systems" },
    { name: "Astro", domain: "systems" }, { name: "Metasploit", domain: "security" }, { name: "Tailwind CSS", domain: "systems" }, { name: "Matplotlib", domain: "quantum" }, { name: "n8n", domain: "systems" },
  ],
];

export const stack: { group: string; domain: Category; items: string[] }[] = [
  { group: "Computational Physics", domain: "quantum", items: ["Quantum ESPRESSO (DFT)", "Wannier90", "Kwant", "Tight-binding", "Statistical & covariance modeling", "SNR optimization"] },
  { group: "Scientific Python & Data", domain: "quantum", items: ["Python", "NumPy", "Pandas", "SciPy", "Matplotlib", "MATLAB", "LaTeX"] },
  { group: "HPC & Systems", domain: "systems", items: ["Linux (daily driver)", "Bash", "SLURM", "MPI", "Hyprland / Wayland", "GLSL", "Rust", "Quickshell / QML", "Git", "Windows"] },
  { group: "AI & Web", domain: "systems", items: ["Edge-AI / CV pipelines", "LLM API integration", "n8n / webhooks", "React", "TypeScript", "Vite", "Tailwind CSS"] },
  { group: "Offensive Security (VAPT)", domain: "security", items: ["Burp Suite", "Nuclei", "ffuf", "katana", "Subfinder", "dnsx", "SQLMap", "Semgrep", "Frida", "Nmap", "Metasploit"] },
  { group: "Defensive & Network", domain: "security", items: ["Wireshark", "Hydra", "John the Ripper", "SlowHTTPTest", "SHA-256 evidence logging", "Log & traffic analysis"] },
  { group: "Standards & Process", domain: "security", items: ["OWASP Top 10", "CVSS", "CWE", "Coordinated Vulnerability Disclosure", "Scope verification & triage"] },
  { group: "Lab Characterization", domain: "quantum", items: ["FTIR", "XRD", "SEM-EDX", "EIS", "UV-Vis", "Voltammetry", "Ferromagnetic hysteresis"] },
];

/* ───────────────────────────── Honors & Credentials ───────────────────────────── */

export type CertGroup = "hki" | "award" | "academic";
export const certGroups: { id: "all" | CertGroup; label: string }[] = [
  { id: "all", label: "All" },
  { id: "hki", label: "HKI / IP" },
  { id: "award", label: "Awards" },
  { id: "academic", label: "Academic" },
];

export interface Certificate {
  /** File name in public/media/certificates/ (see CERTIFICATES in scripts/build_media.py) */
  id: string;
  group: CertGroup;
  badge: string;
  title: string;
  issuer: string;
  year: string;
  detail: string;
  w: number;
  h: number;
  /** Size of the 640px card preview */
  tw: number;
  th: number;
}

/** Titles follow the wording printed on each document. The first `topCertificates` show before "Show all". */
export const topCertificates = 6;
export const certificates: Certificate[] = [
  { id: "gyiif-2026", group: "award", badge: "Gold", title: "Gold Medal, 4th GYIIF, Physics", issuer: "IYSA / IPB University", year: "2026", detail: "Weak-lensing tomographic binning. 364 teams from 9 countries.", w: 1400, h: 991, tw: 640, th: 453 },
  { id: "pimnas-2024", group: "award", badge: "Silver", title: "Silver Medal, 37th PIMNAS", issuer: "Puspresnas, Ministry of Education", year: "2024", detail: "PKM-RE, presentation category. 525+ teams from 118 universities.", w: 1400, h: 990, tw: 640, th: 453 },
  { id: "hki-urbanpulse", group: "hki", badge: "Copyright", title: "UrbanPulse, No. 000998616", issuer: "DJKI, Ministry of Law", year: "2025", detail: "Open CCTV and AI navigation for Surabaya. Creator; rights held by ITS.", w: 1100, h: 1556, tw: 480, th: 679 },
  { id: "hki-nano-graphene", group: "hki", badge: "Copyright", title: "Nano-Graphene Fertilizer, No. 001065030", issuer: "DJKI, Ministry of Law", year: "2025", detail: "Video work from the 72-day ITS–UMM field trial. Creator; rights held by ITS.", w: 1100, h: 1556, tw: 480, th: 679 },
  { id: "gemastik-2025", group: "award", badge: "Finalist", title: "GEMASTIK 18, Smart City Finalist", issuer: "Ministry of Higher Education", year: "2025", detail: "Finalist announcement letter; UrbanPulse’s team is no. 2 on the list. Top 20 of 210.", w: 1400, h: 713, tw: 480, th: 679 },
  { id: "isopa-2024", group: "academic", badge: "Presenter", title: "Presenter, 1st ISoPA", issuer: "Universitas Negeri Surabaya", year: "2024", detail: "International Seminar on Physics and Its Application. Duck-feather keratin membranes for fuel cells.", w: 1400, h: 989, tw: 640, th: 452 },
  { id: "gyiif-2023", group: "award", badge: "Gold", title: "Gold Medal, 1st GYIIF, Environmental Science", issuer: "IYSA / IPB University", year: "2023", detail: "Flavonoids in native wild plants around SMAN 1 Bengkulu.", w: 1400, h: 991, tw: 640, th: 453 },
  { id: "gyiif-2023-special", group: "award", badge: "Special award", title: "Food Science & Technology Special Award", issuer: "FATETA, IPB University", year: "2023", detail: "Department award for the same project at the 1st GYIIF. Team of five.", w: 1400, h: 991, tw: 640, th: 453 },
  { id: "pkm-2024", group: "academic", badge: "Grant", title: "PKM-RE Research Funding Award", issuer: "Ditjen Diktiristek", year: "2024", detail: "National student research grant for the PEMFC membrane project. Team leader, five members.", w: 1400, h: 990, tw: 640, th: 453 },
  { id: "panelist-2024", group: "academic", badge: "Panelist", title: "Panelist, PKTI-TD Aktuaria", issuer: "Actuarial Science, ITS", year: "2024", detail: "2–3 November 2024.", w: 1400, h: 981, tw: 640, th: 448 },
  { id: "physics-2022", group: "award", badge: "3rd place", title: "National Physics Experiment Competition", issuer: "Universitas Bengkulu", year: "2022", detail: "POIF XXIV Plus, high-school level.", w: 1400, h: 1137, tw: 640, th: 520 },
  { id: "math-2022", group: "award", badge: "1st place", title: "Mathematics Olympiad, Matematika Vaganza IV", issuer: "HIMATESA, Universitas Bengkulu", year: "2022", detail: "Provincial olympiad, Bengkulu.", w: 1400, h: 989, tw: 640, th: 452 },
  { id: "biology-2022", group: "award", badge: "Silver", title: "National Biology Competition", issuer: "LKP Pakar Akademi", year: "2022", detail: "20 February 2022.", w: 1400, h: 990, tw: 640, th: 453 },
];

/**
 * Award moments. The ones with a photo (scripts/sync_real_media.py) take turns on the stage in Honors, in this order; the others
 * go in the strip below it. `focus` is the object-position that keeps every face in the frame, `certificate` a document in the vault.
 */
export interface Moment { id: string; year: string; tab?: string; focus?: string; title: string; detail: string; alt: string; event?: string; badge?: string; story?: string; facts?: { k: string; v: string }[]; certificate?: string }
export const moments: Moment[] = [
  {
    id: "pimnas-37", tab: "PIMNAS 37", focus: "50% 16%", year: "October 2024", title: "Silver at PIMNAS 37", event: "PIMNAS", badge: "Silver medal", certificate: "pimnas-2024",
    detail: "Universitas Airlangga, Surabaya. PKM-RE presentation, five-member team.",
    alt: "The team on the PIMNAS 37 stage in navy ITS jackets, holding the ITS flag and the second-place prize board",
    story: "I led a five-member team that turned keratin into a proton-exchange membrane for fuel cells. At Indonesia’s national student science week, our presentation took silver.",
    facts: [{ k: "Field", v: "525+ teams, 118 universities" }, { k: "Category", v: "PKM-RE, presentation" }, { k: "Host", v: "Universitas Airlangga, Surabaya" }],
  },
  {
    id: "gyiif-2026", tab: "4th GYIIF ’26", focus: "50% 42%", year: "January 2026", title: "Gold at the 4th GYIIF", event: "GYIIF", badge: "Gold medal", certificate: "gyiif-2026",
    detail: "Physics category, Bogor and online. 364 teams from 9 countries.",
    alt: "Six team members outside the Fisika Madya laboratory at ITS with their certificates, one of them holding up the gold medal",
    story: "I led a team of six through one question in cosmology: how wide to slice galaxy distances so a weak-lensing map keeps the most signal. It took gold in Physics.",
    facts: [{ k: "Field", v: "364 teams, 9 countries" }, { k: "Category", v: "Physics" }, { k: "Photo", v: "Fisika Madya laboratory, ITS" }],
  },
  {
    id: "gemastik-18", tab: "GEMASTIK 18", focus: "50% 45%", year: "2025", title: "GEMASTIK 18 finalist", event: "GEMASTIK", badge: "Finalist", certificate: "gemastik-2025",
    detail: "Smart City division with UrbanPulse. Top 20 of 210 teams.",
    alt: "Three UrbanPulse team members in navy ITS jackets and headsets behind their laptops, in front of a green screen",
    story: "UrbanPulse joins open CCTV with AI navigation across Surabaya’s 235 intersections. I led the system and AI architecture, and we finished in the national top 20.",
    facts: [{ k: "Field", v: "Top 20 of 210 teams" }, { k: "Division", v: "Smart City" }, { k: "Project", v: "UrbanPulse, team of four" }],
  },
  { id: "csirt", tab: "4× CSIRT accepted", year: "2026", title: "Accepted CSIRT disclosures", detail: "Four reports accepted by government CSIRTs.", alt: "Accepted CSIRT disclosures" },
  { id: "isopa-2024", tab: "1st ISoPA, presenter", year: "2024", title: "Presenting at the 1st ISoPA", event: "ISoPA", badge: "Presenter", detail: "Universitas Negeri Surabaya. Keratin membranes for fuel cells.", alt: "Presenting at the 1st ISoPA", certificate: "isopa-2024" },
  {
    id: "gyiif-2023", tab: "1st GYIIF ’23", focus: "50% 25%", year: "January 2023", title: "Gold and FATETA special award", event: "GYIIF", badge: "Gold medal", certificate: "gyiif-2023",
    detail: "1st GYIIF, IPB University, Bogor. Environmental Science.",
    alt: "Seven people in blue embroidered blazers holding up gold medals at the 1st GYIIF",
    story: "In high school in Bengkulu, our team of five studied flavonoids in the wild plants around the school. The project took gold and a special award in food science from FATETA.",
    facts: [{ k: "Category", v: "Environmental Science" }, { k: "Special", v: "Food Science & Technology, FATETA" }, { k: "Host", v: "IPB University, Bogor" }],
  },
];

/** Recognition that has no certificate in the vault. */
export const honors: { year: string; title: string; detail: string; kind: string; href?: string }[] = [
  { year: "2026", title: "Accepted CSIRT Disclosures", detail: "4 reports accepted by government CSIRTs · one verified fixed", kind: "Credential", href: LINKS.csirtAcknowledgment },
  { year: "2026", title: "TryHackMe — Top 15% Global", detail: "50 rooms · Pre Security certificate THM-EI3FV8Q1Z6", kind: "Credential", href: LINKS.tryhackme },
  { year: "2024", title: "International Conference Proceeding", detail: "Int'l Joint Conference on UNESA · ISSN 3032-3762", kind: "Publication" },
];

export const leadership: { period: string; title: string; detail: string }[] = [
  { period: "2025", title: "Lecturer Assistant Coordinator — Fundamentals of Physics, ITS", detail: "Recruitment, scheduling, placement and refresher training for 99 teaching assistants across 158 classes." },
  { period: "2024 – 2026", title: "Teaching & Laboratory Assistant — Physics, ITS", detail: "Taught 7 undergraduate classes (~450+ students, incl. IUP); guided 80 students in the Ferromagnetic Hysteresis lab." },
  { period: "2024 – 2025", title: "Physics Lecturer — Matriculation Programs, ITS", detail: "Classical Mechanics (AMN, BIMITS) and Electricity & Magnetism (KEMENAG scholars); authored a 65-page exam solution book." },
  { period: "2025", title: "Coordinator — Thematic Community Service (Perpusnas / ITS)", detail: "Led 10 students and managed an Rp 27M ITS grant for literacy programs and a book chapter in Nganjuk." },
  { period: "2023 – 2025", title: "Campus Organizations, ITS", detail: "Vice GM, MetaSense Research Team (BEM FSAD); Staff, R&T Division (BEM ITS); SRE ITS; Secretary, ILITS Bengkulu." },
];

/** Photos of the same work, cut to 4:3 by scripts/sync_real_media.py. */
export const leadershipPhotos: { id: string; title: string; note: string; alt: string }[] = [
  { id: "asdos-class", title: "Physics Teaching Assistant", note: "7 undergraduate classes (~450+ students)", alt: "Eleven students and teaching assistants in front of a whiteboard full of mechanics equations" },
  { id: "aslab-modern", title: "Modern Physics Lab Assistant", note: "Dept. of Physics, ITS", alt: "Seven people with reports and laptops in front of the Department of Physics sign at ITS" },
  { id: "kkn-tematik", title: "KKN Tematik Coordinator", note: "Rp 27M ITS / Perpusnas literacy grant", alt: "Students in navy ITS jackets and two officials on stage at the closing of the literacy programme" },
  { id: "bem-fsad", title: "Vice GM, MetaSense (BEM FSAD)", note: "Campus research & organizations", alt: "Twelve members of the MetaSense team in matching mint jackets" },
];

/* ───────────────────────────── Social ───────────────────────────── */

export const socials: { label: string; href: string }[] = [
  { label: "LinkedIn", href: LINKS.linkedin },
  { label: "TryHackMe", href: LINKS.tryhackme },
  { label: "GitHub", href: LINKS.github },
  { label: "Contra", href: LINKS.contra },
];

/** Order matters: the nav and command palette follow it. */
export const sections = [
  { id: "top", label: "Top", nav: false },
  { id: "work", label: "Work", nav: true },
  { id: "lab", label: "Lab", nav: true },
  { id: "about", label: "About", nav: true },
  { id: "services", label: "Services", nav: true },
  { id: "honors", label: "Honors", nav: true },
  { id: "contact", label: "Contact", nav: true },
] as const;

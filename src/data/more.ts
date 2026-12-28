import type { Logo } from "./cases";

/**
 * What the floating cards say: more than a screen should, for those who ask. The stories are Muhammad's own (his interview notes and what he
 * answered in December 2026), told only as far as he allowed; no agency, lecturer or team-mate is blamed or named in them. Everything else repeats profile.ts.
 */
export type Part = [title: string, text: string, logo?: Logo];
/** The second leaf of a project's card: the abstract as it stands in the paper, or an overview where there is none. */
export interface Paper { tab: "Abstract" | "Overview"; title: string; source: string; text: string; link?: [label: string, href: string] }
export interface More { parts: Part[]; facts: [label: string, text: string][]; paper: Paper }
/** What stands behind one group of photographs: a year, what it was, and one line on what he did. */
export interface Group { logo?: Logo; note?: string; lists: [title: string, rows: [when: string, what: string, did: string][]][] }

export const about = {
  parts: [
    ["The turning point", "In middle school I lost direction. Nobody else was going to fix that, so I rebuilt my habits from zero. They took me to Physics at ITS."],
    ["Why both", "Physics taught me to take a system apart and to test every guess. I read a web application the same way."],
    ["After hours", "I keep tuning my Linux desktop, and I play Ghost of Tsushima, Fallout and Assassin’s Creed."],
  ] as Part[],
  seeking: { title: "What I’m looking for in 2027", facts: [["First", "Junior security engineer or penetration tester"], ["Also", "Scientific computing, data and AI"], ["Now", "Remote or part-time"], ["From April 2027", "Full-time, once I have graduated"], ["Where", "Surabaya, Tokyo or remote"]] as [string, string][] },
};

export const more: Record<string, More> = {
  cvd: { parts: [["How I decide what to send", "Every test starts with the written scope. I keep requests slow, store each result with its hash, and go through my own findings again before a report leaves my desk."]], facts: [["Role", "Independent security researcher"], ["Where", "Six government CSIRTs and public programs"], ["Accepted so far", "Information exposure, such as source maps left on a live site"]],
    paper: { tab: "Overview", title: "Coordinated vulnerability disclosure", source: "Independent work, 2026 to present", text: "Independent, authorized testing of public web applications, through the disclosure programs of national and regional government CSIRTs and through public disclosure and bug bounty programs. Scope is verified in writing before any test. Reconnaissance is rate-limited, impact is proven with as little as possible, and every piece of evidence is logged with a SHA-256 hash. Findings pass an internal triage before they are submitted." } },
  "mos2-thesis": { parts: [["The hard part", "Eight relaxation runs in a row did not converge, at about three days each. So we narrowed the question, I automated the queue, and all twelve devices were done in three weeks."]], facts: [["Role", "Researcher, with two advisors"], ["Machine", "A SLURM cluster, 8 to 32 processes per run"], ["Size", "810 to 2,880 atoms per device"], ["Each device", "25 energies, and current from −80 to +80 mV"]],
    paper: { tab: "Abstract", title: "Quantum transport simulations in lateral 1T/2H/1T-MoS₂ nanoribbon junctions: a tight-binding study", source: "Undergraduate thesis, ITS, 2026. Defense pending.", text: "The lateral 1T/2H/1T-phase MoS₂ junction combines metallic contacts with a central region that is semiconducting in its monolayer form. Nanoribbon formation can alter the electronic properties of the central region through the emergence of edge states, so its transport response cannot be determined solely from monolayer properties. This study aimed to determine the changes in electronic characteristics induced by nanoribbon formation and the effects of nanoribbon width and 2H-region length on electrical transport in this junction. Tight-binding model parameters were obtained by Wannierizing density functional theory (DFT) results and implemented in Kwant to calculate band structures, transmission, current, and conductance using the Landauer–Büttiker formalism. The spinless model was examined for four zigzag nanoribbon widths of 6, 8, 10, and 12 Mo chains and three 2H-region lengths of 12, 24, and 36 cells. Current was calculated at 0 K over a bias range of −80 to +80 mV while keeping the equilibrium transmission fixed. The results showed that the 2H monolayer had a band gap of approximately 1.66 eV, whereas the 1T phase was metallic. The 2H nanoribbons became metallic at all investigated widths, with states near the Fermi energy predominantly localized at the edges, while the 1T nanoribbons remained metallic. Variations in width and length produced nonmonotonic changes in transmission and zero-bias conductance. The configuration with a width of 12 Mo chains and a 2H-region length of 12 cells yielded a zero-bias conductance of 68.057 µS and a current of 3.812 µA at +80 mV, the highest values among the 12 configurations on the common comparison energy grid. These results indicate that edge states and energy-dependent transmission must be considered when assessing the effects of geometry on electrical transport in lateral MoS₂ junctions." } },
  urbanpulse: { parts: [["The hard part", "Not the software. A city system only works when the city takes part, and that cooperation was harder to get than any line of code."], ["Three parts, one system", "UrbanAction is the control room, UrbanConnect the public portal with an open API, and UrbanCare keeps the cameras healthy. The video stays next to the camera; only counts, speeds and alerts travel."]], facts: [["Role", "System and AI lead, team of four"], ["Built with", "React, TypeScript, Vite, Tailwind CSS"], ["Registered", "Copyright No. 000998616"]],
    paper: { tab: "Abstract", title: "UrbanPulse: an open system of CCTV and AI for safe and healthy navigation in Surabaya", source: "GEMASTIK 18 bulletin, 2025. Translated from Indonesian.", text: "Surabaya faces growing challenges in keeping the city safe, its traffic moving and its air healthy as traffic and urban activity increase. Existing monitoring systems such as SCATS and SITS are still passive and not fully integrated, so they do not yet produce real-time and predictive information about the situation. In answer, UrbanPulse was developed as an open system built on the CCTV network and artificial intelligence, for a city that adapts and works together. It combines visual data from thousands of cameras to analyze traffic density, detect anomalies and map risk zones automatically. With visual processing based on deep learning, UrbanPulse can also estimate air quality from the correlation between vehicle volume and pollution, so that people can choose a route that is not only fast and safe but also healthy. The information flows through three channels: an operations dashboard for government agencies such as the transport department and the police, a public platform, and an open API for academics and developers. Because it uses the CCTV infrastructure that already exists, the system is cost-efficient and easy to replicate in other cities. UrbanPulse contributes to more efficient traffic, transparent public data and quality of life, and conceptually supports Sustainable Development Goals 11, 3 and 16." } },
  "wayland-desktop": { parts: [["The hard part", "Only the idea. Once I knew that a window should pour like water, I knew what to build."], ["Small things you feel", "Every blur pass that did no work had to go. Together they had taken about half of the small GPU’s time for each frame."]], facts: [["A window falls in", "0.84 s, and comes back in 0.76 s"], ["To install", "One script with a dry run, backups and a way back"], ["Graphics", "Intel for the desktop, RTX 3050 asleep until needed"]],
    paper: { tab: "Overview", title: "A desktop with window motion of its own", source: "Personal project, 2026", text: "My daily Linux desktop on CachyOS, built on Hyprland and a customized Quickshell shell. The aim was smooth window motion on Wayland without keeping the discrete GPU awake. One GLSL fragment shader pours a window snapshot into the dock along an S-curve. The snapshot is decoded away from the interface thread and uploaded once, so the source is never redrawn for each frame. Six panels (calendar, focus, clock, rain, gallery and visualizer) ship as one Rust binary, Bluetooth reports over D-Bus instead of being polled, and video wallpapers decode on the Intel GPU so that the RTX 3050 can power down." } },
  "brin-andreev": { parts: [["The leap", "In my fifth semester I went from textbook problems to modelling a real superconducting device."], ["What stayed behind", "Python scripts and ordered datasets, so the group can run the same models again without me."]], facts: [["Role", "Research intern, on site"], ["Group", "Quantum Matter, Research Center for Quantum Physics"], ["Method", "Tight-binding models of Andreev bound states"]],
    paper: { tab: "Overview", title: "Andreev bound states in superconducting nanowires", source: "Research internship, BRIN Research Center for Quantum Physics, December 2025 to February 2026", text: "An on-site internship in the Quantum Matter Research Group at Indonesia’s National Research and Innovation Agency. I carried out a computational tight-binding analysis of Andreev bound states in a proximity-induced superconducting nanowire with Python and Kwant, and developed reproducible simulation scripts that generate spectral and quantum-transport datasets for the group." } },
  "thm-lab": { parts: [["What I practice", "Web security, networking, Linux, cryptography, privilege escalation and penetration testing, one hands-on room at a time."]], facts: [["Certificate", "Pre Security, THM-EI3FV8Q1Z6"], ["Now", "Cyber Security 101 path"], ["At home", "A closed network for traffic capture and stress tests"]],
    paper: { tab: "Overview", title: "Structured training and a controlled lab", source: "TryHackMe and my own lab, 2026 to present", text: "Hands-on security training paired with a personal lab for practicing offensive and defensive techniques safely. The rooms cover web application security, networking, Linux fundamentals, cryptography, privilege escalation and penetration testing. In the lab I capture and analyze packets with Wireshark, audit credentials with Hydra and John the Ripper, work through exploitation with Metasploit, and test how servers hold up with SlowHTTPTest. All of it stays inside that lab." } },
  pemfc: { parts: [["The hard part", "We were the youngest funded team at ITS, and many doubted us. No paper gave exact amounts, so we found the recipe by trial and error. When help with the poster fell away, we made it ourselves."]], facts: [["Team", "Quack.cell"], ["Role", "Team leader, five people from four departments"], ["Funding", "Rp 11,000,000 from Belmawa"], ["Conductivity", "2.445 mS/cm"]],
    paper: { tab: "Abstract", title: "Membrane Innovation for Proton Exchange Membrane Fuel Cells (PEMFCs) Based on Duck Feather Keratin Extract as Environmentally Friendly and Efficient Alternative Energy", source: "Proceeding of International Joint Conference on UNESA, Vol. 2, No. 2, 2025. ISSN 3032-3762.", text: "The interest in renewable and sustainable energy is increasing because it offers a clean and environmentally friendly approach. One system that produces renewable energy is a fuel cell, which produces electricity through electrochemical reactions. In fuel cells, the membrane has an important role in delivering the protons produced from the anode to the cathode. The membrane used can be replaced with an alternative membrane. Recent research into alternative ‘green’ membranes has become an exciting area of study. In this research, a proton-conducting keratin-based membrane was made from duck feather waste. Duck feather keratin extraction is carried out by dissolving the feathers in an alkaline solution and precipitating the supernatant obtained at the triple point. The phases contained in duck feathers and dry keratin that have been prepared, have been researched and are known to be related to the amide functional group which has an α-helical and β-sheet structure. Dry keratin exhibits agglomerated flat particles with a size of several microns. This indicates the potential of keratin derived from duck feathers for applications in fuel cell membranes.", link: ["Read the paper", "https://proceeding.unesa.ac.id/index.php/pijcu/article/view/4150"] } },
  "weak-lensing": { parts: [["The hard part", "Filtering the catalog. Which galaxies stay in decides everything that comes after."], ["Where the balance lies", "Slices 0.60 wide in redshift kept the most signal. Thinner ones lost it to noise, thicker ones averaged it away."]], facts: [["Role", "Team leader, six people"], ["Data", "CosmoDC2, galaxies brighter than magnitude 25"], ["Distance error", "0.05 (1 + z)"]],
    paper: { tab: "Abstract", title: "Optimizing Tomographic Binning for Weak Lensing Reconstruction in the Presence of Photometric Redshift Uncertainties", source: "Paper for the 4th GYIIF, 2026", text: "Photometric redshift (photo-z) estimation uncertainty represents a primary systematic challenge in future weak lensing cosmology surveys, potentially degrading the accuracy of tomographic reconstruction. This study aims to assess the robustness of galaxy-clustering-based lensing estimators against redshift uncertainties and to optimize tomographic binning strategies to recover the Signal-to-Noise Ratio (SNR). Leveraging the CosmoDC2 synthetic catalog with a magnitude cut of m < 25, we modeled the galaxy distribution, yielding a characteristic parameter of z₀ = 0.62 and a linear bias evolution of b(z) = 1 + 1.27(z − 0.09). The impact of inter-bin leakage due to photometric errors of σ = 0.05(1 + z) was quantified via covariance matrix analysis, revealing significant signal purity degradation in narrow bins. Optimization simulation results indicate that a coarse binning strategy is superior to high-resolution tomography for these survey characteristics. The cumulative SNR peaks at a bin width of Δz = 0.60, where bin widening proves effective in mitigating shot noise dominance and minimizing systematic leakage impacts. These findings suggest that in regimes of moderate photometric uncertainty, prioritizing bin occupancy statistics yields greater advantages than pursuing fine redshift resolution." } },
  biosensor: { parts: [["The hard part", "Making the electrode. Sometimes its curve simply did not come out the way it should."], ["My part", "I turned raw curves into numbers one can argue with: the fit, its limits, and how it compares with the standard method on real plasma."]], facts: [["Team", "Sensing Aura"], ["Role", "Member, team of five"], ["Fit", "R² = 0.973"], ["Smallest amount it can tell", "0.24 mM"]],
    paper: { tab: "Abstract", title: "Determination of Phenylalanine in Blood by Voltammetry with a Gold Electrode Modified with Molecularly Imprinted Polyaniline (MI-PANI)", source: "Manuscript, PKM 2025. Unpublished; title translated.", text: "Hyperphenylalaninemia is a congenital metabolic disorder characterized by elevated levels of L-Phe in the blood. Early detection of L-Phe is essential in the implementation of NBS to prevent permanent neurological damage caused by L-Phe accumulation. In this study, a gold-based working electrode modified with Molecularly Imprinted Polyaniline (MI-PANI) was developed for the electrochemical detection of L-Phe. The C/Au/MI-PANI electrode was fabricated through controlled electrodeposition and electropolymerization processes, which were confirmed by FTIR and SEM-EDX characterizations. Voltammetric analysis demonstrated a good linear relationship between peak current and L-Phe concentration in the range of 0.125–10 mM, with a R² of 0.973 and a sensitivity of 5.95 × 10^−4 mA/mM. At higher concentrations (10–100 mM), the sensitivity decreased to 8.146 × 10^−5 mA/mM with an R² of 0.869, due to surface saturation effects. LOD and LOQ were determined to be 0.24 mM and 0.831 mM, respectively, indicating high precision at low concentrations. The plasma sample test showed an L-Phe concentration of 49.7 mM, higher than the UPLC-PDA reference value of 27.1 mM, attributed to the plasma matrix effect. Therefore, the C/Au/MI-PANI electrode exhibits high sensitivity and strong potential for application as an electrochemical sensor to support NBS." } },
};

/** The groups of the photo wall, told in years. Source: CV Master (December 2026), the certificates and the report of the literacy program. */
export const groups: Record<"Teaching" | "Research" | "Competitions" | "Community", Group> = {
  Teaching: {
    logo: { src: "media/logos/assistants.webp", w: 188, h: 180, alt: "Logo of the physics assistants: an atom rising from an open book" }, note: "The logo of our assistants. I drew it.",
    lists: [
      ["At ITS", [
        ["2024 to 2026", "Teaching and laboratory assistant", "Seven classes of my own with about 450 students, one of them international, and the hysteresis experiment in the Modern Physics Lab."],
        ["2025", "Coordinator of 99 assistants", "I recruited, placed, scheduled and trained them for 158 classes of Fundamentals of Physics."],
        ["2024 to 2025", "Lecturer in preparation programs", "Electrodynamics for scholars of the Ministry of Religious Affairs, mechanics for AMN Surabaya and Bidikmisi ITS."],
      ]],
      ["Beyond the classroom", [
        ["2025", "Solution book", "41 worked exam solutions in mechanics on 65 pages, for TDC ITS."],
        ["2025", "Guest speaker", "Renewable energy, at SMA Trimurti Surabaya."],
        ["2024", "Physics Summit Olympiad", "I wrote ten problems for its national high-school contest."],
      ]],
    ],
  },
  Research: {
    lists: [
      ["Projects", [
        ["2026", "Thesis on MoS₂ junctions", "Physics ITS, with an advisor at BRIN."],
        ["Dec 2025 to Feb 2026", "Internship at BRIN", "Quantum Matter Research Group, Research Center for Quantum Physics."],
        ["2025", "Biosensor, PKM-RE", "Member of the team Sensing Aura. National funding of Rp 8.95M."],
        ["2024", "Keratin membrane, PKM-RE", "Leader of the team Quack.cell. National funding of Rp 11M."],
      ]],
      ["Papers and teams", [
        ["2025", "MetaSense Research Team", "Vice general manager, BEM FSAD ITS."],
        ["2025", "Two registered copyrights", "UrbanPulse, and a film on nano-graphene fertilizer. Held by ITS."],
        ["2025", "Conference paper", "The keratin membrane, in the UNESA proceeding."],
        ["August 2024", "Speaker, 1st ISoPA", "The same membrane, at Universitas Negeri Surabaya."],
      ]],
    ],
  },
  Competitions: {
    lists: [
      ["At university", [
        ["January 2026", "Gold, 4th GYIIF", "Physics. 364 teams from 9 countries."],
        ["October 2025", "Finalist, GEMASTIK 18", "Smart City. Top 20 of 210 teams."],
        ["October 2024", "Silver, PIMNAS 37", "PKM-RE presentation. 525+ teams from 118 universities."],
        ["2024", "BSO Pandawa, UKM Penalaran", "The ITS squad for scientific writing."],
      ]],
      ["Before ITS", [
        ["January 2023", "Gold and special award, 1st GYIIF", "Environmental science, IPB University."],
        ["2022", "1st place, Mathematics Olympiad", "Bengkulu province."],
        ["2022", "3rd place, Physics Experiment", "National, with a Wardenclyffe Tower."],
        ["February 2022", "Silver, National Biology Competition", "LKP Pakar Akademi."],
      ]],
    ],
  },
  Community: {
    lists: [
      ["Service", [
        ["1 July to 9 August 2025", "Literacy program in Kuncir, Nganjuk", "I coordinated a team of ten at the village library Bina Insani: story hours, reading and writing classes, school visits and a contest in poetry, reading and coloring. ITS funded it with Rp 27M."],
        ["2025", "Nano-graphene fertilizer in Magetan", "Field team of ITS and UMM. Six rounds on a rice plot in Lembeyan Wetan over 72 days, and a film about it."],
        ["2023 to 2024", "INI LHO ITS! Bengkulu", "Secretary. We told 13 high schools in my home province about ITS."],
      ]],
      ["Student organizations", [
        ["2025", "BEM ITS, Research and Technology", "Staff, for the achievements of other students."],
        ["2024", "BEM ITS, scientific companion", "I helped freshmen with their research proposals."],
        ["2024", "GERIGI ITS", "Secretariat of the freshman orientation, with 20 freshmen in my care."],
        ["2023 to 2024", "Society of Renewable Energy ITS", "Member, competition division."],
      ]],
    ],
  },
};

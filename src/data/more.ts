import type { Logo } from "./cases";

/**
 * What the floating cards say: more than a screen should, for those who ask. The stories are Muhammad's own (his interview notes and what he
 * answered in December 2026), told only as far as he allowed; no agency or team-mate is named in them, and nobody is blamed. Everything else repeats his CV Master
 * (December 2026), the certificates and profile.ts. He chose to show his grades, his advisors, the count of his reports and the grants.
 */
export type Part = [title: string, text: string, logo?: Logo];
/** The second leaf of a project's card: the abstract as it stands in the paper. A project without a paper has none. */
export interface Paper { title: string; source: string; text: string; link?: [label: string, href: string] }
/** `did` and `result` are the lines of the CV, one by one. */
export interface More { parts: Part[]; did: string[]; result: string[]; facts: [label: string, text: string][]; paper?: Paper }

/** One line of the profile, as in a CV. `project` leads to a project, and to its abstract where there is one. */
export interface Row { when: string; what: string; did: string[]; project?: string; link?: [label: string, href: string]; logo?: Logo }
export type Section = [title: string, rows: Row[]] | [title: string, facts: [label: string, text: string][]];
/** One leaf of the profile: its word at the left of the card, and its parts, which stand one below the other. */
export interface Leaf { id: string; tab: string; columns: Section[][] }

export const about = {
  parts: [
    ["The turning point", "In middle school I lost direction. Nobody else was going to fix that, so I rebuilt my habits from zero. They took me to Physics at ITS."],
    ["Why both", "Physics taught me to take a system apart and to test every guess. I read a web application the same way."],
    ["After hours", "I keep tuning my Linux desktop, and I play Ghost of Tsushima, Fallout and Assassin’s Creed."],
  ] as Part[],
  seeking: { title: "What I’m looking for", facts: [["First", "Junior security engineer or penetration tester"], ["Also", "Scientific computing, data and AI"], ["When", "Now, remote or full-time"], ["Where", "Surabaya, Tokyo or remote"]] as [string, string][] },
};

export const more: Record<string, More> = {
  cvd: { parts: [["What it is", "I test public web applications on my own, with permission, through the disclosure programs of government CSIRTs and through public bug bounty programs. What I find goes to them first."]],
    did: [
      "Checked the written scope before every test.",
      "Kept reconnaissance slow, and proved impact with as little as possible.",
      "Wrote Python tools for reconnaissance and for logging every piece of evidence with its SHA-256 hash.",
      "Went through every finding again myself before I sent it.",
    ],
    result: [
      "11 reports to six programs: 4 accepted, 4 pending, 2 closed as invalid or duplicate, 1 without a real answer.",
      "Two source maps left open at a national government CSIRT (CWE-200, CVSS 5.3), accepted.",
      "Two reports of exposed information at a district CSIRT, accepted. One is verified as fixed.",
    ],
    facts: [["Role", "Independent security researcher"], ["Where", "Six government CSIRTs and public programs"], ["Since", "2026"]] },
  "mos2-thesis": { parts: [["The hard part", "Eight relaxation runs in a row did not converge, at about three days each. So we narrowed the question, I automated the queue, and all twelve devices were done in three weeks."]],
    did: [
      "Built one workflow from first principles to a model of the whole device: Quantum ESPRESSO, Wannier90, then Kwant.",
      "Ran it on a SLURM cluster: DFT on 8 to 32 processes, transport on 16 CPUs with 64 GiB of memory.",
      "Relaxed nanoribbons of up to 54 atoms. The longest run took 2.9 days.",
      "Calculated twelve devices, four widths and three lengths, at 25 energies each, with currents from −80 to +80 mV.",
    ],
    result: [
      "A single layer of the 2H phase has a band gap of about 1.66 eV. The 1T phase is a metal.",
      "Cut into a ribbon, the 2H phase conducts at every width, along its edges.",
      "The best device, 12 chains wide and 12 cells long, reaches 68.057 µS and 3.812 µA at +80 mV.",
    ],
    facts: [["Role", "Researcher"], ["Advisors", "Retno Asih, Ph.D. (ITS) and Dr. Edi Suprayoga (BRIN)"], ["Size", "810 to 2,880 atoms per device"], ["Status", "Completed, defense pending"]],
    paper: { title: "Quantum transport simulations in lateral 1T/2H/1T-MoS₂ nanoribbon junctions: a tight-binding study", source: "Undergraduate thesis, ITS, 2026. Defense pending.", text: "The lateral 1T/2H/1T-phase MoS₂ junction combines metallic contacts with a central region that is semiconducting in its monolayer form. Nanoribbon formation can alter the electronic properties of the central region through the emergence of edge states, so its transport response cannot be determined solely from monolayer properties. This study aimed to determine the changes in electronic characteristics induced by nanoribbon formation and the effects of nanoribbon width and 2H-region length on electrical transport in this junction. Tight-binding model parameters were obtained by Wannierizing density functional theory (DFT) results and implemented in Kwant to calculate band structures, transmission, current, and conductance using the Landauer–Büttiker formalism. The spinless model was examined for four zigzag nanoribbon widths of 6, 8, 10, and 12 Mo chains and three 2H-region lengths of 12, 24, and 36 cells. Current was calculated at 0 K over a bias range of −80 to +80 mV while keeping the equilibrium transmission fixed. The results showed that the 2H monolayer had a band gap of approximately 1.66 eV, whereas the 1T phase was metallic. The 2H nanoribbons became metallic at all investigated widths, with states near the Fermi energy predominantly localized at the edges, while the 1T nanoribbons remained metallic. Variations in width and length produced nonmonotonic changes in transmission and zero-bias conductance. The configuration with a width of 12 Mo chains and a 2H-region length of 12 cells yielded a zero-bias conductance of 68.057 µS and a current of 3.812 µA at +80 mV, the highest values among the 12 configurations on the common comparison energy grid. These results indicate that edge states and energy-dependent transmission must be considered when assessing the effects of geometry on electrical transport in lateral MoS₂ junctions." } },
  urbanpulse: { parts: [["The hard part", "Not the software. A city system only works when the city takes part, and that cooperation was harder to get than any line of code."], ["Three parts, one system", "UrbanAction is the control room, UrbanConnect the public portal with an open API, and UrbanCare keeps the cameras healthy. The video stays next to the camera; only counts, speeds and alerts travel."]],
    did: [
      "Designed the system in three modules, with AI at the camera and an open API.",
      "Fitted it to the traffic network Surabaya already has, SITS/ATCS with 235 intersections.",
      "Built the web platform in React and TypeScript.",
    ],
    result: [
      "National finalist at GEMASTIK 18, Smart City: top 20 of 210 teams.",
      "Registered as a copyright in October 2025, four creators, held by ITS.",
    ],
    facts: [["Role", "System and AI lead, team of four"], ["Built with", "React, TypeScript, Vite, Tailwind CSS"], ["Registered", "Copyright No. 000998616"]],
    paper: { title: "UrbanPulse: an open system of CCTV and AI for safe and healthy navigation in Surabaya", source: "GEMASTIK 18 bulletin, 2025. Translated from Indonesian.", text: "Surabaya faces growing challenges in keeping the city safe, its traffic moving and its air healthy as traffic and urban activity increase. Existing monitoring systems such as SCATS and SITS are still passive and not fully integrated, so they do not yet produce real-time and predictive information about the situation. In answer, UrbanPulse was developed as an open system built on the CCTV network and artificial intelligence, for a city that adapts and works together. It combines visual data from thousands of cameras to analyze traffic density, detect anomalies and map risk zones automatically. With visual processing based on deep learning, UrbanPulse can also estimate air quality from the correlation between vehicle volume and pollution, so that people can choose a route that is not only fast and safe but also healthy. The information flows through three channels: an operations dashboard for government agencies such as the transport department and the police, a public platform, and an open API for academics and developers. Because it uses the CCTV infrastructure that already exists, the system is cost-efficient and easy to replicate in other cities. UrbanPulse contributes to more efficient traffic, transparent public data and quality of life, and conceptually supports Sustainable Development Goals 11, 3 and 16." } },
  "wayland-desktop": { parts: [["The hard part", "Only the idea. Once I knew that a window should pour like water, I knew what to build."], ["Small things you feel", "Every blur pass that did no work had to go. Together they had taken about half of the small GPU’s time for each frame."]],
    did: [
      "Wrote one GLSL shader that pours a picture of the window into the dock along an S-curve.",
      "Decoded that picture away from the interface thread and uploaded it once, so nothing is drawn twice.",
      "Built six panels (calendar, focus, clock, rain, gallery, visualizer) as one Rust program.",
      "Moved Bluetooth from asking every five seconds to listening on D-Bus.",
    ],
    result: [
      "Smooth window motion without waking the big graphics card.",
      "Packed as dotfiles with a dry run, automatic backups and one command to go back.",
    ],
    facts: [["A window falls in", "0.84 s, and comes back in 0.76 s"], ["Runs at", "The 144 Hz of the laptop’s own screen"], ["Graphics", "Intel for the desktop, RTX 3050 asleep until needed"]] },
  "brin-andreev": { parts: [["The leap", "In my fifth semester I went from textbook problems to modelling a real superconducting device."], ["What stayed behind", "Python scripts and ordered datasets, so the group can run the same models again without me."]],
    did: [
      "Modelled Andreev bound states in a superconducting nanowire, with tight-binding models in Python and Kwant.",
      "Wrote simulation scripts that give the same result every time they run.",
    ],
    result: [
      "Ordered datasets of spectra and quantum transport for the Quantum Matter Research Group.",
    ],
    facts: [["Role", "Research intern, on site"], ["Supervisor", "Dr. Edi Suprayoga"], ["Group", "Quantum Matter, Research Center for Quantum Physics"], ["Time", "December 2025 to February 2026"]] },
  "thm-lab": { parts: [["What I practice", "Web security, networking, Linux, cryptography, privilege escalation and penetration testing, one hands-on room at a time, and then again in a lab of my own."]],
    did: [
      "Captured and read network traffic with Wireshark.",
      "Audited passwords with Hydra and John the Ripper, and worked through exploits with Metasploit.",
      "Tested how servers hold up with SlowHTTPTest. All of it stays inside my own closed network.",
    ],
    result: [
      "50 TryHackMe rooms finished.",
      "Top 15% worldwide on TryHackMe.",
    ],
    facts: [["Certificate", "Pre Security, THM-EI3FV8Q1Z6"], ["Now", "Cyber Security 101 path"], ["Since", "2026"]] },
  pemfc: { parts: [["The hard part", "We were the youngest funded team at ITS, and many doubted us. No paper gave exact amounts, so we found the recipe by trial and error. When help with the poster fell away, we made it ourselves."]],
    did: [
      "Led four team-mates from the proposal to the national final.",
      "Took keratin out of duck feathers and made a membrane of it.",
      "Measured it four ways: FTIR, XRD, SEM and impedance.",
    ],
    result: [
      "Funded as one of 3,520 student proposals in the country.",
      "Silver medal for our presentation at PIMNAS 37, among 525+ teams from 118 universities.",
      "The amide group of keratin at 1620 cm^−1, mostly amorphous, with flat particles about 1 µm wide.",
      "Presented at the 1st ISoPA in August 2024, and published in the UNESA proceeding.",
    ],
    facts: [["Team", "Quack.cell, five people from four departments"], ["Role", "Team leader"], ["Funding", "Rp 11,000,000 from Belmawa"], ["Conductivity", "2.445 mS/cm"]],
    paper: { title: "Membrane Innovation for Proton Exchange Membrane Fuel Cells (PEMFCs) Based on Duck Feather Keratin Extract as Environmentally Friendly and Efficient Alternative Energy", source: "Proceeding of International Joint Conference on UNESA, Vol. 2, No. 2, 2025. ISSN 3032-3762.", text: "The interest in renewable and sustainable energy is increasing because it offers a clean and environmentally friendly approach. One system that produces renewable energy is a fuel cell, which produces electricity through electrochemical reactions. In fuel cells, the membrane has an important role in delivering the protons produced from the anode to the cathode. The membrane used can be replaced with an alternative membrane. Recent research into alternative ‘green’ membranes has become an exciting area of study. In this research, a proton-conducting keratin-based membrane was made from duck feather waste. Duck feather keratin extraction is carried out by dissolving the feathers in an alkaline solution and precipitating the supernatant obtained at the triple point. The phases contained in duck feathers and dry keratin that have been prepared, have been researched and are known to be related to the amide functional group which has an α-helical and β-sheet structure. Dry keratin exhibits agglomerated flat particles with a size of several microns. This indicates the potential of keratin derived from duck feathers for applications in fuel cell membranes.", link: ["Read the paper", "https://proceeding.unesa.ac.id/index.php/pijcu/article/view/4150"] } },
  "weak-lensing": { parts: [["The hard part", "Filtering the catalog. Which galaxies stay in decides everything that comes after."], ["Where the balance lies", "Slices 0.60 wide in redshift kept the most signal. Thinner ones lost it to noise, thicker ones averaged it away."]],
    did: [
      "Modelled how galaxies are spread in the CosmoDC2 catalog (z₀ = 0.62, bias 1 + 1.27(z − 0.09)).",
      "Measured with a covariance matrix how many galaxies leak from one slice into the next.",
      "Compared fine and coarse slices for the signal they keep.",
    ],
    result: [
      "Coarse slices win: the signal peaks at a width of 0.60 in redshift.",
      "Gold medal at the 4th GYIIF, among 364 teams from 9 countries.",
    ],
    facts: [["Role", "Team leader, six people"], ["Data", "CosmoDC2, galaxies brighter than magnitude 25"], ["Distance error", "0.05 (1 + z)"], ["Time", "2025 to 2026"]],
    paper: { title: "Optimizing Tomographic Binning for Weak Lensing Reconstruction in the Presence of Photometric Redshift Uncertainties", source: "Paper for the 4th GYIIF, 2026", text: "Photometric redshift (photo-z) estimation uncertainty represents a primary systematic challenge in future weak lensing cosmology surveys, potentially degrading the accuracy of tomographic reconstruction. This study aims to assess the robustness of galaxy-clustering-based lensing estimators against redshift uncertainties and to optimize tomographic binning strategies to recover the Signal-to-Noise Ratio (SNR). Leveraging the CosmoDC2 synthetic catalog with a magnitude cut of m < 25, we modeled the galaxy distribution, yielding a characteristic parameter of z₀ = 0.62 and a linear bias evolution of b(z) = 1 + 1.27(z − 0.09). The impact of inter-bin leakage due to photometric errors of σ = 0.05(1 + z) was quantified via covariance matrix analysis, revealing significant signal purity degradation in narrow bins. Optimization simulation results indicate that a coarse binning strategy is superior to high-resolution tomography for these survey characteristics. The cumulative SNR peaks at a bin width of Δz = 0.60, where bin widening proves effective in mitigating shot noise dominance and minimizing systematic leakage impacts. These findings suggest that in regimes of moderate photometric uncertainty, prioritizing bin occupancy statistics yields greater advantages than pursuing fine redshift resolution." } },
  biosensor: { parts: [["The hard part", "Making the electrode. Sometimes its curve simply did not come out the way it should."], ["My part", "I turned raw curves into numbers one can argue with: the fit, its limits, and how it compares with the standard method on real plasma."]],
    did: [
      "Analyzed the FTIR, SEM-EDX and voltammetry data of the gold electrode.",
      "Fitted the current against the amount of phenylalanine, and worked out the limits.",
      "Compared the sensor with UPLC-PDA, the standard method, on blood plasma.",
    ],
    result: [
      "A straight line from 0.125 to 10 mM: R² = 0.973, sensitivity 5.95 × 10^−4 mA/mM.",
      "It can tell 0.24 mM, and measure from 0.831 mM.",
      "Funded as one of 1,590 student proposals in the country.",
    ],
    facts: [["Team", "Sensing Aura"], ["Role", "Member, team of five"], ["Funding", "Rp 8,948,000: Rp 6,948,000 from Belmawa, Rp 2,000,000 from ITS"], ["Status", "Manuscript written, not published"]],
    paper: { title: "Determination of Phenylalanine in Blood by Voltammetry with a Gold Electrode Modified with Molecularly Imprinted Polyaniline (MI-PANI)", source: "Manuscript, PKM 2025. Unpublished; title translated.", text: "Hyperphenylalaninemia is a congenital metabolic disorder characterized by elevated levels of L-Phe in the blood. Early detection of L-Phe is essential in the implementation of NBS to prevent permanent neurological damage caused by L-Phe accumulation. In this study, a gold-based working electrode modified with Molecularly Imprinted Polyaniline (MI-PANI) was developed for the electrochemical detection of L-Phe. The C/Au/MI-PANI electrode was fabricated through controlled electrodeposition and electropolymerization processes, which were confirmed by FTIR and SEM-EDX characterizations. Voltammetric analysis demonstrated a good linear relationship between peak current and L-Phe concentration in the range of 0.125–10 mM, with a R² of 0.973 and a sensitivity of 5.95 × 10^−4 mA/mM. At higher concentrations (10–100 mM), the sensitivity decreased to 8.146 × 10^−5 mA/mM with an R² of 0.869, due to surface saturation effects. LOD and LOQ were determined to be 0.24 mM and 0.831 mM, respectively, indicating high precision at low concentrations. The plasma sample test showed an L-Phe concentration of 49.7 mM, higher than the UPLC-PDA reference value of 27.1 mM, attributed to the plasma matrix effect. Therefore, the C/Au/MI-PANI electrode exhibits high sensitivity and strong potential for application as an electrochemical sensor to support NBS." } },
};

/** The marks beside the lines of the profile, cut to their emblem: from the institutions' own websites, Wikimedia, and his certificates and letters. */
const marks = {
  its: ["its.webp", 212, 212, "ITS"],
  prfkMark: ["prfk-mark.webp", 144, 144, "BRIN Research Center for Quantum Physics"],
  trimurti: ["trimurti.webp", 144, 144, "SMA Trimurti Surabaya"],
  physicsSummit: ["physics-summit.webp", 134, 144, "Physics Summit"],
  aktuaria: ["aktuaria.webp", 144, 125, "Actuarial Science, ITS"],
  unesa: ["unesa.webp", 133, 144, "Universitas Negeri Surabaya"],
  djki: ["djki.webp", 144, 102, "Directorate General of Intellectual Property"],
  gyiif: ["gyiif.webp", 144, 144, "Global Youth Invention and Innovation Fair"],
  gemastik: ["gemastik.webp", 86, 144, "GEMASTIK"],
  pimnas37: ["pimnas-37.webp", 144, 122, "PIMNAS 37"],
  belmawa: ["belmawa.webp", 144, 144, "Belmawa"],
  unib: ["unib.webp", 141, 144, "Universitas Bengkulu"],
  lkp: ["lkp.webp", 144, 69, "LKP Pakar Akademi"],
  perpusnas: ["perpusnas.webp", 144, 121, "National Library of Indonesia"],
  iniLhoIts: ["ini-lho-its.webp", 144, 144, "INI LHO ITS! 2024"],
  ronakarya: ["ronakarya.webp", 144, 117, "RonaKarya, the 2025 cabinet of BEM ITS"],
  penalaran: ["penalaran.webp", 144, 142, "UKM Penalaran ITS"],
  sre: ["sre.webp", 144, 51, "Society of Renewable Energy"],
  lensing: ["lensing.webp", 159, 162, "the weak-lensing team"],
  sensingAura: ["sensing-aura.webp", 240, 161, "the Sensing Aura team"],
  quackcell: ["quackcell.webp", 188, 200, "the Quack.cell team"],
  urbanpulse: ["urbanpulse.svg", 70, 112, "UrbanPulse"],
} as const;
const mark = (k: keyof typeof marks): Logo => { const [file, w, h, name] = marks[k]; return { src: `media/logos/${file}`, w, h, alt: `Logo of ${name}` }; };

/** The whole profile, leaf by leaf. It opens from his own words and from the photo wall, there at the leaf that belongs to the group in front. */
export const resume: Leaf[] = [
  { id: "education", tab: "Education", columns: [
    [["Studies", [
      { when: "2023 to present", what: "Physics, Institut Teknologi Sepuluh Nopember (ITS)", did: ["Bachelor of Science (S.Si.), GPA 3.48 of 4.00 after 126 credits.", "Thesis completed, defense pending. I expect to graduate in April 2027."], logo: mark("its") },
      { when: "2020 to 2023", what: "SMAN 1 Kota Bengkulu", did: ["Natural sciences. Final-year average 91.12 of 100."] },
    ]]],
    [["Courses", [
      ["Quantum", "Quantum Physics, Special Topics in Quantum Physics (A), Relativistic Quantum Theory, Group Theory"],
      ["Computation", "Introduction to Computational Physics (A), Computational Physics"],
      ["Theory", "Statistical Physics, Advanced Mathematical Physics, Electromagnetics, Relativity, Particle Physics"],
      ["Laboratory", "Laboratory Physics I, II and III (A), Structure of Materials"],
    ]]],
  ] },
  { id: "experience", tab: "Experience", columns: [
    [["Teaching at ITS", [
      { when: "2025", what: "Coordinator of 99 assistants", did: ["Fundamentals of Physics. I recruited, placed, scheduled and trained them for 158 classes."], logo: { src: "media/logos/assistants.webp", w: 188, h: 180, alt: "Logo of the physics assistants, drawn by Muhammad: an atom rising from an open book" } },
      { when: "2024 to 2026", what: "Teaching and laboratory assistant", did: ["Seven classes of my own, one or two each semester, with about 450 students in all.", "Physics I for the International Undergraduate Program, 2024.", "Laboratory classes in Fundamentals of Physics, and the hysteresis experiment in the Modern Physics Lab with 80 students."], logo: mark("its") },
      { when: "2024 to 2025", what: "Lecturer in preparation programs", did: ["Electrodynamics for 13 to 15 scholars of the Ministry of Religious Affairs, 2025.", "Classical mechanics for 50 students of AMN Surabaya, 2025.", "Mechanics for 30 students of Bidikmisi ITS before their midterm exam, 2024."], logo: mark("its") },
    ]]],
    [["Internship", [
      { when: "December 2025 to February 2026", what: "Research intern, BRIN", did: ["Quantum Matter Research Group, Research Center for Quantum Physics. On site, supervised by Dr. Edi Suprayoga."], project: "brin-andreev", logo: mark("prfkMark") },
    ]], ["Beyond the classroom", [
      { when: "2025", what: "Author and tutor, TDC ITS", did: ["41 worked solutions from eight mechanics exams, in a book of 65 pages.", "Three sessions for 15 participants before their TEFL test."], logo: mark("its") },
      { when: "2025", what: "Guest speaker, SMA Trimurti Surabaya", did: ["Renewable energy."], logo: mark("trimurti") },
      { when: "2024", what: "Question writer, 9th Physics Summit Olympiad", did: ["Ten problems for its national high-school contest: five easy, four medium, one hard."], logo: mark("physicsSummit") },
      { when: "November 2024", what: "Panelist, PKTI-TD Aktuaria ITS", did: ["An event of the actuarial science students, on 2 and 3 November."], logo: mark("aktuaria") },
    ]]],
  ] },
  { id: "research", tab: "Research", columns: [
    [["Thesis and internship", [
      { when: "2026", what: "Quantum transport in MoS₂ nanoribbon junctions", did: ["Undergraduate thesis. Advisors: Retno Asih, Ph.D. (ITS) and Dr. Edi Suprayoga (BRIN).", "Twelve devices from first principles. The best one reaches 68.057 µS."], project: "mos2-thesis", logo: mark("its") },
      { when: "December 2025 to February 2026", what: "Andreev bound states in superconducting nanowires", did: ["Internship at the BRIN Research Center for Quantum Physics."], project: "brin-andreev", logo: mark("prfkMark") },
    ]], ["Publications and rights", [
      { when: "November 2024", what: "Conference paper on the keratin membrane", did: ["Proceeding of International Joint Conference on UNESA, ISSN 3032-3762."], link: ["Read the paper", "https://proceeding.unesa.ac.id/index.php/pijcu/article/view/4150"], logo: mark("unesa") },
      { when: "August 2024", what: "Talk at the 1st ISoPA", did: ["International Seminar on Physics and Its Application, Universitas Negeri Surabaya."], logo: mark("unesa") },
      { when: "October 2025", what: "Copyright No. 000998616", did: ["UrbanPulse, scientific work. Four creators, held by ITS."], logo: mark("djki") },
      { when: "December 2025", what: "Copyright No. 001065030", did: ["Film on the nano-graphene fertilizer in Magetan. Fifteen creators, held by ITS."], logo: mark("djki") },
    ]]],
    [["Team research", [
      { when: "2025 to 2026", what: "Weak gravitational lensing", did: ["Team leader, six people. Coarse slices in redshift keep the most signal, at a width of 0.60."], project: "weak-lensing", logo: mark("lensing") },
      { when: "2025", what: "Biosensor for phenylalanine, PKM-RE", did: ["Member, team of five. Rp 8,948,000, one of 1,590 funded proposals.", "R² = 0.973, detection limit 0.24 mM."], project: "biosensor", logo: mark("sensingAura") },
      { when: "2025", what: "UrbanPulse, CCTV and AI for Surabaya", did: ["System and AI lead, team of four. Three modules for a network of 235 intersections."], project: "urbanpulse", logo: mark("urbanpulse") },
      { when: "2024", what: "Fuel cell membrane from duck feathers, PKM-RE", did: ["Team leader, five people. Rp 11,000,000, one of 3,520 funded proposals.", "Proton conductivity 2.445 mS/cm."], project: "pemfc", logo: mark("quackcell") },
    ]]],
  ] },
  { id: "awards", tab: "Awards", columns: [
    [["At university", [
      { when: "January 2026", what: "Gold medal, 4th GYIIF, Physics", did: ["364 teams from 9 countries. I led our team of six."], project: "weak-lensing", logo: mark("gyiif") },
      { when: "October 2025", what: "National finalist, GEMASTIK 18, Smart City", did: ["Top 20 of 210 teams, with UrbanPulse."], project: "urbanpulse", logo: mark("gemastik") },
      { when: "October 2024", what: "Silver medal, PIMNAS 37", did: ["For our PKM-RE presentation, among 525+ teams from 118 universities. I led our team of five."], project: "pemfc", logo: mark("pimnas37") },
      { when: "2024 and 2025", what: "National research grants, PKM-RE", did: ["Rp 11,000,000 as team leader, 2024.", "Rp 8,948,000 as a member, 2025."], logo: mark("belmawa") },
    ]]],
    [["Before ITS", [
      { when: "January 2023", what: "Gold medal, 1st GYIIF, Environmental Science", did: ["At IPB University. I led our team, with a study of flavonoids in the wild plants around our school.", "Also a special award from FATETA, IPB’s faculty of agricultural technology."], logo: mark("gyiif") },
      { when: "2022", what: "3rd place, National Physics Experiment Competition", did: ["I led our team, with a prototype of the Wardenclyffe Tower for sending electricity without wires. Universitas Bengkulu."], logo: mark("unib") },
      { when: "2022", what: "1st place, Mathematics Olympiad", did: ["Bengkulu province. Universitas Bengkulu."], logo: mark("unib") },
      { when: "February 2022", what: "Silver medal, National Biology Competition", did: ["LKP Pakar Akademi."], logo: mark("lkp") },
    ]]],
  ] },
  { id: "security", tab: "Security", columns: [
    [["Vulnerability disclosure", [
      { when: "2026 to present", what: "Independent security researcher", did: ["11 reports to six programs of government CSIRTs, public disclosure and bug bounty.", "4 accepted, 4 pending, 2 closed as invalid or duplicate, 1 without a real answer."], project: "cvd" },
      { when: "2026", what: "Accepted by a national government CSIRT", did: ["Two source maps left open on live sites. CWE-200, CVSS 5.3."] },
      { when: "2026", what: "Accepted by a district CSIRT", did: ["Two reports of exposed information. One is verified as fixed."] },
    ]]],
    [["Training and lab", [
      { when: "2026 to present", what: "TryHackMe, top 15% worldwide", did: ["50 rooms: web security, networking, Linux, cryptography, privilege escalation, penetration testing.", "Pre Security certificate. Now on the Cyber Security 101 path."], project: "thm-lab" },
      { when: "2026 to present", what: "A closed lab of my own", did: ["Packet analysis with Wireshark, password audits with Hydra and John the Ripper, exploits with Metasploit, server stress tests with SlowHTTPTest."] },
    ]]],
  ] },
  { id: "community", tab: "Community", columns: [
    [["Service", [
      { when: "1 July to 9 August 2025", what: "Literacy program in Kuncir, Nganjuk", did: ["Coordinator of a team of ten, in a program of the National Library with a grant of Rp 27M from ITS.", "Story hours, reading and writing classes, school visits, and a book chapter.", "I ran the poetry reading contest for grades 4 to 7."], logo: mark("perpusnas") },
      { when: "2025", what: "Nano-graphene fertilizer in Magetan", did: ["Field team of ITS and UMM, 18 people. Six rounds on a rice plot over 72 days, and the film about it."], logo: mark("its") },
      { when: "2023 to 2024", what: "INI LHO ITS! Bengkulu", did: ["Secretary. We told 13 high schools in my home province about ITS."], logo: mark("iniLhoIts") },
    ]]],
    [["Student organizations", [
      { when: "2025", what: "MetaSense Research Team, BEM FSAD ITS", did: ["Vice general manager. I managed the staff and 38 members for olympiads and scientific paper competitions."], logo: mark("its") },
      { when: "2025", what: "BEM ITS, Research and Technology", did: ["Staff, for the achievements of other students."], logo: mark("ronakarya") },
      { when: "2024", what: "BEM ITS, scientific companion (PEKIL)", did: ["I helped freshmen with their PKM proposals."], logo: mark("its") },
      { when: "2024", what: "BSO Pandawa, UKM Penalaran ITS", did: ["Scientific writing, on the way to PIMNAS 37."], logo: mark("penalaran") },
      { when: "2024", what: "GERIGI ITS", did: ["Secretariat of the freshman orientation, with 20 freshmen in my care."], logo: mark("its") },
      { when: "2023 to 2024", what: "Society of Renewable Energy ITS", did: ["Member, competition division."], logo: mark("sre") },
    ]]],
  ] },
  { id: "skills", tab: "Skills", columns: [
    [["Science", [
      ["Computing", "Python (NumPy, SciPy, Matplotlib), Kwant, Quantum ESPRESSO, Wannier90, MATLAB, SLURM, LaTeX, Git"],
      ["Physics", "Density functional theory, tight-binding, Landauer–Büttiker transport"],
      ["Laboratory", "FTIR, SEM-EDX, XRD, impedance spectroscopy, UV-Vis, voltammetry"],
    ]], ["Languages", [
      ["Indonesian", "Native"],
      ["English", "ITS EFL 510 (August 2023)"],
    ]]],
    [["Security", [
      ["Web", "Burp Suite, Nuclei, ffuf, katana, Subfinder, dnsx, SQLMap, Semgrep, Frida"],
      ["Network and passwords", "Nmap, Wireshark, Metasploit, Hydra, John the Ripper"],
      ["Method", "OWASP Top 10, CVSS, CWE, coordinated disclosure"],
    ]], ["Systems and AI", [
      ["Every day", "Linux, Bash, Windows"],
      ["Web", "TypeScript, JavaScript, React, Vite, Tailwind CSS"],
      ["AI", "Computer-vision pipelines"],
    ]]],
  ] },
];
/** Which leaf stands behind which group of photographs. */
export const behind = { Teaching: "experience", Research: "research", Competitions: "awards", Community: "community" } as const;

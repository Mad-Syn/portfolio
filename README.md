# Portfolio 3D

Muhammad's portfolio as one continuous scroll: a small 3D figure of him who types above a sea of clouds, gets up to wave in the studio, drifts weightless behind his laptop and later conducts a halo of MoS₂; an exhibition rail with nine projects, a laptop you fall into, honors under an aurora, a lab that runs live, and an obsidian colophon from edge to edge. He is one figure all the way: from the plinth he glides through About to the headline beside it, and no chapter's border cuts him.

The sky has three settings: DAY (the default), SUNSET and NIGHT. The page has two grounds and no seams: the sky melts into matte stone (`#eae8e2`), which lasts until you fall into the laptop, and from there on it is one night (`#070a09`) that ends in the footer. Cards are soft and round (12 to 30 px); real glass lies only under the header, and only where something moves behind it. Type is Space Grotesk, Space Mono and Cormorant Garamond italic. In the hero the figure sits on the same stepped plinth as the laptop you fall into: dark basalt with a gold inlay. The logo is an M on a round vermilion seal; the header, the favicon and the social card share it.

Astro, TypeScript, Tailwind CSS 4, three.js, GSAP, Lenis and a 40 KB Rust/WebAssembly core. The output is a static folder with no backend and no trackers.

## Run it

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # Rust core, type check, then dist/
npm run preview    # serves dist/
```

The build needs Rust with the `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`). `npm run dev` uses the `.wasm` file that is already in `public/wasm/`.

If a server stays in the background, stop it with `npx astro dev stop` or `npx astro preview stop`.

## Publish it

Upload `dist/` to any static host. Two variables matter at build time:

| Variable | When | Example |
| --- | --- | --- |
| `SITE_URL` | Always, so the canonical link and the social card get absolute addresses | `https://example.com` |
| `BASE_PATH` | Only when the site lives in a subfolder, such as a GitHub Pages project | `/portfolio/` |

```sh
SITE_URL=https://example.com npm run build
```

## Change the content

| What | Where |
| --- | --- |
| Projects, honors, services, links, CV tracks, and everything in the archive | `src/data/profile.ts` |
| Colors, type and spacing | `src/styles/global.css` |
| The figure's four poses and his wave | `scripts/avatar_poses.py`, then `npm run avatar` |
| Light on the figure in each sky | the `LOOKS` table in `src/scripts/gl/Avatar.ts` |
| Social card | `scripts/og.mjs`, then `npm run og` (it photographs the built site) |
| Chapter order | `src/pages/index.astro` |
| Certificates, photos, covers | `public/media/` |
| CV files | `public/cv/` |

A link that starts with `PLACEHOLDER:` is shown as plain text and never becomes clickable.

## How it is put together

- `src/components/` holds one Astro component per chapter. All text is in the HTML, so the page reads without JavaScript.
- The page itself stays short. The full story, education, all thirteen certificates with their filters, the award record and the leadership roles are in one dialog, `src/components/ArchiveModal.astro`. About, Honors, the menu, the command palette and the address `#archive` open it, each at the part it names; `src/scripts/archive.ts` runs it. The page shows the first four certificates of the list in `profile.ts`.
- `src/scripts/ScrollDirector.ts` owns the only animation loop. Lenis and both canvases run from it. It measures the page when the layout changes and works from that cache while scrolling, so a frame never reads the DOM. The figure and the rail stand in empty boxes marked `data-slot`, so CSS decides where they go.
- `src/scripts/kinetic.ts` holds everything that moves with the scroll or the pointer outside the canvases: the headline, the statement that inks in, tilting cards, magnetic buttons, the pill that springs from one choice to the next (`glide`). It writes only `transform`, `translate` and `opacity`, and measures the page in `onMeasure` or in a pointer event, never inside a frame.
- The figure has four poses, one per chapter: `SeatTyping`, `StandWave`, `ZeroGFloat` and `ConductRing`. The model carries them as one-frame animations, and `Avatar.ts` blends them bone by bone. Cloth gets a small correction per pose, so a bent knee or a raised arm keeps its volume. `ForegroundCanvas.ts` moves him: hero, About and Depth are waypoints in the window, the scroll blends place, size, pose, light and plinth between two neighbours, and he is drawn at most once a frame. After the archive he rises again in the Prelude.
- In the Prelude the lattice hangs behind his shoulders like a halo. The `HALO` table in `Avatar.ts` sets its height, distance and size; the audit keeps it at least 56 px away from every letter.
- A click on the figure, or Enter on the stage in About, makes him wave. The pointer listeners sit on the `data-slot` boxes; no frame asks what lies under the pointer.
- While the page races past a resting pointer, an invisible shield keeps hover effects from starting underneath. Moving the mouse lifts it.
- `rust-engine/` is the compute core, without dependencies: the MoS₂ transport solver, the physics of the exhibition rail, the portal camera and the noise texture behind the clouds and the aurora. `src/scripts/wasm.ts` loads it. If it cannot load, `engine-fallback.ts` does the same work in TypeScript.
- The portal camera's timing exists twice, in `rust-engine/src/portal.rs` and in `engine-fallback.ts`. Change both together.
- `src/scripts/gl/` holds the 3D code. There are two WebGL contexts and no more: `BackdropCanvas` (sky, clouds, aurora, night) and `ForegroundCanvas` (figure, exhibition rail, laptop, Genie shader).
- The clouds are seven banks drawn in one shader. The slow channels of the noise texture shape the towers; its fine channel erodes them into billows.
- The backdrop renders at 1x, the figure at up to 1.5x. There are no shadow maps; the contact shadows are soft discs.
- Phones, reduced motion and browsers without WebGL get a flat layout with the same content. There the figure stands in the page, and since nobody falls through the laptop, the stone below it fades into the night.

## Rebuild the 3D models

Needs Blender 5.3. The models are generated from Python, so there is no `.blend` file to keep.

```sh
npm run avatar     # public/models/muhammad-avatar.glb
npm run laptop     # public/models/laptop-portal.glb
```

Both scripts also render previews into `scripts/.tmp/`; the figure gets one per pose, `pose-*.png`. While working on a pose, `blender --background --python scripts/build_avatar.py -- StandWave --quick --around` renders only that one, faster and from four sides. `scripts/avatar_poses.py` holds the skeleton, the poses and the gestures. `scripts/plinth_kit.py` holds the plinth that both share. After changing the figure, run `npm run build && npm run still && npm run og && npm run build` to refresh the still image used without WebGL and the social card.

## Photos

```sh
python3 scripts/sync_real_media.py                    # reads ~/Pictures, never writes there
python3 scripts/sync_real_media.py --shots <folder>   # also overview.png, ops.png and cctv.png of UrbanPulse
```

The script crops and shrinks the award photos, the leadership photos and the portrait in the About badge, drops all metadata, and writes the sizes to `src/data/*.generated.json`. Needs Pillow. The order of the awards on the stage, their one-line captions and the point each photo is centred on are in `moments` in `src/data/profile.ts`, next to the longer stories that the archive shows. An award without a photo appears only in the archive. The UrbanPulse screens are 1600 × 1000 screenshots of the app on its built-in demo data; their captions say so and credit OpenStreetMap for the map.

## Audit

```sh
npm run build && npm run audit
```

The audit opens the built site in Chromium, walks every chapter, and checks the console, the number of WebGL contexts, lost contexts, keyboard use, layout at several sizes, reduced motion and the fallbacks. It also measures real pixels: no letter may sit under the figure or its halo, his shoes keep 44 px from the cards below them, the exhibits clear the heading and the label row, and the header stays readable in every chapter and every sky. A copy check looks for borrowed phrases in the page and in the built files. The text has a budget: at most 75 words in About and 180 in Honors. The archive is opened, filtered and closed by mouse, by touch and by keyboard alone. It clicks the figure in all four chapters and compares his outline before and during the wave. It scrolls the way from the hero to Depth and back in 12 px steps and counts his draws, one in every frame, and his largest step. It reads the empty margins of screenshots row by row: no chapter may begin with an edge, and nothing below the archive may be blue. The frame-time benchmark runs last: three passes, of which the median counts, because other open programs share the GPU. Before it starts, the machine gets twelve seconds to cool down from the other checks. It asks for 120 fps over the whole page and in every chapter, and it fails when the machine is slow, not only when the page is: the same build has measured anything between 75 and 160 fps on one laptop. One cause is the graphics card itself: the benchmark keeps it less than half busy, so an NVIDIA laptop GPU may drop to its P5 power state, a third of its clock and a sixth of its memory clock. It does so most often in the Prelude, right after two light chapters: the same place takes 5.5 to 6 ms in P3 and 7.5 to 8 ms in P5. `nvidia-smi --query-gpu=pstate,clocks.gr --format=csv -lms 500` shows whether it does. To judge a change, keep the old `dist/` and run `npm run bench -- --root <folder>` on both in turn. The whole audit takes about two minutes. Screenshots and `report.json` go to `.tmp/audit-3d/`.

```sh
node scripts/audit_3d.mjs --only hero,portal   # some of: hero studio portal honors archive lab chrome identity figure companion melt kinetic fit1440 fit1280 fit1920 intro mobile calm bench
node scripts/audit_3d.mjs --gl swiftshader     # software rendering, slow
CHROMIUM_PATH=/path/to/chrome npm run audit    # another browser
npm run bench                                  # frame times only, uncapped, waits for the GPU
npm run bench -- --headed                      # a real window at this screen's refresh rate
npm run bench -- --gl gl-egl                   # the other GPU of a hybrid laptop
```

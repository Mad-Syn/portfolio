# Portfolio 3D

Muhammad's portfolio as one continuous scroll in eight chapters: a small 3D figure of him who types above a sea of clouds and is on his second coffee, gets up to wave in the studio and then leaves the stage to an exhibition rail with nine projects; a laptop you fall into, honors under an aurora, three services, a lab with two live exhibits, and an obsidian contact page from edge to edge. He is one figure all the way: from the plinth he glides to his place in About and out over the left edge, and no chapter's border cuts him.

The sky has three settings: DAY (the default), SUNSET and NIGHT. The page has two grounds and no seams: the sky melts into matte stone (`#eae8e2`), which lasts until you fall into the laptop, and from there on it is one night (`#070a09`) that ends in the footer. Cards are soft and round (12 to 30 px); real glass lies only under the header, and only where something moves behind it. Type is Plus Jakarta Sans for everything people read or press, in sentence case, and JetBrains Mono for numbers, clocks and code. Emphasis is a gold tone (`.accent`), never a second typeface or an italic. In the hero the figure sits on the same stepped plinth as the laptop you fall into: dark basalt with a gold inlay. The logo is an M on a round vermilion seal; the header, the favicon and the social card share it.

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

Upload `dist/` to any static host. It holds everything a public site needs: `404.html` for wrong addresses (GitHub Pages, Cloudflare Pages and Netlify pick it up by its name), `robots.txt`, the social card, a home-screen icon and the schema.org facts about him. Two variables matter at build time:

| Variable | When | Example |
| --- | --- | --- |
| `SITE_URL` | Always, so the canonical link, the social card and the schema.org entry get absolute addresses | `https://example.com` |
| `BASE_PATH` | Only when the site lives in a subfolder, such as a GitHub Pages project | `/portfolio/` |

```sh
SITE_URL=https://example.com npm run build
```

## Change the content

| What | Where |
| --- | --- |
| Projects, honors, services, links, CV tracks, and everything in the archive | `src/data/profile.ts` |
| Colors, type and spacing | `src/styles/global.css` |
| What he says in the hero | `lines` in `src/components/Hero.astro` |
| The figure's poses and his wave | `scripts/avatar_poses.py`, then `npm run avatar` |
| Light on the figure in each sky | the `LOOKS` table in `src/scripts/gl/Avatar.ts` |
| Social card and home-screen icon | `scripts/og.mjs`, then `npm run og` (it photographs the built site and also updates `dist/`) |
| Page title, description, and what search engines read about him | `profile.seo` in `src/data/profile.ts`, and `personSchema` in `src/layouts/Base.astro` |
| Page for a wrong address | `src/pages/404.astro` |
| Chapter order | `src/pages/index.astro` |
| Certificates, photos, covers | `public/media/` |
| CV files | `public/cv/` |

A link that starts with `PLACEHOLDER:` is shown as plain text and never becomes clickable.

## How it is put together

- `src/components/` holds one Astro component per chapter. All text is in the HTML, so the page reads without JavaScript.
- The page itself stays short: about 400 words outside the dialogs. The full story, education, all thirteen certificates with their filters, the award record, the leadership roles and the two processes (how a security report comes to be, how a system gets from model to release) are in one dialog, `src/components/ArchiveModal.astro`. About, Honors, the Lab, the menu, the command palette and the address `#archive` open it, each at the part it names; `src/scripts/archive.ts` runs it. The page shows the first four certificates of the list in `profile.ts`.
- `src/scripts/ScrollDirector.ts` owns the only animation loop. Lenis and both canvases run from it. It measures the page when the layout changes and works from that cache while scrolling, so a frame never reads the DOM. The figure and the rail stand in empty boxes marked `data-slot`, so CSS decides where they go.
- `src/scripts/kinetic.ts` holds everything that moves with the scroll or the pointer outside the canvases: the headline, the bubble beside him, the statement that inks in, tilting cards, magnetic buttons, the pill that springs from one choice to the next (`glide`). It writes only `transform`, `translate` and `opacity`, and measures the page in `onMeasure` or in a pointer event, never inside a frame.
- The figure has three poses: `SeatTyping` in the hero, `StandWave` in About and `ZeroGFloat` on his way out. The model carries them as one-frame animations, and `Avatar.ts` blends them bone by bone. (A fourth one in the file, `ConductRing`, is not used by the page.) Cloth gets a small correction per pose, so a bent knee or a raised arm keeps its volume. `ForegroundCanvas.ts` moves him: the hero and About are waypoints in the window, the scroll blends place, size, pose, light and plinth between them, and he is drawn at most once a frame. He sets off again before the next headline comes up, so it never passes behind his shoes.
- Over the hero the header is his name and two buttons. `ScrollDirector.ts` takes `is-hero` off the bar when About arrives, and five chapters glide in, Contact last; whoever tabs into them sees them earlier. Which ones is one line in `src/lib/nav.ts`.
- The CV is one click away on every screen that asks for something: the pill in the hero, About, the menu and the footer. Any link with `data-cv-open` opens the picker, and without JavaScript it is a plain link to the PDF. Mail works the same way in the footer and the menu: a real `mailto:` link, and a Copy button beside it.
- A case can lead to its live exhibit: `exhibits: ["quantum"]` or `["genie"]` on a project in `profile.ts` puts a button at the end of its sheet that closes it and opens that tab of the Lab.
- Every dialog opens in the middle of the window; on phones a case rises from the lower edge. Certificates lie on warm board on stone and on dark velvet under the aurora: `.mat` in `CertCard.astro`.
- One margin, `--cell`, and one heading size, `--fs-title`, hold the page together: header, headings, cards and footer start and end on the same two lines, and the audit measures that. Only the opening, the laptop and Honors speak louder.
- The rail's poster carries number, field and title. The line below it says what the poster does not: what kind of work, when, and the key figure. The title is still there for a screen reader.
- The Lab's title row and console share one width, `--console-w` in `Lab.astro`. The stage inside is 16:9 where the window is tall enough and otherwise takes the height that is left.
- The preloader runs once per session and never longer than 1.45 seconds. If the figure is not there by then, the page opens without him and he fades in.
- The bubble in the hero follows the sky, answers a click on him for 2.6 seconds and fades within the first fifth of the scroll.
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

The audit opens the built site in Chromium, walks every chapter, and checks the console, the number of WebGL contexts, lost contexts, keyboard use, layout at several sizes, reduced motion and the fallbacks. It opens the 404 page, reads the files a public site needs, holds the figure back for three seconds to see that the preloader does not wait for him, and watches the numbers in About count up frame by frame until they stand at their true values. It also measures real pixels: no letter may sit under the figure, not even while he leaves, the bubble keeps off him but stays at his shoulder, at least 26 px of sky lie between the subtitle and his hair, the exhibits clear the heading and the label row, and text reaches 4.5:1 against the pixels really behind it, in every sky and on every surface. Only the two typefaces may load, and nothing may be italic or forced into capitals. A copy check looks for borrowed phrases in the page and in the built files. At 1280 × 720, 1440 × 900 and 1920 × 1080 it measures the frame of each chapter: the three cards in About are one height with one line each, the whole award stage and the whole Lab console fit one window, the Lab's title row and console share both edges, and no control leaves its pane. The text has a budget: at most 60 words in About, 180 in Honors and 850 on the whole page. The archive is opened, filtered and closed by mouse, by touch and by keyboard alone. It clicks the figure in the hero and in About and compares his outline before and during the wave. It scrolls the way from the hero to the rail and back in 12 px steps and counts his draws, one in every frame, and his largest step. It reads the empty margins of screenshots row by row: no chapter may begin with an edge, and nothing below the archive may be blue. The frame-time benchmark runs last: three passes, of which the median counts, because other open programs share the GPU. Before it starts, the machine gets twelve seconds to cool down from the other checks. It asks for 144 fps over the whole page with a p95 of at most 11 ms, and for 120 fps in every single chapter, and it fails when the machine is slow, not only when the page is: the same build has measured anything between 75 and 160 fps on one laptop. One cause is the graphics card itself: the benchmark keeps it less than half busy, so an NVIDIA laptop GPU may drop to its P5 power state, a third of its clock and a sixth of its memory clock. It does so most often right after a light chapter: the same place can take 5.5 to 6 ms in P3 and 7.5 to 8 ms in P5. `nvidia-smi --query-gpu=pstate,clocks.gr --format=csv -lms 500` shows whether it does. To judge a change, keep the old `dist/` and run `npm run bench -- --root <folder>` on both in turn. The whole audit takes about two minutes. Screenshots and `report.json` go to `.tmp/audit-3d/`.

```sh
node scripts/audit_3d.mjs --only hero,portal   # some of: hero studio portal honors archive lab chrome identity figure companion melt kinetic fit1440 fit1280 fit1920 intro launch mobile calm bench
node scripts/audit_3d.mjs --gl swiftshader     # software rendering, slow
CHROMIUM_PATH=/path/to/chrome npm run audit    # another browser
npm run bench                                  # frame times only, uncapped, waits for the GPU
npm run bench -- --headed                      # a real window at this screen's refresh rate
npm run bench -- --gl gl-egl                   # the other GPU of a hybrid laptop
```

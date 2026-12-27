# Portfolio 3D

Muhammad's portfolio as a short film with one actor: "From atoms to code". He falls onto a sheet of MoS₂, runs his name into the atoms, hits a wall, passes it as a wave, climbs three projects and a podium with a silver medal in his hand, opens the one door he is allowed to open, fills a hall with 99 assistants, and its floor turns out to be a chip on his desk. Scrolling chooses the moment; what he does there runs in real time.

The film is the home page; `/work/` holds the proof. He says hello there once, then nine projects stand on a white shelf as still 3D things. A click opens one in place: how it was done, its data drawn from numbers, the tools, the people and the papers. Awards, certificates and teaching follow. `/lab/` has two exhibits to play with.

Three colours: white, black `#0f0f0f` and the cyan of his HIMASIKA ITS jacket, `#1f9ab8`. Small cyan words on white use `#137a95`, which reaches 4.5:1. Words are set in Plus Jakarta Sans, numbers in JetBrains Mono. There are no cards, pills, shadows or glass; a link is a word with a line under it.

Astro, TypeScript, Tailwind CSS 4, three.js, Lenis and a 27 KB Rust/WebAssembly solver. The output is a static folder with no backend and no trackers.

## Run it

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # Rust core, type check, then dist/
npm run preview    # serves dist/
```

The build needs Rust with the `wasm32-unknown-unknown` target (`rustup target add wasm32-unknown-unknown`). `npm run dev` uses the `.wasm` file that is already in `public/wasm/`.

## Publish it

Upload `dist/` to any static host. Two variables matter at build time; on Vercel the first one is filled in automatically.

| Variable | When | Example |
| --- | --- | --- |
| `SITE_URL` | Always, so the canonical link, the social card and the schema.org entry get absolute addresses | `https://example.com` |
| `BASE_PATH` | Only when the site lives in a subfolder | `/portfolio/` |

The security headers exist twice, in `public/_headers` and in `vercel.json`. Change both; the audit compares them.

## Change the content

| What | Where |
| --- | --- |
| Projects, certificates, awards, services, links, CV tracks | `src/data/profile.ts`, the only source of facts |
| The few words of the film | `src/data/film.ts` |
| Colours, type, spacing | `src/styles/global.css`; the film's layout in `film.css`, the other pages in `page.css` |
| What happens in a scene, and what it causes | `src/scripts/film/scenes/01…08` |
| Where the camera is, wide and tall | `src/scripts/film/keys.ts` |
| How long a scene lasts, when its words show, how fast the page may travel | `src/scripts/film/pace.ts` |
| The menu's four words | `src/lib/nav.ts` |
| Everything on the work page and in the cases, except the facts themselves | `src/data/cases.ts` |
| A thing on the shelf, one file each | `src/scripts/work/things/*.ts`, placed by `src/scripts/work/Shelf.ts` |
| The charts of the cases | `src/components/CaseChart.astro`, thesis numbers in `src/data/thesis.generated.json` |
| His face, hair, jacket, shoes | `scripts/build_actor.py` |
| His moves | `scripts/build_clips.py` |
| Desk, laptop, doors, chip, listener | `scripts/build_props.py`, `scripts/laptop_kit.py` |

A link that starts with `PLACEHOLDER:` is left out of the page until it gets a real address.

## How the film works

- **Timeline.** `film/Timeline.ts` turns the scroll position into one number, S: the whole part is the scene, the rest how far into it the reader is. It measures the page when the layout changes and never inside a frame.
- **Words.** Every line has its own stretch of the page in `pace.ts` and is shown for exactly that long, whatever he is doing. Nothing to read ever waits for an animation. A hard flick over a line is slowed to a speed an eye can follow; the page never stops.
- **Beats.** Each scene lists beats: a name, the S at which it begins, `play` and `end`. `play` is a generator that acts in real time; `end` puts the stage where it is once the beat is over. `Film.ts` runs them in order. When the reader is ahead, the stage hurries at 2.5 times the pace; when it falls three beats behind, or the reader goes back, it cuts to the right place with a short fade. That is why no jump leaves a scene half done.
- **Actor.** `film/Actor.ts` blends clips from the pose that is on screen, so an interruption never shows a rest pose. Walking picks the gait that fits the speed, a planted foot is held by two-bone IK, and breath, blinking and a glance at the pointer lie on top.
- **Cause and effect.** Actions set values in `Effects`; the lattice, the wall, the plates, the doors, the medal and the hall follow them.
- **One canvas.** It is transparent and lies between two layers of type: large words behind him, small ones in front.
- **Atoms** are balls drawn on two triangles each. The curve on the wall comes from the same Rust solver as the Lab.
- **Quality.** `film/Stage.ts` lowers the resolution in steps when frames get slow. He is never simplified while he plays; phones get a lighter figure from the start.
- **Without the film.** With less motion, without WebGL or without JavaScript, the same eight scenes appear as pictures from `public/media/film/`, with every word and link.
- **Old addresses** such as `/archive/`, `#archive`, `#case-cvd` and `?lens=security` lead to the new pages; `public/js/intro.js` does that before the first paint. `?sky=day|sunset|night` overrules the visitor's clock.
- **The ending** has two of him. The one at the desk sits there and types before the camera arrives, so nobody appears out of nowhere.
- A click on him gets an answer. Five quick ones set off the overdrive.

The physics in scene 3 is a picture, the numbers are not: the thesis shows ballistic transmission of T = 1.757 at the Fermi energy for n = 12, L = 12, which is 68.057 µS. The page makes no claim beyond that.

## Rebuild the 3D files

Needs Blender 5.3 and, for the patches, Pillow in the system's Python. The scripts read three free packs from `scripts/.tmp/vendor/`, which is not in the repository:

| Files | Pack by Quaternius (CC0 1.0) |
| --- | --- |
| `Superhero_Male_FullBody.gltf` and `.bin` from the folder "Godot - UE" | [Universal Base Characters](https://quaternius.itch.io/universal-base-characters), Standard |
| `AnimationLibrary_Godot_Standard.glb` | [Universal Animation Library](https://quaternius.itch.io/universal-animation-library), Standard |
| `UAL2_Standard.glb` | [Universal Animation Library 2](https://quaternius.itch.io/universal-animation-library-2), Standard |

```sh
npm run actor      # actor.glb, actor-lite.glb and the clips
npm run clips      # clips.bin and clips.json only
npm run props      # props.glb
npm run build && npm run still && npm run og && npm run build      # refresh the pictures and the social card
```

Only the skeleton and the hands come from the pack. Face, hair and clothes are distance fields in Python; the head is the one he has had since the first figure of this site. Typing, looking around and waving are posed by hand, all other moves are carried over from the two animation libraries.

## Photos

```sh
python3 scripts/sync_real_media.py                    # reads ~/Pictures, never writes there
python3 scripts/sync_real_media.py --shots <folder>   # also overview.png, ops.png and cctv.png of UrbanPulse
blender --background --python scripts/sync_thesis.py -- <MoS2_Kwant/results>   # the thesis numbers, never writes there
```

It crops and shrinks the award and leadership photos, drops all metadata, and writes the sizes to `src/data/*.generated.json`. The UrbanPulse screens show the app on its built-in demo data; their captions say so and credit OpenStreetMap for the map.

## Audit

```sh
npm run build && npm run audit             # everything, about five minutes
node scripts/audit_3d.mjs files pages      # only some groups; separate processes can run side by side
npm run bench                              # frame times only; close other programs first
CHROMIUM_PATH=/path/to/chrome npm run audit
```

| Group | What it asks |
| --- | --- |
| `files` | Security headers, no inline scripts, maps, paths, phone numbers or placeholders; budgets; facts; none of the phrases and devices that belong to other sites |
| `pages` | Twelve pages at four widths: overflow, contrast, no round boxes or shadows, dialogs, keyboard, redirects, 404 |
| `work` | The shelf: a project opens in place and closes again, back and forward, certificates, photographs, phones, less motion, and the laptop at the end of the film |
| `alive`, `phone` | At steps of 450 px: he is on screen, the picture moves while nobody touches it, a planted foot does not slide |
| `pace` | A wheel, calm, brisk and hard, and a thumb: how many seconds every line can be read |
| `causes` | In every scene he acts and the effect follows, wide and tall |
| `jumps` | Twenty random jumps, and the way back up; no line may be missing where it belongs |
| `words` | 4.5:1 for every line over the pixels really behind it, in all three skies |
| `fallback` | Less motion, no WebGL, no JavaScript, no WebAssembly |
| `bench` | 144 fps on average, no scene below 100, p95 at most 11 ms, no layout read in a frame |

Pictures of every scene land in `.tmp/audit-3d/`.

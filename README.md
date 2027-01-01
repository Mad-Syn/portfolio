# Portfolio 3D

Muhammad's portfolio as a short film with one actor: "From atoms to code". He falls onto a sheet of MoS₂, runs his name into the atoms, hits a wall, passes it as a wave, climbs three projects and a podium with a silver medal in his hand, opens the one door he is allowed to open, fills a hall with 99 assistants, and its floor turns out to be a chip on his desk. Scrolling chooses the moment; what he does there runs in real time.

The film is the home page; it says what came of things. `/work/` says how they were done, on three whole screens in one room. He says hello; then nine projects stand in a ring around him, each with the question it answers, and a click holds one up close for five or six short steps; then he turns round to look at photographs of the people, three at a time, with 13 certificates behind one link. Every one of these screens ends the same way: the upper row turns the page, a line carries a short cyan mark that says which one of how many is up, and the row below leads elsewhere. `/lab/` has two exhibits to play with, each on one whole white screen, with what you turn and what it changes in view together.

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
| Colours, type, spacing | `src/styles/global.css`; the film's layout in `film.css`, Work in `work.css`, the Lab in `lab.css`, what they share in `page.css` |
| What happens in a scene, and what it causes | `src/scripts/film/scenes/`; the order of the scenes is `SCENES` in `pace.ts`, and everything counts from the name of its scene |
| The rectorate of ITS and the box of the medal | `scripts/build_sets.py` |
| The sheets of the nine projects, and the part in writing below the film | `src/components/CaseCard.astro`, `Record.astro`; their words are `cases.ts` and `more.ts` |
| Where the photographs hang | `src/data/wall.json` |
| Where the camera is, wide and tall | `src/scripts/film/keys.ts` |
| How long a scene lasts, when its words show, how fast the page may travel | `src/scripts/film/pace.ts` |
| The menu's four words | `src/lib/nav.ts` |
| The scenes behind them, and his way from one to the next | `scripts/menu_stills.mjs` (records), `src/scripts/menu-scene.ts` (plays), `src/scripts/arrive.ts` (hands over to the page: he floats down as a picture until the 3D takes him over in the same place and pose; the desk glides to where the film draws it) |
| The nine projects: order, tools, people, papers | `src/data/cases.ts` |
| How a project is told: its question, its steps, and how the thing is held in each | `src/data/show.ts` |
| What the floating cards say: the full profile, leaf by leaf, and for each project its story, what he did, what came out of it, and the abstract | `src/data/more.ts` |
| The logos of the teams | `logo` in `src/data/cases.ts`, the files in `public/media/logos/`; the marks of institutions beside the lines of the profile are `marks` in `src/data/more.ts` |
| The photographs and their captions | `photographs` in `src/data/profile.ts`, the files by `scripts/sync_real_media.py` |
| A thing in the ring, one file each | `src/scripts/work/things/*.ts` |
| The thesis chart | `src/components/ThesisChart.astro`, numbers in `src/data/thesis.generated.json` |
| His face, hair, jacket, shoes | `scripts/build_actor.py` |
| His moves | `scripts/build_clips.py` |
| Desk, laptop, doors, chip, listener (the blackboard is `src/scripts/film/board.ts`) | `scripts/build_props.py`, `scripts/laptop_kit.py` |

A link that starts with `PLACEHOLDER:` is left out of the page until it gets a real address.

## How the film works

- **Timeline.** `film/Timeline.ts` turns the scroll position into one number, S: the whole part is the scene, the rest how far into it the reader is. It measures the page when the layout changes and never inside a frame.
- **Words.** Every line has its own stretch of the page in `pace.ts` and is shown for exactly that long, whatever he is doing. Nothing to read ever waits for an animation. A hard flick over a line is slowed to a speed an eye can follow; the page never stops.
- **Beats.** Each scene lists beats: a name, the S at which it begins, `play` and `end`. `play` is a generator that acts in real time; `end` puts the stage where it is once the beat is over. `Film.ts` runs them in order. When the reader is ahead, the stage hurries at 2.5 times the pace; when it falls three beats behind, or the reader goes back, it cuts to the right place with a short fade. That is why no jump leaves a scene half done.
- **The camera waits.** A beat may name a place the camera does not pass until he is done (`hold`), how fast he may hurry and how late he may be. That is how somebody who never stops scrolling still sees him shake his head at the first door.
- **The board.** `film/board.ts` rolls in on wheels. `film/chalk.ts` is his handwriting, stroke by stroke, and `film/pendulum.ts` solves the motion of both pendulums; the audit checks their energy and period.
- **Actor.** `film/Actor.ts` blends clips from the pose that is on screen, so an interruption never shows a rest pose. While he sits, types or talks he keeps his head up and only his eyes go down to the keys: a bowed head hides the face and looks flat from above (`UPRIGHT`). Walking picks the gait that fits the speed, a planted foot is held by two-bone IK, and breath, blinking and a glance at the pointer lie on top.
- **Cause and effect.** Actions set values in `Effects`; the lattice, the wall, the plates, the doors, the medal and the hall follow them.
- **Weak lensing.** The sky on the second plate is worked out in its shader with the equation of a gravitational lens (`sky` in `scenes/04-levels.ts`); the mass in it follows the pointer.
- **One canvas.** It is transparent and lies between two layers of type: large words behind him, small ones in front.
- **Atoms** are balls drawn on two triangles each. The curve on the wall comes from the same Rust solver as the Lab.
- **Tall screens.** Words keep their size on every phone, so on a short one they take a larger share of the window. `Timeline.ts` measures them when the layout changes, each tall key in `film/keys.ts` names what has to be seen and the words it must keep clear of, and `film/Camera.ts` moves the picture into the room that is left. The canvas is as tall as the window can get, so a phone's address bar moves nothing.
- **The last screen, wide.** It is the same to the left and to the right. The whole desk stands in the middle between the headline and the line of addresses, as large as the room between them allows (`between` in `film/keys.ts`, `stand` in `film/Camera.ts`), so nothing is cut off, whatever the shape of the window.
- **The wall of photographs.** `work/Wall.ts` gives the front one the room between the words; its neighbours end at the margins of the page. There is the same air between any two, also while the wall turns, so none covers another. He sits below the left one, or beside it in a low window. On a tall screen one is up at a time, without him.
- **Sound.** On from the start, for everybody who has not turned it off; that choice is remembered. Most browsers hold a page silent until its first tap, click or key. The page asks at once and starts by itself where that is allowed; otherwise the first tap anywhere brings the sound in, also one on the Sound button. The three bars next to the word move only while there is something to hear.
- **Pressing.** `press.ts` lets every link and button give way under the finger and spring back, and `tick` in `SoundEngine.ts` answers with a click: with rising notes when something opens, falling ones when it closes, a higher or lower one for next and back.
- **Quality.** `film/Screen.ts` draws the picture and lays it over the page, here and on Work. A graphics card gets four samples per pixel; the graphics inside a processor get one, and the edges are smoothed afterwards, because four samples double their work. When frames get slow the resolution goes down in steps, and comes back when a step did not help. He is never simplified while he plays; phones get a figure with lighter clothes from the start, but nearly the same head. A phone is drawn at up to 2.25 pixels per pixel of the page, one with little memory at 1.5. `?quality=0` to `4` holds one step.
- **Nothing is new in mid-scroll.** The first time something is drawn costs several frames. `film/rehearse.ts` draws one of each kind beforehand, on a single pixel that nobody sees.
- **Few things to draw.** `film/fuse.ts` joins what never moves apart, and gives his eighteen meshes one shadow. The sheet of atoms is sorted from near to far for eight directions, so hidden atoms cost nothing.
- **Without the film.** With less motion, without WebGL or without JavaScript, the same scenes appear as pictures from `public/media/film/`, with every word and link.
- **Old addresses** such as `/archive/`, `#archive`, `#case-cvd` and `?lens=security` lead to the new pages; `public/js/intro.js` does that before the first paint. `?sky=day|sunset|night` overrules the visitor's clock.
- **It plays by itself.** “Play the film” scrolls the page at the pace at which the lines that are up can be read (`REEL` in `pace.ts`, `roll` in `Timeline.ts`), about ninety seconds from the first frame to his desk. A wheel, a finger or a key takes over; the button in the header goes on from there. No browser counts scrolling as leave to make a sound, but a click it does: so this is also how the sound is there from the start.
- **The rectorate** (`scenes/its.ts`) is one mesh of 3,900 triangles. What light does not reach is baked into one grey picture, and while it is seen the sun stands on its side. He runs through its porch, and the camera after him.
- **The ring** (`scenes/ring.ts`) uses the nine things of the Work page. Scrolling turns it once round, a hand may turn it too, and a click opens the project on a sheet over the film. The things are built while the page rests, and their shadows are drawn in every third frame.
- **The photographs** (`scenes/gallery.ts`) keep their own colours, as the emblem does. Only what stands in the black scenes is printed in the film's cyan.
- **In writing.** Below his desk `Record.astro` says everything a CV says. It slides over the last scene like a sheet; the film that plays by itself stops before it.
- **The ending** has two of him. The one at the desk sits there and types before the camera arrives, so nobody appears out of nowhere.
- A click on him gets an answer. Five quick ones set off the overdrive.

The physics in scene 3 is a picture, the numbers are not: the thesis shows ballistic transmission of T = 1.757 at the Fermi energy for n = 12, L = 12, which is 68.057 µS. The page makes no claim beyond that.

## How the Work page works

- **One canvas behind the page.** `work/Orbit.ts` draws him, the ring and the photographs; the words are ordinary HTML in front of it. The page has three screens that snap, so nothing of the next one is ever in view.
- **Two wheels.** The ring and the wall of photographs share `work/Wheel.ts`: it turns by hand, by a word or by the keyboard and always rests with one place in front. The ring is seen from outside, the wall (`work/Wall.ts`) from its middle. The photographs follow each other in four groups (`kind` in `profile.ts`); a word above the wall turns it to the first of its group.
- **The room.** `work/Floor.ts` draws the loose atoms round him on the first screen, and the shadows under him and under a thing that is held. The ground is CSS in `work.css`; under words it stays above a grey of 236, which the audit measures.
- **What a hand can do.** A thing in the ring leans towards the pointer, and one that is held up close can be turned with the mouse and swings back. A short line says so until it has been done once; that is remembered in `localStorage` (`knows-ring`, `knows-show`).
- **Leaves with an address.** `/work/#experience`, `#awards`, `#education` and the other names of the leaves open the full profile there. The menu has the first three under Work.
- **Phones.** A screen ends in two rows with one job each: the upper one turns to the next thing, the lower one leads elsewhere. Where the window is taller than wide, `work/page.ts` measures the room between the words and `work/Orbit.ts` fits him, the ring, the photographs and every thing into it.
- **Poses.** Every step of a project says where the thing is held, how large, from which side and how far it has taken shape. `audit projects` photographs each step and fails when a thing covers a word.
- **Cards.** A card is a sheet that floats in front of the page, so the screens themselves stay short. “Full profile” says everything a CV says, in eight leaves; it is the same card from his own words and from the photo wall, where it opens at the leaf that belongs to the group in front. “Details” tells a project line by line, and “Abstract” opens its abstract, which also has an address: `/work/<id>/#abstract`. Without 3D the same text stands in the page.
- **Addresses.** `/work/<id>/` is the same page with that project open. Opening, closing and the browser's own back and forward change the address without loading anything.
- **Without 3D** the same HTML becomes a page to read, with pictures from `public/media/things/`, and every project a page of its own.
- **From the film.** The laptop on his desk can be clicked, like the words next to it. He turns it with his hands: the clip `TurnLaptop` in `scripts/build_clips.py` and the turn in `08-chip.ts` share their timing.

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
npm run build && npm run still && node scripts/menu_stills.mjs && npm run og && npm run build      # refresh the pictures, those of the menu, and the social card
```

Only the skeleton and the hands come from the pack. Face, hair and clothes are distance fields in Python; the head, with its parted hair and dark oval eyes, is the one of the first figures of this site (V5 to V10). Typing, looking around and waving are posed by hand, all other moves are carried over from the two animation libraries.

## Photos

```sh
python3 scripts/sync_real_media.py                    # reads ~/Pictures, never writes there
python3 scripts/sync_real_media.py --shots <folder>   # also overview.png, ops.png and cctv.png of UrbanPulse
blender --background --python scripts/sync_thesis.py -- <MoS2_Kwant/results>   # the thesis numbers, never writes there
```

It crops and shrinks the award and leadership photos, drops all metadata, and writes the sizes to `src/data/*.generated.json`. The UrbanPulse screens show the app on its built-in demo data; their captions say so and credit OpenStreetMap for the map.

## Audit

```sh
npm run build && npm run audit             # everything, about twelve minutes
npm run audit:firefox                     # every scene in Firefox beside Chromium
node scripts/audit_3d.mjs files pages      # only some groups; separate processes can run side by side
SIZES=0,3 node scripts/audit_3d.mjs phones  # `phones` and `steps` on some of the six sizes only
npm run bench                              # frame times only; close other programs first
CHROMIUM_PATH=/path/to/chrome npm run audit
VK_DRIVER_FILES=/usr/share/vulkan/icd.d/intel_icd.json npm run bench   # the other graphics of a laptop: most visitors, and many browsers, use these
```

| Group | What it asks |
| --- | --- |
| `files` | Security headers, no inline scripts, maps, paths, phone numbers or placeholders; budgets; facts; none of the phrases and devices that belong to other sites |
| `pages` | Twelve pages at four widths: overflow, contrast, no round boxes or shadows, dialogs, keyboard, redirects, 404 |
| `work` | The ring turns, a project opens in place and closes again, back and forward, photographs, certificates, thumbs, no 3D, and the laptop at the end of the film |
| `projects` | All nine by their own address, step by step: no thing covers a word |
| `phones`, `steps` | Six sizes that browsers on phones really leave, also on its side: nothing covers a word of the film, of Work or of any project, and the address bar moves nothing |
| `alive`, `phone` | At steps of 450 px: he is on screen, the picture moves while nobody touches it, a planted foot does not slide |
| `pace` | A wheel, calm, brisk and hard, and a thumb: how many seconds every line can be read |
| `reel` | One press of Play: about a minute to the end, every line readable, the sound on, and anybody can stop it |
| `causes` | In every scene he acts and the effect follows, wide and tall |
| `jumps` | Twenty random jumps, and the way back up; no line may be missing where it belongs |
| `words` | 4.5:1 for every line over the pixels really behind it, in all three skies |
| `fallback` | Less motion, no WebGL, no JavaScript, no WebAssembly |
| `bench` | 144 fps on average, no scene below 100, p95 at most 11 ms, no layout read in a frame |

Pictures of every scene land in `.tmp/audit-3d/`.

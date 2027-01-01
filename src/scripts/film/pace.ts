/** The scenes in the order of the page. Everything that happens is counted from the name of its scene, so that one can be put between two others. */
export const SCENES = ["fall", "name", "its", "barrier", "levels", "medal", "ring", "door", "class", "gallery", "chip"] as const;
export type SceneName = (typeof SCENES)[number];
/** The film's clock: how many screens of scrolling lie between the start of a scene and the start of the next. index.astro sets the heights from it. */
const SCREENS: Record<SceneName, number> = { fall: 1.1, name: 1.45, its: 1.9, barrier: 2.7, levels: 3.9, medal: 1.7, ring: 3.4, door: 2.15, class: 1.6, gallery: 3.8, chip: 3.2 };
export const LONG: readonly number[] = SCENES.map((s) => SCREENS[s]);
/** The next scene slides in under the last words of the one before, so there is no stretch of page with nothing on it. In screens. */
export const OVERLAP = 0.8;
/** Which scene that is, counted from 0. */
export const nth = (scene: SceneName) => SCENES.indexOf(scene);
/** A place in the film: the scene, and how many screens into it. */
export const at = (scene: SceneName, screens: number) => nth(scene) + screens / SCREENS[scene];

/** When the words of a moment can be read, in screens of their own scene. The scroll alone decides, so no line ever waits for him or is missed. */
export const WORDS: Record<string, [scene: SceneName, from: number, to: number]> = {
  title: ["fall", -1, 0.9], its: ["its", 0.3, 1.5],
  wall: ["barrier", -0.2, 1.0], number: ["barrier", 1.26, 2.5],
  work: ["levels", -0.2, 3.7], "level-1": ["levels", -0.2, 1.15], "level-2": ["levels", 1.2, 2.4], "level-3": ["levels", 2.45, 3.7],
  medal: ["medal", -0.2, 1.5],
  ring: ["ring", 0.35, 3.15],
  scope: ["door", -0.2, 1.95], reports: ["door", 0.84, 1.95],
  class: ["class", -0.2, 1.4], hall: ["class", 0.15, 1.4],
  people: ["gallery", -0.15, 0.75], photo: ["gallery", 0.75, 3.5],
  chip: ["chip", 0.52, 1.4], contact: ["chip", 1.6, 99],
};
/** When the film plays by itself: seconds to take in a line and to read a word of it, and screens per second at most, on open road. */
export const REEL = { look: 1.1, word: 0.275, open: 0.95 };
/** Pixels per second the page may travel at most: over words, while he is still catching up, and on open road. Only a hard flick ever meets it. */
export const LIMIT = { words: 1250, behind: 1000, open: 5000 };

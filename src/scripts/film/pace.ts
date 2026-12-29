/** The film's clock: how many screens of scrolling lie between the start of a scene and the start of the next. index.astro sets the heights from it. */
export const LONG = [1.1, 1.7, 2.7, 3.9, 1.7, 2.15, 1.6, 3.2] as const;
/** The next scene slides in under the last words of the one before, so there is no stretch of page with nothing on it. In screens. */
export const OVERLAP = 0.8;
export const SCENES = ["fall", "name", "barrier", "levels", "medal", "door", "class", "chip"] as const;
/** A place in the film: the scene, counted from 0, and how many screens into it. */
export const at = (scene: number, screens: number) => scene + screens / LONG[scene];

/** When the words of a moment can be read, in screens of their own scene. The scroll alone decides, so no line ever waits for him or is missed. */
export const WORDS: Record<string, [scene: number, from: number, to: number]> = {
  title: [0, -1, 0.9], its: [1, 0.28, 1.4],
  wall: [2, -0.2, 1.0], number: [2, 1.26, 2.5],
  work: [3, -0.2, 3.7], "level-1": [3, -0.2, 1.15], "level-2": [3, 1.2, 2.4], "level-3": [3, 2.45, 3.7],
  medal: [4, -0.2, 1.5],
  scope: [5, -0.2, 1.95], reports: [5, 0.84, 1.95],
  class: [6, -0.2, 1.4], hall: [6, 0.15, 1.4],
  chip: [7, 0.52, 1.4], contact: [7, 1.6, 99],
};
/** When the film plays by itself: seconds to take in a line and to read a word of it, and screens per second at most, on open road. */
export const REEL = { look: 1.1, word: 0.275, open: 0.95 };
/** Pixels per second the page may travel at most: over words, while he is still catching up, and on open road. Only a hard flick ever meets it. */
export const LIMIT = { words: 1250, behind: 1000, open: 5000 };

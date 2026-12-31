/** The film's clock: how many screens of scrolling each scene lasts. The written part (`riwayat`) is as long as it is; its number only says how patient he is there. */
export const SCENES = ["awal", "sandi", "kota", "rak", "mos2", "brin", "pimnas", "rektorat", "dinding", "riwayat", "temu"] as const;
export type SceneName = (typeof SCENES)[number];
export const LONG = [1.55, 2.75, 2.45, 2.0, 2.0, 1.95, 1.9, 1.95, 4.8, 3, 1.9] as const;
export const at = (scene: number, screens: number) => scene + screens / LONG[scene];
/** Around the border between two scenes something passes and hides the change: this many screens before it and after it. */
export const SPAN = 0.46;
const end = (scene: number) => LONG[scene] - SPAN + 0.06;
/** When the words of a moment can be read, in screens of their own scene. */
export const WORDS: Record<string, [scene: number, from: number, to: number]> = {
  title: [0, -1, end(0)], sandi: [1, SPAN - 0.1, 1.55], kota: [2, 0.8, end(2)], rak: [3, SPAN - 0.1, end(3)], mos2: [4, SPAN - 0.1, end(4)], brin: [5, SPAN - 0.1, end(5)], pimnas: [6, SPAN - 0.1, end(6)], rektorat: [7, SPAN - 0.1, end(7)], temu: [10, 0.15, 99],
};

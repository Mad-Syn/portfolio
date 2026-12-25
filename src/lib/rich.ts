export interface Part { text: string; em: boolean }

/** Splits copy at its `**…**` marks. */
export const parts = (copy: string): Part[] => copy.split("**").map((text, i) => ({ text, em: i % 2 === 1 })).filter((p) => p.text);

/** One entry per word. A word can hold two parts when the emphasis ends before its punctuation: **alive**. */
export function words(copy: string): Part[][] {
  const out: Part[][] = [[]];
  for (const { text, em } of parts(copy)) {
    text.split(/ +/).forEach((t, i) => {
      if (i) out.push([]);
      if (t) out[out.length - 1].push({ text: t, em });
    });
  }
  return out.filter((w) => w.length);
}

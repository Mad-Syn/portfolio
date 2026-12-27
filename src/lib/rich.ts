export interface Part { text: string; em: boolean }

/** Splits copy at its `**…**` marks. */
export const parts = (copy: string): Part[] => copy.split("**").map((text, i) => ({ text, em: i % 2 === 1 })).filter((p) => p.text);

import type { Card } from "../../lib/work";

export type { Card };

/** Read the nine public project card descriptors emitted by Work.astro so profile.ts never enters the client JS bundle. */
export const cards: Card[] = JSON.parse(document.querySelector("[data-work-cards]")?.textContent || "[]");

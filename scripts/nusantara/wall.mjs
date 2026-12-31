// Hangs the photographs: big ones alone, small ones in pairs, group by group. Writes src/data/wall.json for the page, and the list for frames.py.
// node scripts/nusantara/wall.mjs PHOTOS.json
import { readFileSync, writeFileSync } from "node:fs"; import { join } from "node:path";
const root = new URL("../..", import.meta.url).pathname, { photographs, kinds } = await import(join(root, "src/data/profile.ts")), size = Object.fromEntries(["leadership", "moments"].flatMap((f) => JSON.parse(readFileSync(join(root, `src/data/${f}.generated.json`))).map((p) => [p.slug, p])));
const out = [], hang = []; let x = 4.2, style = 0; const BIG = new Set(["asdos-team", "asdos-lift", "asdos-hall", "brin-2026", "pimnas-37", "gyiif-2026", "kkn-handover"]);
for (const kind of kinds) {
  const mine = photographs.filter((p) => p.kind === kind), big = mine.filter((p) => BIG.has(p.id)), small = mine.filter((p) => !BIG.has(p.id)); hang.push({ kind, x: +(x - 0.1).toFixed(3) });
  while (big.length || small.length) {
    const put = (p, wide, y) => { const s = size[p.id]; out.push({ id: p.id, file: join(root, `public/media/${p.folder}/${p.id}.webp`), w: s.w, h: s.h, wide, style: style++ % 4, x: +(x + wide / 2).toFixed(3), y }); };
    if (big.length) { put(big.shift(), 2.75, 3.22); x += 2.75 + 0.75; }
    if (small.length > 1) { put(small.shift(), 1.72, 4.10); put(small.shift(), 1.72, 2.36); x += 1.72 + 0.75; } else if (small.length) { put(small.shift(), 2.1, 3.22); x += 2.1 + 0.75; }
  }
  x += 1.35;
}
writeFileSync(process.argv[2], JSON.stringify(out)); writeFileSync(join(root, "src/data/wall.json"), JSON.stringify({ long: +x.toFixed(2), kinds: hang, frames: out.map(({ id, x, y, wide, w, h }) => ({ id, x, y, w: wide, h: +((wide * h) / w).toFixed(3) })) })); console.log(out.length, "photographs on", x.toFixed(1), "metres");

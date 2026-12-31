import { projects, socials } from "../data/profile";
import { asset, resolveLink } from "./links";

/** The four lines of the menu: a word, what waits behind it, and the scene it stands in front of, in public/media/menu (scripts/menu_stills.mjs). */
export const pages = [
  { id: "film", label: "Film", note: "From atoms to code, in eight scenes", href: asset("film/") },
  { id: "work", label: "Work", note: `${projects.length} projects up close, and the people behind them`, href: asset("work/") },
  { id: "lab", label: "Lab", note: "A MoS₂ transistor and a shader to play with", href: asset("lab/") },
  { id: "contact", label: "Contact", note: "Remote or full-time, available now", href: `${asset("film/")}#contact` },
] as const;

const order = ["GitHub", "LinkedIn", "TryHackMe", "Contra"];
export const profiles = socials
  .map((s) => ({ ...s, ...resolveLink(s.href) }))
  .filter((s) => s.href)
  .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));

import { certificates, projects, socials } from "../data/profile";
import { asset, resolveLink } from "./links";

/** The four lines of the menu: a word, and what waits behind it. */
export const pages = [
  { id: "film", label: "Film", note: "From atoms to code, in eight scenes", href: asset("") },
  { id: "work", label: "Work", note: `${projects.length} projects, awards, ${certificates.length} certificates`, href: asset("work/") },
  { id: "lab", label: "Lab", note: "A MoS₂ transistor and a shader to play with", href: asset("lab/") },
  { id: "contact", label: "Contact", note: "Open to 2027 roles, Japan or remote", href: `${asset("")}#contact` },
] as const;

const order = ["GitHub", "LinkedIn", "TryHackMe", "Contra"];
export const profiles = socials
  .map((s) => ({ ...s, ...resolveLink(s.href) }))
  .filter((s) => s.href)
  .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));

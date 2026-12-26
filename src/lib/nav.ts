import { socials } from "../data/profile";
import { resolveLink } from "./links";

/** Every place the header, the drawer, the footer and the palette can go, in the order of the page. */
export const menu = [
  { id: "top", label: "Home" },
  { id: "about", label: "About" },
  { id: "work", label: "Work" },
  { id: "honors", label: "Honors" },
  { id: "services", label: "Services" },
  { id: "lab", label: "Lab" },
  { id: "contact", label: "Contact" },
] as const;

/** The header names five of them, the drawer all but the way back up. */
const inHeader = ["about", "work", "honors", "lab", "contact"];
export const headerLinks = menu.filter((m) => inHeader.includes(m.id));
export const drawerLinks = menu.filter((m) => m.id !== "top");

const order = ["GitHub", "LinkedIn", "TryHackMe", "Contra"];
export const profiles = socials
  .map((s) => ({ ...s, ...resolveLink(s.href) }))
  .filter((s) => s.href)
  .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));

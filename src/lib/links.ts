import { type Certificate, cvTracks, isPlaceholder } from "../data/profile";

export interface ResolvedLink {
  href: string | undefined;
  pending: boolean;
  external: boolean;
}

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Prefixes a file in /public with the site base, so images survive a GitHub Pages sub-path. */
export const asset = (path: string) => `${base}/${path.replace(/^\//, "")}`;

/** Resolves a profile link: placeholders have no href, relative paths get the site base. */
export function resolveLink(href: string): ResolvedLink {
  if (isPlaceholder(href)) return { href: undefined, pending: true, external: false };
  if (/^(https?:|mailto:)/.test(href)) return { href, pending: false, external: href.startsWith("http") };
  if (href.startsWith("#")) return { href, pending: false, external: false };
  return { href: asset(href), pending: false, external: false };
}

/** What the lightbox needs to know about a certificate, as attributes for the button that opens it. */
export const certZoom = (c: Certificate) => ({ "data-src": asset(`media/certificates/${c.id}.webp`), "data-w": c.w, "data-h": c.h, "data-alt": `Certificate: ${c.title}, ${c.issuer}, ${c.year}`, "data-caption": `${c.title}. ${c.issuer}, ${c.year}. ${c.detail}` });

/** Every CV button is a real link to the first track; cv.ts turns it into the picker. */
export const cvFile = (file: string) => asset(`cv/${file}.pdf`);
export const cvDefault = cvFile(cvTracks[0].file);

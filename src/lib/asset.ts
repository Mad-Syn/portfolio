const base = import.meta.env.BASE_URL.replace(/\/$/, "");

/** Prefixes a file in /public with the site base, so assets survive a sub-path deploy without pulling profile data into client bundles. */
export const asset = (path: string) => `${base}/${path.replace(/^\//, "")}`;

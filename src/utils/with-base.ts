/**
 * Prefixes a root-relative path (e.g. "/avatar.jpg") with the site's base path, so files in
 * `public/` still resolve when the site is served from a subfolder such as GitHub Pages'
 * "/about-me/". With no base configured this returns the path unchanged.
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

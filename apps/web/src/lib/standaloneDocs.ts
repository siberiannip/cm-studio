export interface StandaloneProductDoc {
  /** Path relative to apps/web/public/ (served via import.meta.env.BASE_URL) */
  adminSpecHtmlPath?: string;
  noteTh?: string;
}

/**
 * Registry of detailed A4 CAD factory blueprints per product slug (supplementing #/spec/:slug).
 * Customer assembly manuals live directly inside #/manual/:slug.
 */
export const STANDALONE_PRODUCT_DOCS: Partial<Record<string, StandaloneProductDoc>> = {
  "bedside-nightstand": {
    adminSpecHtmlPath: "manuals/bedside-nightstand-admin-spec.html",
    noteTh: "มีแบบเจาะ A4 ฉบับเต็ม",
  },
};

export function getStandaloneProductDoc(
  slug: string
): StandaloneProductDoc | undefined {
  return STANDALONE_PRODUCT_DOCS[slug];
}

export function resolveStandaloneDocUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  const normalizedPath = relativePath.replace(/^\/+/, "");
  return `${normalizedBase}${normalizedPath}`;
}

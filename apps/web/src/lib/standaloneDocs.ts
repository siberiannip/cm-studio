export interface StandaloneProductDoc {
  /** Path relative to apps/web/public/ (served via import.meta.env.BASE_URL) */
  manualHtmlPath?: string;
  adminSpecHtmlPath?: string;
  noteTh?: string;
}

/**
 * Registry of standalone 2D/3D HTML manuals & A4 factory blueprints per product slug.
 * Add a new slug entry here whenever a static A4 document is added under apps/web/public/manuals/.
 */
export const STANDALONE_PRODUCT_DOCS: Partial<Record<string, StandaloneProductDoc>> = {
  "bedside-nightstand": {
    manualHtmlPath: "manuals/bedside-nightstand-user-manual.html",
    adminSpecHtmlPath: "manuals/bedside-nightstand-admin-spec.html",
    noteTh: "มีคู่มือ 2D & 3D และแบบสเปกโรงไม้ A4 PDF",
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

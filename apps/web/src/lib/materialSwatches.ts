export interface MaterialVisualSwatch {
  topHex: string;
  frontHex: string;
  sideHex: string;
  accentHex: string;
  strokeHex: string;
  badgeTh?: string;
  colorLabelTh: string;
  benefitTh: string;
}

const DEFAULT_SWATCH: MaterialVisualSwatch = {
  topHex: "#ebd3b3",
  frontHex: "#dfb98a",
  sideHex: "#cfa97e",
  accentHex: "#c29c70",
  strokeHex: "#6c431d",
  badgeTh: "ไม้จริง",
  colorLabelTh: "ลายไม้ธรรมชาติ",
  benefitTh: "ลายไม้จริง แข็งแรงรับน้ำหนักดี",
};

/** Curated 3 storefront essentials shown by default in DetailPage (Phase 0 focus). */
export const CURATED_STOREFRONT_MATERIAL_CODES = new Set([
  "melamine_mdf_18",
  "rubberwood_18",
  "plaswood_18",
]);

function withBaseUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL ?? "./";
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return `${normalizedBase}${relativePath.replace(/^\/+/, "")}`;
}

export const HERO_BANNER_PHOTO_URL = withBaseUrl("images/hero-entryway.jpg");

const PRODUCT_STUDIO_PHOTOS: Record<string, string> = {
  "shoe-storage-bench": "images/shoe-storage-bench.jpg",
  "open-cabinet-40x30x54": "images/open-cabinet.jpg",
};

export function resolveProductPhotoUrl(slug: string): string | null {
  const rel = PRODUCT_STUDIO_PHOTOS[slug];
  return rel ? withBaseUrl(rel) : null;
}

const BUYER_SUMMARIES_TH: Record<string, string> = {
  "shoe-storage-bench":
    "นั่งใส่รองเท้าได้มั่นคง เก็บรองเท้าได้ 4–6 คู่ วางพอดีหน้าประตูคอนโดหรือบ้าน",
  "open-cabinet-40x30x54":
    "ตู้เปิด 2 ชั้นขนาดกะทัดรัด วางข้างเตียงหรือข้างโต๊ะทำงานได้พอดีพื้นที่",
};

export function resolveBuyerSummaryTh(slug: string, fallbackSummary: string): string {
  return BUYER_SUMMARIES_TH[slug] ?? fallbackSummary;
}

/**
 * Lightweight color swatches per wood material code (zero Three.js dependency).
 * Shared across FurnitureCustomizer, FurnitureThumbSvg, ProductPreviewModal, and ActionableTabs.
 */
export function resolveMaterialSwatch(
  materialCode?: string | null
): MaterialVisualSwatch {
  const code = (materialCode ?? "").toLowerCase();
  if (code.includes("plywood")) {
    return {
      topHex: "#e6cfa8",
      frontHex: "#d8bd95",
      sideHex: "#c7ab82",
      accentHex: "#b5956c",
      strokeHex: "#6b4c2a",
      badgeTh: "ประหยัด",
      colorLabelTh: "ไม้อ่อนเรียบ",
      benefitTh: "น้ำหนักเบา เคลื่อนย้ายง่าย ประหยัดงบ",
    };
  }
  if (code.includes("pine")) {
    return {
      topHex: "#f3dfb9",
      frontHex: "#ead0a4",
      sideHex: "#dcbe8f",
      accentHex: "#cca977",
      strokeHex: "#7c582b",
      badgeTh: "สีอ่อน",
      colorLabelTh: "สนอ่อนมินิมอล",
      benefitTh: "ลายไม้สีอ่อนสไตล์มินิมอล อบอุ่นตา",
    };
  }
  if (code.includes("melamine")) {
    return {
      topHex: "#f2ece3",
      frontHex: "#ebe3d6",
      sideHex: "#d7cbb9",
      accentHex: "#c5b59f",
      strokeHex: "#8a7c6b",
      badgeTh: "ยอดนิยม",
      colorLabelTh: "ครีมขาวเรียบ",
      benefitTh: "คุ้มค่า เช็ดทำความสะอาดง่าย",
    };
  }
  if (code.includes("teak")) {
    return {
      topHex: "#be844f",
      frontHex: "#a66d3b",
      sideHex: "#915d31",
      accentHex: "#7b4c25",
      strokeHex: "#4b2c12",
      badgeTh: "พรีเมียม",
      colorLabelTh: "น้ำตาลสักทอง",
      benefitTh: "ไม้จริงพรีเมียม ทนชื้นและปลวกที่สุด",
    };
  }
  if (code.includes("laminate")) {
    return {
      topHex: "#ece0cf",
      frontHex: "#e2cfb5",
      sideHex: "#d4bfa2",
      accentHex: "#bfa687",
      strokeHex: "#634c33",
      badgeTh: "ทนรอย",
      colorLabelTh: "โอ๊คผิวลามิเนต",
      benefitTh: "ผิวเรียบเนียน ทนรอยขีดข่วนได้ดี",
    };
  }
  if (code.includes("hmr")) {
    return {
      topHex: "#d9dfd5",
      frontHex: "#c8d3c3",
      sideHex: "#a7bca7",
      accentHex: "#8fa88f",
      strokeHex: "#5d6f5c",
      badgeTh: "กันชื้น",
      colorLabelTh: "โทนอ่อนกันชื้น",
      benefitTh: "ทนชื้นได้ดี เหมาะใกล้ระเบียงหรือห้องน้ำ",
    };
  }
  if (code.includes("plaswood")) {
    return {
      topHex: "#fafaf7",
      frontHex: "#f5f5f1",
      sideHex: "#e4e4dd",
      accentHex: "#d2d2c9",
      strokeHex: "#9f9f96",
      badgeTh: "กันน้ำ 100%",
      colorLabelTh: "ขาวล้วน",
      benefitTh: "กันน้ำ 100% ปลวกไม่กิน",
    };
  }
  return DEFAULT_SWATCH;
}

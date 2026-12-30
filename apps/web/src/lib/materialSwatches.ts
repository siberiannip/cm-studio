export interface MaterialVisualSwatch {
  topHex: string;
  frontHex: string;
  sideHex: string;
  accentHex: string;
  strokeHex: string;
  badgeTh?: string;
}

const DEFAULT_SWATCH: MaterialVisualSwatch = {
  topHex: "#ebd3b3",
  frontHex: "#dfb98a",
  sideHex: "#cfa97e",
  accentHex: "#c29c70",
  strokeHex: "#6c431d",
  badgeTh: "ยอดนิยม",
};

/**
 * Lightweight color swatches per wood material code (zero Three.js dependency).
 * Shared across FurnitureCustomizer, FurnitureThumbSvg, and ProductPreviewModal.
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
    };
  }
  if (code.includes("melamine")) {
    return {
      topHex: "#f2ece3",
      frontHex: "#e5dccf",
      sideHex: "#d7cbb9",
      accentHex: "#c5b59f",
      strokeHex: "#665949",
      badgeTh: "เช็ดง่าย",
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
    };
  }
  if (code.includes("hmr")) {
    return {
      topHex: "#c2d4c2",
      frontHex: "#a7bca7",
      sideHex: "#8fa88f",
      accentHex: "#769076",
      strokeHex: "#3e573e",
      badgeTh: "กันชื้น",
    };
  }
  if (code.includes("plaswood")) {
    return {
      topHex: "#fafaf7",
      frontHex: "#f2f2ee",
      sideHex: "#e4e4dd",
      accentHex: "#d2d2c9",
      strokeHex: "#6b6b64",
      badgeTh: "กันน้ำ 100%",
    };
  }
  return DEFAULT_SWATCH;
}

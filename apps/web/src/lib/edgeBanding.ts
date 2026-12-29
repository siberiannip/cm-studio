import type { CutListItem } from "@cm-studio/shared";

export type EdgeBandingCode = "2L+2W" | "1L+2W" | "1L" | "NONE";

export interface EdgeBandingSpec {
  code: EdgeBandingCode;
  labelTh: string;
  metersPerPiece: number;
  totalMeters: number;
}

export interface EdgeBandingSummary {
  byPartId: Record<string, EdgeBandingSpec>;
  totalMeters: number;
}

const NO_EDGE_PATTERN =
  /(แผ่นหลัง|พื้นลิ้นชัก|คาน|ตีนตู้|แผงหลัง|back|dr-bot|rail|apron-back|stretcher|tie|toekick)/i;
const ALL_SIDES_PATTERN =
  /(หน้าบานลิ้นชัก|แผ่นท็อป|แผ่นที่นั่ง|dr-front|-top$|-seat$)/i;

export function inferEdgeBanding(
  part: CutListItem,
  modelSlug?: string
): EdgeBandingSpec {
  const longMm = Math.max(part.widthMm, part.lengthMm);
  const shortMm = Math.min(part.widthMm, part.lengthMm);

  if (part.edgeBanding && part.edgeBanding.trim().length > 0) {
    const customLabel = part.edgeBanding.trim();
    const isNone = /ไม่|none/i.test(customLabel);
    const metersPerPiece = isNone ? 0 : longMm / 1000;
    return {
      code: isNone ? "NONE" : "1L",
      labelTh: customLabel,
      metersPerPiece: Number(metersPerPiece.toFixed(2)),
      totalMeters: Number((metersPerPiece * part.qty).toFixed(2)),
    };
  }

  const haystack = `${part.id} ${part.partName}`;
  const isNoEdge =
    part.thicknessMm <= 9 ||
    part.thicknessMm >= 30 ||
    NO_EDGE_PATTERN.test(haystack);

  if (isNoEdge) {
    return {
      code: "NONE",
      labelTh: "ไม่ต้องปิดขอบ",
      metersPerPiece: 0,
      totalMeters: 0,
    };
  }

  const isFourSides =
    part.role === "door" ||
    part.id === "ct-shelf" ||
    ALL_SIDES_PATTERN.test(part.id) ||
    ALL_SIDES_PATTERN.test(part.partName);

  if (isFourSides) {
    const metersPerPiece = (2 * (longMm + shortMm)) / 1000;
    return {
      code: "2L+2W",
      labelTh: "ปิดขอบ 4 ด้าน (2L+2W)",
      metersPerPiece: Number(metersPerPiece.toFixed(2)),
      totalMeters: Number((metersPerPiece * part.qty).toFixed(2)),
    };
  }

  if (modelSlug === "wall-shelf" && part.role === "shelf") {
    const metersPerPiece = (longMm + 2 * shortMm) / 1000;
    return {
      code: "1L+2W",
      labelTh: "ปิดขอบ 3 ด้าน (หน้า+ซ้ายขวา)",
      metersPerPiece: Number(metersPerPiece.toFixed(2)),
      totalMeters: Number((metersPerPiece * part.qty).toFixed(2)),
    };
  }

  const metersPerPiece = longMm / 1000;
  return {
    code: "1L",
    labelTh: "ปิดขอบ 1 ด้านหน้า (1L)",
    metersPerPiece: Number(metersPerPiece.toFixed(2)),
    totalMeters: Number((metersPerPiece * part.qty).toFixed(2)),
  };
}

export function summarizeEdgeBanding(
  cutList: CutListItem[],
  modelSlug?: string
): EdgeBandingSummary {
  const byPartId: Record<string, EdgeBandingSpec> = {};
  let sum = 0;

  for (const part of cutList) {
    const spec = inferEdgeBanding(part, modelSlug);
    byPartId[part.id] = spec;
    sum += spec.totalMeters;
  }

  return {
    byPartId,
    totalMeters: Math.ceil(sum * 10) / 10,
  };
}

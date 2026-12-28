import type { CutListItem } from "@cm-studio/shared";

/** แผ่นไม้มาตรฐานไทย 4×8 ฟุต (1220 × 2440 mm) */
export const THAI_SHEET_WIDTH_MM = 1220;
export const THAI_SHEET_HEIGHT_MM = 2440;
export const DEFAULT_KERF_MM = 3;

export interface PlacedPart {
  sourceId: string;
  partName: string;
  material: string;
  thicknessMm: number;
  role?: CutListItem["role"];
  xMm: number;
  yMm: number;
  widthMm: number;
  lengthMm: number;
  rotated: boolean;
  sheetIndex: number;
}

export interface SheetLayout {
  sheetIndex: number;
  materialGroup: string;
  widthMm: number;
  heightMm: number;
  kerfMm: number;
  parts: PlacedPart[];
  usedAreaMm2: number;
  sheetAreaMm2: number;
  utilizationPct: number;
  wastePct: number;
}

export interface CutLayoutResult {
  sheetWidthMm: number;
  sheetHeightMm: number;
  kerfMm: number;
  sheets: SheetLayout[];
  oversizedParts: CutListItem[];
  totalSheets: number;
  averageUtilizationPct: number;
}

interface ExpandedPiece {
  sourceId: string;
  partName: string;
  material: string;
  thicknessMm: number;
  role?: CutListItem["role"];
  widthMm: number;
  lengthMm: number;
}

interface ShelfRow {
  yMm: number;
  heightMm: number;
  cursorXMm: number;
}

interface InternalSheet {
  sheetIndex: number;
  materialGroup: string;
  rows: ShelfRow[];
  parts: PlacedPart[];
  usedAreaMm2: number;
}

/**
 * จัดวางชิ้นไม้แบบ Shelf Packing (First-Fit Decreasing Height) แยกตามชนิด/ความหนาไม้
 * บนแผ่นไม้มาตรฐานไทย 1220×2440mm พร้อมเว้นระยะใบเลื่อย (kerf)
 */
export function computeCutLayout(
  cutList: CutListItem[],
  options?: {
    sheetWidthMm?: number;
    sheetHeightMm?: number;
    kerfMm?: number;
  }
): CutLayoutResult {
  const sheetWidthMm = options?.sheetWidthMm ?? THAI_SHEET_WIDTH_MM;
  const sheetHeightMm = options?.sheetHeightMm ?? THAI_SHEET_HEIGHT_MM;
  const kerfMm = options?.kerfMm ?? DEFAULT_KERF_MM;
  const sheetAreaMm2 = sheetWidthMm * sheetHeightMm;

  const grouped = new Map<string, ExpandedPiece[]>();
  const oversizedParts: CutListItem[] = [];

  for (const item of cutList) {
    const fitsNormal = item.widthMm <= sheetWidthMm && item.lengthMm <= sheetHeightMm;
    const fitsRotated = item.lengthMm <= sheetWidthMm && item.widthMm <= sheetHeightMm;
    if (!fitsNormal && !fitsRotated) {
      oversizedParts.push(item);
      continue;
    }

    const groupKey = `${item.material} (${item.thicknessMm}mm)`;
    const list = grouped.get(groupKey) ?? [];
    for (let i = 0; i < item.qty; i++) {
      list.push({
        sourceId: item.id,
        partName: item.partName,
        material: item.material,
        thicknessMm: item.thicknessMm,
        role: item.role,
        widthMm: item.widthMm,
        lengthMm: item.lengthMm,
      });
    }
    grouped.set(groupKey, list);
  }

  const allSheets: InternalSheet[] = [];

  for (const [materialGroup, pieces] of grouped.entries()) {
    // เรียงจากด้านยาวมากไปน้อย เพื่อลดช่องว่างระหว่างแถว
    pieces.sort((a, b) => {
      const maxB = Math.max(b.widthMm, b.lengthMm);
      const maxA = Math.max(a.widthMm, a.lengthMm);
      if (maxB !== maxA) return maxB - maxA;
      return b.widthMm * b.lengthMm - a.widthMm * a.lengthMm;
    });

    const groupSheets: InternalSheet[] = [];

    for (const piece of pieces) {
      const orientations: Array<{ w: number; h: number; rotated: boolean }> = [
        { w: piece.widthMm, h: piece.lengthMm, rotated: false },
      ];
      if (piece.widthMm !== piece.lengthMm) {
        orientations.push({ w: piece.lengthMm, h: piece.widthMm, rotated: true });
      }
      // เลือกท่าที่วางแนวนอนได้เตี้ยกว่าก่อน (ประหยัดความสูงแถว)
      orientations.sort((a, b) => a.h - b.h);

      let placed = false;

      // 1) พยายามวางในแถวที่มีอยู่แล้ว
      for (const sheet of groupSheets) {
        for (const row of sheet.rows) {
          for (const ori of orientations) {
            const xOffset = row.cursorXMm === 0 ? 0 : kerfMm;
            if (ori.h <= row.heightMm && row.cursorXMm + xOffset + ori.w <= sheetWidthMm) {
              const xMm = row.cursorXMm + xOffset;
              sheet.parts.push({
                sourceId: piece.sourceId,
                partName: piece.partName,
                material: piece.material,
                thicknessMm: piece.thicknessMm,
                role: piece.role,
                xMm,
                yMm: row.yMm,
                widthMm: ori.w,
                lengthMm: ori.h,
                rotated: ori.rotated,
                sheetIndex: sheet.sheetIndex,
              });
              row.cursorXMm = xMm + ori.w;
              sheet.usedAreaMm2 += ori.w * ori.h;
              placed = true;
              break;
            }
          }
          if (placed) break;
        }
        if (placed) break;

        // 2) เปิดแถวใหม่ในแผ่นเดิม
        const lastRow = sheet.rows[sheet.rows.length - 1];
        const nextYMm = lastRow ? lastRow.yMm + lastRow.heightMm + kerfMm : 0;
        for (const ori of orientations) {
          if (ori.w <= sheetWidthMm && nextYMm + ori.h <= sheetHeightMm) {
            sheet.rows.push({
              yMm: nextYMm,
              heightMm: ori.h,
              cursorXMm: ori.w,
            });
            sheet.parts.push({
              sourceId: piece.sourceId,
              partName: piece.partName,
              material: piece.material,
              thicknessMm: piece.thicknessMm,
              role: piece.role,
              xMm: 0,
              yMm: nextYMm,
              widthMm: ori.w,
              lengthMm: ori.h,
              rotated: ori.rotated,
              sheetIndex: sheet.sheetIndex,
            });
            sheet.usedAreaMm2 += ori.w * ori.h;
            placed = true;
            break;
          }
        }
        if (placed) break;
      }

      // 3) เปิดแผ่นใหม่
      if (!placed) {
        const chosen = orientations.find(
          (o) => o.w <= sheetWidthMm && o.h <= sheetHeightMm
        )!;
        const sheetIndex = allSheets.length;
        const newSheet: InternalSheet = {
          sheetIndex,
          materialGroup,
          rows: [{ yMm: 0, heightMm: chosen.h, cursorXMm: chosen.w }],
          parts: [
            {
              sourceId: piece.sourceId,
              partName: piece.partName,
              material: piece.material,
              thicknessMm: piece.thicknessMm,
              role: piece.role,
              xMm: 0,
              yMm: 0,
              widthMm: chosen.w,
              lengthMm: chosen.h,
              rotated: chosen.rotated,
              sheetIndex,
            },
          ],
          usedAreaMm2: chosen.w * chosen.h,
        };
        groupSheets.push(newSheet);
        allSheets.push(newSheet);
      }
    }
  }

  const sheets: SheetLayout[] = allSheets.map((s) => {
    const utilizationPct = Math.min(100, (s.usedAreaMm2 / sheetAreaMm2) * 100);
    return {
      sheetIndex: s.sheetIndex,
      materialGroup: s.materialGroup,
      widthMm: sheetWidthMm,
      heightMm: sheetHeightMm,
      kerfMm,
      parts: s.parts,
      usedAreaMm2: s.usedAreaMm2,
      sheetAreaMm2,
      utilizationPct,
      wastePct: Math.max(0, 100 - utilizationPct),
    };
  });

  const averageUtilizationPct =
    sheets.length === 0
      ? 0
      : sheets.reduce((sum, s) => sum + s.utilizationPct, 0) / sheets.length;

  return {
    sheetWidthMm,
    sheetHeightMm,
    kerfMm,
    sheets,
    oversizedParts,
    totalSheets: sheets.length,
    averageUtilizationPct,
  };
}

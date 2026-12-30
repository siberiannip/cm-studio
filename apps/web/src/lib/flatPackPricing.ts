import type {
  CutListItem,
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import {
  computeCutLayout,
  THAI_SHEET_HEIGHT_MM,
  THAI_SHEET_WIDTH_MM,
  type CutLayoutResult,
} from "./cutLayout";
import { summarizeEdgeBanding, type EdgeBandingSummary } from "./edgeBanding";
import {
  calculateBudget,
  formatOverallSize,
  formatThb,
  getTotalCutPieces,
} from "./format";

export const SHEET_AREA_M2 = (THAI_SHEET_WIDTH_MM * THAI_SHEET_HEIGHT_MM) / 1_000_000;
/** Shared-sheet batch kerf & trim buffer (18%). */
export const AREA_WASTE_FACTOR = 1.18;
export const RECOMMENDED_MIN_TICKET_THB = 1200;
export const FLOOR_MARGIN_THB = 450;

const SPECIALTY_LOW_BATCH_CODES = new Set(["teak_20", "plaswood_18"]);

export interface FlatPackPriceInput {
  materialMinThb: number;
  materialMaxThb: number;
  totalSheets: number;
  totalEdgeMeters: number;
  totalPieces: number;
  /** Optional actual board area used (m²) for area-based batch pricing. */
  usedAreaM2?: number;
  /** Optional effective sheet fraction (0.15..N) when prorating wood & cut costs across batched sheets. */
  effectiveSheetFraction?: number;
  /** Optional full-sheet reference price for admin comparison. */
  fullSheetMaterialMaxThb?: number;
}

export interface FlatPackPriceEstimate {
  materialMinThb: number;
  materialMaxThb: number;
  processingMinThb: number;
  processingMaxThb: number;
  totalMinThb: number;
  totalMaxThb: number;
  netPriceThb: number;
  usedAreaM2: number;
  sheetFraction: number;
  fullSheetReferencePriceThb: number;
  isBelowRecommendedTicket: boolean;
}

function roundUp50(value: number): number {
  return Math.ceil(value / 50) * 50;
}

export function computeCutListAreaM2(cutList: CutListItem[]): {
  totalAreaM2: number;
  mainAreaM2: number;
  thickAreaM2: number;
  backAreaM2: number;
} {
  let mainAreaM2 = 0;
  let thickAreaM2 = 0;
  let backAreaM2 = 0;

  for (const part of cutList) {
    const areaM2 = (part.widthMm * part.lengthMm * part.qty) / 1_000_000;
    if (part.thicknessMm <= 10) {
      backAreaM2 += areaM2;
    } else if (part.thicknessMm >= 23) {
      thickAreaM2 += areaM2;
    } else {
      mainAreaM2 += areaM2;
    }
  }

  return {
    totalAreaM2: mainAreaM2 + thickAreaM2 + backAreaM2,
    mainAreaM2,
    thickAreaM2,
    backAreaM2,
  };
}

/**
 * Area-based flat-pack kit pricing designed for middle-tier condo/dorm buyers.
 * Prices structural boards by actual m² used (+18% shared-sheet batch waste buffer)
 * instead of charging an entire 122×244 cm sheet for small 20–35% utilization pieces.
 */
export function estimateFlatPackKitPrice(
  input: FlatPackPriceInput
): FlatPackPriceEstimate {
  const sheets = Math.max(1, input.totalSheets);
  const sheetFraction = Math.max(
    0.15,
    input.effectiveSheetFraction ?? sheets
  );
  const usedAreaM2 = Number(
    (input.usedAreaM2 ?? sheetFraction * SHEET_AREA_M2).toFixed(2)
  );

  const cutMinThb = Math.max(60, Math.round(sheetFraction * 180));
  const cutMaxThb = Math.max(80, Math.round(sheetFraction * 240));
  const edgeMinThb = Math.round(input.totalEdgeMeters * 20);
  const edgeMaxThb = Math.round(input.totalEdgeMeters * 25);
  const prepPackMinThb = 120 + input.totalPieces * 14;
  const prepPackMaxThb = 150 + input.totalPieces * 18;

  const materialMinThb = Math.round(input.materialMinThb);
  const materialMaxThb = Math.round(input.materialMaxThb);

  const productionMinThb = materialMinThb + cutMinThb + edgeMinThb + prepPackMinThb;
  const productionMaxThb = materialMaxThb + cutMaxThb + edgeMaxThb + prepPackMaxThb;

  const marginMinThb = Math.max(FLOOR_MARGIN_THB, Math.round(productionMinThb * 0.28));
  const marginMaxThb = Math.max(FLOOR_MARGIN_THB, Math.round(productionMaxThb * 0.35));

  const totalMinThb = roundUp50(productionMinThb + marginMinThb);
  const totalMaxThb = Math.max(totalMinThb, roundUp50(productionMaxThb + marginMaxThb));

  const refMaterialMax = input.fullSheetMaterialMaxThb ?? materialMaxThb;
  const fullProdMax =
    refMaterialMax + sheets * 240 + Math.round(input.totalEdgeMeters * 30) + 300 + input.totalPieces * 25;
  const fullSheetReferencePriceThb = Math.max(
    totalMaxThb,
    roundUp50(fullProdMax + Math.max(1200, Math.round(fullProdMax * 0.35)))
  );

  return {
    materialMinThb,
    materialMaxThb,
    processingMinThb: totalMinThb - materialMinThb,
    processingMaxThb: totalMaxThb - materialMaxThb,
    totalMinThb,
    totalMaxThb,
    netPriceThb: totalMaxThb,
    usedAreaM2,
    sheetFraction: Number(sheetFraction.toFixed(2)),
    fullSheetReferencePriceThb,
    isBelowRecommendedTicket: totalMaxThb < RECOMMENDED_MIN_TICKET_THB,
  };
}

export interface FlatPackSummary {
  budget: { minThb: number; maxThb: number };
  cutLayout: CutLayoutResult;
  edgeSummary: EdgeBandingSummary;
  totalPieces: number;
  usedAreaM2: number;
  pricing: FlatPackPriceEstimate;
}

/**
 * Single source of truth for area-based flat-pack kit pricing across
 * Catalog, Detail, Order, Packing, and Admin Batch pages.
 */
export function computeFlatPackSummary(
  item: Pick<FurnitureItem, "slug">,
  tierPlan: TierPlan,
  selectedMaterial?: MaterialOption | null
): FlatPackSummary {
  const budget = calculateBudget(tierPlan.shoppingList);
  const cutLayout = computeCutLayout(tierPlan.cutList);
  const edgeSummary = summarizeEdgeBanding(tierPlan.cutList, item.slug);
  const totalPieces = getTotalCutPieces(tierPlan.cutList);
  const area = computeCutListAreaM2(tierPlan.cutList);

  const sheetMin = selectedMaterial?.priceMinThb ?? 650;
  const sheetMax = selectedMaterial?.priceMaxThb ?? 980;
  const isSpecialty = SPECIALTY_LOW_BATCH_CODES.has(
    (selectedMaterial?.code ?? "").toLowerCase()
  );

  const rawMainFrac = (area.mainAreaM2 * AREA_WASTE_FACTOR) / SHEET_AREA_M2;
  const mainFrac =
    area.mainAreaM2 > 0
      ? Math.max(isSpecialty ? 0.5 : 0.15, rawMainFrac)
      : 0;
  const thickFrac =
    area.thickAreaM2 > 0
      ? (area.thickAreaM2 * AREA_WASTE_FACTOR) / SHEET_AREA_M2
      : 0;
  const backFrac =
    area.backAreaM2 > 0
      ? (area.backAreaM2 * AREA_WASTE_FACTOR) / SHEET_AREA_M2
      : 0;

  const hardwareMin = tierPlan.shoppingList
    .filter((s) => s.category === "hardware")
    .reduce((sum, s) => sum + s.priceMinThb * s.qty, 0);
  const hardwareMax = tierPlan.shoppingList
    .filter((s) => s.category === "hardware")
    .reduce((sum, s) => sum + s.priceMaxThb * s.qty, 0);

  const areaWoodMin =
    mainFrac * sheetMin + thickFrac * sheetMin * 1.45 + backFrac * 180;
  const areaWoodMax =
    mainFrac * sheetMax + thickFrac * sheetMax * 1.45 + backFrac * 290;

  const effectiveSheetFraction = Math.max(
    0.15,
    mainFrac + thickFrac + backFrac * 0.5
  );

  const pricing = estimateFlatPackKitPrice({
    materialMinThb: Math.round(areaWoodMin + hardwareMin),
    materialMaxThb: Math.round(areaWoodMax + hardwareMax),
    totalSheets: cutLayout.totalSheets,
    totalEdgeMeters: edgeSummary.totalMeters,
    totalPieces,
    usedAreaM2: area.totalAreaM2,
    effectiveSheetFraction,
    fullSheetMaterialMaxThb: budget.maxThb,
  });

  return {
    budget,
    cutLayout,
    edgeSummary,
    totalPieces,
    usedAreaM2: Number(area.totalAreaM2.toFixed(2)),
    pricing,
  };
}

export interface FlatPackOrderMessageInput {
  item: FurnitureItem;
  selectedMaterial: MaterialOption | null;
  defaultThicknessMm?: number;
  loadDuty: LoadDuty;
  joineryMode: JoineryMode;
  totalSheets: number;
  totalPieces: number;
  totalEdgeMeters: number;
  pricing: FlatPackPriceEstimate;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  shippingAddress?: string;
  paymentMethod?: string;
  assembly3dUrl?: string;
  /** "quote" (default, Phase 0) labels price as preliminary estimate; "order" labels confirmed checkout amount. */
  pricingMode?: "quote" | "order";
}

export function buildFlatPackOrderMessage(
  input: FlatPackOrderMessageInput
): string {
  const sizeLabel = formatOverallSize(
    input.item.overallSizeMm.widthMm,
    input.item.overallSizeMm.depthMm,
    input.item.overallSizeMm.heightMm,
    "cm"
  );
  const thickness = input.selectedMaterial?.thicknessMm ?? input.defaultThicknessMm;
  const materialLabel = input.selectedMaterial
    ? `${input.selectedMaterial.nameTh} (${input.selectedMaterial.thicknessMm} mm)`
    : thickness
      ? `วัสดุตามแบบ (${thickness} mm)`
      : "วัสดุตามแบบมาตรฐาน";
  const dutyLabel =
    input.loadDuty === "heavy" ? "รับน้ำหนักสูง" : "ใช้งานทั่วไป";

  const isConfirmedOrder = input.pricingMode === "order";
  const priceLine = isConfirmedOrder
    ? `• ยอดชำระสุทธิ: ${formatThb(input.pricing.netPriceThb)} (ยังไม่รวมค่าขนส่งตามระยะจริง)`
    : `• ราคาประเมินเบื้องต้น: ${formatThb(input.pricing.netPriceThb)} (คิดตามพื้นที่ไม้ ~${input.pricing.usedAreaM2.toFixed(2)} ตร.ม. · ยังไม่รวมค่าขนส่ง · รอยืนยันราคาตัดจริงก่อนโอน)`;

  const lines = [
    isConfirmedOrder
      ? "คำสั่งซื้อเฟอร์นิเจอร์พร้อมประกอบ (CM Studio)"
      : "คำขอประเมินราคาเฟอร์นิเจอร์พร้อมประกอบ (CM Studio)",
    `• แบบ: ${input.item.nameTh}`,
    `• ขนาดรวม: ${sizeLabel}`,
    `• ชนิดไม้: ${materialLabel}`,
    `• ระดับรับน้ำหนัก: ${dutyLabel}`,
    `• ปริมาณงานตัด: ${input.totalPieces} ชิ้น / พื้นที่ไม้ ~${input.pricing.usedAreaM2.toFixed(2)} ตร.ม. (แผ่นมาตรฐาน 122×244 cm)`,
    `• ปิดขอบ PVC รวม: ${input.totalEdgeMeters.toFixed(1)} เมตร`,
    priceLine,
  ];

  const name = input.customerName?.trim();
  const phone = input.customerPhone?.trim();
  const email = input.customerEmail?.trim();
  const address = input.shippingAddress?.trim();
  const payment = input.paymentMethod?.trim();

  if (name || phone || email || address || payment) {
    lines.push("");
    if (name) lines.push(`• ผู้ติดต่อ: ${name}`);
    if (phone) lines.push(`• เบอร์โทร/ช่องทางติดต่อ: ${phone}`);
    if (email) lines.push(`• อีเมล: ${email}`);
    if (address) lines.push(`• จังหวัด/ที่อยู่: ${address}`);
    if (payment) lines.push(`• วิธีชำระเงิน: ${payment}`);
  }

  return lines.join("\n");
}

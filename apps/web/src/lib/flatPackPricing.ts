import type {
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import { computeCutLayout, type CutLayoutResult } from "./cutLayout";
import { summarizeEdgeBanding, type EdgeBandingSummary } from "./edgeBanding";
import {
  calculateBudget,
  formatOverallSize,
  formatThb,
  getTotalCutPieces,
} from "./format";

export const RECOMMENDED_MIN_TICKET_THB = 3500;
export const FLOOR_MARGIN_THB = 1200;

export interface FlatPackPriceInput {
  materialMinThb: number;
  materialMaxThb: number;
  totalSheets: number;
  totalEdgeMeters: number;
  totalPieces: number;
}

export interface FlatPackPriceEstimate {
  materialMinThb: number;
  materialMaxThb: number;
  processingMinThb: number;
  processingMaxThb: number;
  totalMinThb: number;
  totalMaxThb: number;
  netPriceThb: number;
  isBelowRecommendedTicket: boolean;
}

function roundUp50(value: number): number {
  return Math.ceil(value / 50) * 50;
}

/**
 * Phase 0 assumption-based estimate for custom flat-pack kit pricing.
 * Replace cut/edge/prep unit costs with actual partner woodshop quotes after Phase 0 validation.
 */
export function estimateFlatPackKitPrice(
  input: FlatPackPriceInput
): FlatPackPriceEstimate {
  const sheets = Math.max(1, input.totalSheets);
  const cutMinThb = sheets * 180;
  const cutMaxThb = sheets * 250;
  const edgeMinThb = Math.round(input.totalEdgeMeters * 25);
  const edgeMaxThb = Math.round(input.totalEdgeMeters * 35);
  const prepPackMinThb = 250 + input.totalPieces * 20;
  const prepPackMaxThb = 350 + input.totalPieces * 30;

  const materialMinThb = Math.round(input.materialMinThb);
  const materialMaxThb = Math.round(input.materialMaxThb);

  const productionMinThb = materialMinThb + cutMinThb + edgeMinThb + prepPackMinThb;
  const productionMaxThb = materialMaxThb + cutMaxThb + edgeMaxThb + prepPackMaxThb;

  const marginMinThb = Math.max(FLOOR_MARGIN_THB, Math.round(productionMinThb * 0.25));
  const marginMaxThb = Math.max(FLOOR_MARGIN_THB, Math.round(productionMaxThb * 0.35));

  const totalMinThb = roundUp50(productionMinThb + marginMinThb);
  const totalMaxThb = Math.max(totalMinThb, roundUp50(productionMaxThb + marginMaxThb));

  return {
    materialMinThb,
    materialMaxThb,
    processingMinThb: totalMinThb - materialMinThb,
    processingMaxThb: totalMaxThb - materialMaxThb,
    totalMinThb,
    totalMaxThb,
    netPriceThb: totalMaxThb,
    isBelowRecommendedTicket: totalMaxThb < RECOMMENDED_MIN_TICKET_THB,
  };
}

export interface FlatPackSummary {
  budget: { minThb: number; maxThb: number };
  cutLayout: CutLayoutResult;
  edgeSummary: EdgeBandingSummary;
  totalPieces: number;
  pricing: FlatPackPriceEstimate;
}

/** Single source of truth for flat-pack kit pricing across Catalog, Detail, Order, and Packing pages. */
export function computeFlatPackSummary(
  item: Pick<FurnitureItem, "slug">,
  tierPlan: TierPlan
): FlatPackSummary {
  const budget = calculateBudget(tierPlan.shoppingList);
  const cutLayout = computeCutLayout(tierPlan.cutList);
  const edgeSummary = summarizeEdgeBanding(tierPlan.cutList, item.slug);
  const totalPieces = getTotalCutPieces(tierPlan.cutList);
  const pricing = estimateFlatPackKitPrice({
    materialMinThb: budget.minThb,
    materialMaxThb: budget.maxThb,
    totalSheets: cutLayout.totalSheets,
    totalEdgeMeters: edgeSummary.totalMeters,
    totalPieces,
  });
  return { budget, cutLayout, edgeSummary, totalPieces, pricing };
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
    : `• ราคาประเมินเบื้องต้น: ${formatThb(input.pricing.netPriceThb)} (ยังไม่รวมค่าขนส่ง · รอโรงไม้ยืนยันราคาตัดจริงก่อนโอน)`;

  const lines = [
    isConfirmedOrder
      ? "คำสั่งซื้อเฟอร์นิเจอร์พร้อมประกอบ (CM Studio)"
      : "ขอใบยืนยันราคาเฟอร์นิเจอร์พร้อมประกอบ (CM Studio)",
    `• แบบ: ${input.item.nameTh}`,
    `• ขนาดรวม: ${sizeLabel}`,
    `• ชนิดไม้: ${materialLabel}`,
    `• ระดับรับน้ำหนัก: ${dutyLabel}`,
    `• ปริมาณงานตัด: ${input.totalPieces} ชิ้น / ${input.totalSheets} แผ่น (122×244 cm)`,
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
    if (name) lines.push(`• ผู้รับ: ${name}`);
    if (phone) lines.push(`• เบอร์โทร: ${phone}`);
    if (email) lines.push(`• อีเมล: ${email}`);
    if (address) lines.push(`• ที่อยู่จัดส่ง: ${address}`);
    if (payment) lines.push(`• วิธีชำระเงิน: ${payment}`);
  }

  return lines.join("\n");
}

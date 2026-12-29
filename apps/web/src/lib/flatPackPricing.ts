import type {
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
} from "@cm-studio/shared";
import { formatBudgetRange, formatOverallSize } from "./format";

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
  isBelowRecommendedTicket: boolean;
}

function roundUp50(value: number): number {
  return Math.ceil(value / 50) * 50;
}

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
    isBelowRecommendedTicket: totalMaxThb < RECOMMENDED_MIN_TICKET_THB,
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
  assembly3dUrl: string;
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
  const joineryLabel =
    input.joineryMode === "craft"
      ? "ประณีต (เดือยไม้/เซาะร่อง)"
      : "มาตรฐาน (สกรู/กาว)";
  const dutyLabel =
    input.loadDuty === "heavy" ? "เสริมแรง (heavy)" : "ปกติ (normal)";
  const priceLabel = formatBudgetRange(
    input.pricing.totalMinThb,
    input.pricing.totalMaxThb
  );

  return [
    "สเปกสั่งตัดชุดเฟอร์นิเจอร์พร้อมประกอบ (CM Studio)",
    `• แบบ: ${input.item.nameTh}`,
    `• ขนาดรวม: ${sizeLabel}`,
    `• วัสดุ: ${materialLabel}`,
    `• การเข้าไม้: ${joineryLabel}`,
    `• ระดับรับน้ำหนัก: ${dutyLabel}`,
    `• ปริมาณงานตัด: ${input.totalPieces} ชิ้น / ${input.totalSheets} แผ่น (122×244 cm)`,
    `• ปิดขอบ PVC รวม: ${input.totalEdgeMeters.toFixed(1)} เมตร`,
    `• ราคาประมาณการ: ${priceLabel} (ยังไม่รวมค่าขนส่งตามระยะจริง · ยืนยันยอดจริงก่อนโอน)`,
    `• ลิงก์คู่มือประกอบ 3D ชิ้นนี้: ${input.assembly3dUrl}`,
  ].join("\n");
}

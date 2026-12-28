import writeXlsxFile, {
  type FileContent,
  type Row,
  type Sheet,
} from "write-excel-file/browser";
import type { DisplayUnit, FurnitureItem, TierPlan } from "@cm-studio/shared";
import { getPartCode } from "./customizer";
import type { LoadCapacitySummary } from "./loadCapacity";
import {
  calculateBudget,
  formatOverallSize,
  SHOPPING_CATEGORY_LABELS,
} from "./format";

export const EXCEL_FONT_FAMILY = "Cordia New";
export const EXCEL_FONT_SIZE = 14;

export interface BoqWorkbookData {
  fileName: string;
  fontFamily: string;
  fontSize: number;
  boqRows: Row[];
  cutListRows: Row[];
  sheets: Sheet<FileContent>[];
  totalMinThb: number;
  totalMaxThb: number;
}

function toDisplayDim(mm: number, unit: DisplayUnit): number {
  const val = unit === "cm" ? mm / 10 : mm;
  return Number(val.toFixed(1));
}

export function buildBoqWorkbookData(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit,
  loadCapacity?: LoadCapacitySummary
): BoqWorkbookData {
  const budget = calculateBudget(tierPlan.shoppingList);
  const overallLabel = formatOverallSize(
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    unit
  );
  const loadLabel = loadCapacity
    ? ` | การรับน้ำหนัก: ${loadCapacity.duty === "heavy" ? "เสริมแรง (heavy)" : "ปกติ (normal)"} ~${loadCapacity.activeMaxLoadKg} kg`
    : "";

  const headerStyle = {
    fontFamily: EXCEL_FONT_FAMILY,
    fontSize: EXCEL_FONT_SIZE,
    fontWeight: "bold" as const,
    backgroundColor: "#efe5d8",
    alignVertical: "center" as const,
    height: 24,
  };

  const boqRows: Row[] = [
    [
      {
        value: `ใบประมาณราคา (BOQ) — ${item.nameTh}`,
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: 16,
        fontWeight: "bold",
        alignVertical: "center",
        height: 28,
      },
    ],
    [
      {
        value: `ขนาดรวม: ${overallLabel} | ระดับงาน: ${tierPlan.label}${loadLabel}`,
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: EXCEL_FONT_SIZE,
        alignVertical: "center",
        height: 22,
      },
    ],
    [],
    [
      { value: "ลำดับ", ...headerStyle, align: "center" },
      { value: "รายการวัสดุ", ...headerStyle, align: "left" },
      { value: "หมวดหมู่", ...headerStyle, align: "left" },
      { value: "สเปก", ...headerStyle, align: "left" },
      { value: "จำนวน", ...headerStyle, align: "center" },
      { value: "หน่วย", ...headerStyle, align: "center" },
      { value: "ราคาต่ำสุด/หน่วย (บาท)", ...headerStyle, align: "right" },
      { value: "ราคาสูงสุด/หน่วย (บาท)", ...headerStyle, align: "right" },
      { value: "รวมต่ำสุด (บาท)", ...headerStyle, align: "right" },
      { value: "รวมสูงสุด (บาท)", ...headerStyle, align: "right" },
    ],
    ...tierPlan.shoppingList.map((s, idx): Row => [
      { type: Number, value: idx + 1, align: "center", alignVertical: "center" },
      { type: String, value: s.name, wrap: true, alignVertical: "center" },
      { type: String, value: SHOPPING_CATEGORY_LABELS[s.category], alignVertical: "center" },
      { type: String, value: s.spec, wrap: true, alignVertical: "center" },
      { type: Number, value: s.qty, align: "center", alignVertical: "center" },
      { type: String, value: s.unit, align: "center", alignVertical: "center" },
      { type: Number, value: s.priceMinThb, format: "#,##0", align: "right", alignVertical: "center" },
      { type: Number, value: s.priceMaxThb, format: "#,##0", align: "right", alignVertical: "center" },
      {
        type: Number,
        value: Math.round(s.priceMinThb * s.qty),
        format: "#,##0",
        align: "right",
        alignVertical: "center",
      },
      {
        type: Number,
        value: Math.round(s.priceMaxThb * s.qty),
        format: "#,##0",
        align: "right",
        alignVertical: "center",
      },
    ]),
    [],
    [
      { value: "", height: 24 },
      {
        value: "รวมงบประมาณทั้งหมด (บาท)",
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: EXCEL_FONT_SIZE,
        fontWeight: "bold",
        backgroundColor: "#f7efe4",
        alignVertical: "center",
        height: 24,
      },
      { value: "", backgroundColor: "#f7efe4", height: 24 },
      { value: "", backgroundColor: "#f7efe4", height: 24 },
      { value: "", backgroundColor: "#f7efe4", height: 24 },
      { value: "", backgroundColor: "#f7efe4", height: 24 },
      { value: "", backgroundColor: "#f7efe4", height: 24 },
      { value: "", backgroundColor: "#f7efe4", height: 24 },
      {
        type: Number,
        value: Math.round(budget.minThb),
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: EXCEL_FONT_SIZE,
        fontWeight: "bold",
        backgroundColor: "#f7efe4",
        format: "#,##0",
        align: "right",
        alignVertical: "center",
        height: 24,
      },
      {
        type: Number,
        value: Math.round(budget.maxThb),
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: EXCEL_FONT_SIZE,
        fontWeight: "bold",
        backgroundColor: "#f7efe4",
        format: "#,##0",
        align: "right",
        alignVertical: "center",
        height: 24,
      },
    ],
    [],
    [
      {
        value: `หมายเหตุ: ${item.reviewMeta.priceDisclaimer}`,
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: EXCEL_FONT_SIZE,
        alignVertical: "center",
      },
    ],
  ];

  const cutListRows: Row[] = [
    [
      {
        value: `รายการตัดไม้ (Cut List) — ${item.nameTh} · ${overallLabel}`,
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: 16,
        fontWeight: "bold",
        alignVertical: "center",
        height: 28,
      },
    ],
    [],
    [
      { value: "รหัส", ...headerStyle, align: "center" },
      { value: "ชิ้นส่วน", ...headerStyle, align: "left" },
      { value: "วัสดุ", ...headerStyle, align: "left" },
      { value: `กว้าง (${unit})`, ...headerStyle, align: "center" },
      { value: `ยาว (${unit})`, ...headerStyle, align: "center" },
      { value: "หนา (mm)", ...headerStyle, align: "center" },
      { value: "จำนวน", ...headerStyle, align: "center" },
      { value: "หมายเหตุ", ...headerStyle, align: "left" },
    ],
    ...tierPlan.cutList.map((part, idx): Row => [
      {
        type: String,
        value: getPartCode(idx),
        fontWeight: "bold",
        align: "center",
        alignVertical: "center",
      },
      { type: String, value: part.partName, wrap: true, alignVertical: "center" },
      { type: String, value: part.material, wrap: true, alignVertical: "center" },
      { type: Number, value: toDisplayDim(part.widthMm, unit), align: "center", alignVertical: "center" },
      { type: Number, value: toDisplayDim(part.lengthMm, unit), align: "center", alignVertical: "center" },
      { type: Number, value: part.thicknessMm, align: "center", alignVertical: "center" },
      { type: Number, value: part.qty, align: "center", alignVertical: "center" },
      { type: String, value: part.notes ?? "", wrap: true, alignVertical: "center" },
    ]),
  ];

  const sheets: Sheet<FileContent>[] = [
    {
      sheet: "BOQ",
      data: boqRows,
      columns: [
        { width: 9 },
        { width: 38 },
        { width: 20 },
        { width: 34 },
        { width: 10 },
        { width: 10 },
        { width: 22 },
        { width: 22 },
        { width: 18 },
        { width: 18 },
      ],
    },
    {
      sheet: "Cut List",
      data: cutListRows,
      columns: [
        { width: 9 },
        { width: 34 },
        { width: 26 },
        { width: 14 },
        { width: 14 },
        { width: 13 },
        { width: 10 },
        { width: 42 },
      ],
    },
  ];

  const sizeTag = `${Math.round(item.overallSizeMm.widthMm)}x${Math.round(item.overallSizeMm.depthMm)}x${Math.round(item.overallSizeMm.heightMm)}mm`;
  const fileName = `${item.slug}-${sizeTag}-BOQ.xlsx`;

  return {
    fileName,
    fontFamily: EXCEL_FONT_FAMILY,
    fontSize: EXCEL_FONT_SIZE,
    boqRows,
    cutListRows,
    sheets,
    totalMinThb: Math.round(budget.minThb),
    totalMaxThb: Math.round(budget.maxThb),
  };
}

export async function exportBoqExcel(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit,
  loadCapacity?: LoadCapacitySummary
): Promise<void> {
  const { sheets, fileName, fontFamily, fontSize } = buildBoqWorkbookData(
    item,
    tierPlan,
    unit,
    loadCapacity
  );
  await writeXlsxFile(sheets, { fontFamily, fontSize }).toFile(fileName);
}

import writeXlsxFile, {
  type FileContent,
  type Row,
  type Sheet,
} from "write-excel-file/browser";
import type {
  DisplayUnit,
  DrillingOperationKind,
  FurnitureItem,
  JoineryMode,
  TierPlan,
} from "@cm-studio/shared";
import { getPartCode } from "./customizer";
import { inferEdgeBanding, summarizeEdgeBanding } from "./edgeBanding";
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
  drillingRows: Row[];
  sheets: Sheet<FileContent>[];
  totalMinThb: number;
  totalMaxThb: number;
}

const OP_KIND_LABELS: Record<DrillingOperationKind, string> = {
  screw: "เจาะผ่าน/เจาะนำสกรู",
  dowel: "เจาะเดือยไม้",
  dado: "เซาะร่อง Dado",
  rabbet: "เซาะบังใบ Rabbet",
  hinge: "บานพับถ้วย",
  wall_anchor: "พุกยึดผนัง",
  top_clip: "ร่องตัวจับท็อป Z-Clip",
};

function toDisplayDim(mm: number, unit: DisplayUnit): number {
  const val = unit === "cm" ? mm / 10 : mm;
  return Number(val.toFixed(1));
}

export function buildBoqWorkbookData(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit,
  loadCapacity?: LoadCapacitySummary,
  joineryMode: JoineryMode = "standard"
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
  const joineryLabel =
    joineryMode === "craft"
      ? " | การเข้าไม้: ประณีต (เดือยไม้/เซาะร่อง)"
      : " | การเข้าไม้: มาตรฐาน (สกรู/กาว)";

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
        value: `ขนาดรวม: ${overallLabel} | ระดับงาน: ${tierPlan.label}${joineryLabel}${loadLabel}`,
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

  const edgeSummary = summarizeEdgeBanding(tierPlan.cutList, item.slug);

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
      { value: "ปิดขอบ PVC", ...headerStyle, align: "center" },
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
      {
        type: String,
        value: inferEdgeBanding(part, item.slug).labelTh,
        wrap: true,
        align: "center",
        alignVertical: "center",
      },
      { type: String, value: part.notes ?? "", wrap: true, alignVertical: "center" },
    ]),
    ...(edgeSummary.totalMeters > 0
      ? [
          [],
          [
            {
              type: String,
              value: `รวมความยาวปิดขอบ PVC โดยประมาณ: ${edgeSummary.totalMeters.toFixed(1)} เมตร`,
              fontFamily: EXCEL_FONT_FAMILY,
              fontSize: EXCEL_FONT_SIZE,
              fontWeight: "bold" as const,
              alignVertical: "center" as const,
              height: 24,
            },
          ],
        ]
      : []),
  ];

  const drillingDataRows: Row[] = [];
  tierPlan.checklist.forEach((step, sIdx) => {
    (step.assembly3d?.drillingGuides ?? []).forEach((g) => {
      drillingDataRows.push([
        { type: Number, value: sIdx + 1, align: "center", alignVertical: "center" },
        { type: String, value: step.title, wrap: true, alignVertical: "center" },
        { type: String, value: g.boardName, wrap: true, alignVertical: "center" },
        { type: String, value: g.faceSide ?? "-", wrap: true, alignVertical: "center" },
        {
          type: String,
          value: g.operationKind ? OP_KIND_LABELS[g.operationKind] : "เจาะ/ยึด",
          align: "center",
          alignVertical: "center",
        },
        {
          type: String,
          value: g.refEdge1Name ? `[${g.refEdge1Name}] ${g.fromEdgeX}` : g.fromEdgeX,
          wrap: true,
          alignVertical: "center",
        },
        {
          type: String,
          value: g.refEdge2Name ? `[${g.refEdge2Name}] ${g.fromEdgeY}` : g.fromEdgeY,
          wrap: true,
          alignVertical: "center",
        },
        { type: String, value: g.depthSpec ?? "-", wrap: true, alignVertical: "center" },
        {
          type: String,
          value: [g.holeCount, g.drillSpec].filter(Boolean).join(" · ") || "-",
          wrap: true,
          alignVertical: "center",
        },
      ]);
    });
  });

  const drillingRows: Row[] = [
    [
      {
        value: `ตารางระยะเจาะและเซาะร่อง (อ้างอิง 2 ขอบ) — ${item.nameTh} · ${overallLabel}${joineryLabel}`,
        fontFamily: EXCEL_FONT_FAMILY,
        fontSize: 16,
        fontWeight: "bold",
        alignVertical: "center",
        height: 28,
      },
    ],
    [],
    [
      { value: "ขั้นที่", ...headerStyle, align: "center" },
      { value: "ขั้นตอนประกอบ", ...headerStyle, align: "left" },
      { value: "แผ่นไม้ / ชิ้นส่วน", ...headerStyle, align: "left" },
      { value: "ด้านที่ทำงาน", ...headerStyle, align: "left" },
      { value: "ประเภทงาน", ...headerStyle, align: "center" },
      { value: "จุดอ้างอิงขอบที่ 1", ...headerStyle, align: "left" },
      { value: "จุดอ้างอิงขอบที่ 2", ...headerStyle, align: "left" },
      { value: "ความลึก / ขนาดร่อง", ...headerStyle, align: "left" },
      { value: "จำนวนและสเปกดอก", ...headerStyle, align: "left" },
    ],
    ...drillingDataRows,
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
        { width: 26 },
        { width: 42 },
      ],
    },
    {
      sheet: "ระยะเจาะและเซาะร่อง",
      data: drillingRows,
      columns: [
        { width: 9 },
        { width: 30 },
        { width: 28 },
        { width: 22 },
        { width: 20 },
        { width: 32 },
        { width: 32 },
        { width: 28 },
        { width: 32 },
      ],
    },
  ];

  const sizeTag = `${Math.round(item.overallSizeMm.widthMm)}x${Math.round(item.overallSizeMm.depthMm)}x${Math.round(item.overallSizeMm.heightMm)}mm`;
  const modeTag = joineryMode === "craft" ? "-craft" : "";
  const fileName = `${item.slug}${modeTag}-${sizeTag}-BOQ.xlsx`;

  return {
    fileName,
    fontFamily: EXCEL_FONT_FAMILY,
    fontSize: EXCEL_FONT_SIZE,
    boqRows,
    cutListRows,
    drillingRows,
    sheets,
    totalMinThb: Math.round(budget.minThb),
    totalMaxThb: Math.round(budget.maxThb),
  };
}

export async function exportBoqExcel(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit,
  loadCapacity?: LoadCapacitySummary,
  joineryMode: JoineryMode = "standard"
): Promise<void> {
  const { sheets, fileName, fontFamily, fontSize } = buildBoqWorkbookData(
    item,
    tierPlan,
    unit,
    loadCapacity,
    joineryMode
  );
  await writeXlsxFile(sheets, { fontFamily, fontSize }).toFile(fileName);
}

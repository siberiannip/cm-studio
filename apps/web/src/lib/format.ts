import type {
  ChecklistStep,
  CutListItem,
  DisplayUnit,
  FurnitureItem,
  ShoppingListItem,
  TierPlan,
} from "@cm-studio/shared";

export function formatUnitValue(mm: number, unit: DisplayUnit): string {
  const val = unit === "cm" ? mm / 10 : mm;
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function formatLength(mm: number, unit: DisplayUnit): string {
  return `${formatUnitValue(mm, unit)} ${unit}`;
}

export function formatPartDimensions(
  widthMm: number,
  lengthMm: number,
  thicknessMm: number,
  unit: DisplayUnit
): string {
  return `${formatUnitValue(widthMm, unit)} × ${formatUnitValue(lengthMm, unit)} × ${formatUnitValue(thicknessMm, unit)} ${unit}`;
}

export function formatOverallSize(
  widthMm: number,
  depthMm: number,
  heightMm: number,
  unit: DisplayUnit
): string {
  return `${formatUnitValue(widthMm, unit)} × ${formatUnitValue(depthMm, unit)} × ${formatUnitValue(heightMm, unit)} ${unit}`;
}

export function formatThb(amount: number): string {
  return new Intl.NumberFormat("th-TH", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatBudgetRange(minThb: number, maxThb: number): string {
  if (minThb === maxThb) return `${formatThb(minThb)} บาท`;
  return `${formatThb(minThb)}–${formatThb(maxThb)} บาท`;
}

export interface BudgetSummary {
  minThb: number;
  maxThb: number;
  byCategory: Record<ShoppingListItem["category"], { minThb: number; maxThb: number }>;
}

export function calculateBudget(shoppingList: ShoppingListItem[]): BudgetSummary {
  const byCategory: BudgetSummary["byCategory"] = {
    wood: { minThb: 0, maxThb: 0 },
    hardware: { minThb: 0, maxThb: 0 },
    adhesive: { minThb: 0, maxThb: 0 },
    abrasive: { minThb: 0, maxThb: 0 },
    finish: { minThb: 0, maxThb: 0 },
    consumable: { minThb: 0, maxThb: 0 },
  };

  let minThb = 0;
  let maxThb = 0;

  for (const item of shoppingList) {
    const lineMin = item.priceMinThb * item.qty;
    const lineMax = item.priceMaxThb * item.qty;
    minThb += lineMin;
    maxThb += lineMax;
    byCategory[item.category].minThb += lineMin;
    byCategory[item.category].maxThb += lineMax;
  }

  return { minThb, maxThb, byCategory };
}

export function getTotalCutPieces(cutList: CutListItem[]): number {
  return cutList.reduce((sum, item) => sum + item.qty, 0);
}

export const PHASE_LABELS: Record<ChecklistStep["phase"], string> = {
  prep: "เตรียมงาน",
  cut: "ตัดไม้",
  join: "ประกอบ/เข้าไม้",
  sand: "ขัดผิว",
  finish: "ทำสี/เคลือบ",
};

export const SHOPPING_CATEGORY_LABELS: Record<ShoppingListItem["category"], string> = {
  wood: "ไม้และแผ่นไม้",
  hardware: "อุปกรณ์ยึด/ฟิตติ้ง",
  adhesive: "กาวและเคมีภัณฑ์",
  abrasive: "กระดาษทราย/งานขัด",
  finish: "สีและงานเคลือบ",
  consumable: "วัสดุสิ้นเปลือง",
};

function csvEscape(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function cutListToCsv(cutList: CutListItem[], unit: DisplayUnit = "mm"): string {
  const header = [
    "id",
    "partName",
    "material",
    `width_${unit}`,
    `length_${unit}`,
    `thickness_${unit}`,
    "qty",
    "role",
    "notes",
  ];
  const factor = unit === "cm" ? 0.1 : 1;
  const rows = cutList.map((item) => [
    item.id,
    item.partName,
    item.material,
    Number((item.widthMm * factor).toFixed(1)),
    Number((item.lengthMm * factor).toFixed(1)),
    Number((item.thicknessMm * factor).toFixed(1)),
    item.qty,
    item.role ?? "",
    item.notes ?? "",
  ]);
  return [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
}

export function planToMarkdown(
  item: FurnitureItem,
  tierPlan: TierPlan,
  unit: DisplayUnit
): string {
  const budget = calculateBudget(tierPlan.shoppingList);
  const lines: string[] = [
    `# ${item.nameTh} (${item.nameEn})`,
    `- ระดับงาน: **${tierPlan.label}**`,
    `- ขนาดรวม: ${formatOverallSize(item.overallSizeMm.widthMm, item.overallSizeMm.depthMm, item.overallSizeMm.heightMm, unit)}`,
    `- วิธีเข้าไม้: ${tierPlan.joineryMethod}`,
    `- วิธีเคลือบผิว: ${tierPlan.finishMethod}`,
    `- เวลาโดยประมาณ: ${tierPlan.estimatedHours} ชั่วโมง`,
    `- งบประมาณโดยประมาณ: ${formatBudgetRange(budget.minThb, budget.maxThb)} (${item.reviewMeta.priceDisclaimer})`,
    "",
    `## Cut List (${getTotalCutPieces(tierPlan.cutList)} ชิ้น)`,
    ...tierPlan.cutList.map(
      (c) =>
        `- ${c.partName} | ${c.material} | ${formatPartDimensions(c.widthMm, c.lengthMm, c.thicknessMm, unit)} × ${c.qty}${c.notes ? ` (${c.notes})` : ""}`
    ),
    "",
    "## รายการซื้อวัสดุ (Shopping List)",
    ...tierPlan.shoppingList.map(
      (s) =>
        `- ${s.name} (${s.spec}) × ${s.qty} ${s.unit} — ประมาณ ${formatBudgetRange(s.priceMinThb * s.qty, s.priceMaxThb * s.qty)}`
    ),
    "",
    "## ขั้นตอนประกอบ (Checklist)",
    ...tierPlan.checklist.map(
      (step, idx) =>
        `${idx + 1}. [${PHASE_LABELS[step.phase]}] **${step.title}** — ${step.detail}${step.tip ? ` _(คำแนะนำ: ${step.tip})_` : ""}`
    ),
  ];

  return lines.join("\n");
}

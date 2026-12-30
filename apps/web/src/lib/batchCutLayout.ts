import type { CutListItem, FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { applyCustomization, resolveDefaultMaterialId } from "./customizer";
import {
  computeCutLayout,
  type PlacedPart,
  type SheetLayout,
} from "./cutLayout";
import { computeFlatPackSummary } from "./flatPackPricing";
import type { OrderLeadRecord } from "./orderSubmission";

export const BATCH_ORDER_COLORS = [
  "#d97706", // amber
  "#0284c7", // sky
  "#059669", // emerald
  "#7c3aed", // violet
  "#e11d48", // rose
  "#0d9488", // teal
  "#ea580c", // orange
  "#4f46e5", // indigo
] as const;

export interface BatchPlacedPart extends PlacedPart {
  orderId: string;
  orderIndex: number;
  orderLabel: string;
  colorHex: string;
}

export interface BatchSheetLayout extends Omit<SheetLayout, "parts"> {
  parts: BatchPlacedPart[];
  orderIdsOnSheet: string[];
}

export interface BatchCutLayoutResult {
  orderCount: number;
  orderColorMap: Record<string, string>;
  orderLabelMap: Record<string, string>;
  separateSheetsTotal: number;
  separateAvgUtilizationPct: number;
  batchedSheetsTotal: number;
  batchedAvgUtilizationPct: number;
  sheetsSaved: number;
  estimatedWoodSavingThb: number;
  sheets: BatchSheetLayout[];
}

const PREFIX_SEP = "::";

/**
 * Pack cut lists from multiple customer orders together onto shared 122×244 cm sheets
 * grouped by matching wood material + thickness (kerf 3 mm).
 */
export function computeBatchCutLayout(
  orders: OrderLeadRecord[]
): BatchCutLayoutResult {
  if (orders.length === 0) {
    return {
      orderCount: 0,
      orderColorMap: {},
      orderLabelMap: {},
      separateSheetsTotal: 0,
      separateAvgUtilizationPct: 0,
      batchedSheetsTotal: 0,
      batchedAvgUtilizationPct: 0,
      sheetsSaved: 0,
      estimatedWoodSavingThb: 0,
      sheets: [],
    };
  }

  const orderColorMap: Record<string, string> = {};
  const orderLabelMap: Record<string, string> = {};
  const orderIndexMap: Record<string, number> = {};

  let separateSheetsTotal = 0;
  let separateUtilWeightedSum = 0;
  const mergedCutList: CutListItem[] = [];

  orders.forEach((order, idx) => {
    const color = BATCH_ORDER_COLORS[idx % BATCH_ORDER_COLORS.length];
    const label = `#${idx + 1} ${order.itemNameTh} (${order.province})`;
    orderColorMap[order.id] = color;
    orderLabelMap[order.id] = label;
    orderIndexMap[order.id] = idx + 1;

    const soloLayout = computeCutLayout(order.cutList);
    separateSheetsTotal += soloLayout.totalSheets;
    separateUtilWeightedSum +=
      soloLayout.averageUtilizationPct * soloLayout.totalSheets;

    for (const part of order.cutList) {
      mergedCutList.push({
        ...part,
        id: `${order.id}${PREFIX_SEP}${part.id}`,
      });
    }
  });

  const batched = computeCutLayout(mergedCutList);
  const separateAvgUtilizationPct =
    separateSheetsTotal > 0 ? separateUtilWeightedSum / separateSheetsTotal : 0;

  const sheets: BatchSheetLayout[] = batched.sheets.map((sheet) => {
    const orderIdsSet = new Set<string>();
    const taggedParts: BatchPlacedPart[] = sheet.parts.map((part) => {
      const sepIdx = part.sourceId.indexOf(PREFIX_SEP);
      const orderId =
        sepIdx >= 0 ? part.sourceId.slice(0, sepIdx) : orders[0].id;
      orderIdsSet.add(orderId);
      return {
        ...part,
        orderId,
        orderIndex: orderIndexMap[orderId] ?? 1,
        orderLabel: orderLabelMap[orderId] ?? orderId,
        colorHex: orderColorMap[orderId] ?? BATCH_ORDER_COLORS[0],
      };
    });
    return {
      ...sheet,
      parts: taggedParts,
      orderIdsOnSheet: Array.from(orderIdsSet),
    };
  });

  const sheetsSaved = Math.max(0, separateSheetsTotal - batched.totalSheets);
  const estimatedWoodSavingThb = sheetsSaved * 900;

  return {
    orderCount: orders.length,
    orderColorMap,
    orderLabelMap,
    separateSheetsTotal,
    separateAvgUtilizationPct: Number(separateAvgUtilizationPct.toFixed(1)),
    batchedSheetsTotal: batched.totalSheets,
    batchedAvgUtilizationPct: Number(batched.averageUtilizationPct.toFixed(1)),
    sheetsSaved,
    estimatedWoodSavingThb,
    sheets,
  };
}

/** Generate 3 realistic condo/dorm sample orders (Melamine MDF 18mm) for Admin batch testing. */
export function createDemoOrderLeads(
  catalogItems: FurnitureItem[],
  materials: MaterialOption[]
): OrderLeadRecord[] {
  const openCab = catalogItems.find((i) => i.slug === "open-cabinet-40x30x54");
  const shoeBench = catalogItems.find((i) => i.slug === "shoe-storage-bench");
  if (!openCab || !shoeBench) return [];

  const melamineId = resolveDefaultMaterialId(openCab, materials);

  const specs = [
    {
      id: "DEMO-001",
      customerName: "มินตรา สุขใจ",
      email: "mintra.dorm@example.com",
      province: "กรุงเทพมหานคร",
      item: openCab,
      dims: { widthMm: 400, depthMm: 300, heightMm: 540 },
      loadDuty: "normal" as const,
    },
    {
      id: "DEMO-002",
      customerName: "กิตติพงษ์ รักเรียน",
      email: "kitti.condo@example.com",
      province: "นนทบุรี",
      item: shoeBench,
      dims: { widthMm: 900, depthMm: 350, heightMm: 480 },
      loadDuty: "normal" as const,
    },
    {
      id: "DEMO-003",
      customerName: "แพรวา ดีมาก",
      email: "praewa.cm@example.com",
      province: "เชียงใหม่",
      item: openCab,
      dims: { widthMm: 550, depthMm: 300, heightMm: 700 },
      loadDuty: "normal" as const,
    },
  ];

  const now = new Date().toISOString();
  return specs.map((sp) => {
    const customized = applyCustomization(
      sp.item,
      sp.item.tiers.beginner,
      {
        ...sp.dims,
        materialId: melamineId,
        finishId: null,
        loadDuty: sp.loadDuty,
        joineryMode: "standard",
      },
      materials,
      []
    );
    const summary = computeFlatPackSummary(
      customized.item,
      customized.tierPlan,
      customized.selectedMaterial
    );
    return {
      id: sp.id,
      createdAt: now,
      customerName: sp.customerName,
      email: sp.email,
      province: sp.province,
      itemSlug: customized.item.slug,
      itemNameTh: customized.item.nameTh,
      dimensionsMm: { ...customized.item.overallSizeMm },
      materialCode: customized.selectedMaterial?.code ?? "melamine_mdf_18",
      materialNameTh:
        customized.selectedMaterial?.nameTh ?? "ไม้ MDF เคลือบเมลามีน",
      loadDuty: sp.loadDuty,
      usedAreaM2: summary.usedAreaM2,
      estimatedPriceThb: summary.pricing.netPriceThb,
      totalEdgeMeters: Number(summary.edgeSummary.totalMeters.toFixed(1)),
      cutList: customized.tierPlan.cutList,
      status: "new",
    };
  });
}

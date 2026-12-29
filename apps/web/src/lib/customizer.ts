import type {
  ChecklistStep,
  ColorFinishOption,
  CutListItem,
  DimensionsMm,
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
  ShoppingListItem,
  SizeConstraints,
  SvgColorPalette,
  TierPlan,
} from "@cm-studio/shared";
import { computeCutLayout } from "./cutLayout";
import { applyCraftJoinery, applyParametricStandardPlan } from "./joineryCraft";
import {
  buildHeavyDutyBundle,
  computeLoadCapacity,
  type LoadCapacitySummary,
} from "./loadCapacity";

export interface CustomizationState {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  materialId: string | null;
  finishId: string | null;
  loadDuty: LoadDuty;
  joineryMode?: JoineryMode;
}

export interface EffectiveSizeBounds {
  minWidthMm: number;
  maxWidthMm: number;
  minDepthMm: number;
  maxDepthMm: number;
  minHeightMm: number;
  maxHeightMm: number;
}

export interface CustomizedResult {
  item: FurnitureItem;
  tierPlan: TierPlan;
  bounds: EffectiveSizeBounds;
  isCustomized: boolean;
  selectedMaterial: MaterialOption | null;
  selectedFinish: ColorFinishOption | null;
  palette: SvgColorPalette | undefined;
  screwsPerEdge: number;
  loadDuty: LoadDuty;
  joineryMode: JoineryMode;
  loadCapacity: LoadCapacitySummary;
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function getPartCode(index: number): string {
  let n = index;
  let code = "";
  do {
    code = String.fromCharCode(65 + (n % 26)) + code;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return code;
}

export function isLaminateMaterial(mat: MaterialOption | null): boolean {
  if (!mat) return false;
  return /laminate/i.test(mat.code) || /ลามิเนต/i.test(mat.nameTh);
}

/** Resolve a real default MaterialOption id for a furniture item (never null when materials exist). */
export function resolveDefaultMaterialId(
  item: Pick<FurnitureItem, "defaultMaterialId" | "tiers">,
  materials: MaterialOption[]
): string {
  if (item.defaultMaterialId) {
    const exact = materials.find((m) => m.id === item.defaultMaterialId);
    if (exact) return exact.id;
  }

  const matName = item.tiers.beginner.cutList[0]?.material ?? "";
  let code = "rubberwood_18";
  if (/ไม้อัดยาง/.test(matName)) code = "plywood_rubber_15";
  else if (/ไม้สน/.test(matName)) code = "pine_18";
  else if (/HMR|เอชเอ็มอาร์/i.test(matName)) code = "hmr_green_18";
  else if (/พลาสวูด/.test(matName)) code = "plaswood_18";
  else if (/ไม้สัก/.test(matName)) code = "teak_20";
  else if (/ลามิเนต/.test(matName)) code = "laminate_board_18";
  else if (/MDF|เมลามีน/i.test(matName)) code = "melamine_mdf_18";

  return (
    materials.find((m) => m.code === code)?.id ??
    materials.find((m) => m.code === "rubberwood_18")?.id ??
    materials[0]?.id ??
    ""
  );
}

export function isParametricOpenCabinet(cutList: CutListItem[]): boolean {
  const ids = new Set(cutList.map((c) => c.id));
  return (
    ids.has("part_side") &&
    ids.has("part_top_bottom") &&
    ids.has("part_shelf") &&
    ids.has("part_back")
  );
}

export function getScrewsPerEdge(depthMm: number): number {
  return depthMm <= 500 ? 2 : 3;
}

export function getEffectiveSizeBounds(
  base: DimensionsMm,
  constraints?: SizeConstraints | null
): EffectiveSizeBounds {
  const defaultMin = (v: number) => Math.max(150, Math.round((v * 0.5) / 10) * 10);
  const defaultMax = (v: number) => Math.min(2400, Math.round((v * 2.0) / 10) * 10);

  const minWidthMm = constraints?.minWidthMm ?? defaultMin(base.widthMm);
  const maxWidthMm = Math.max(
    minWidthMm + 50,
    constraints?.maxWidthMm ?? defaultMax(base.widthMm)
  );
  const minDepthMm = constraints?.minDepthMm ?? defaultMin(base.depthMm);
  const maxDepthMm = Math.max(
    minDepthMm + 50,
    constraints?.maxDepthMm ?? defaultMax(base.depthMm)
  );
  const minHeightMm = constraints?.minHeightMm ?? defaultMin(base.heightMm);
  const maxHeightMm = Math.max(
    minHeightMm + 50,
    constraints?.maxHeightMm ?? defaultMax(base.heightMm)
  );

  return {
    minWidthMm,
    maxWidthMm,
    minDepthMm,
    maxDepthMm,
    minHeightMm,
    maxHeightMm,
  };
}

export function applyCustomization(
  item: FurnitureItem,
  tierPlan: TierPlan,
  state: CustomizationState,
  materials: MaterialOption[],
  finishes: ColorFinishOption[]
): CustomizedResult {
  const bounds = getEffectiveSizeBounds(item.overallSizeMm, item.sizeConstraints);

  const widthMm = Math.round(clamp(state.widthMm, bounds.minWidthMm, bounds.maxWidthMm));
  const depthMm = Math.round(clamp(state.depthMm, bounds.minDepthMm, bounds.maxDepthMm));
  const heightMm = Math.round(clamp(state.heightMm, bounds.minHeightMm, bounds.maxHeightMm));
  const screwsPerEdge = getScrewsPerEdge(depthMm);

  const sizeChanged =
    widthMm !== item.overallSizeMm.widthMm ||
    depthMm !== item.overallSizeMm.depthMm ||
    heightMm !== item.overallSizeMm.heightMm;

  const selectedMaterial = state.materialId
    ? materials.find((m) => m.id === state.materialId) ?? null
    : null;
  const selectedFinish = state.finishId
    ? finishes.find((f) => f.id === state.finishId) ?? null
    : null;
  const loadDuty: LoadDuty = state.loadDuty ?? "normal";
  const joineryMode: JoineryMode = state.joineryMode ?? "standard";
  const loadCapacity = computeLoadCapacity(
    item,
    { widthMm, depthMm, heightMm },
    selectedMaterial,
    loadDuty
  );

  const isCustomized =
    sizeChanged ||
    Boolean(selectedMaterial) ||
    Boolean(selectedFinish) ||
    loadDuty === "heavy" ||
    joineryMode === "craft";

  if (!isCustomized) {
    return {
      item,
      tierPlan,
      bounds,
      isCustomized: false,
      selectedMaterial: null,
      selectedFinish: null,
      palette: undefined,
      screwsPerEdge,
      loadDuty,
      joineryMode,
      loadCapacity,
    };
  }

  const parametric = applyParametricStandardPlan(
    item,
    tierPlan,
    { widthMm, depthMm, heightMm },
    selectedMaterial,
    screwsPerEdge
  );
  let nextCutList: CutListItem[] = parametric.cutList;
  let nextChecklist: ChecklistStep[] = parametric.checklist;

  const baseLayout = computeCutLayout(tierPlan.cutList);
  const nextLayout = computeCutLayout(nextCutList);
  const sheetRatio = sizeChanged
    ? Math.max(0.5, nextLayout.totalSheets / Math.max(1, baseLayout.totalSheets))
    : 1;
  const materialMultiplier = selectedMaterial?.priceMultiplier ?? 1;

  const nextShoppingList: ShoppingListItem[] = tierPlan.shoppingList.map((s) => {
    if (s.category === "wood") {
      const nextMin = Math.round(s.priceMinThb * materialMultiplier * sheetRatio);
      const nextMax = Math.max(
        nextMin,
        Math.round(s.priceMaxThb * materialMultiplier * sheetRatio)
      );
      return {
        ...s,
        name: selectedMaterial && s.id !== "oc-back-9"
          ? `${selectedMaterial.nameTh} (ปรับตามสเปก)`
          : s.name,
        spec: selectedMaterial && s.id !== "oc-back-9"
          ? `${selectedMaterial.thicknessMm}mm · ${selectedMaterial.sheetWidthMm}×${selectedMaterial.sheetHeightMm}mm`
          : s.spec,
        priceMinThb: nextMin,
        priceMaxThb: nextMax,
      };
    }
    return s;
  });

  const isLaminate =
    isLaminateMaterial(selectedMaterial) || selectedFinish?.finishType === "laminate";

  if (isLaminate) {
    nextShoppingList.push({
      id: "custom-laminate-wrap",
      name: "กาวยางและแผ่นลามิเนต (ปิดครบทุกด้านก่อนประกอบ)",
      category: "finish",
      spec: "ปิดลามิเนตทุกด้านของชิ้นไม้ด้วยกาวยางก่อนเริ่มประกอบ",
      qty: 1,
      unit: "ชุด",
      priceMinThb: 350,
      priceMaxThb: 650,
    });
  } else if (
    selectedFinish &&
    (selectedFinish.extraCostMinThb > 0 || selectedFinish.extraCostMaxThb > 0)
  ) {
    nextShoppingList.push({
      id: `custom-finish-${selectedFinish.code}`,
      name: `สี/งานเคลือบเพิ่มเติม: ${selectedFinish.nameTh}`,
      category: "finish",
      spec: selectedFinish.nameEn,
      qty: 1,
      unit: "ชุด",
      priceMinThb: selectedFinish.extraCostMinThb,
      priceMaxThb: Math.max(
        selectedFinish.extraCostMinThb,
        selectedFinish.extraCostMaxThb
      ),
    });
  }

  let nextTierPlan: TierPlan = {
    ...tierPlan,
    finishMethod: selectedFinish
      ? `${selectedFinish.nameTh} (${tierPlan.finishMethod})`
      : tierPlan.finishMethod,
    cutList: nextCutList,
    shoppingList: nextShoppingList,
    checklist: nextChecklist,
  };

  if (joineryMode === "craft") {
    nextTierPlan = applyCraftJoinery(
      item,
      nextTierPlan,
      { widthMm, depthMm, heightMm },
      selectedMaterial,
      screwsPerEdge
    );
    nextCutList = nextTierPlan.cutList;
    nextChecklist = nextTierPlan.checklist;
  }

  if (loadDuty === "heavy") {
    const heavyBundle = buildHeavyDutyBundle(
      item,
      nextCutList,
      { widthMm, depthMm, heightMm },
      selectedMaterial
    );
    nextCutList = [...nextCutList, ...heavyBundle.extraCutList];
    const mergedShopping = [...nextTierPlan.shoppingList, ...heavyBundle.extraShoppingList];
    const completeIdx = nextChecklist.findIndex(
      (s) => s.assembly3d?.stage === "complete"
    );
    nextChecklist =
      completeIdx >= 0
        ? [
            ...nextChecklist.slice(0, completeIdx),
            heavyBundle.extraStep,
            ...nextChecklist.slice(completeIdx),
          ]
        : [...nextChecklist, heavyBundle.extraStep];
    nextTierPlan = {
      ...nextTierPlan,
      cutList: nextCutList,
      shoppingList: mergedShopping,
      checklist: nextChecklist,
    };
  }

  if (isLaminate) {
    const laminateStep: ChecklistStep = {
      id: "step-laminate-pre",
      phase: "prep",
      title: "ปิดผิวลามิเนตทุกด้านด้วยกาวยางก่อนประกอบ",
      detail:
        "ทากาวยางทั้งบนแผ่นไม้และด้านหลังแผ่นลามิเนต รอหมาดแล้วกดรีดให้แน่น ปิดครบทุกด้านของไม้ทั้ง 6 แผ่นก่อนเริ่มทากาวประกอบโครง",
      tip: "ตัดแต่งขอบลามิเนตให้เรียบเสมอก่อนประกบ จะช่วยให้รอยต่อเข้าฉากสนิทขึ้น",
      highlightPartIds: nextCutList.map((p) => p.id),
      assembly3d: {
        stage: "laminate",
        glueInstruction:
          "ทากาวยางและปิดลามิเนตให้ครบทุกด้านของไม้ก่อนเริ่มประกอบตู้",
      },
    };
    nextTierPlan = {
      ...nextTierPlan,
      checklist: [laminateStep, ...nextTierPlan.checklist],
    };
  }

  const nextItem: FurnitureItem = {
    ...item,
    overallSizeMm: { widthMm, depthMm, heightMm },
  };

  return {
    item: nextItem,
    tierPlan: nextTierPlan,
    bounds,
    isCustomized: true,
    selectedMaterial,
    selectedFinish,
    palette: selectedFinish?.svgPalette,
    screwsPerEdge,
    loadDuty,
    joineryMode,
    loadCapacity,
  };
}

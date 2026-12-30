import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Package } from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { ActionableTabs } from "../components/ActionableTabs";
import { FurnitureCustomizer } from "../components/FurnitureCustomizer";
import { ProductPreviewModal } from "../components/ProductPreviewModal";
import {
  applyCustomization,
  resolveDefaultMaterialId,
  type CustomizationState,
} from "../lib/customizer";
import { ENABLE_CHECKOUT } from "../lib/featureFlags";
import { summarizeFlatPackBoxHardwareTh } from "../lib/flatPackManual";
import { computeFlatPackSummary } from "../lib/flatPackPricing";
import { formatOverallSize, formatThb } from "../lib/format";
import {
  buildFurnitureHash,
  buildOrderHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";
import { evaluateWoodworkingWarnings } from "../lib/woodworkingWarnings";

interface DetailPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onBack: () => void;
  onProceedToOrder: (orderHash: string) => void;
}

function makeDefaultCustomization(
  item: FurnitureItem,
  materials: MaterialOption[]
): CustomizationState {
  return {
    widthMm: item.overallSizeMm.widthMm,
    depthMm: item.overallSizeMm.depthMm,
    heightMm: item.overallSizeMm.heightMm,
    materialId: resolveDefaultMaterialId(item, materials) || null,
    finishId: item.defaultFinishId ?? null,
    loadDuty: "normal",
    joineryMode: "standard",
  };
}

export function DetailPage({
  item,
  materials,
  initialQuery,
  onBack,
  onProceedToOrder,
}: DetailPageProps) {
  const defaultCustomization = useMemo(
    () => makeDefaultCustomization(item, materials),
    [item, materials]
  );

  const [customization, setCustomization] = useState<CustomizationState>(() =>
    resolveStorefrontCustomization(item, materials, initialQuery)
  );
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    setCustomization(resolveStorefrontCustomization(item, materials, initialQuery));
    setPreviewOpen(false);
    // Reset only when switching to a different furniture item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  useEffect(() => {
    const nextHash = buildFurnitureHash(
      item.slug,
      { ...customization, joineryMode: "standard" },
      defaultCustomization,
      materials
    );
    const fullHash = `#${nextHash}`;
    if (window.location.hash !== fullHash) {
      window.history.replaceState(null, "", fullHash);
    }
  }, [item.slug, customization, defaultCustomization, materials]);

  const customized = useMemo(
    () =>
      applyCustomization(
        item,
        item.tiers.beginner,
        { ...customization, joineryMode: "standard" },
        materials,
        []
      ),
    [item, customization, materials]
  );

  const displayItem = customized.item;
  const tierPlan = customized.tierPlan;

  const { edgeSummary, pricing } = useMemo(
    () => computeFlatPackSummary(displayItem, tierPlan, customized.selectedMaterial),
    [displayItem, tierPlan, customized.selectedMaterial]
  );

  // Real-time kit price delta for each wood material relative to the default wood at current size/duty
  const materialPriceDeltaMap = useMemo(() => {
    const baseState: CustomizationState = {
      ...customization,
      materialId: defaultCustomization.materialId,
      joineryMode: "standard",
    };
    const baseResult = applyCustomization(
      item,
      item.tiers.beginner,
      baseState,
      materials,
      []
    );
    const basePrice = computeFlatPackSummary(
      baseResult.item,
      baseResult.tierPlan,
      baseResult.selectedMaterial
    ).pricing.netPriceThb;

    const deltas: Record<string, number> = {};
    for (const mat of materials) {
      if (mat.id === defaultCustomization.materialId) {
        deltas[mat.id] = 0;
        continue;
      }
      const res = applyCustomization(
        item,
        item.tiers.beginner,
        { ...customization, materialId: mat.id, joineryMode: "standard" },
        materials,
        []
      );
      const p = computeFlatPackSummary(
        res.item,
        res.tierPlan,
        res.selectedMaterial
      ).pricing.netPriceThb;
      deltas[mat.id] = p - basePrice;
    }
    return deltas;
  }, [item, customization, defaultCustomization.materialId, materials]);

  const heavyPriceDeltaThb = useMemo(() => {
    const normalRes = applyCustomization(
      item,
      item.tiers.beginner,
      { ...customization, loadDuty: "normal", joineryMode: "standard" },
      materials,
      []
    );
    const heavyRes = applyCustomization(
      item,
      item.tiers.beginner,
      { ...customization, loadDuty: "heavy", joineryMode: "standard" },
      materials,
      []
    );
    const normalPrice = computeFlatPackSummary(
      normalRes.item,
      normalRes.tierPlan,
      normalRes.selectedMaterial
    ).pricing.netPriceThb;
    const heavyPrice = computeFlatPackSummary(
      heavyRes.item,
      heavyRes.tierPlan,
      heavyRes.selectedMaterial
    ).pricing.netPriceThb;
    return Math.max(0, heavyPrice - normalPrice);
  }, [item, customization, materials]);

  const boxHardwareDetailTh = useMemo(
    () =>
      summarizeFlatPackBoxHardwareTh(
        displayItem,
        tierPlan,
        customized.selectedMaterial,
        customized.screwsPerEdge,
        customized.loadDuty
      ),
    [
      displayItem,
      tierPlan,
      customized.selectedMaterial,
      customized.screwsPerEdge,
      customized.loadDuty,
    ]
  );

  const warnings = useMemo(
    () =>
      evaluateWoodworkingWarnings(
        displayItem,
        displayItem.overallSizeMm,
        customized.selectedMaterial,
        "standard",
        customized.loadDuty
      ),
    [displayItem, customized.selectedMaterial, customized.loadDuty]
  );

  const hasUserChanges =
    customization.widthMm !== defaultCustomization.widthMm ||
    customization.depthMm !== defaultCustomization.depthMm ||
    customization.heightMm !== defaultCustomization.heightMm ||
    customization.materialId !== defaultCustomization.materialId ||
    customization.loadDuty !== defaultCustomization.loadDuty;

  const sizeLabelCm = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );

  function handleBuyNow() {
    const orderHash = buildOrderHash(
      item.slug,
      { ...customization, joineryMode: "standard" },
      defaultCustomization,
      materials
    );
    onProceedToOrder(orderHash);
  }

  return (
    <div className="space-y-6 pb-20 sm:pb-0">
      <button
        type="button"
        onClick={onBack}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้าร้าน
      </button>

      {/* Clean Minimal Product Header (single 3D preview trigger lives in FurnitureCustomizer) */}
      <header className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold text-wood-text sm:text-3xl">
              {displayItem.nameTh}
            </h1>
            <p className="text-sm text-wood-muted">{displayItem.nameEn}</p>
            <p className="mt-2 text-sm leading-relaxed text-wood-muted">
              {displayItem.summary}
            </p>
          </div>
          <div className="shrink-0 text-left sm:text-right">
            <p className="text-[11px] font-medium text-wood-muted">
              ราคาประเมินตามพื้นที่ใช้จริง (~{pricing.usedAreaM2.toFixed(2)} ตร.ม.)
            </p>
            <p className="tabular-nums text-2xl font-extrabold text-wood-accent-dark">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
        </div>
      </header>

      {/* Customizer: Real-time Size, Color-Swatched Material, Load Duty */}
      <FurnitureCustomizer
        value={{
          ...customization,
          widthMm: displayItem.overallSizeMm.widthMm,
          depthMm: displayItem.overallSizeMm.depthMm,
          heightMm: displayItem.overallSizeMm.heightMm,
          joineryMode: "standard",
        }}
        bounds={customized.bounds}
        unit="cm"
        materials={materials}
        defaultMaterialId={defaultCustomization.materialId}
        materialPriceDeltaMap={materialPriceDeltaMap}
        heavyPriceDeltaThb={heavyPriceDeltaThb}
        loadCapacity={customized.loadCapacity}
        warnings={warnings}
        isCustomized={hasUserChanges}
        onChange={(next) => setCustomization({ ...next, joineryMode: "standard" })}
        onReset={() => setCustomization(defaultCustomization)}
        onOpenPreview={() => setPreviewOpen(true)}
      />

      {/* Box Contents + Cut List (cm) + Single Estimated Kit Price */}
      <ActionableTabs
        item={displayItem}
        tierPlan={tierPlan}
        selectedMaterial={customized.selectedMaterial}
        edgeSummary={edgeSummary}
        pricing={pricing}
        boxHardwareDetailTh={boxHardwareDetailTh}
        onBuyNow={handleBuyNow}
      />

      {/* Mobile Sticky Bottom Price & CTA Bar (no duplicate 3D button) */}
      <div className="no-print fixed right-0 bottom-0 left-0 z-20 border-t border-wood-border bg-wood-surface/95 px-4 py-2.5 shadow-lg backdrop-blur sm:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="truncate text-[10px] font-medium text-wood-muted">
              {sizeLabelCm} · ~{pricing.usedAreaM2.toFixed(2)} ตร.ม.
            </p>
            <p className="tabular-nums text-base font-extrabold leading-tight text-wood-accent-dark">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleBuyNow}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-wood-accent-dark"
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            {ENABLE_CHECKOUT ? "สั่งซื้อ" : "สรุปสเปกและขอราคา"}
          </button>
        </div>
      </div>

      <ProductPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        item={displayItem}
        tierPlan={tierPlan}
        palette={customized.palette}
        screwsPerEdge={customized.screwsPerEdge}
        materialCode={customized.selectedMaterial?.code ?? null}
        loadDuty={customized.loadDuty}
      />
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Package } from "lucide-react";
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
  resolveBuyerSummaryTh,
  resolveMaterialSwatch,
  resolveProductPhotoUrl,
} from "../lib/materialSwatches";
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
  const photoUrl = resolveProductPhotoUrl(displayItem.slug);
  const activeSwatch = resolveMaterialSwatch(customized.selectedMaterial?.code);
  const activeMaxLoadKg =
    customized.loadDuty === "heavy"
      ? customized.loadCapacity.heavyMaxLoadKg
      : customized.loadCapacity.normalMaxLoadKg;

  function handleBuyNow() {
    const orderHash = buildOrderHash(
      item.slug,
      { ...customization, joineryMode: "standard" },
      defaultCustomization,
      materials
    );
    onProceedToOrder(orderHash);
  }

  // Keep onBack prop referenced cleanly for caller contract compatibility
  void onBack;

  return (
    <div className="space-y-6 pb-20 sm:pb-0">
      {/* Unified Product Header with Studio Photo (3D preview sits at bottom of Customizer for top-to-bottom UX) */}
      <header className="overflow-hidden rounded-2xl border border-wood-border bg-wood-surface shadow-xs">
        <div
          className={
            photoUrl
              ? "grid grid-cols-1 md:grid-cols-12 md:items-center"
              : "p-5 sm:p-6"
          }
        >
          {photoUrl && (
            <div className="aspect-[4/3] bg-[#efe8dc] md:col-span-4 md:h-full">
              <img
                src={photoUrl}
                alt={displayItem.nameTh}
                className="h-full w-full object-cover"
              />
            </div>
          )}
          <div
            className={
              photoUrl
                ? "flex flex-col justify-between gap-4 p-5 sm:p-7 md:col-span-8"
                : "flex flex-col justify-between gap-4"
            }
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-xl">
                <h1 className="text-xl font-bold text-wood-ink sm:text-2xl">
                  {displayItem.nameTh}
                </h1>
                <p className="text-xs text-wood-muted">{displayItem.nameEn}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#5f4f40] sm:text-sm">
                  {resolveBuyerSummaryTh(displayItem.slug, displayItem.summary)}
                </p>
              </div>
              <div className="shrink-0 text-left sm:text-right">
                <p className="text-xs text-wood-muted">ราคาชุดพร้อมประกอบ</p>
                <p className="tabular-nums text-2xl font-extrabold text-wood-ink">
                  {formatThb(pricing.netPriceThb)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-wood-border/60 pt-3 text-xs text-[#5f4f40]">
              <span className="tabular-nums rounded-lg bg-[#f6f0e6] px-2.5 py-1 font-mono font-semibold text-wood-ink">
                {sizeLabelCm}
              </span>
              <span className="rounded-lg bg-[#f6f0e6] px-2.5 py-1">
                {activeSwatch.colorLabelTh} · {activeSwatch.benefitTh}
              </span>
              <span className="tabular-nums rounded-lg bg-[#f6f0e6] px-2.5 py-1">
                รับน้ำหนัก ~{activeMaxLoadKg} kg
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Customizer: Real-time 1 cm Size, Color/Benefit Material, Load Duty + Bottom 3D Preview */}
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

      {/* Box Contents + Readable Piece List + Single Estimated Kit Price */}
      <ActionableTabs
        item={displayItem}
        tierPlan={tierPlan}
        selectedMaterial={customized.selectedMaterial}
        edgeSummary={edgeSummary}
        pricing={pricing}
        boxHardwareDetailTh={boxHardwareDetailTh}
        onBuyNow={handleBuyNow}
      />

      {/* Mobile Sticky Bottom Price & CTA Bar */}
      <div className="no-print fixed right-0 bottom-0 left-0 z-20 border-t border-wood-border bg-wood-surface/95 px-4 py-2.5 shadow-lg backdrop-blur sm:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="tabular-nums truncate font-mono text-[11px] text-wood-muted">
              {sizeLabelCm} · {activeSwatch.colorLabelTh}
            </p>
            <p className="tabular-nums text-lg font-extrabold leading-tight text-wood-ink">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleBuyNow}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2 text-xs font-bold text-wood-surface shadow-xs transition hover:bg-wood-ink-hover"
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

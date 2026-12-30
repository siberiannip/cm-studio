import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { ActionableTabs } from "../components/ActionableTabs";
import { FurnitureCustomizer } from "../components/FurnitureCustomizer";
import { ProductPreviewModal } from "../components/ProductPreviewModal";
import {
  applyCustomization,
  resolveDefaultMaterialId,
  type CustomizationState,
} from "../lib/customizer";
import { summarizeFlatPackBoxHardwareTh } from "../lib/flatPackManual";
import { computeFlatPackSummary } from "../lib/flatPackPricing";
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
    () => computeFlatPackSummary(displayItem, tierPlan),
    [displayItem, tierPlan]
  );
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
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปหน้าร้าน
      </button>

      {/* Minimal Header (no size badge) */}
      <header className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-wood-text sm:text-3xl">
          {displayItem.nameTh}
        </h1>
        <p className="text-sm text-wood-muted">{displayItem.nameEn}</p>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-wood-muted">
          {displayItem.summary}
        </p>
      </header>

      {/* Customizer: Size (cm only), Real Wood Material, Load Duty + Preview Button */}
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

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { ActionableTabs } from "../components/ActionableTabs";
import { FlatPackOrderModal } from "../components/FlatPackOrderModal";
import { FurnitureCustomizer } from "../components/FurnitureCustomizer";
import { ProductPreviewModal } from "../components/ProductPreviewModal";
import { applyCustomization, type CustomizationState } from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
import {
  buildAbsoluteShareUrl,
  buildFurnitureHash,
  buildManualHash,
  resolveInitialCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";
import { evaluateWoodworkingWarnings } from "../lib/woodworkingWarnings";

interface DetailPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onBack: () => void;
}

function makeDefaultCustomization(item: FurnitureItem): CustomizationState {
  return {
    widthMm: item.overallSizeMm.widthMm,
    depthMm: item.overallSizeMm.depthMm,
    heightMm: item.overallSizeMm.heightMm,
    materialId: item.defaultMaterialId ?? null,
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
}: DetailPageProps) {
  const [customization, setCustomization] = useState<CustomizationState>(() => ({
    ...resolveInitialCustomization(item, materials, initialQuery),
    joineryMode: "standard",
  }));
  const [previewOpen, setPreviewOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const defaultCustomization = useMemo(
    () => makeDefaultCustomization(item),
    [item]
  );

  useEffect(() => {
    setCustomization({
      ...resolveInitialCustomization(item, materials, initialQuery),
      joineryMode: "standard",
    });
    setPreviewOpen(false);
    setOrderModalOpen(false);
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

  const baseTierPlan = item.tiers.beginner;
  const customized = useMemo(
    () =>
      applyCustomization(
        item,
        baseTierPlan,
        { ...customization, joineryMode: "standard" },
        materials,
        []
      ),
    [item, baseTierPlan, customization, materials]
  );

  const displayItem = customized.item;
  const tierPlan = customized.tierPlan;

  const cutLayout = useMemo(
    () => computeCutLayout(tierPlan.cutList),
    [tierPlan.cutList]
  );
  const edgeSummary = useMemo(
    () => summarizeEdgeBanding(tierPlan.cutList, displayItem.slug),
    [tierPlan.cutList, displayItem.slug]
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

  const manualUrl = useMemo(
    () =>
      buildAbsoluteShareUrl(
        buildManualHash(item.slug, customization, defaultCustomization, materials)
      ),
    [item.slug, customization, defaultCustomization, materials]
  );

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

      {/* Customizer: Size (cm only), Wood Material, Load Duty + Preview Button */}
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
        isCustomized={customized.isCustomized}
        onChange={(next) => setCustomization({ ...next, joineryMode: "standard" })}
        onReset={() => setCustomization(makeDefaultCustomization(item))}
        onOpenPreview={() => setPreviewOpen(true)}
      />

      {/* Cut List (cm) + Materials & Net Price + Order Button */}
      <ActionableTabs
        item={displayItem}
        tierPlan={tierPlan}
        edgeSummary={edgeSummary}
        onBuyNow={() => setOrderModalOpen(true)}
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

      <FlatPackOrderModal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        item={displayItem}
        tierPlan={tierPlan}
        unit="cm"
        selectedMaterial={customized.selectedMaterial}
        loadDuty={customized.loadDuty}
        joineryMode="standard"
        loadCapacity={customized.loadCapacity}
        cutLayout={cutLayout}
        edgeSummary={edgeSummary}
        assembly3dUrl={manualUrl}
      />
    </div>
  );
}

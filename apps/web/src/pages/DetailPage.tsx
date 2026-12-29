import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type {
  DisplayUnit,
  FurnitureItem,
  MaterialOption,
} from "@cm-studio/shared";
import { ActionableTabs } from "../components/ActionableTabs";
import { FlatPackOrderModal } from "../components/FlatPackOrderModal";
import { FurnitureCustomizer } from "../components/FurnitureCustomizer";
import { ProductShowcaseGallery } from "../components/ProductShowcaseGallery";
import { applyCustomization, type CustomizationState } from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
import { formatOverallSize } from "../lib/format";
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
  const [unit, setUnit] = useState<DisplayUnit>(item.defaultUnit);
  const [customization, setCustomization] = useState<CustomizationState>(() => ({
    ...resolveInitialCustomization(item, materials, initialQuery),
    joineryMode: "standard",
  }));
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
    setUnit(item.defaultUnit);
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

      {/* Minimal Storefront Header */}
      <header className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <h1 className="text-2xl font-bold text-wood-text sm:text-3xl">
          {displayItem.nameTh}
        </h1>
        <p className="text-sm text-wood-muted">{displayItem.nameEn}</p>
        <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-wood-muted">
          {displayItem.summary}
        </p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-wood-bg px-3 py-1.5 font-mono font-medium text-wood-text">
            ขนาดรวม{" "}
            {formatOverallSize(
              displayItem.overallSizeMm.widthMm,
              displayItem.overallSizeMm.depthMm,
              displayItem.overallSizeMm.heightMm,
              unit
            )}
          </span>
        </div>
      </header>

      {/* Interactive 3D Showcase Gallery (with 160 cm scale comparison) */}
      <ProductShowcaseGallery
        item={displayItem}
        tierPlan={tierPlan}
        palette={customized.palette}
        screwsPerEdge={customized.screwsPerEdge}
        materialCode={customized.selectedMaterial?.code ?? null}
        loadDuty={customized.loadDuty}
      />

      {/* Customizer: Size, Wood Material, Load Duty */}
      <FurnitureCustomizer
        value={{
          ...customization,
          widthMm: displayItem.overallSizeMm.widthMm,
          depthMm: displayItem.overallSizeMm.depthMm,
          heightMm: displayItem.overallSizeMm.heightMm,
          joineryMode: "standard",
        }}
        bounds={customized.bounds}
        unit={unit}
        materials={materials}
        loadCapacity={customized.loadCapacity}
        warnings={warnings}
        isCustomized={customized.isCustomized}
        onChange={(next) => setCustomization({ ...next, joineryMode: "standard" })}
        onReset={() => setCustomization(makeDefaultCustomization(item))}
      />

      {/* Cut List + Materials & Price + Buy Now */}
      <ActionableTabs
        item={displayItem}
        tierPlan={tierPlan}
        unit={unit}
        onUnitChange={setUnit}
        edgeSummary={edgeSummary}
        onBuyNow={() => setOrderModalOpen(true)}
      />

      <FlatPackOrderModal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        item={displayItem}
        tierPlan={tierPlan}
        unit={unit}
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

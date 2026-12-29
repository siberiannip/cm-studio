import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Calculator, CheckCircle2, Clock, Info, QrCode, ShieldAlert, ShieldPlus } from "lucide-react";
import type {
  ChecklistStep,
  DisplayUnit,
  FurnitureItem,
  MaterialOption,
  WorkshopLevel,
} from "@cm-studio/shared";
import { WorkshopFilter } from "../components/WorkshopFilter";
import { CutLayoutSvg } from "../components/CutLayoutSvg";
import { AssemblyDiagramSvg } from "../components/AssemblyDiagramSvg";
import { ActionableTabs } from "../components/ActionableTabs";
import { FurnitureCustomizer } from "../components/FurnitureCustomizer";
import { FlatPackOrderModal } from "../components/FlatPackOrderModal";
import { PhysicsCalculatorModal } from "../components/PhysicsCalculatorModal";
import { applyCustomization, type CustomizationState } from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
import {
  buildAbsoluteShareUrl,
  buildFurnitureHash,
  resolveInitialCustomization,
  type DetailTabKey,
  type FurnitureQueryParams,
} from "../lib/urlState";
import { evaluateWoodworkingWarnings } from "../lib/woodworkingWarnings";
import { evaluateWorkshopCompatibility } from "../lib/workshop";
import { calculateBudget, formatBudgetRange, formatOverallSize } from "../lib/format";

interface DetailPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  workshop: WorkshopLevel;
  onWorkshopChange: (next: WorkshopLevel) => void;
  initialQuery?: FurnitureQueryParams;
  onBack: () => void;
}

function makeInitialCustomization(item: FurnitureItem): CustomizationState {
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
  workshop,
  onWorkshopChange,
  initialQuery,
  onBack,
}: DetailPageProps) {
  const [unit, setUnit] = useState<DisplayUnit>(item.defaultUnit);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [activeStepId, setActiveStepId] = useState<string | null>(
    item.tiers.beginner.checklist[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState<DetailTabKey>(
    initialQuery?.tab ?? "cutlist"
  );
  const [customization, setCustomization] = useState<CustomizationState>(() =>
    resolveInitialCustomization(item, materials, initialQuery)
  );
  const [physicsOpen, setPhysicsOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const defaultCustomization = useMemo(
    () => makeInitialCustomization(item),
    [item]
  );

  useEffect(() => {
    setCustomization(resolveInitialCustomization(item, materials, initialQuery));
    setUnit(item.defaultUnit);
    setSelectedPartId(null);
    setActiveStepId(item.tiers.beginner.checklist[0]?.id ?? null);
    setActiveTab(initialQuery?.tab ?? "cutlist");
    // Reset only when switching to a different furniture item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  useEffect(() => {
    const nextHash = buildFurnitureHash(
      item.slug,
      customization,
      defaultCustomization,
      materials,
      activeTab
    );
    const fullHash = `#${nextHash}`;
    if (window.location.hash !== fullHash) {
      window.history.replaceState(null, "", fullHash);
    }
  }, [item.slug, customization, defaultCustomization, materials, activeTab]);

  const baseTierPlan = item.tiers.beginner;
  const customized = useMemo(
    () =>
      applyCustomization(item, baseTierPlan, customization, materials, []),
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
  const assembly3dUrl = useMemo(
    () =>
      buildAbsoluteShareUrl(
        buildFurnitureHash(
          item.slug,
          customization,
          defaultCustomization,
          materials,
          "checklist"
        )
      ),
    [item.slug, customization, defaultCustomization, materials]
  );

  const budget = useMemo(
    () => calculateBudget(tierPlan.shoppingList),
    [tierPlan.shoppingList]
  );
  const compatibility = useMemo(
    () => evaluateWorkshopCompatibility(tierPlan, workshop),
    [tierPlan, workshop]
  );
  const warnings = useMemo(
    () =>
      evaluateWoodworkingWarnings(
        displayItem,
        displayItem.overallSizeMm,
        customized.selectedMaterial,
        customized.joineryMode,
        customized.loadDuty
      ),
    [displayItem, customized.selectedMaterial, customized.joineryMode, customized.loadDuty]
  );

  const activeStep: ChecklistStep | undefined =
    tierPlan.checklist.find((s) => s.id === activeStepId) ?? tierPlan.checklist[0];

  const customBadge = [
    customized.selectedMaterial?.nameTh,
    customized.selectedFinish?.nameTh,
    customized.joineryMode === "craft" ? "โหมดประณีต (เดือยไม้/เซาะร่อง)" : "",
    customized.loadDuty === "heavy" ? "เสริมแรงรับน้ำหนักสูง" : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-6 print:space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปคลังแบบ
      </button>

      {/* Header */}
      <header className="print-break-inside-avoid rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-wood-border bg-wood-soft px-2.5 py-0.5 font-semibold text-wood-accent-dark">
            แบบมาตรฐาน
          </span>
          {customized.isCustomized && (
            <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 font-semibold text-sky-800">
              ปรับแต่งสเปกแล้ว
            </span>
          )}
          {customized.joineryMode === "craft" && (
            <span className="rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-900">
              โหมดประณีต (เดือยไม้/เซาะร่อง)
            </span>
          )}
          <span className="rounded-full border border-wood-border bg-wood-bg px-2.5 py-0.5 font-medium text-wood-muted">
            {displayItem.reviewMeta.status === "draft" ? "ราคาประมาณการ" : "ตรวจสอบราคาแล้ว"}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-wood-text sm:text-3xl">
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
          <span className="inline-flex items-center gap-1 rounded-lg bg-wood-bg px-3 py-1.5 text-wood-text">
            <Clock className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ~{tierPlan.estimatedHours} ชม.
          </span>
          <span className="rounded-lg bg-wood-soft/80 px-3 py-1.5 font-semibold text-wood-accent-dark">
            งบประมาณ {formatBudgetRange(budget.minThb, budget.maxThb)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-semibold ${
              customized.loadDuty === "heavy"
                ? "border border-amber-300 bg-amber-50 text-amber-900"
                : "bg-wood-bg text-wood-text"
            }`}
          >
            <ShieldPlus className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            รับน้ำหนักสูงสุด ~{customized.loadCapacity.activeMaxLoadKg} kg
          </span>
          <button
            type="button"
            onClick={() => setPhysicsOpen(true)}
            className="no-print inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-sky-50 px-3 py-1.5 font-semibold text-sky-900 transition hover:bg-sky-100"
          >
            <Calculator className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
            คำนวณฟิสิกส์
          </button>
          <button
            type="button"
            onClick={() => setOrderModalOpen(true)}
            className="no-print inline-flex items-center gap-1 rounded-lg border border-wood-accent/40 bg-wood-soft px-3 py-1.5 font-semibold text-wood-accent-dark transition hover:bg-wood-accent/15"
          >
            <QrCode className="h-3.5 w-3.5 text-wood-accent-dark" aria-hidden="true" />
            ลิงก์ / QR 3D
          </button>
        </div>
      </header>

      {/* User Customizer */}
      <FurnitureCustomizer
        value={{
          ...customization,
          widthMm: displayItem.overallSizeMm.widthMm,
          depthMm: displayItem.overallSizeMm.depthMm,
          heightMm: displayItem.overallSizeMm.heightMm,
        }}
        bounds={customized.bounds}
        unit={unit}
        materials={materials}
        loadCapacity={customized.loadCapacity}
        warnings={warnings}
        isCustomized={customized.isCustomized}
        onChange={setCustomization}
        onReset={() => setCustomization(makeInitialCustomization(item))}
        onOpenPhysics={() => setPhysicsOpen(true)}
      />

      {/* Independent Workshop Filter + Compatibility Alert */}
      <div className="space-y-3">
        <WorkshopFilter value={workshop} onChange={onWorkshopChange} compact />

        <div
          className={`print-break-inside-avoid flex items-start gap-3 rounded-2xl border p-4 text-xs sm:text-sm ${
            compatibility.status === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : compatibility.status === "adapt"
                ? "border-amber-200 bg-amber-50 text-amber-950"
                : "border-rose-200 bg-rose-50 text-rose-950"
          }`}
        >
          {compatibility.status === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : compatibility.status === "adapt" ? (
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
          )}
          <div className="space-y-1">
            <p className="font-bold">{compatibility.title}</p>
            <p className="text-xs opacity-90">{compatibility.message}</p>
            {compatibility.adaptationNote && (
              <p className="text-xs">
                <strong>คำแนะนำปรับใช้:</strong> {compatibility.adaptationNote}
              </p>
            )}
            {compatibility.alternative && (
              <p className="text-xs">
                <strong>ทางเลือกทดแทน:</strong> {compatibility.alternative}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Primary 2D Schematic Diagram */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <AssemblyDiagramSvg
          item={displayItem}
          tierPlan={tierPlan}
          activeStep={activeStep}
          unit={unit}
          palette={customized.palette}
          customBadge={customBadge || undefined}
          joineryMode={customized.joineryMode}
        />
      </section>

      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <CutLayoutSvg
          cutList={tierPlan.cutList}
          unit={unit}
          highlightPartId={selectedPartId}
          onSelectPart={(id) => setSelectedPartId((prev) => (prev === id ? null : id))}
        />
      </section>

      {/* Actionable Tabs */}
      <ActionableTabs
        item={displayItem}
        tierPlan={tierPlan}
        unit={unit}
        onUnitChange={setUnit}
        workshop={workshop}
        selectedPartId={selectedPartId}
        onSelectPart={(id) => setSelectedPartId((prev) => (prev === id ? null : id))}
        activeStepId={activeStep?.id ?? null}
        onSelectStep={(step) => setActiveStepId(step.id)}
        palette={customized.palette}
        screwsPerEdge={customized.screwsPerEdge}
        materialCode={customized.selectedMaterial?.code ?? null}
        loadDuty={customized.loadDuty}
        joineryMode={customized.joineryMode}
        loadCapacity={customized.loadCapacity}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        edgeSummary={edgeSummary}
        onOpenFlatPackOrder={() => setOrderModalOpen(true)}
      />

      <PhysicsCalculatorModal
        open={physicsOpen}
        onClose={() => setPhysicsOpen(false)}
        item={displayItem}
        cutList={tierPlan.cutList}
        dims={displayItem.overallSizeMm}
        selectedMaterial={customized.selectedMaterial}
        loadDuty={customized.loadDuty}
        loadCapacity={customized.loadCapacity}
      />

      <FlatPackOrderModal
        open={orderModalOpen}
        onClose={() => setOrderModalOpen(false)}
        item={displayItem}
        tierPlan={tierPlan}
        unit={unit}
        selectedMaterial={customized.selectedMaterial}
        loadDuty={customized.loadDuty}
        joineryMode={customized.joineryMode}
        loadCapacity={customized.loadCapacity}
        cutLayout={cutLayout}
        edgeSummary={edgeSummary}
        assembly3dUrl={assembly3dUrl}
      />
    </div>
  );
}

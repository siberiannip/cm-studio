import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Calculator, CheckCircle2, Clock, Info, ShieldAlert, ShieldPlus } from "lucide-react";
import type {
  ChecklistStep,
  DisplayUnit,
  FurnitureItem,
  MaterialOption,
  SkillTier,
  WorkshopLevel,
} from "@cm-studio/shared";
import { WorkshopFilter } from "../components/WorkshopFilter";
import { CutLayoutSvg } from "../components/CutLayoutSvg";
import { AssemblyDiagramSvg } from "../components/AssemblyDiagramSvg";
import { ActionableTabs } from "../components/ActionableTabs";
import { FurnitureCustomizer } from "../components/FurnitureCustomizer";
import { PhysicsCalculatorModal } from "../components/PhysicsCalculatorModal";
import { applyCustomization, type CustomizationState } from "../lib/customizer";
import { evaluateWorkshopCompatibility, SKILL_TIER_LABELS } from "../lib/workshop";
import { calculateBudget, formatBudgetRange, formatOverallSize } from "../lib/format";

interface DetailPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  workshop: WorkshopLevel;
  onWorkshopChange: (next: WorkshopLevel) => void;
  onBack: () => void;
}

const SHOW_ADVANCED_TIERS = false;
const TIER_ORDER: SkillTier[] = ["beginner", "intermediate", "pro"];

function makeInitialCustomization(item: FurnitureItem): CustomizationState {
  return {
    widthMm: item.overallSizeMm.widthMm,
    depthMm: item.overallSizeMm.depthMm,
    heightMm: item.overallSizeMm.heightMm,
    materialId: item.defaultMaterialId ?? null,
    finishId: item.defaultFinishId ?? null,
    loadDuty: "normal",
  };
}

export function DetailPage({
  item,
  materials,
  workshop,
  onWorkshopChange,
  onBack,
}: DetailPageProps) {
  const [activeTier, setActiveTier] = useState<SkillTier>("beginner");
  const [unit, setUnit] = useState<DisplayUnit>(item.defaultUnit);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [activeStepId, setActiveStepId] = useState<string | null>(
    item.tiers.beginner.checklist[0]?.id ?? null
  );
  const [customization, setCustomization] = useState<CustomizationState>(() =>
    makeInitialCustomization(item)
  );
  const [physicsOpen, setPhysicsOpen] = useState(false);

  useEffect(() => {
    setCustomization(makeInitialCustomization(item));
    setUnit(item.defaultUnit);
    setSelectedPartId(null);
    setActiveStepId(item.tiers[activeTier].checklist[0]?.id ?? null);
    // Reset only when switching to a different furniture item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  const baseTierPlan = item.tiers[activeTier];
  const customized = useMemo(
    () =>
      applyCustomization(item, baseTierPlan, customization, materials, []),
    [item, baseTierPlan, customization, materials]
  );

  const displayItem = customized.item;
  const tierPlan = customized.tierPlan;

  const budget = useMemo(
    () => calculateBudget(tierPlan.shoppingList),
    [tierPlan.shoppingList]
  );
  const compatibility = useMemo(
    () => evaluateWorkshopCompatibility(tierPlan, workshop),
    [tierPlan, workshop]
  );

  const activeStep: ChecklistStep | undefined =
    tierPlan.checklist.find((s) => s.id === activeStepId) ?? tierPlan.checklist[0];

  const customBadge = [
    customized.selectedMaterial?.nameTh,
    customized.selectedFinish?.nameTh,
    customized.loadDuty === "heavy" ? "เสริมแรงรับน้ำหนักสูง" : "",
  ]
    .filter(Boolean)
    .join(" · ");

  function handleTierChange(tier: SkillTier) {
    setActiveTier(tier);
    setSelectedPartId(null);
    setActiveStepId(item.tiers[tier].checklist[0]?.id ?? null);
  }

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
        isCustomized={customized.isCustomized}
        onChange={setCustomization}
        onReset={() => setCustomization(makeInitialCustomization(item))}
        onOpenPhysics={() => setPhysicsOpen(true)}
      />

      {/* Skill Tier Section (Beginner-only mode for now) */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-wood-text">
            <span>ระดับงาน</span>
            {!SHOW_ADVANCED_TIERS && (
              <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-[11px] font-semibold text-wood-accent-dark">
                เริ่มต้น
              </span>
            )}
          </h2>
          <span className="text-xs text-wood-muted">
            ประเมินแยกจากเครื่องมือช่างที่มี
          </span>
        </div>

        {SHOW_ADVANCED_TIERS && (
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {TIER_ORDER.map((tier) => {
              const meta = SKILL_TIER_LABELS[tier];
              const active = activeTier === tier;
              const plan = item.tiers[tier];
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handleTierChange(tier)}
                  aria-pressed={active}
                  className={`rounded-xl border px-3.5 py-3 text-left transition ${
                    active
                      ? "border-wood-accent bg-wood-accent text-white shadow-xs"
                      : "border-wood-border bg-wood-bg/60 text-wood-text hover:border-wood-accent/50 hover:bg-wood-soft/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{meta.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-wood-soft text-wood-accent-dark"
                      }`}
                    >
                      {plan.estimatedHours} ชม.
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs ${
                      active ? "text-white/90" : "text-wood-muted"
                    }`}
                  >
                    {meta.badge}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 rounded-xl border border-wood-border bg-wood-bg/60 p-3.5 text-xs sm:grid-cols-3">
          <div>
            <p className="text-wood-muted">วิธีเข้าไม้</p>
            <p className="mt-0.5 font-semibold text-wood-text">{tierPlan.joineryMethod}</p>
          </div>
          <div>
            <p className="text-wood-muted">งานสี/เคลือบผิว</p>
            <p className="mt-0.5 font-semibold text-wood-text">{tierPlan.finishMethod}</p>
          </div>
          <div>
            <p className="text-wood-muted">ภาพรวมแผนนี้</p>
            <p className="mt-0.5 text-wood-text">{tierPlan.overview}</p>
          </div>
        </div>
      </section>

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
        loadCapacity={customized.loadCapacity}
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
    </div>
  );
}

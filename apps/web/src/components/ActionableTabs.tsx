import { lazy, Suspense, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  FileSpreadsheet,
  ListOrdered,
  Package,
  Ruler,
  Scissors,
  ShoppingCart,
  Wrench,
} from "lucide-react";
import type {
  ChecklistStep,
  DisplayUnit,
  DrillingOperationKind,
  FurnitureAsset,
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  SvgColorPalette,
  TierPlan,
  WorkshopLevel,
} from "@cm-studio/shared";
import { BoardDrillingMapSvg } from "./BoardDrillingMapSvg";
import {
  calculateBudget,
  formatBudgetRange,
  formatPartDimensions,
  getTotalCutPieces,
  PHASE_LABELS,
  SHOPPING_CATEGORY_LABELS,
} from "../lib/format";
import { getPartCode } from "../lib/customizer";
import { inferEdgeBanding, type EdgeBandingSummary } from "../lib/edgeBanding";
import { exportBoqExcel } from "../lib/exportBoqExcel";
import type { LoadCapacitySummary } from "../lib/loadCapacity";
import { getWorkshopRank } from "../lib/workshop";

interface ActionableTabsProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  unit: DisplayUnit;
  onUnitChange: (unit: DisplayUnit) => void;
  workshop: WorkshopLevel;
  selectedPartId?: string | null;
  onSelectPart?: (partId: string) => void;
  activeStepId?: string | null;
  onSelectStep?: (step: ChecklistStep) => void;
  palette?: SvgColorPalette;
  modelAsset?: FurnitureAsset;
  screwsPerEdge?: number;
  materialCode?: string | null;
  loadDuty?: LoadDuty;
  joineryMode?: JoineryMode;
  loadCapacity?: LoadCapacitySummary;
  activeTab?: TabKey;
  onTabChange?: (tab: TabKey) => void;
  edgeSummary?: EdgeBandingSummary;
  onOpenFlatPackOrder?: () => void;
}

const OP_BADGE_LABELS: Record<DrillingOperationKind, { label: string; cls: string }> = {
  screw: { label: "เจาะผ่าน/เจาะนำสกรู", cls: "bg-amber-100 text-amber-900" },
  dowel: { label: "เดือยไม้กลม", cls: "bg-orange-100 text-orange-900" },
  dado: { label: "เซาะร่อง Dado", cls: "bg-emerald-100 text-emerald-900" },
  rabbet: { label: "เซาะบังใบ Rabbet", cls: "bg-teal-100 text-teal-900" },
  hinge: { label: "บานพับถ้วย", cls: "bg-indigo-100 text-indigo-900" },
  wall_anchor: { label: "พุกยึดผนัง", cls: "bg-slate-200 text-slate-900" },
  top_clip: { label: "ตัวจับท็อป Z-Clip", cls: "bg-cyan-100 text-cyan-900" },
};

const AssemblyViewer3D = lazy(() => import("./AssemblyViewer3D"));

type TabKey = "cutlist" | "shopping" | "checklist";

export function ActionableTabs({
  item,
  tierPlan,
  unit,
  onUnitChange,
  workshop,
  selectedPartId,
  onSelectPart,
  activeStepId,
  onSelectStep,
  palette,
  modelAsset,
  screwsPerEdge,
  materialCode,
  loadDuty = "normal",
  joineryMode = "standard",
  loadCapacity,
  activeTab: controlledTab,
  onTabChange,
  edgeSummary,
  onOpenFlatPackOrder,
}: ActionableTabsProps) {
  const [internalTab, setInternalTab] = useState<TabKey>("cutlist");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: TabKey) => {
    setInternalTab(next);
    onTabChange?.(next);
  };
  const [exportingExcel, setExportingExcel] = useState(false);

  const budget = useMemo(() => calculateBudget(tierPlan.shoppingList), [tierPlan.shoppingList]);
  const totalPieces = useMemo(() => getTotalCutPieces(tierPlan.cutList), [tierPlan.cutList]);
  const needsCutService = getWorkshopRank(workshop) < 2;

  const totalSteps = tierPlan.checklist.length;
  const foundStepIndex = tierPlan.checklist.findIndex((s) => s.id === activeStepId);
  const stepIndex = foundStepIndex >= 0 ? foundStepIndex : 0;
  const activeStep = tierPlan.checklist[stepIndex];
  const canPrev = stepIndex > 0;
  const canNext = stepIndex < totalSteps - 1;

  const highlightedParts = useMemo(() => {
    const ids = new Set(activeStep?.highlightPartIds ?? []);
    if (ids.size === 0) return [];
    return tierPlan.cutList
      .map((part, idx) => ({ part, code: getPartCode(idx) }))
      .filter(({ part }) => ids.has(part.id));
  }, [activeStep?.highlightPartIds, tierPlan.cutList]);

  async function handleExportBoqExcel() {
    setExportingExcel(true);
    try {
      await exportBoqExcel(item, tierPlan, unit, loadCapacity, joineryMode);
    } finally {
      setExportingExcel(false);
    }
  }

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="ข้อมูลลงมือทำ">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cutlist"}
            onClick={() => setActiveTab("cutlist")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${
              activeTab === "cutlist"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <Scissors className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            รายการตัดไม้ ({totalPieces})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shopping"}
            onClick={() => setActiveTab("shopping")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${
              activeTab === "shopping"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            รายการวัสดุและราคา ({tierPlan.shoppingList.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "checklist"}
            onClick={() => setActiveTab("checklist")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition sm:gap-1.5 sm:px-3.5 sm:py-2 sm:text-sm ${
              activeTab === "checklist"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            ขั้นตอนประกอบ ({totalSteps})
          </button>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          {/* Unit Toggle */}
          <div className="inline-flex rounded-lg border border-wood-border bg-wood-bg p-0.5 text-xs font-semibold">
            {(["mm", "cm"] as DisplayUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnitChange(u)}
                aria-pressed={unit === u}
                className={`rounded-md px-2.5 py-1 transition ${
                  unit === u
                    ? "bg-wood-surface text-wood-accent-dark shadow-xs"
                    : "text-wood-muted hover:text-wood-text"
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={exportingExcel}
            onClick={() => void handleExportBoqExcel()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            {exportingExcel ? "กำลังสร้าง Excel..." : "ส่งออก BOQ (.xlsx)"}
          </button>

          {onOpenFlatPackOrder && (
            <button
              type="button"
              onClick={onOpenFlatPackOrder}
              className="inline-flex items-center gap-1.5 rounded-lg bg-wood-accent px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-wood-accent-dark"
            >
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              สั่งตัดครบชุดพร้อมประกอบ
            </button>
          )}
        </div>
      </div>

      {/* Cut List Tab */}
      {activeTab === "cutlist" && (
        <div className="space-y-3">
          {needsCutService && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              เนื่องจากยังไม่มีเลื่อยวงเดือน/โต๊ะเลื่อย — แนะนำนำรายการขนาดในตารางนี้หรือกดส่งออกไฟล์ BOQ ให้ร้านไม้ตัดซอยตามขนาดให้ครบก่อนนำกลับมาประกอบ
            </p>
          )}
          <div className="print-overflow-visible overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm print:min-w-0">
              <thead>
                <tr className="border-b border-wood-border text-xs text-wood-muted">
                  <th className="py-2 pr-2 font-semibold">รหัส</th>
                  <th className="py-2 pr-3 font-semibold">ชิ้นส่วน</th>
                  <th className="px-3 py-2 font-semibold">วัสดุ</th>
                  <th className="px-3 py-2 font-semibold">ขนาด (ก × ย × หนา)</th>
                  <th className="px-3 py-2 text-center font-semibold">จำนวน</th>
                  <th className="px-3 py-2 text-center font-semibold">ปิดขอบ PVC</th>
                  <th className="py-2 pl-3 font-semibold">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {tierPlan.cutList.map((part, idx) => {
                  const active = selectedPartId === part.id;
                  const code = getPartCode(idx);
                  const edgeSpec =
                    edgeSummary?.byPartId[part.id] ??
                    inferEdgeBanding(part, item.slug);
                  return (
                    <tr
                      key={part.id}
                      onClick={() => onSelectPart?.(part.id)}
                      className={`cursor-pointer transition ${
                        active ? "bg-wood-soft/80" : "hover:bg-wood-bg/70"
                      }`}
                    >
                      <td className="py-2.5 pr-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-wood-soft text-[11px] font-bold text-wood-accent-dark">
                          {code}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-wood-text">
                        {part.partName}
                      </td>
                      <td className="px-3 py-2.5 text-wood-muted">{part.material}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-wood-text">
                        {formatPartDimensions(part.widthMm, part.lengthMm, part.thicknessMm, unit)}
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-wood-accent-dark">
                        {part.qty}
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs text-wood-muted">
                        {edgeSpec.labelTh}
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-wood-muted">
                        {part.notes ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="no-print text-[11px] text-wood-muted">
            * คลิกแถวใดก็ได้เพื่อไฮไลต์ชิ้นนั้นบนแผนผังตัดไม้ 122×244 cm ด้านบน
            {edgeSummary && edgeSummary.totalMeters > 0
              ? ` · รวมความยาวปิดขอบ PVC โดยประมาณ ${edgeSummary.totalMeters.toFixed(1)} เมตร`
              : ""}
          </p>
        </div>
      )}

      {/* Shopping List Tab */}
      {activeTab === "shopping" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-wood-border bg-wood-soft/60 px-4 py-3">
            <div>
              <p className="text-xs text-wood-muted">งบประมาณวัสดุโดยประมาณ</p>
              <p className="text-lg font-bold text-wood-accent-dark">
                {formatBudgetRange(budget.minThb, budget.maxThb)}
              </p>
            </div>
            <span className="rounded-full border border-wood-border bg-wood-surface px-3 py-1 text-[11px] text-wood-muted">
              {item.reviewMeta.status === "draft" ? "ราคาประมาณการ" : "ตรวจสอบราคาแล้ว"}
            </span>
          </div>

          {needsCutService && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>ข้อแนะนำก่อนซื้อไม้:</strong> อย่าเพิ่งซื้อไม้เต็มแผ่นกลับมาโดยไม่ได้สั่งตัด — แนะนำส่งรายการในแท็บ “รายการตัดไม้” หรือไฟล์ BOQ ให้ทางร้านไม้ตัดตามขนาดให้เรียบร้อยก่อน เพราะเครื่องมือปัจจุบันยังไม่มีเลื่อยวงเดือนหรือโต๊ะเลื่อย
            </p>
          )}

          <div className="print-overflow-visible overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm print:min-w-0">
              <thead>
                <tr className="border-b border-wood-border text-xs text-wood-muted">
                  <th className="py-2 pr-3 font-semibold">รายการ</th>
                  <th className="px-3 py-2 font-semibold">หมวด</th>
                  <th className="px-3 py-2 font-semibold">สเปก</th>
                  <th className="px-3 py-2 text-center font-semibold">จำนวน</th>
                  <th className="py-2 pl-3 text-right font-semibold">ราคาประมาณ (THB)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {tierPlan.shoppingList.map((s) => (
                  <tr key={s.id} className="hover:bg-wood-bg/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-wood-text">{s.name}</p>
                      {s.whereToBuy && (
                        <p className="text-[11px] text-wood-muted">แหล่งซื้อ: {s.whereToBuy}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-wood-muted">
                      {SHOPPING_CATEGORY_LABELS[s.category]}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-wood-muted">{s.spec}</td>
                    <td className="px-3 py-2.5 text-center text-wood-text">
                      {s.qty} {s.unit}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-medium text-wood-text">
                      {formatBudgetRange(s.priceMinThb * s.qty, s.priceMaxThb * s.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-wood-muted">{item.reviewMeta.priceDisclaimer}</p>
        </div>
      )}

      {/* Checklist Tab — Synchronized 3D + Fixed-Height Step Slide Panel */}
      {activeTab === "checklist" && activeStep && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr] lg:items-start">
          {/* Left Column: 3D Viewer + Fixed-Position Slide Controls */}
          <div className="no-print space-y-3 lg:sticky lg:top-20">
            <Suspense
              fallback={
                <div className="flex h-[340px] items-center justify-center rounded-xl border border-wood-border bg-wood-bg text-xs text-wood-muted sm:h-[420px]">
                  กำลังโหลดมุมมอง 3D...
                </div>
              }
            >
              <AssemblyViewer3D
                item={item}
                tierPlan={tierPlan}
                checklist={tierPlan.checklist}
                activeStep={activeStep}
                onSelectStep={(step) => onSelectStep?.(step)}
                palette={palette}
                modelAsset={modelAsset}
                screwsPerEdge={screwsPerEdge ?? 2}
                materialCode={materialCode}
                loadDuty={loadDuty}
                joineryMode={joineryMode}
                hideStepControls
              />
            </Suspense>

            {/* Fixed-position slide navigation directly below 3D canvas */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-wood-border bg-wood-bg/60 px-3 py-2.5">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => onSelectStep?.(tierPlan.checklist[stepIndex - 1])}
                className="inline-flex items-center gap-1 rounded-xl border border-wood-border bg-wood-surface px-3 py-1.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                ก่อนหน้า
              </button>

              <div
                className="flex flex-wrap items-center justify-center gap-1.5"
                role="group"
                aria-label="เลือกขั้นตอน"
              >
                {tierPlan.checklist.map((step, idx) => {
                  const isCurrent = idx === stepIndex;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      title={step.title}
                      aria-label={`ขั้นที่ ${idx + 1}: ${step.title}`}
                      aria-current={isCurrent ? "step" : undefined}
                      onClick={() => onSelectStep?.(step)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                        isCurrent
                          ? "bg-wood-accent text-white shadow-xs"
                          : "border border-wood-border bg-wood-surface text-wood-muted hover:border-wood-accent/60 hover:text-wood-text"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={!canNext}
                onClick={() => onSelectStep?.(tierPlan.checklist[stepIndex + 1])}
                className="inline-flex items-center gap-1 rounded-xl bg-wood-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-wood-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
              >
                ถัดไป
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Column: Fixed-Height Step Description Card */}
          <div className="min-h-[280px] rounded-2xl border border-wood-border bg-wood-bg/50 p-4 sm:p-5 lg:h-[488px] lg:overflow-y-auto">
            <div className="space-y-4">
              {/* Slide Progress Header */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-wood-accent px-2.5 py-0.5 text-xs font-bold text-white">
                  ขั้นที่ {stepIndex + 1} / {totalSteps}
                </span>
                <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-[11px] font-semibold text-wood-accent-dark">
                  {PHASE_LABELS[activeStep.phase]}
                </span>
                {activeStep.requiresCutTool && needsCutService && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                    แนะนำสั่งตัดร้านไม้
                  </span>
                )}
              </div>

              {/* Slide Content */}
              <div>
                <h3 className="text-base font-bold text-wood-text sm:text-lg">
                  {activeStep.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-wood-muted">
                  {activeStep.detail}
                </p>
              </div>

              {/* Glue & Fastener Specs */}
              {(activeStep.assembly3d?.glueInstruction ||
                activeStep.assembly3d?.fastenerSpec) && (
                <div className="flex flex-wrap gap-2">
                  {activeStep.assembly3d?.glueInstruction && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-xs font-medium text-cyan-900">
                      <Droplets className="h-3.5 w-3.5 shrink-0 text-cyan-600" aria-hidden="true" />
                      {activeStep.assembly3d.glueInstruction}
                    </span>
                  )}
                  {activeStep.assembly3d?.fastenerSpec && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900">
                      <Wrench className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                      {activeStep.assembly3d.fastenerSpec}
                    </span>
                  )}
                </div>
              )}

              {/* Edge-Based Drilling / Groove Distance Guides (2-Edge Reference) */}
              {activeStep.assembly3d?.drillingGuides &&
                activeStep.assembly3d.drillingGuides.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/75 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-sky-950">
                      <Ruler className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                      ระยะวัดเจาะ/เซาะร่อง (อ้างอิง 2 ขอบจากแผ่นนั้นๆ)
                    </p>
                    <div className="space-y-2.5">
                      {activeStep.assembly3d.drillingGuides.map((g, i) => {
                        const badge = g.operationKind ? OP_BADGE_LABELS[g.operationKind] : null;
                        return (
                          <div
                            key={`${g.boardName}-${i}`}
                            className="rounded-lg border border-sky-200/80 bg-white/90 px-2.5 py-2 text-[11px] leading-snug text-sky-950"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-bold text-sky-900">{g.boardName}</p>
                              {badge && (
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                              )}
                              {g.faceSide && (
                                <span className="rounded-full bg-wood-soft px-2 py-0.5 text-[10px] font-medium text-wood-accent-dark">
                                  {g.faceSide}
                                </span>
                              )}
                            </div>
                            <ul className="mt-1.5 space-y-0.5 text-sky-900/95">
                              <li>
                                • <strong>อ้างอิงที่ 1{g.refEdge1Name ? ` (${g.refEdge1Name})` : ""}:</strong>{" "}
                                {g.fromEdgeX}
                              </li>
                              <li>
                                • <strong>อ้างอิงที่ 2{g.refEdge2Name ? ` (${g.refEdge2Name})` : ""}:</strong>{" "}
                                {g.fromEdgeY}
                              </li>
                              {g.depthSpec && (
                                <li className="text-sky-900">
                                  • <strong>ความลึก/ขนาดร่อง:</strong> {g.depthSpec}
                                </li>
                              )}
                              {(g.holeCount || g.drillSpec) && (
                                <li className="text-sky-800">
                                  • {[g.holeCount, g.drillSpec].filter(Boolean).join(" · ")}
                                </li>
                              )}
                            </ul>
                            <BoardDrillingMapSvg guide={g} unit={unit} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              {/* Highlighted Parts */}
              {highlightedParts.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-wood-text">
                    ชิ้นส่วนในขั้นตอนนี้
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {highlightedParts.map(({ part, code }) => (
                      <span
                        key={part.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-wood-border bg-wood-surface px-2 py-1 text-xs text-wood-text"
                      >
                        <span className="inline-flex h-4.5 min-w-4.5 items-center justify-center rounded bg-wood-soft px-1 text-[10px] font-bold text-wood-accent-dark">
                          {code}
                        </span>
                        <span>{part.partName}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Tip */}
              {activeStep.tip && (
                <p className="rounded-xl border border-wood-accent/25 bg-wood-surface px-3.5 py-2.5 text-xs leading-relaxed text-wood-accent-dark">
                  <strong>คำแนะนำ:</strong> {activeStep.tip}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

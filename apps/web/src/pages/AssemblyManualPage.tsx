import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Lightbulb,
  Printer,
  Sparkles,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { Manual2DStepSvg } from "../components/Manual2DStepSvg";
import { BoardSilhouetteIcon, HardwareIcon } from "../components/ManualIcons";
import { applyCustomization } from "../lib/customizer";
import { buildFlatPackManualDeck, type ManualStep } from "../lib/flatPackManual";
import {
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

const AssemblyViewer3D = lazy(() => import("../components/AssemblyViewer3D"));
const NightstandManual3D = lazy(() => import("../components/NightstandManual3D"));

interface AssemblyManualPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
}

type ManualViewMode = "3d" | "2d";

function resolveStepScope(step: ManualStep): string {
  if (step.scopeShortTh) return step.scopeShortTh;
  if (step.kind === "overview") return "เช็กของ";
  if (step.kind === "complete") return "เสร็จสิ้น";
  return `ขั้นที่ ${step.stepNumber ?? 1}`;
}

export function AssemblyManualPage({
  item,
  materials,
  initialQuery,
}: AssemblyManualPageProps) {
  const customization = useMemo(
    () => resolveStorefrontCustomization(item, materials, initialQuery),
    [item, materials, initialQuery]
  );

  const customized = useMemo(
    () =>
      applyCustomization(
        item,
        item.tiers.beginner,
        customization,
        materials,
        []
      ),
    [item, customization, materials]
  );

  const displayItem = customized.item;
  const tierPlan = customized.tierPlan;

  const deck = useMemo(
    () =>
      buildFlatPackManualDeck(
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

  const partByCode = useMemo(
    () => new Map(deck.parts.map((p) => [p.code, p])),
    [deck.parts]
  );

  const totalPages = deck.steps.length;
  const totalAssemblySteps = useMemo(
    () => deck.steps.filter((s) => s.kind === "assembly").length,
    [deck.steps]
  );

  const [viewMode, setViewMode] = useState<ManualViewMode>("3d");
  const [pageIndex, setPageIndex] = useState(() => (totalPages > 1 ? 1 : 0));
  const [lastStepIndex, setLastStepIndex] = useState(() => (totalPages > 1 ? 1 : 0));
  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const startIdx = deck.steps.length > 1 ? 1 : 0;
    setPageIndex(startIdx);
    setLastStepIndex(startIdx);
    setCheckedKeys({});
    setViewMode("3d");
  }, [item.id, deck.steps.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (viewMode !== "3d") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") {
        setPageIndex((i) => Math.min(totalPages - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        setPageIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [totalPages, viewMode]);

  const safeIdx = Math.min(pageIndex, Math.max(0, totalPages - 1));
  const activeStep = deck.steps[safeIdx];
  const canPrev = safeIdx > 0;
  const canNext = safeIdx < totalPages - 1;
  const progressPct =
    activeStep?.kind === "overview"
      ? 0
      : activeStep?.kind === "complete"
        ? 100
        : totalAssemblySteps > 0
          ? Math.round(((activeStep?.stepNumber ?? 1) / totalAssemblySteps) * 100)
          : 100;

  const toggleCheck = (key: string) => {
    setCheckedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalInventoryItems = deck.parts.length + deck.hardware.length;
  const checkedInventoryCount = [
    ...deck.parts.map((p) => `part:${p.code}`),
    ...deck.hardware.map((h) => `hw:${h.kind}`),
  ].filter((k) => checkedKeys[k]).length;

  const goToPage = (idx: number) => {
    const clamped = Math.max(0, Math.min(totalPages - 1, idx));
    setPageIndex(clamped);
    if (clamped > 0) setLastStepIndex(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleChecklist = () => {
    setViewMode("3d");
    if (safeIdx === 0) {
      goToPage(Math.max(1, lastStepIndex));
    } else {
      goToPage(0);
    }
  };

  const activeScope = activeStep ? resolveStepScope(activeStep) : "";
  const activeCodeSet = new Set(activeStep?.activePartCodes ?? []);
  const useManualStageDirect = Boolean(
    deck.isHeroOptimized || deck.hasSubAssemblyDeck || activeStep?.kind === "overview"
  );

  return (
    <div className="mx-auto max-w-4xl space-y-3.5 pb-24 sm:space-y-4 sm:pb-10">
      {/* 1. Ultra-Simple Title Row (NO subtitle!) + Right Action Pill */}
      <div className="no-print flex items-center justify-between gap-3">
        <h1 className="truncate text-lg font-bold text-wood-text sm:text-2xl">
          {displayItem.nameTh}
        </h1>

        {viewMode === "3d" ? (
          <button
            type="button"
            onClick={handleToggleChecklist}
            aria-pressed={safeIdx === 0}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              safeIdx === 0
                ? "border-wood-ink bg-wood-ink text-white"
                : "border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
            }`}
          >
            {safeIdx === 0 ? "กลับขั้น" : "เช็กของ"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-wood-ink px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-wood-ink-hover"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            พิมพ์ PDF
          </button>
        )}
      </div>

      {/* 2. Ultra-Simple Segmented Tabs: 3D / 2D */}
      <div
        role="tablist"
        aria-label="รูปแบบคู่มือ"
        className="no-print grid grid-cols-2 gap-1 rounded-xl border border-wood-border bg-wood-soft p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "3d"}
          onClick={() => setViewMode("3d")}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
            viewMode === "3d"
              ? "bg-wood-ink text-white shadow-2xs"
              : "text-wood-muted hover:text-wood-text"
          }`}
        >
          3D
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "2d"}
          onClick={() => setViewMode("2d")}
          className={`rounded-lg px-3 py-2 text-xs font-bold transition ${
            viewMode === "2d"
              ? "bg-wood-ink text-white shadow-2xs"
              : "text-wood-muted hover:text-wood-text"
          }`}
        >
          2D
        </button>
      </div>

      {/* ==================== 3D INTERACTIVE TAB ==================== */}
      {viewMode === "3d" && activeStep && (
        <>
          {/* 3. Compact Step Progress Row */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-wood-text">
                {activeStep.kind === "overview"
                  ? "เช็กของ"
                  : activeStep.kind === "complete"
                    ? "เสร็จสิ้น"
                    : `ขั้นที่ ${activeStep.stepNumber} / ${totalAssemblySteps}`}
              </span>
              <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-950">
                {activeScope}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-wood-sand">
              <div
                className="h-full rounded-full bg-wood-ink transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <section className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1.15fr_1fr] lg:items-start lg:gap-4">
            {/* 4. 3D Stage Card (1:1 Nightstand Sub-Assembly Engine or Parametric Viewer) */}
            <div className="lg:sticky lg:top-20">
              <Suspense
                fallback={
                  <div className="flex h-[320px] items-center justify-center rounded-2xl border border-wood-border bg-wood-surface text-xs text-wood-muted sm:h-[440px]">
                    กำลังโหลด 3D...
                  </div>
                }
              >
                {item.slug === "bedside-nightstand" ? (
                  <NightstandManual3D
                    stepIndex={safeIdx}
                    scopeLabel={activeScope}
                  />
                ) : (
                  <AssemblyViewer3D
                    item={displayItem}
                    tierPlan={tierPlan}
                    checklist={tierPlan.checklist}
                    activeStep={
                      !useManualStageDirect && safeIdx > 0
                        ? tierPlan.checklist[safeIdx - 1]
                        : undefined
                    }
                    palette={customized.palette}
                    screwsPerEdge={customized.screwsPerEdge}
                    materialCode={customized.selectedMaterial?.code ?? null}
                    loadDuty={customized.loadDuty}
                    joineryMode={deck.hasSubAssemblyDeck ? "craft" : "standard"}
                    mode="manual"
                    manualStage={useManualStageDirect ? activeStep.visualStage : undefined}
                    manualCameraPreset={activeStep.cameraPreset}
                    activePartCodes={activeStep.activePartCodes}
                    manualScopeLabel={activeScope}
                    hideStepControls
                  />
                )}
              </Suspense>
            </div>

            {/* 5. Detailed Assembly Step Content */}
            <div className="space-y-3.5">
              {/* PAGE 0: UNBOX & INVENTORY CHECK */}
              {activeStep.kind === "overview" && (
                <div className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-wood-text">
                      {activeStep.titleTh}
                    </h2>
                    <span className="tabular-nums shrink-0 rounded-full bg-wood-soft px-2.5 py-0.5 text-[11px] font-bold text-wood-accent-dark">
                      {checkedInventoryCount}/{totalInventoryItems}
                    </span>
                  </div>

                  {totalInventoryItems > 0 &&
                    checkedInventoryCount === totalInventoryItems && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                          เช็กครบแล้ว
                        </span>
                        <button
                          type="button"
                          onClick={() => goToPage(1)}
                          className="rounded-lg bg-wood-ink px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          เริ่มขั้น 1 →
                        </button>
                      </div>
                    )}

                  <div className="space-y-1.5">
                    {deck.parts.map((part) => {
                      const key = `part:${part.code}`;
                      const checked = Boolean(checkedKeys[key]);
                      return (
                        <button
                          key={part.partId}
                          type="button"
                          onClick={() => toggleCheck(key)}
                          aria-pressed={checked}
                          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                            checked
                              ? "border-emerald-300 bg-emerald-50/70"
                              : "border-wood-border bg-wood-bg/45 hover:border-wood-accent/50"
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white transition ${
                              checked ? "bg-emerald-600" : "bg-wood-ink"
                            }`}
                          >
                            {checked ? (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              part.code
                            )}
                          </span>
                          <BoardSilhouetteIcon
                            widthMm={part.widthMm}
                            lengthMm={part.lengthMm}
                            thicknessMm={part.thicknessMm}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span
                                className={`truncate text-xs font-bold ${
                                  checked
                                    ? "text-emerald-950 line-through"
                                    : "text-wood-text"
                                }`}
                              >
                                {part.labelTh}
                              </span>
                              <span className="shrink-0 rounded-md bg-wood-surface px-1.5 py-0.5 text-[11px] font-bold text-wood-text">
                                ×{part.qty}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-wood-muted">
                              {part.visualHintTh}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {deck.hardware.length > 0 && (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {deck.hardware.map((hw) => {
                        const key = `hw:${hw.kind}`;
                        const checked = Boolean(checkedKeys[key]);
                        return (
                          <button
                            key={hw.kind}
                            type="button"
                            onClick={() => toggleCheck(key)}
                            aria-pressed={checked}
                            className={`flex items-center gap-2 rounded-xl border p-2 text-left transition ${
                              checked
                                ? "border-emerald-300 bg-emerald-50/70"
                                : "border-wood-border bg-wood-bg/45 hover:border-wood-accent/50"
                            }`}
                          >
                            <HardwareIcon kind={hw.kind} className="h-7 w-7 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-1">
                                <span
                                  className={`truncate text-xs font-bold ${
                                    checked
                                      ? "text-emerald-950 line-through"
                                      : "text-wood-text"
                                  }`}
                                >
                                  {hw.labelTh}
                                </span>
                                <span className="shrink-0 text-xs font-extrabold text-wood-accent-dark">
                                  ×{hw.qty}
                                </span>
                              </div>
                              {hw.specShort && (
                                <p className="truncate text-[10px] text-wood-muted">
                                  {hw.specShort}
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeStep.tipTh && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-[11px] font-medium leading-relaxed text-amber-950">
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                      <p>เคล็ดลับช่าง: {activeStep.tipTh}</p>
                    </div>
                  )}
                </div>
              )}

              {/* ASSEMBLY STEP PAGES (1..N) — Mirrors user-manual.html & Figma 05 */}
              {activeStep.kind === "assembly" && (
                <div className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4">
                  <h2 className="text-sm font-bold leading-snug text-wood-text sm:text-base">
                    {activeStep.stepNumber}. {activeStep.titleTh}
                  </h2>

                  <div className="space-y-1.5 text-xs leading-relaxed text-wood-muted sm:text-[13px]">
                    {activeStep.actionsTh.map((action, idx) => (
                      <p key={idx}>
                        {activeStep.actionsTh.length > 1 ? `${idx + 1}) ` : ""}
                        {action}
                      </p>
                    ))}
                  </div>

                  {/* Part & Hardware Chips (no hardcoded cm sizes) */}
                  {(activeStep.partRefs.length > 0 ||
                    activeStep.hardwareRefs.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {activeStep.partRefs.map((ref) => {
                        const part = partByCode.get(ref.code);
                        const isHighlighted = activeCodeSet.has(ref.code);
                        return (
                          <span
                            key={ref.code}
                            className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium ${
                              isHighlighted
                                ? "border border-amber-300 bg-amber-50 font-semibold text-amber-950"
                                : "bg-wood-soft text-wood-text"
                            }`}
                          >
                            {ref.code} · {part?.labelTh ?? "แผ่นไม้"} ×{ref.qty}
                          </span>
                        );
                      })}
                      {activeStep.hardwareRefs.map((hw, idx) => (
                        <span
                          key={`${hw.kind}-${idx}`}
                          className="inline-flex items-center rounded-full bg-wood-soft px-2.5 py-1 text-[11px] font-medium text-wood-text"
                        >
                          {hw.labelTh} ×{hw.qty}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Craft Tip / Caution Box */}
                  {(activeStep.cautionTh || activeStep.tipTh) && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-[11px] font-medium leading-relaxed text-amber-950">
                      {activeStep.cautionTh ? (
                        <AlertTriangle
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                      ) : (
                        <Lightbulb
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                      )}
                      <p>
                        {activeStep.cautionTh
                          ? `ข้อควรระวัง: ${activeStep.cautionTh}`
                          : `เคล็ดลับช่าง: ${activeStep.tipTh}`}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* FINAL PAGE: COMPLETE */}
              {activeStep.kind === "complete" && (
                <div className="space-y-3.5 rounded-2xl border border-wood-border bg-wood-surface p-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/85 p-3.5">
                    <div className="flex items-center gap-1.5 text-emerald-800">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span className="text-[11px] font-bold">เสร็จสมบูรณ์</span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-emerald-950">
                      {activeStep.titleTh}
                    </h2>
                  </div>

                  <div className="space-y-1.5">
                    {activeStep.actionsTh.map((action, idx) => {
                      const key = `done:${idx}`;
                      const checked = Boolean(checkedKeys[key]);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleCheck(key)}
                          aria-pressed={checked}
                          className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                            checked
                              ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                              : "border-wood-border bg-wood-bg/50 text-wood-text"
                          }`}
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              checked ? "text-emerald-600" : "text-wood-muted/60"
                            }`}
                            aria-hidden="true"
                          />
                          <span className={checked ? "line-through" : undefined}>
                            {action}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activeStep.tipTh && (
                    <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-950">
                      เคล็ดลับช่าง: {activeStep.tipTh}
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Sticky Bottom Nav */}
          <nav
            aria-label="เปลี่ยนขั้นประกอบ"
            className="no-print fixed right-0 bottom-0 left-0 z-20 border-t border-wood-border bg-wood-surface/95 px-4 py-3 shadow-lg backdrop-blur sm:sticky sm:bottom-3 sm:rounded-2xl sm:border"
          >
            <div className="mx-auto grid max-w-4xl grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canPrev}
                onClick={() => goToPage(safeIdx - 1)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-wood-border bg-wood-surface px-4 py-2 text-xs font-bold text-wood-text transition hover:bg-wood-soft disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
              >
                ← ก่อนหน้า
              </button>
              <button
                type="button"
                disabled={!canNext}
                onClick={() => goToPage(safeIdx + 1)}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-wood-ink px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
              >
                {activeStep.kind === "overview"
                  ? "เริ่มขั้น 1 →"
                  : safeIdx === totalPages - 1
                    ? "เสร็จสิ้น"
                    : "ขั้นถัดไป →"}
              </button>
            </div>
          </nav>
        </>
      )}

      {/* ==================== 2D TAB (Direct Printable Cards — NO extra 2D wrapper frame!) ==================== */}
      {viewMode === "2d" && (
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 print:grid-cols-2 print:gap-3">
          {deck.steps.map((step) => {
            const scope = resolveStepScope(step);
            const pillLabel =
              step.kind === "overview"
                ? "ขั้นที่ 0"
                : step.kind === "complete"
                  ? "เสร็จสิ้น"
                  : `ขั้นที่ ${step.stepNumber}`;
            return (
              <article
                key={step.id}
                className="space-y-2.5 rounded-2xl border border-wood-border bg-wood-surface p-3.5 break-inside-avoid print:rounded-xl print:p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-wood-ink px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                    {pillLabel}
                  </span>
                  <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                    {scope}
                  </span>
                </div>

                <h2 className="text-[13px] font-bold leading-snug text-wood-text">
                  {step.titleTh}
                </h2>

                <Manual2DStepSvg step={step} />

                <div className="space-y-1 text-[11.5px] leading-relaxed text-wood-muted">
                  {step.actionsTh.map((act, idx) => (
                    <p key={idx}>
                      {step.actionsTh.length > 1 ? `${idx + 1}) ` : ""}
                      {act}
                    </p>
                  ))}
                </div>

                {(step.partRefs.length > 0 || step.hardwareRefs.length > 0) && (
                  <div className="flex flex-wrap gap-1">
                    {step.partRefs.map((ref) => {
                      const part = partByCode.get(ref.code);
                      return (
                        <span
                          key={ref.code}
                          className="rounded-md bg-wood-soft px-2 py-0.5 text-[10px] font-medium text-wood-text"
                        >
                          {ref.code} {part?.labelTh ?? ""} ×{ref.qty}
                        </span>
                      );
                    })}
                    {step.hardwareRefs.map((hw, idx) => (
                      <span
                        key={`${hw.kind}-${idx}`}
                        className="rounded-md bg-wood-bg px-2 py-0.5 text-[10px] font-medium text-wood-muted"
                      >
                        {hw.labelTh} ×{hw.qty}
                      </span>
                    ))}
                  </div>
                )}

                {(step.cautionTh || step.tipTh) && (
                  <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-medium leading-relaxed text-amber-950">
                    {step.cautionTh
                      ? `ข้อควรระวัง: ${step.cautionTh}`
                      : `เคล็ดลับช่าง: ${step.tipTh}`}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lightbulb,
  PackageCheck,
  Sparkles,
  User,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { BoardSilhouetteIcon, HardwareIcon } from "../components/ManualIcons";
import { applyCustomization } from "../lib/customizer";
import { buildFlatPackManualDeck } from "../lib/flatPackManual";
import { formatOverallSize } from "../lib/format";
import {
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

const AssemblyViewer3D = lazy(() => import("../components/AssemblyViewer3D"));

interface AssemblyManualPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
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

  const [pageIndex, setPageIndex] = useState(0);
  const [checkedKeys, setCheckedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setPageIndex(0);
    setCheckedKeys({});
  }, [item.id]);

  // Desktop keyboard arrow navigation between booklet pages
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, [totalPages]);

  const safeIdx = Math.min(pageIndex, Math.max(0, totalPages - 1));
  const activeStep = deck.steps[safeIdx];
  const canPrev = safeIdx > 0;
  const canNext = safeIdx < totalPages - 1;
  const progressPct =
    totalPages > 1 ? Math.round((safeIdx / (totalPages - 1)) * 100) : 100;

  const sizeLabel = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );

  const toggleCheck = (key: string) => {
    setCheckedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalInventoryItems = deck.parts.length + deck.hardware.length;
  const checkedInventoryCount = [
    ...deck.parts.map((p) => `part:${p.code}`),
    ...deck.hardware.map((h) => `hw:${h.kind}`),
  ].filter((k) => checkedKeys[k]).length;

  const goToPage = (idx: number) => {
    setPageIndex(Math.max(0, Math.min(totalPages - 1, idx)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-4 pb-20 sm:space-y-5 sm:pb-8">
      {/* Compact Header & Progress Booklet Bar (collapses metadata on mobile during assembly steps) */}
      <header className="rounded-2xl border border-wood-border bg-wood-surface p-3.5 sm:p-5">
        <div
          className={`flex-wrap items-center justify-between gap-2 ${
            safeIdx > 0 ? "hidden sm:flex" : "flex"
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-wood-soft px-2.5 py-1 text-[11px] font-bold text-wood-accent-dark">
              <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
              คู่มือประกอบทีละขั้น
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-wood-bg px-2.5 py-1 text-[11px] font-medium text-wood-muted">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {deck.estimatedMinutesTh}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-wood-bg px-2.5 py-1 text-[11px] font-medium text-wood-muted">
              <User className="h-3 w-3" aria-hidden="true" />
              {deck.recommendedPeople} คนประกอบได้
            </span>
          </div>
          {customized.loadDuty === "heavy" && (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              รุ่นเสริมแรงรับน้ำหนักสูง
            </span>
          )}
        </div>

        <div
          className={`flex flex-col gap-2 sm:mt-2.5 sm:flex-row sm:items-end sm:justify-between ${
            safeIdx === 0 ? "mt-2.5" : ""
          }`}
        >
          <div className="flex items-baseline justify-between gap-2 sm:block">
            <h1 className="text-lg font-bold text-wood-text sm:text-2xl">
              {displayItem.nameTh}
            </h1>
            <p
              className={`text-xs text-wood-muted sm:text-sm ${
                safeIdx > 0 ? "hidden sm:block" : "block"
              }`}
            >
              {displayItem.nameEn}
            </p>
            {safeIdx > 0 && (
              <span className="tabular-nums shrink-0 text-[11px] font-semibold text-wood-muted sm:hidden">
                {sizeLabel}
              </span>
            )}
          </div>
          <div
            className={`flex-wrap gap-1.5 text-xs ${
              safeIdx > 0 ? "hidden sm:flex" : "flex"
            }`}
          >
            <span className="tabular-nums rounded-lg bg-wood-bg px-2.5 py-1 font-mono font-semibold text-wood-text">
              {sizeLabel}
            </span>
            <span className="rounded-lg bg-wood-bg px-2.5 py-1 font-medium text-wood-text">
              {deck.materialSummaryTh}
            </span>
          </div>
        </div>

        {/* Clickable Segmented Booklet Progress */}
        <div className="mt-3 space-y-2 sm:mt-4">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-wood-bg">
            <div
              className="h-full rounded-full bg-wood-accent transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-1"
            role="tablist"
            aria-label="ขั้นตอนการประกอบ"
          >
            {deck.steps.map((step, idx) => {
              const isCurrent = idx === safeIdx;
              const isDone = idx < safeIdx;
              const shortLabel =
                step.kind === "overview"
                  ? "เช็กของ"
                  : step.kind === "complete"
                    ? "เสร็จ"
                    : `ขั้น ${step.stepNumber}`;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  onClick={() => goToPage(idx)}
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    isCurrent
                      ? "bg-wood-accent text-white shadow-xs"
                      : isDone
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                        : "border border-wood-border bg-wood-bg text-wood-muted hover:border-wood-accent/50 hover:text-wood-text"
                  }`}
                >
                  {isDone && (
                    <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>{shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Visual Stage + Step Booklet Card */}
      {activeStep && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-[1.18fr_1fr] lg:items-start">
          {/* Left / Top: 3D Interactive Viewport + Instant Flat-Pack Callout Strip */}
          <div className="space-y-3 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-wood-border bg-wood-surface p-3.5 sm:p-4">
              <Suspense
                fallback={
                  <div className="flex h-[300px] items-center justify-center rounded-xl border border-wood-border bg-wood-bg text-xs text-wood-muted sm:h-[400px]">
                    กำลังโหลดภาพประกอบ 3D...
                  </div>
                }
              >
                <AssemblyViewer3D
                  item={displayItem}
                  tierPlan={tierPlan}
                  checklist={tierPlan.checklist}
                  activeStep={
                    !deck.isHeroOptimized && safeIdx > 0
                      ? tierPlan.checklist[safeIdx - 1]
                      : undefined
                  }
                  palette={customized.palette}
                  screwsPerEdge={customized.screwsPerEdge}
                  materialCode={customized.selectedMaterial?.code ?? null}
                  loadDuty={customized.loadDuty}
                  joineryMode="standard"
                  mode="manual"
                  manualStage={
                    deck.isHeroOptimized || activeStep.kind === "overview"
                      ? activeStep.visualStage
                      : undefined
                  }
                  manualCameraPreset={activeStep.cameraPreset}
                  activePartCodes={activeStep.activePartCodes}
                  hideStepControls
                />
              </Suspense>

              {/* Flat-Pack Paper-Manual "Use in This Step" Callout Box */}
              {activeStep.kind === "assembly" &&
                (activeStep.partRefs.length > 0 ||
                  activeStep.hardwareRefs.length > 0) && (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border-2 border-wood-border bg-[#fbf7f1] p-3 sm:grid-cols-2">
                    {/* Parts needed in this step */}
                    {activeStep.partRefs.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold tracking-wide text-wood-muted uppercase">
                          หยิบแผ่นไม้ในขั้นนี้
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {activeStep.partRefs.map((ref) => {
                            const part = partByCode.get(ref.code);
                            return (
                              <div
                                key={ref.code}
                                className="inline-flex items-center gap-2 rounded-xl border border-amber-300/80 bg-white px-2.5 py-1.5 shadow-2xs"
                              >
                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#c25e00] text-xs font-extrabold text-white">
                                  {ref.code}
                                </span>
                                <div className="leading-tight">
                                  <span className="block text-xs font-bold text-wood-text">
                                    ×{ref.qty}
                                  </span>
                                  {part && (
                                    <span className="block max-w-[125px] truncate text-[10px] text-wood-muted">
                                      {part.labelTh}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Hardware & tools needed in this step */}
                    {activeStep.hardwareRefs.length > 0 && (
                      <div className="space-y-1.5 sm:border-l sm:border-wood-border/80 sm:pl-3">
                        <p className="text-[11px] font-bold tracking-wide text-wood-muted uppercase">
                          อุปกรณ์และสกรูขั้นนี้
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {activeStep.hardwareRefs.map((hw, idx) => (
                            <div
                              key={`${hw.kind}-${idx}`}
                              className="inline-flex items-center gap-2 rounded-xl border border-wood-border bg-white px-2.5 py-1.5 shadow-2xs"
                            >
                              <HardwareIcon
                                kind={hw.kind}
                                className="h-6 w-6 shrink-0"
                              />
                              <div className="leading-tight">
                                <span className="block text-xs font-extrabold text-wood-text">
                                  ×{hw.qty}
                                  <span className="ml-1 font-semibold text-wood-muted">
                                    {hw.labelTh}
                                  </span>
                                </span>
                                {hw.specShort && (
                                  <span className="block text-[10px] text-wood-muted">
                                    {hw.specShort}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
            </div>
          </div>

          {/* Right / Bottom: Step Booklet Content */}
          <div className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
            {/* PAGE 0: UNBOX & INVENTORY CHECK */}
            {activeStep.kind === "overview" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="inline-flex rounded-full bg-wood-text px-2.5 py-0.5 text-[11px] font-bold text-white">
                      เตรียมของก่อนเริ่ม
                    </span>
                    <h2 className="mt-2 text-lg font-bold text-wood-text sm:text-xl">
                      {activeStep.titleTh}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-wood-muted sm:text-sm">
                      {activeStep.subtitleTh}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => goToPage(1)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-wood-accent/40 bg-wood-soft/60 px-3 py-1.5 text-xs font-bold text-wood-accent-dark transition hover:bg-wood-soft"
                  >
                    ข้ามไปขั้นที่ 1
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {totalInventoryItems > 0 &&
                  checkedInventoryCount === totalInventoryItems && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                        เช็กครบทุกชิ้นแล้ว ({checkedInventoryCount}/{totalInventoryItems}) พร้อมเริ่มประกอบ!
                      </span>
                      <button
                        type="button"
                        onClick={() => goToPage(1)}
                        className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
                      >
                        เริ่มเลย →
                      </button>
                    </div>
                  )}

                {/* Quick Prep 3-Icon Banner */}
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-wood-border bg-wood-bg/70 p-2.5 text-center">
                  {deck.tools.map((tool) => (
                    <div
                      key={tool.kind}
                      className="flex flex-col items-center gap-1 rounded-lg bg-wood-surface/90 px-2 py-2"
                    >
                      <HardwareIcon kind={tool.kind} className="h-7 w-7" />
                      <span className="text-[11px] font-bold leading-tight text-wood-text">
                        {tool.labelTh}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          tool.includedInBox
                            ? "bg-emerald-100 text-emerald-900"
                            : "bg-wood-soft text-wood-accent-dark"
                        }`}
                      >
                        {tool.includedInBox ? "แถมในกล่อง" : "เตรียมเอง"}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Interactive Parts Inventory */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold tracking-wide text-wood-text uppercase">
                      แผ่นไม้ทั้งหมด ({deck.parts.reduce((s, p) => s + p.qty, 0)} แผ่น)
                    </h3>
                    <span className="text-[11px] font-semibold text-wood-muted">
                      ติ๊กเช็กแล้ว {checkedInventoryCount}/{totalInventoryItems}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {deck.parts.map((part) => {
                      const key = `part:${part.code}`;
                      const checked = Boolean(checkedKeys[key]);
                      return (
                        <button
                          key={part.partId}
                          type="button"
                          onClick={() => toggleCheck(key)}
                          aria-pressed={checked}
                          className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                            checked
                              ? "border-emerald-300 bg-emerald-50/70"
                              : "border-wood-border bg-wood-bg/40 hover:border-wood-accent/50"
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white transition ${
                              checked ? "bg-emerald-600" : "bg-[#2b2118]"
                            }`}
                          >
                            {checked ? (
                              <Check className="h-4 w-4" aria-hidden="true" />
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
                                className={`truncate text-sm font-bold ${
                                  checked
                                    ? "text-emerald-950 line-through"
                                    : "text-wood-text"
                                }`}
                              >
                                {part.labelTh}
                              </span>
                              <span className="shrink-0 rounded-md bg-wood-surface px-2 py-0.5 text-xs font-extrabold text-wood-text">
                                ×{part.qty}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-wood-muted">
                              {part.widthCm} × {part.lengthCm} cm (หนา{" "}
                              {part.thicknessMm} mm) · {part.visualHintTh}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Interactive Hardware Inventory */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold tracking-wide text-wood-text uppercase">
                    ถุงสกรูและอุปกรณ์ในกล่อง
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {deck.hardware.map((hw) => {
                      const key = `hw:${hw.kind}`;
                      const checked = Boolean(checkedKeys[key]);
                      return (
                        <button
                          key={hw.kind}
                          type="button"
                          onClick={() => toggleCheck(key)}
                          aria-pressed={checked}
                          className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                            checked
                              ? "border-emerald-300 bg-emerald-50/70"
                              : "border-wood-border bg-wood-bg/40 hover:border-wood-accent/50"
                          }`}
                        >
                          <HardwareIcon
                            kind={hw.kind}
                            className="h-8 w-8 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-1">
                              <span
                                className={`text-xs font-bold ${
                                  checked
                                    ? "text-emerald-950 line-through"
                                    : "text-wood-text"
                                }`}
                              >
                                {hw.labelTh}
                              </span>
                              <span className="shrink-0 text-sm font-extrabold text-wood-accent-dark">
                                ×{hw.qty}
                              </span>
                            </div>
                            {hw.specShort && (
                              <p className="mt-0.5 text-[11px] text-wood-muted">
                                {hw.specShort}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {activeStep.tipTh && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-wood-accent/25 bg-wood-soft/45 p-3 text-xs leading-relaxed text-wood-accent-dark">
                    <Lightbulb
                      className="mt-0.5 h-4 w-4 shrink-0 text-wood-accent"
                      aria-hidden="true"
                    />
                    <p>{activeStep.tipTh}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => goToPage(1)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-wood-accent px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-wood-accent-dark"
                >
                  <span>เช็กครบแล้ว เริ่มประกอบขั้นที่ 1</span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* ASSEMBLY STEP PAGES (1..N) */}
            {activeStep.kind === "assembly" && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-wood-text text-xl font-black text-white shadow-xs">
                    {activeStep.stepNumber}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold tracking-wide text-wood-accent-dark uppercase">
                      ขั้นที่ {activeStep.stepNumber} จาก {totalAssemblySteps}
                    </p>
                    <h2 className="text-lg font-bold leading-snug text-wood-text sm:text-xl">
                      {activeStep.titleTh}
                    </h2>
                    <p className="mt-0.5 text-xs text-wood-muted sm:text-sm">
                      {activeStep.subtitleTh}
                    </p>
                  </div>
                </div>

                {/* Plain-Thai Beginner Actions */}
                <ol className="space-y-2.5">
                  {activeStep.actionsTh.map((action, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-xl border border-wood-border/80 bg-wood-bg/50 px-3.5 py-3 text-sm leading-relaxed text-wood-text"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-wood-soft text-[11px] font-extrabold text-wood-accent-dark">
                        {idx + 1}
                      </span>
                      <span>{action}</span>
                    </li>
                  ))}
                </ol>

                {/* Critical Safety Caution (e.g. Short Screw Warning) */}
                {activeStep.cautionTh && (
                  <div className="flex items-start gap-2.5 rounded-xl border-2 border-amber-400 bg-amber-50 p-3.5 text-xs leading-relaxed font-semibold text-amber-950">
                    <AlertTriangle
                      className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <p>{activeStep.cautionTh}</p>
                  </div>
                )}

                {/* Helpful Tip */}
                {activeStep.tipTh && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-wood-accent/25 bg-wood-soft/45 p-3 text-xs leading-relaxed text-wood-accent-dark">
                    <Lightbulb
                      className="mt-0.5 h-4 w-4 shrink-0 text-wood-accent"
                      aria-hidden="true"
                    />
                    <p>{activeStep.tipTh}</p>
                  </div>
                )}

                {/* Optional Collapsible Exact Board Dimensions */}
                {activeStep.partRefs.length > 0 && (
                  <details className="group rounded-xl border border-wood-border bg-wood-bg/35 px-3.5 py-2.5">
                    <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-wood-muted hover:text-wood-text">
                      <span>ดูขนาดแผ่นไม้ในขั้นนี้ (cm)</span>
                      <ChevronDown
                        className="h-4 w-4 transition group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="mt-2.5 space-y-1.5 border-t border-wood-border/70 pt-2.5">
                      {activeStep.partRefs.map((ref) => {
                        const part = partByCode.get(ref.code);
                        if (!part) return null;
                        return (
                          <div
                            key={part.code}
                            className="flex items-center justify-between gap-2 text-xs text-wood-text"
                          >
                            <span className="flex items-center gap-2">
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#c25e00] text-[10px] font-bold text-white">
                                {part.code}
                              </span>
                              <span>
                                {part.labelTh} (×{ref.qty})
                              </span>
                            </span>
                            <span className="font-mono text-[11px] text-wood-muted">
                              {part.widthCm} × {part.lengthCm} cm ({part.thicknessMm} mm)
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </details>
                )}
              </div>
            )}

            {/* FINAL PAGE: COMPLETE & CARE */}
            {activeStep.kind === "complete" && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4">
                  <div className="flex items-center gap-2 text-emerald-800">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                    <span className="text-xs font-bold uppercase">
                      ประกอบเสร็จสมบูรณ์
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-emerald-950 sm:text-xl">
                    {activeStep.titleTh}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-900/90 sm:text-sm">
                    {activeStep.subtitleTh}
                  </p>
                </div>

                {activeStep.hardwareRefs.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {activeStep.hardwareRefs.map((hw, idx) => (
                      <div
                        key={`${hw.kind}-${idx}`}
                        className="inline-flex items-center gap-2 rounded-xl border border-wood-border bg-wood-bg/60 px-3 py-2"
                      >
                        <HardwareIcon kind={hw.kind} className="h-6 w-6" />
                        <span className="text-xs font-bold text-wood-text">
                          {hw.labelTh} ×{hw.qty}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-bold tracking-wide text-wood-text uppercase">
                    เช็กก่อนใช้งานจริง
                  </p>
                  {activeStep.actionsTh.map((action, idx) => {
                    const key = `done:${idx}`;
                    const checked = Boolean(checkedKeys[key]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleCheck(key)}
                        aria-pressed={checked}
                        className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left text-sm transition ${
                          checked
                            ? "border-emerald-300 bg-emerald-50/70 text-emerald-950"
                            : "border-wood-border bg-wood-bg/50 text-wood-text hover:border-wood-accent/50"
                        }`}
                      >
                        <CheckCircle2
                          className={`mt-0.5 h-4.5 w-4.5 shrink-0 ${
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

                {deck.careTipsTh.length > 0 && (
                  <div className="rounded-xl border border-wood-border bg-wood-bg/50 p-3.5">
                    <p className="text-xs font-bold text-wood-text">
                      วิธีดูแลรักษาให้สวยและทนทาน
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-wood-muted">
                      {deck.careTipsTh.map((tip, idx) => (
                        <li key={idx}>• {tip}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => goToPage(0)}
                  className="w-full rounded-xl border border-wood-border bg-wood-bg px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
                >
                  กลับไปดูรายการชิ้นส่วนทั้งหมด
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Sticky Thumb-Friendly Bottom Navigation Bar */}
      <nav
        aria-label="เปลี่ยนหน้าคู่มือประกอบ"
        className="fixed right-0 bottom-0 left-0 z-20 border-t border-wood-border bg-wood-surface/95 px-4 py-2.5 shadow-lg backdrop-blur sm:sticky sm:bottom-3 sm:rounded-2xl sm:border sm:px-4"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => goToPage(safeIdx - 1)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-wood-border bg-wood-bg px-3.5 py-2 text-xs font-bold text-wood-text transition hover:bg-wood-soft disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            ก่อนหน้า
          </button>

          <div className="text-center leading-tight">
            <span className="block text-xs font-bold text-wood-text sm:text-sm">
              {activeStep?.kind === "overview"
                ? "เปิดกล่องเช็กของ"
                : activeStep?.kind === "complete"
                  ? "เสร็จสมบูรณ์!"
                  : `ขั้นที่ ${activeStep?.stepNumber} / ${totalAssemblySteps}`}
            </span>
            <span className="block text-[10px] text-wood-muted">
              หน้า {safeIdx + 1} จาก {totalPages}
            </span>
          </div>

          <button
            type="button"
            disabled={!canNext}
            onClick={() => goToPage(safeIdx + 1)}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-wood-accent px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-wood-accent-dark disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            <span>
              {activeStep?.kind === "overview"
                ? "เริ่มขั้นที่ 1"
                : safeIdx === totalPages - 2
                  ? "ปิดงาน"
                  : "ขั้นถัดไป"}
            </span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </nav>
    </div>
  );
}

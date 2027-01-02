import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ExternalLink,
  Lightbulb,
  Printer,
  Sparkles,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { AssemblyDiagramSvg } from "../components/AssemblyDiagramSvg";
import { BoardSilhouetteIcon, HardwareIcon } from "../components/ManualIcons";
import { applyCustomization } from "../lib/customizer";
import { buildFlatPackManualDeck } from "../lib/flatPackManual";
import {
  getStandaloneProductDoc,
  resolveStandaloneDocUrl,
} from "../lib/standaloneDocs";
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

type ManualViewMode = "3d" | "2d";

function Mini2DReferenceIcon() {
  return (
    <svg
      width="74"
      height="46"
      viewBox="0 0 74 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden="true"
    >
      <rect
        x="4"
        y="4"
        width="66"
        height="38"
        rx="2"
        fill="#FFFFFF"
        stroke="#B27C47"
        strokeWidth="1.2"
      />
      <rect
        x="4"
        y="4"
        width="6"
        height="38"
        fill="#E5D5C0"
        stroke="#7A5A3A"
        strokeWidth="1"
      />
      <rect
        x="64"
        y="4"
        width="6"
        height="38"
        fill="#E5D5C0"
        stroke="#7A5A3A"
        strokeWidth="1"
      />
      <rect
        x="10"
        y="18"
        width="54"
        height="5"
        fill="#D59A5A"
        stroke="#7A4A1A"
        strokeWidth="1"
      />
      <rect
        x="10"
        y="31"
        width="54"
        height="5"
        fill="#D59A5A"
        stroke="#7A4A1A"
        strokeWidth="1"
      />
      <circle cx="7" cy="20.5" r="1.4" fill="#241B14" />
      <circle cx="67" cy="20.5" r="1.4" fill="#241B14" />
      <circle cx="7" cy="33.5" r="1.4" fill="#241B14" />
      <circle cx="67" cy="33.5" r="1.4" fill="#241B14" />
    </svg>
  );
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
  const assemblySteps = useMemo(
    () => deck.steps.filter((s) => s.kind === "assembly"),
    [deck.steps]
  );
  const totalAssemblySteps = assemblySteps.length;

  const [viewMode, setViewMode] = useState<ManualViewMode>("3d");
  // Start on Step 1 if available (matching Figma 05), while "เช็กของ" pill jumps to Step 0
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

  const standaloneDoc = getStandaloneProductDoc(item.slug);
  const standalone2dManualUrl = standaloneDoc?.manualHtmlPath
    ? resolveStandaloneDocUrl(standaloneDoc.manualHtmlPath)
    : null;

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

  const progressHeading =
    activeStep?.kind === "overview"
      ? "เตรียมอุปกรณ์ · เปิดกล่องเช็กของ"
      : activeStep?.kind === "complete"
        ? "ประกอบเสร็จสมบูรณ์ · ตรวจงานก่อนใช้งาน"
        : `ขั้นที่ ${activeStep?.stepNumber} จาก ${totalAssemblySteps} · ${activeStep?.titleTh}`;

  const activeCodeSet = new Set(activeStep?.activePartCodes ?? []);

  return (
    <div className="mx-auto max-w-4xl space-y-3.5 pb-24 sm:space-y-4 sm:pb-10">
      {/* 1. Product Title Row + "เช็กของ" Pill (matching Figma 05) */}
      <div className="no-print flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold text-wood-text sm:text-2xl">
            {displayItem.nameTh}
          </h1>
          <p className="mt-0.5 text-[11px] text-wood-muted sm:text-xs">
            คู่มือประกอบกลาง · สัดส่วน 3D ปรับตามสเปกออเดอร์
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleChecklist}
          aria-pressed={safeIdx === 0 && viewMode === "3d"}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            safeIdx === 0 && viewMode === "3d"
              ? "border-wood-ink bg-wood-ink text-white"
              : "border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
          }`}
        >
          {safeIdx === 0 && viewMode === "3d" ? "กลับขั้นประกอบ" : "เช็กของ"}
        </button>
      </div>

      {/* 2. Unified 2D & 3D Segmented Mode Switcher (matching Figma 05) */}
      <div
        role="tablist"
        aria-label="รูปแบบคู่มือประกอบ"
        className="no-print grid grid-cols-2 gap-1 rounded-xl border border-wood-border bg-wood-soft p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "3d"}
          onClick={() => setViewMode("3d")}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
            viewMode === "3d"
              ? "bg-wood-ink text-white shadow-2xs"
              : "text-wood-muted hover:text-wood-text"
          }`}
        >
          3D อนิเมชั่นทีละขั้น
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "2d"}
          onClick={() => setViewMode("2d")}
          className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
            viewMode === "2d"
              ? "bg-wood-ink text-white shadow-2xs"
              : "text-wood-muted hover:text-wood-text"
          }`}
        >
          คู่มือ 2D (พิมพ์ A4)
        </button>
      </div>

      {/* ==================== 3D INTERACTIVE STEP VIEW ==================== */}
      {viewMode === "3d" && activeStep && (
        <>
          {/* 3. Progress Labels + Espresso Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate font-bold text-wood-text">
                {progressHeading}
              </span>
              <span className="tabular-nums shrink-0 font-bold text-wood-accent-dark">
                {progressPct}%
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
            {/* 4. Seamless 3D Stage Card (canvas + bottom control pills) */}
            <div className="lg:sticky lg:top-20">
              <Suspense
                fallback={
                  <div className="flex h-[310px] items-center justify-center rounded-2xl border border-wood-border bg-wood-surface text-xs text-wood-muted sm:h-[430px]">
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
            </div>

            {/* Right / Stacked Column: Parts Chips Card + Step Instruction Card */}
            <div className="space-y-3.5">
              {/* PAGE 0: UNBOX & INVENTORY CHECK */}
              {activeStep.kind === "overview" && (
                <div className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-wood-text sm:text-base">
                        {activeStep.titleTh}
                      </h2>
                      <p className="mt-0.5 text-xs text-wood-muted">
                        {activeStep.subtitleTh}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-full bg-wood-soft px-2.5 py-1 text-[11px] font-bold text-wood-accent-dark">
                      {checkedInventoryCount}/{totalInventoryItems}
                    </span>
                  </div>

                  {totalInventoryItems > 0 &&
                    checkedInventoryCount === totalInventoryItems && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                        <span className="inline-flex items-center gap-1.5">
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                          เช็กครบทุกชิ้นแล้ว พร้อมเริ่มประกอบ!
                        </span>
                        <button
                          type="button"
                          onClick={() => goToPage(1)}
                          className="rounded-lg bg-wood-ink px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          เริ่มเลย →
                        </button>
                      </div>
                    )}

                  {/* Parts Inventory (no hardcoded cm sizes) */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-wood-text">
                      แผ่นไม้ทั้งหมด ({deck.parts.reduce((s, p) => s + p.qty, 0)} แผ่น)
                    </h3>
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
                  </div>

                  {/* Hardware Inventory */}
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-wood-text">
                      ถุงสกรูและอุปกรณ์ในกล่อง
                    </h3>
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
                  </div>
                </div>
              )}

              {/* ASSEMBLY STEP PAGES (1..N) — Exact Figma 05 Card Hierarchy */}
              {activeStep.kind === "assembly" && (
                <>
                  {/* 5. Dedicated Parts & Hardware Chips Card (NO cm numbers) */}
                  {(activeStep.partRefs.length > 0 ||
                    activeStep.hardwareRefs.length > 0) && (
                    <div className="space-y-2.5 rounded-2xl border border-wood-border bg-wood-surface p-3.5 sm:p-4">
                      <h2 className="text-xs font-bold text-wood-text">
                        ชิ้นส่วนและอุปกรณ์ที่ใช้ในขั้นนี้
                      </h2>
                      <div className="flex flex-wrap gap-1.5">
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
                    </div>
                  )}

                  {/* 6. Step Instruction Card + 2D Mini Reference Strip + Tip/Caution Box */}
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

                    {/* 2D Mini Reference Strip */}
                    <div className="flex items-center gap-3 rounded-xl border border-wood-border bg-wood-bg p-2.5">
                      <Mini2DReferenceIcon />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-wood-text">
                          ผังประกอบ 2D ด้านหน้า (แนวรูนำเจาะ)
                        </p>
                        <p className="mt-0.5 text-[10px] leading-relaxed text-wood-muted">
                          เจาะรูนำจากโรงงานตรงตำแหน่งแล้ว ใช้แนวรูเป็นตัวตั้งฉากได้เลย ไม่ต้องวัดระยะเพิ่ม
                        </p>
                      </div>
                    </div>

                    {/* Caution / Tip Box in Amber Tint */}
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
                            : `เคล็ดลับ: ${activeStep.tipTh}`}
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* FINAL PAGE: COMPLETE & CARE */}
              {activeStep.kind === "complete" && (
                <div className="space-y-3.5 rounded-2xl border border-wood-border bg-wood-surface p-4">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/85 p-3.5">
                    <div className="flex items-center gap-1.5 text-emerald-800">
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      <span className="text-[11px] font-bold">ประกอบเสร็จสมบูรณ์</span>
                    </div>
                    <h2 className="mt-1 text-base font-bold text-emerald-950">
                      {activeStep.titleTh}
                    </h2>
                    <p className="mt-0.5 text-xs text-emerald-900/90">
                      {activeStep.subtitleTh}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-wood-text">เช็กก่อนใช้งานจริง</p>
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

                  {deck.careTipsTh.length > 0 && (
                    <div className="rounded-xl border border-wood-border bg-wood-bg/60 p-3">
                      <p className="text-xs font-bold text-wood-text">
                        วิธีดูแลรักษาให้สวยและทนทาน
                      </p>
                      <ul className="mt-1 space-y-0.5 text-[11px] leading-relaxed text-wood-muted">
                        {deck.careTipsTh.map((tip, idx) => (
                          <li key={idx}>• {tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 7. Sticky Bottom Navigation Bar (2 Equal Buttons — Outline + Espresso Primary) */}
          <nav
            aria-label="เปลี่ยนหน้าคู่มือประกอบ"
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
                  ? "เริ่มขั้นที่ 1 →"
                  : safeIdx === totalPages - 1
                    ? "เสร็จสมบูรณ์"
                    : "ขั้นถัดไป →"}
              </button>
            </div>
          </nav>
        </>
      )}

      {/* ==================== 2D PRINTABLE MANUAL VIEW ==================== */}
      {viewMode === "2d" && (
        <section className="space-y-4">
          <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-wood-border bg-wood-surface p-3.5 sm:p-4">
            <div>
              <p className="text-xs font-bold text-wood-text">
                คู่มือประกอบ 2D พร้อมพิมพ์ขนาด A4
              </p>
              <p className="text-[11px] text-wood-muted">
                สรุปผังประกอบและขั้นตอนทั้งหมดในหน้าเดียวสำหรับพิมพ์หรือบันทึก PDF
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {standalone2dManualUrl && (
                <a
                  href={standalone2dManualUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
                >
                  <BookOpen className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
                  เปิดคู่มือ 2D &amp; 3D เต็มรูปแบบ
                  <ExternalLink className="h-3 w-3 text-wood-muted" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-wood-ink px-3.5 py-2 text-xs font-bold text-white transition hover:bg-wood-ink-hover"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                พิมพ์ / บันทึก PDF
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-wood-border bg-wood-surface p-4">
            <AssemblyDiagramSvg
              item={displayItem}
              tierPlan={tierPlan}
              unit="cm"
              palette={customized.palette}
              joineryMode="standard"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {assemblySteps.map((step) => (
              <article
                key={step.id}
                className="space-y-2 rounded-2xl border border-wood-border bg-wood-surface p-4 break-inside-avoid"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-wood-ink px-2.5 py-0.5 text-[11px] font-bold text-white">
                    ขั้นที่ {step.stepNumber}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-wood-text">{step.titleTh}</h3>
                <div className="flex flex-wrap gap-1">
                  {step.partRefs.map((ref) => {
                    const part = partByCode.get(ref.code);
                    return (
                      <span
                        key={ref.code}
                        className="rounded-full bg-wood-soft px-2 py-0.5 text-[10px] font-medium text-wood-text"
                      >
                        {ref.code} · {part?.labelTh ?? "แผ่นไม้"} ×{ref.qty}
                      </span>
                    );
                  })}
                  {step.hardwareRefs.map((hw, idx) => (
                    <span
                      key={`${hw.kind}-${idx}`}
                      className="rounded-full bg-wood-bg px-2 py-0.5 text-[10px] font-medium text-wood-muted"
                    >
                      {hw.labelTh} ×{hw.qty}
                    </span>
                  ))}
                </div>
                <ol className="space-y-1 text-xs leading-relaxed text-wood-muted">
                  {step.actionsTh.map((act, idx) => (
                    <li key={idx}>
                      {step.actionsTh.length > 1 ? `${idx + 1}) ` : ""}
                      {act}
                    </li>
                  ))}
                </ol>
                {(step.cautionTh || step.tipTh) && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-950">
                    {step.cautionTh
                      ? `ข้อควรระวัง: ${step.cautionTh}`
                      : `เคล็ดลับ: ${step.tipTh}`}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Droplets,
  Ruler,
  Wrench,
} from "lucide-react";
import type {
  DrillingOperationKind,
  FurnitureItem,
  MaterialOption,
} from "@cm-studio/shared";
import { BoardDrillingMapSvg } from "../components/BoardDrillingMapSvg";
import { getPartCode, applyCustomization } from "../lib/customizer";
import { formatOverallSize, PHASE_LABELS } from "../lib/format";
import {
  resolveInitialCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

const AssemblyViewer3D = lazy(() => import("../components/AssemblyViewer3D"));

const OP_BADGE_LABELS: Record<DrillingOperationKind, { label: string; cls: string }> = {
  screw: { label: "เจาะผ่าน/เจาะนำสกรู", cls: "bg-amber-100 text-amber-900" },
  dowel: { label: "เดือยไม้กลม", cls: "bg-orange-100 text-orange-900" },
  dado: { label: "เซาะร่อง Dado", cls: "bg-emerald-100 text-emerald-900" },
  rabbet: { label: "เซาะบังใบ Rabbet", cls: "bg-teal-100 text-teal-900" },
  hinge: { label: "บานพับถ้วย", cls: "bg-indigo-100 text-indigo-900" },
  wall_anchor: { label: "พุกยึดผนัง", cls: "bg-slate-200 text-slate-900" },
  top_clip: { label: "ตัวจับท็อป Z-Clip", cls: "bg-cyan-100 text-cyan-900" },
};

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
    () => ({
      ...resolveInitialCustomization(item, materials, initialQuery),
      joineryMode: "standard" as const,
    }),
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
  const totalSteps = tierPlan.checklist.length;
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    setStepIndex(0);
  }, [item.id]);

  const safeIdx = Math.min(stepIndex, Math.max(0, totalSteps - 1));
  const activeStep = tierPlan.checklist[safeIdx];
  const canPrev = safeIdx > 0;
  const canNext = safeIdx < totalSteps - 1;

  const highlightedParts = useMemo(() => {
    const ids = new Set(activeStep?.highlightPartIds ?? []);
    if (ids.size === 0) return [];
    return tierPlan.cutList
      .map((part, idx) => ({ part, code: getPartCode(idx) }))
      .filter(({ part }) => ids.has(part.id));
  }, [activeStep?.highlightPartIds, tierPlan.cutList]);

  const sizeLabel = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <p className="inline-flex rounded-full bg-wood-soft px-3 py-1 text-xs font-semibold text-wood-accent-dark">
          คู่มือประกอบสำหรับลูกค้า
        </p>
        <h1 className="mt-2 text-2xl font-bold text-wood-text sm:text-3xl">
          {displayItem.nameTh}
        </h1>
        <p className="text-sm text-wood-muted">{displayItem.nameEn}</p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-wood-bg px-3 py-1.5 font-mono font-medium text-wood-text">
            ขนาด {sizeLabel}
          </span>
          {customized.selectedMaterial && (
            <span className="rounded-lg bg-wood-bg px-3 py-1.5 font-medium text-wood-text">
              {customized.selectedMaterial.nameTh} ({customized.selectedMaterial.thicknessMm} mm)
            </span>
          )}
          <span className="rounded-lg bg-wood-bg px-3 py-1.5 font-medium text-wood-text">
            อุปกรณ์พื้นฐาน: ไขควง · ตลับเมตร · กาวงานไม้ (ไม่บังคับ)
          </span>
        </div>
      </header>

      {activeStep && (
        <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.15fr_1fr] lg:items-start">
            <div className="space-y-3 lg:sticky lg:top-20">
              <Suspense
                fallback={
                  <div className="flex h-[340px] items-center justify-center rounded-xl border border-wood-border bg-wood-bg text-xs text-wood-muted sm:h-[420px]">
                    กำลังโหลดคู่มือ 3D...
                  </div>
                }
              >
                <AssemblyViewer3D
                  item={displayItem}
                  tierPlan={tierPlan}
                  checklist={tierPlan.checklist}
                  activeStep={activeStep}
                  onSelectStep={(step) => {
                    const idx = tierPlan.checklist.findIndex((s) => s.id === step.id);
                    if (idx >= 0) setStepIndex(idx);
                  }}
                  palette={customized.palette}
                  screwsPerEdge={customized.screwsPerEdge}
                  materialCode={customized.selectedMaterial?.code ?? null}
                  loadDuty={customized.loadDuty}
                  joineryMode="standard"
                  mode="assembly"
                  hideStepControls
                />
              </Suspense>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-wood-border bg-wood-bg/60 px-3 py-2.5">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 rounded-xl border border-wood-border bg-wood-surface px-3 py-1.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  ก่อนหน้า
                </button>

                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {tierPlan.checklist.map((step, idx) => (
                    <button
                      key={step.id}
                      type="button"
                      title={step.title}
                      aria-current={idx === safeIdx ? "step" : undefined}
                      onClick={() => setStepIndex(idx)}
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                        idx === safeIdx
                          ? "bg-wood-accent text-white shadow-xs"
                          : "border border-wood-border bg-wood-surface text-wood-muted hover:border-wood-accent/60 hover:text-wood-text"
                      }`}
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => setStepIndex((i) => Math.min(totalSteps - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-wood-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-wood-accent-dark disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ถัดไป
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="min-h-[280px] rounded-2xl border border-wood-border bg-wood-bg/50 p-4 sm:p-5 lg:h-[488px] lg:overflow-y-auto">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-wood-accent px-2.5 py-0.5 text-xs font-bold text-white">
                    ขั้นที่ {safeIdx + 1} / {totalSteps}
                  </span>
                  <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-[11px] font-semibold text-wood-accent-dark">
                    {PHASE_LABELS[activeStep.phase]}
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-bold text-wood-text sm:text-lg">
                    {activeStep.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-wood-muted">
                    {activeStep.detail}
                  </p>
                </div>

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

                {activeStep.assembly3d?.drillingGuides &&
                  activeStep.assembly3d.drillingGuides.length > 0 && (
                    <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/75 p-3">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-sky-950">
                        <Ruler className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                        ตำแหน่งรูนำและร่องประกอบ (เตรียมไว้ให้จากโรงงาน)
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
                              </div>
                              <ul className="mt-1.5 space-y-0.5 text-sky-900/95">
                                <li>• {g.fromEdgeX}</li>
                                <li>• {g.fromEdgeY}</li>
                              </ul>
                              <BoardDrillingMapSvg guide={g} unit="cm" />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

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

                {activeStep.tip && (
                  <p className="rounded-xl border border-wood-accent/25 bg-wood-surface px-3.5 py-2.5 text-xs leading-relaxed text-wood-accent-dark">
                    <strong>คำแนะนำ:</strong> {activeStep.tip}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Eye,
  Info,
  RotateCcw,
} from "lucide-react";
import type { DisplayUnit, LoadDuty, MaterialOption } from "@cm-studio/shared";
import type { CustomizationState, EffectiveSizeBounds } from "../lib/customizer";
import {
  formatLength,
  formatOverallSize,
  formatThb,
  formatUnitValue,
} from "../lib/format";
import type { LoadCapacitySummary } from "../lib/loadCapacity";
import {
  CURATED_STOREFRONT_MATERIAL_CODES,
  resolveMaterialSwatch,
} from "../lib/materialSwatches";
import type { WoodworkingWarning } from "../lib/woodworkingWarnings";

interface FurnitureCustomizerProps {
  value: CustomizationState;
  bounds: EffectiveSizeBounds;
  unit: DisplayUnit;
  materials: MaterialOption[];
  defaultMaterialId?: string | null;
  materialPriceDeltaMap?: Record<string, number>;
  heavyPriceDeltaThb?: number;
  loadCapacity: LoadCapacitySummary;
  warnings?: WoodworkingWarning[];
  isCustomized: boolean;
  onChange: (next: CustomizationState) => void;
  onReset: () => void;
  onOpenPreview?: () => void;
}

function fromDisplayVal(raw: number, unit: DisplayUnit): number {
  return unit === "cm" ? Math.round(raw * 10) : Math.round(raw);
}

function formatPriceDelta(deltaThb: number, isDefault: boolean): string {
  if (isDefault && deltaThb === 0) return "ราคาเริ่มต้น";
  if (deltaThb === 0) return "ราคาเท่าเดิม";
  if (deltaThb > 0) return `+${formatThb(deltaThb)}`;
  return `-${formatThb(Math.abs(deltaThb))}`;
}

export function FurnitureCustomizer({
  value,
  bounds,
  unit,
  materials,
  defaultMaterialId,
  materialPriceDeltaMap,
  heavyPriceDeltaThb,
  loadCapacity,
  warnings = [],
  isCustomized,
  onChange,
  onReset,
  onOpenPreview,
}: FurnitureCustomizerProps) {
  const [drafts, setDrafts] = useState({
    widthMm: formatUnitValue(value.widthMm, unit),
    depthMm: formatUnitValue(value.depthMm, unit),
    heightMm: formatUnitValue(value.heightMm, unit),
  });
  const [clampNotice, setClampNotice] = useState<string | null>(null);
  const [showAllMaterials, setShowAllMaterials] = useState(false);

  useEffect(() => {
    setDrafts({
      widthMm: formatUnitValue(value.widthMm, unit),
      depthMm: formatUnitValue(value.depthMm, unit),
      heightMm: formatUnitValue(value.heightMm, unit),
    });
  }, [value.widthMm, value.depthMm, value.heightMm, unit]);

  useEffect(() => {
    if (!clampNotice) return;
    const t = window.setTimeout(() => setClampNotice(null), 2600);
    return () => window.clearTimeout(t);
  }, [clampNotice]);

  const activeMaterial = useMemo(
    () =>
      materials.find((m) => m.id === value.materialId) ??
      materials.find((m) => m.id === defaultMaterialId) ??
      materials[0] ??
      null,
    [materials, value.materialId, defaultMaterialId]
  );

  const curatedMaterials = useMemo(() => {
    const curated = materials.filter((m) =>
      CURATED_STOREFRONT_MATERIAL_CODES.has(m.code)
    );
    return curated.length >= 2 ? curated : materials;
  }, [materials]);

  const activeIsCurated =
    !activeMaterial ||
    curatedMaterials.some((m) => m.id === activeMaterial.id);

  const displayedMaterials =
    showAllMaterials || !activeIsCurated ? materials : curatedMaterials;
  const hiddenMaterialCount = Math.max(0, materials.length - curatedMaterials.length);

  const dims: Array<{
    key: "widthMm" | "depthMm" | "heightMm";
    label: string;
    min: number;
    max: number;
  }> = [
    {
      key: "widthMm",
      label: "ความกว้าง",
      min: bounds.minWidthMm,
      max: bounds.maxWidthMm,
    },
    {
      key: "depthMm",
      label: "ความลึก",
      min: bounds.minDepthMm,
      max: bounds.maxDepthMm,
    },
    {
      key: "heightMm",
      label: "ความสูง",
      min: bounds.minHeightMm,
      max: bounds.maxHeightMm,
    },
  ];

  function getRange(key: "widthMm" | "depthMm" | "heightMm") {
    if (key === "widthMm") {
      return { min: bounds.minWidthMm, max: bounds.maxWidthMm, name: "ความกว้าง" };
    }
    if (key === "depthMm") {
      return { min: bounds.minDepthMm, max: bounds.maxDepthMm, name: "ความลึก" };
    }
    return { min: bounds.minHeightMm, max: bounds.maxHeightMm, name: "ความสูง" };
  }

  function handleDraftChange(key: "widthMm" | "depthMm" | "heightMm", nextText: string) {
    setDrafts((prev) => ({ ...prev, [key]: nextText }));
    const parsed = Number(nextText);
    if (!Number.isFinite(parsed) || nextText.trim() === "") return;
    const mm = fromDisplayVal(parsed, unit);
    const { min, max } = getRange(key);
    if (mm >= min && mm <= max) {
      onChange({ ...value, [key]: mm });
    }
  }

  function commitDimension(key: "widthMm" | "depthMm" | "heightMm", rawText: string) {
    const parsed = Number(rawText);
    if (!Number.isFinite(parsed) || rawText.trim() === "") {
      setDrafts((prev) => ({ ...prev, [key]: formatUnitValue(value[key], unit) }));
      return;
    }
    const mm = fromDisplayVal(parsed, unit);
    const { min, max, name } = getRange(key);
    const clamped = Math.min(max, Math.max(min, mm));
    if (mm !== clamped) {
      setClampNotice(
        `ปรับ${name}เป็นค่า${mm > max ? "สูงสุด" : "ต่ำสุด"}ที่โครงสร้างรองรับ (${formatLength(clamped, unit)})`
      );
    }
    onChange({ ...value, [key]: clamped });
    setDrafts((prev) => ({ ...prev, [key]: formatUnitValue(clamped, unit) }));
  }

  const sliderStepMm = unit === "cm" ? 10 : 10;
  const activeSwatch = resolveMaterialSwatch(activeMaterial?.code);
  const currentSizeLabel = formatOverallSize(
    value.widthMm,
    value.depthMm,
    value.heightMm,
    unit
  );

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xs sm:p-6">
      <div className="no-print space-y-6">
        {/* Step 1: Minimal Exact 1 cm Size Controls (Direct Input + Smooth 1 cm Slider) */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-wood-border/60 pb-3">
            <div>
              <h2 className="text-base font-bold text-wood-ink">
                1. ปรับขนาดเป๊ะตามที่วัดได้จริง
              </h2>
              <p className="text-xs text-wood-muted">
                เลื่อนแถบปรับทีละ 1 {unit} หรือแตะช่องตัวเลขเพื่อพิมพ์ขนาดที่วัดได้ตรงๆ
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {clampNotice && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
                  {clampNotice}
                </span>
              )}
              {isCustomized && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-wood-accent-dark transition hover:bg-wood-soft"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  รีเซ็ตค่าเริ่มต้น
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {dims.map((d) => {
              const currentMm = value[d.key];
              return (
                <div
                  key={d.key}
                  className="rounded-xl border border-[#ece3d5] bg-[#faf7f2] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`dim-${d.key}`}
                      className="text-xs font-semibold text-wood-ink"
                    >
                      {d.label}
                    </label>
                    <div className="relative w-24">
                      <input
                        id={`dim-${d.key}`}
                        type="text"
                        inputMode="decimal"
                        aria-label={`${d.label} (${unit})`}
                        value={drafts[d.key]}
                        onChange={(e) => handleDraftChange(d.key, e.target.value)}
                        onBlur={(e) => commitDimension(d.key, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        className="tabular-nums w-full rounded-lg border border-[#d6c8b4] bg-wood-surface py-1 pr-8 pl-2.5 text-right font-mono text-sm font-bold text-wood-ink focus:border-wood-ink focus:outline-none"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs font-medium text-wood-muted">
                        {unit}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3.5">
                    <input
                      type="range"
                      min={d.min}
                      max={d.max}
                      step={sliderStepMm}
                      value={currentMm}
                      onChange={(e) =>
                        onChange({ ...value, [d.key]: Number(e.target.value) })
                      }
                      aria-label={`เลื่อนปรับ${d.label}ทีละ 1 ${unit}`}
                      className="cm-range"
                    />
                    <div className="tabular-nums mt-1.5 flex justify-between font-mono text-[11px] text-wood-muted">
                      <span>{formatLength(d.min, unit)}</span>
                      <span>{formatLength(d.max, unit)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Color-Led + Benefit-First Material Selector */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-wood-ink">
                2. เลือกสีและคุณสมบัติผิวไม้
              </h2>
              <p className="text-xs text-wood-muted">
                เลือกจากโทนสีและผลลัพธ์การใช้งานที่เหมาะกับห้องของคุณ
              </p>
            </div>
            {hiddenMaterialCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllMaterials((prev) => !prev)}
                className="text-xs font-semibold text-wood-accent-dark underline-offset-2 hover:underline"
              >
                {showAllMaterials || !activeIsCurated
                  ? "แสดงเฉพาะ 3 ตัวเลือกยอดนิยม"
                  : `ดูชนิดไม้อื่นเพิ่มเติม (+${hiddenMaterialCount})`}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {displayedMaterials.map((mat) => {
              const active = value.materialId === mat.id;
              const sw = resolveMaterialSwatch(mat.code);
              const isDefault = mat.id === defaultMaterialId;
              const delta = materialPriceDeltaMap?.[mat.id];
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => onChange({ ...value, materialId: mat.id })}
                  aria-pressed={active}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                    active
                      ? "border-wood-ink bg-wood-bg ring-1 ring-wood-ink"
                      : "border-wood-border bg-wood-surface hover:border-[#c8b8a2]"
                  }`}
                >
                  <span
                    className="mt-0.5 h-9 w-9 shrink-0 rounded-lg border shadow-inner"
                    style={{
                      backgroundColor: sw.frontHex,
                      borderColor: sw.strokeHex,
                    }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-bold text-wood-ink">
                        {sw.colorLabelTh}
                      </span>
                      {delta !== undefined && (
                        <span
                          className={`tabular-nums shrink-0 font-mono text-[11px] font-semibold ${
                            delta > 0
                              ? "text-wood-accent-dark"
                              : delta < 0
                                ? "text-emerald-700"
                                : "text-wood-muted"
                          }`}
                        >
                          {formatPriceDelta(delta, isDefault)}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs leading-snug font-medium text-[#3f3227]">
                      {sw.benefitTh}
                    </p>
                    <p className="mt-1 text-[11px] text-wood-muted">
                      {mat.nameTh} · หนา {mat.thicknessMm} mm
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: Load Duty Option */}
        <div className="space-y-2.5 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-wood-ink">
              3. ระดับการรับน้ำหนัก
            </h2>
            <span className="text-[11px] font-medium text-wood-muted">
              {loadCapacity.breakdownTh}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(["normal", "heavy"] as LoadDuty[]).map((duty) => {
              const active = value.loadDuty === duty;
              const isHeavy = duty === "heavy";
              const kg = isHeavy
                ? loadCapacity.heavyMaxLoadKg
                : loadCapacity.normalMaxLoadKg;
              const deltaKg =
                loadCapacity.heavyMaxLoadKg - loadCapacity.normalMaxLoadKg;
              return (
                <button
                  key={duty}
                  type="button"
                  onClick={() => onChange({ ...value, loadDuty: duty })}
                  aria-pressed={active}
                  className={`rounded-xl border px-3.5 py-3 text-left transition ${
                    active
                      ? "border-wood-ink bg-wood-bg ring-1 ring-wood-ink"
                      : "border-wood-border bg-wood-surface hover:border-[#c8b8a2]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-wood-ink">
                      {isHeavy ? "เสริมความแข็งแรงพิเศษ" : "ใช้งานทั่วไป"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="tabular-nums rounded-full bg-[#f6f0e6] px-2 py-0.5 text-[10px] font-bold text-wood-ink">
                        ~{kg} kg{isHeavy ? ` (+${deltaKg} kg)` : ""}
                      </span>
                      {isHeavy &&
                        heavyPriceDeltaThb !== undefined &&
                        heavyPriceDeltaThb > 0 && (
                          <span className="tabular-nums font-mono text-[11px] font-semibold text-wood-accent-dark">
                            +{formatThb(heavyPriceDeltaThb)}
                          </span>
                        )}
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-wood-muted">
                    {isHeavy
                      ? loadCapacity.heavyUpgradeSummaryTh
                      : "เหมาะสำหรับวางของและใช้งานประจำวันในบ้านหรือคอนโด"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Smart Woodworking Warnings */}
        {warnings.length > 0 && (
          <div className="space-y-2 pt-1">
            {warnings.map((w) => {
              const isCaution = w.severity === "caution";
              return (
                <div
                  key={w.id}
                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                    isCaution
                      ? "border-amber-300 bg-amber-50 text-amber-950"
                      : "border-sky-200 bg-sky-50/80 text-sky-950"
                  }`}
                >
                  {isCaution ? (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-sky-600"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="font-bold">{w.title}</p>
                    <p className="mt-0.5 leading-snug opacity-90">{w.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Natural Top-to-Bottom Result Check: 3D & 160 cm Human Scale Preview right after customizing */}
        {onOpenPreview && (
          <div className="border-t border-wood-border/60 pt-4">
            <div className="flex flex-col justify-between gap-3 rounded-xl bg-[#f6f0e6] p-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-bold text-wood-ink">
                  ตรวจสอบหน้าตาและสัดส่วนที่คุณปรับไว้
                </p>
                <p className="mt-0.5 text-xs text-wood-muted">
                  ขนาด{" "}
                  <span className="tabular-nums font-mono font-semibold text-wood-ink">
                    {currentSizeLabel}
                  </span>{" "}
                  · สี{activeSwatch.colorLabelTh} — หมุนดู 3D และเทียบความสูงกับคนจริง 160 cm ได้เลย
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenPreview}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-wood-ink bg-wood-surface px-4 py-2.5 text-xs font-bold text-wood-ink transition hover:bg-wood-ink hover:text-wood-surface"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                ดูตัวอย่าง 3D &amp; เทียบขนาดคน
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

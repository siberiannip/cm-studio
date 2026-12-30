import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Eye,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  ShieldPlus,
  SlidersHorizontal,
  Trees,
} from "lucide-react";
import type { DisplayUnit, LoadDuty, MaterialOption } from "@cm-studio/shared";
import type { CustomizationState, EffectiveSizeBounds } from "../lib/customizer";
import { formatLength, formatThb, formatUnitValue } from "../lib/format";
import type { LoadCapacitySummary } from "../lib/loadCapacity";
import { resolveMaterialSwatch } from "../lib/materialSwatches";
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

  const dims: Array<{
    key: "widthMm" | "depthMm" | "heightMm";
    label: string;
    shortLabel: string;
    min: number;
    max: number;
  }> = [
    {
      key: "widthMm",
      label: "ความกว้าง (W)",
      shortLabel: "กว้าง",
      min: bounds.minWidthMm,
      max: bounds.maxWidthMm,
    },
    {
      key: "depthMm",
      label: "ความลึก (D)",
      shortLabel: "ลึก",
      min: bounds.minDepthMm,
      max: bounds.maxDepthMm,
    },
    {
      key: "heightMm",
      label: "ความสูง (H)",
      shortLabel: "สูง",
      min: bounds.minHeightMm,
      max: bounds.maxHeightMm,
    },
  ];

  function getRange(key: "widthMm" | "depthMm" | "heightMm") {
    if (key === "widthMm") return { min: bounds.minWidthMm, max: bounds.maxWidthMm, name: "ความกว้าง" };
    if (key === "depthMm") return { min: bounds.minDepthMm, max: bounds.maxDepthMm, name: "ความลึก" };
    return { min: bounds.minHeightMm, max: bounds.maxHeightMm, name: "ความสูง" };
  }

  function applySteppedDimension(key: "widthMm" | "depthMm" | "heightMm", nextMm: number) {
    const { min, max } = getRange(key);
    const clamped = Math.min(max, Math.max(min, Math.round(nextMm)));
    onChange({ ...value, [key]: clamped });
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

  const stepMm = unit === "cm" ? 50 : 10;

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-wood-text">
            <SlidersHorizontal className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
            ปรับขนาดและเลือกชนิดไม้
          </h2>
          <p className="text-xs text-wood-muted">
            ปรับขนาดให้พอดีกับพื้นที่จริง ทุกชิ้นตัด ปิดขอบ และเจาะรูนำครบ พร้อมประแจหกเหลี่ยมในกล่อง
          </p>
        </div>

        {isCustomized && (
          <button
            type="button"
            onClick={onReset}
            className="no-print inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3 py-1.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            รีเซ็ตค่ามาตรฐาน
          </button>
        )}
      </div>

      <div className="no-print space-y-5">
        {/* Tactile Size Inputs: - / + Stepper + Number Input + Range Slider */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
              <Ruler className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
              ขนาดรวม ({unit})
            </p>
            {clampNotice && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                {clampNotice}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {dims.map((d) => {
              const currentMm = value[d.key];
              return (
                <div
                  key={d.key}
                  className="rounded-xl border border-wood-border bg-wood-bg/60 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`dim-${d.key}`}
                      className="text-xs font-semibold text-wood-text"
                    >
                      {d.label}
                    </label>
                    <span className="tabular-nums text-[11px] font-medium text-wood-muted">
                      {formatLength(d.min, unit)}–{formatLength(d.max, unit)}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`ลด${d.shortLabel} 5 ${unit}`}
                      disabled={currentMm <= d.min}
                      onClick={() => applySteppedDimension(d.key, currentMm - stepMm)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-wood-border bg-wood-surface text-wood-text transition hover:bg-wood-soft disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <div className="relative flex-1">
                      <input
                        id={`dim-${d.key}`}
                        type="number"
                        inputMode="decimal"
                        aria-label={d.label}
                        min={Number(formatUnitValue(d.min, unit))}
                        max={Number(formatUnitValue(d.max, unit))}
                        step={unit === "cm" ? 1 : 10}
                        value={drafts[d.key]}
                        onChange={(e) => handleDraftChange(d.key, e.target.value)}
                        onBlur={(e) => commitDimension(d.key, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.currentTarget.blur();
                          }
                        }}
                        className="tabular-nums w-full rounded-lg border border-wood-border bg-wood-surface py-1.5 pr-8 pl-2.5 text-center font-mono text-sm font-bold text-wood-text focus:border-wood-accent focus:outline-none"
                      />
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] font-semibold text-wood-muted">
                        {unit}
                      </span>
                    </div>

                    <button
                      type="button"
                      aria-label={`เพิ่ม${d.shortLabel} 5 ${unit}`}
                      disabled={currentMm >= d.max}
                      onClick={() => applySteppedDimension(d.key, currentMm + stepMm)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-wood-border bg-wood-surface text-wood-text transition hover:bg-wood-soft disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Read-only Visual Scale Indicator (fills 0% -> 100% as user types or steps) */}
                  <div className="mt-2.5 space-y-1">
                    <div
                      className="h-2 w-full overflow-hidden rounded-full bg-wood-border/65"
                      role="progressbar"
                      aria-label={`สัดส่วน${d.label}`}
                      aria-valuemin={d.min}
                      aria-valuemax={d.max}
                      aria-valuenow={currentMm}
                    >
                      <div
                        className="h-full rounded-full bg-wood-accent transition-all duration-200"
                        style={{
                          width: `${Math.max(
                            4,
                            Math.min(
                              100,
                              Math.round(
                                ((currentMm - d.min) / Math.max(1, d.max - d.min)) *
                                  100
                              )
                            )
                          )}%`,
                        }}
                      />
                    </div>
                    <div className="tabular-nums flex justify-between text-[10px] text-wood-muted">
                      <span>ต่ำสุด {formatLength(d.min, unit)}</span>
                      <span>สูงสุด {formatLength(d.max, unit)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Wood Material Selector with Color Swatches & Real Kit Price Delta */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Trees className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ชนิดไม้
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {materials.map((mat) => {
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
                  className={`flex flex-col justify-between rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                      : "border-wood-border bg-wood-bg/45 hover:border-wood-accent/50"
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-2.5">
                      <span
                        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border shadow-2xs"
                        style={{
                          backgroundColor: sw.frontHex,
                          borderColor: sw.strokeHex,
                        }}
                        aria-hidden="true"
                      >
                        <span
                          className="h-3 w-3 rounded-full opacity-70"
                          style={{ backgroundColor: sw.topHex }}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-wood-text">
                          {mat.nameTh}
                        </span>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1">
                          <span className="rounded bg-wood-surface px-1.5 py-0.5 text-[10px] font-semibold text-wood-muted">
                            หนา {mat.thicknessMm} mm
                          </span>
                          {sw.badgeTh && (
                            <span className="rounded bg-wood-surface px-1.5 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
                              {sw.badgeTh}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {mat.supplierNote && (
                      <p className="mt-2 line-clamp-2 text-[11px] leading-snug text-wood-muted">
                        {mat.supplierNote}
                      </p>
                    )}
                  </div>

                  {delta !== undefined && (
                    <p
                      className={`tabular-nums mt-2 border-t border-wood-border/50 pt-1.5 text-[11px] font-bold ${
                        delta > 0
                          ? "text-wood-accent-dark"
                          : delta < 0
                            ? "text-emerald-700"
                            : "text-wood-muted"
                      }`}
                    >
                      {formatPriceDelta(delta, isDefault)}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Load Duty Option (Pure Thai labels, no developer tags) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
              <ShieldPlus className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
              ระดับการรับน้ำหนัก
            </p>
            <span className="text-[11px] font-medium text-wood-muted">
              {loadCapacity.breakdownTh}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                      ? isHeavy
                        ? "border-amber-600 bg-amber-50/90 ring-1 ring-amber-500/40"
                        : "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                      : "border-wood-border bg-wood-bg/50 hover:border-wood-accent/50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-wood-text">
                      {isHeavy ? "รับน้ำหนักสูง (เสริมโครง)" : "ใช้งานทั่วไป"}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`tabular-nums rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          isHeavy
                            ? "bg-amber-600 text-white"
                            : "bg-wood-surface text-wood-accent-dark"
                        }`}
                      >
                        ~{kg} kg{isHeavy ? ` (+${deltaKg} kg)` : ""}
                      </span>
                      {isHeavy &&
                        heavyPriceDeltaThb !== undefined &&
                        heavyPriceDeltaThb > 0 && (
                          <span className="tabular-nums rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-950">
                            +{formatThb(heavyPriceDeltaThb)}
                          </span>
                        )}
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-wood-muted">
                    {isHeavy
                      ? loadCapacity.heavyUpgradeSummaryTh
                      : "โครงสร้างมาตรฐานตามแบบ เหมาะกับการใช้งานทั่วไปในบ้าน"}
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
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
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

        {onOpenPreview && (
          <div className="border-t border-wood-border/70 pt-4">
            <button
              type="button"
              onClick={onOpenPreview}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-wood-accent/40 bg-wood-soft/60 px-4 py-2.5 text-sm font-bold text-wood-accent-dark transition hover:bg-wood-soft sm:w-auto"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              ดูตัวอย่าง 3D หมุน 360° & เทียบขนาดกับคน
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

import { useEffect, useState } from "react";
import { AlertTriangle, Hammer, Info, RotateCcw, Ruler, ShieldPlus, SlidersHorizontal, Trees, Calculator } from "lucide-react";
import type { DisplayUnit, JoineryMode, LoadDuty, MaterialOption } from "@cm-studio/shared";
import type { CustomizationState, EffectiveSizeBounds } from "../lib/customizer";
import type { LoadCapacitySummary } from "../lib/loadCapacity";
import type { WoodworkingWarning } from "../lib/woodworkingWarnings";
import { formatLength, formatThb, formatUnitValue } from "../lib/format";

interface FurnitureCustomizerProps {
  value: CustomizationState;
  bounds: EffectiveSizeBounds;
  unit: DisplayUnit;
  materials: MaterialOption[];
  loadCapacity: LoadCapacitySummary;
  warnings?: WoodworkingWarning[];
  isCustomized: boolean;
  onChange: (next: CustomizationState) => void;
  onReset: () => void;
  onOpenPhysics?: () => void;
}

function fromDisplayVal(raw: number, unit: DisplayUnit): number {
  return unit === "cm" ? Math.round(raw * 10) : Math.round(raw);
}

export function FurnitureCustomizer({
  value,
  bounds,
  unit,
  materials,
  loadCapacity,
  warnings = [],
  isCustomized,
  onChange,
  onReset,
  onOpenPhysics,
}: FurnitureCustomizerProps) {
  const [drafts, setDrafts] = useState({
    widthMm: formatUnitValue(value.widthMm, unit),
    depthMm: formatUnitValue(value.depthMm, unit),
    heightMm: formatUnitValue(value.heightMm, unit),
  });

  useEffect(() => {
    setDrafts({
      widthMm: formatUnitValue(value.widthMm, unit),
      depthMm: formatUnitValue(value.depthMm, unit),
      heightMm: formatUnitValue(value.heightMm, unit),
    });
  }, [value.widthMm, value.depthMm, value.heightMm, unit]);

  const dims: Array<{
    key: "widthMm" | "depthMm" | "heightMm";
    label: string;
    min: number;
    max: number;
  }> = [
    { key: "widthMm", label: "ความกว้าง (W)", min: bounds.minWidthMm, max: bounds.maxWidthMm },
    { key: "depthMm", label: "ความลึก (D)", min: bounds.minDepthMm, max: bounds.maxDepthMm },
    { key: "heightMm", label: "ความสูง (H)", min: bounds.minHeightMm, max: bounds.maxHeightMm },
  ];

  function commitDimension(key: "widthMm" | "depthMm" | "heightMm", rawText: string) {
    const parsed = Number(rawText);
    if (!Number.isFinite(parsed) || rawText.trim() === "") {
      setDrafts((prev) => ({ ...prev, [key]: formatUnitValue(value[key], unit) }));
      return;
    }
    const mm = fromDisplayVal(parsed, unit);
    const min =
      key === "widthMm"
        ? bounds.minWidthMm
        : key === "depthMm"
          ? bounds.minDepthMm
          : bounds.minHeightMm;
    const max =
      key === "widthMm"
        ? bounds.maxWidthMm
        : key === "depthMm"
          ? bounds.maxDepthMm
          : bounds.maxHeightMm;
    const clamped = Math.min(max, Math.max(min, mm));
    onChange({ ...value, [key]: clamped });
    setDrafts((prev) => ({ ...prev, [key]: formatUnitValue(clamped, unit) }));
  }

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-wood-text">
            <SlidersHorizontal className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
            ปรับขนาดและวัสดุ
          </h2>
          <p className="text-xs text-wood-muted">
            กรอกขนาดและเลือกประเภทไม้ ระบบจะอัปเดตแบบ 2D, 3D, รายการตัดไม้ แผนผังตัดแผ่น และ BOQ ให้อัตโนมัติ
          </p>
        </div>

        {isCustomized && (
          <button
            type="button"
            onClick={onReset}
            className="no-print inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            รีเซ็ตค่ามาตรฐาน
          </button>
        )}
      </div>

      <div className="no-print space-y-5">
        {/* Numeric-only Size Inputs */}
        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Ruler className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ขนาดรวม
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {dims.map((d) => (
              <label
                key={d.key}
                className="block rounded-xl border border-wood-border bg-wood-bg/60 p-3"
              >
                <span className="block text-xs font-semibold text-wood-text">{d.label}</span>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    aria-label={d.label}
                    min={Number(formatUnitValue(d.min, unit))}
                    max={Number(formatUnitValue(d.max, unit))}
                    step={unit === "cm" ? 0.5 : 1}
                    value={drafts[d.key]}
                    onChange={(e) => {
                      const nextText = e.target.value;
                      setDrafts((prev) => ({ ...prev, [d.key]: nextText }));
                    }}
                    onBlur={(e) => commitDimension(d.key, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-full rounded-lg border border-wood-border bg-wood-surface px-3 py-2 font-mono text-sm font-semibold text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                  <span className="shrink-0 text-xs font-semibold text-wood-muted">
                    {unit}
                  </span>
                </div>
                <span className="mt-1.5 block text-[11px] text-wood-muted">
                  ช่วงที่รองรับ: {formatLength(d.min, unit)} – {formatLength(d.max, unit)}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Wood Material (including Laminate wrap option) */}
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
            <Trees className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
            ประเภทไม้
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => onChange({ ...value, materialId: null })}
              aria-pressed={value.materialId === null}
              className={`rounded-xl border px-3 py-2.5 text-left transition ${
                value.materialId === null
                  ? "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                  : "border-wood-border bg-wood-bg/50 hover:border-wood-accent/50"
              }`}
            >
              <p className="text-xs font-bold text-wood-text">ตามแบบมาตรฐาน</p>
              <p className="mt-0.5 text-[11px] text-wood-muted">
                ใช้วัสดุและราคาตั้งต้นของแบบ
              </p>
            </button>

            {materials.map((mat) => {
              const active = value.materialId === mat.id;
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => onChange({ ...value, materialId: mat.id })}
                  aria-pressed={active}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    active
                      ? "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                      : "border-wood-border bg-wood-bg/50 hover:border-wood-accent/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-wood-text">
                      {mat.nameTh}
                    </span>
                    <span className="shrink-0 rounded-full bg-wood-surface px-1.5 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
                      {mat.thicknessMm}mm
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-wood-muted">
                    ~{formatThb(mat.priceMinThb)}–{formatThb(mat.priceMaxThb)} บ./แผ่น (
                    {mat.priceMultiplier.toFixed(2)}×)
                  </p>
                  {mat.supplierNote && (
                    <p className="mt-1 text-[10px] leading-snug text-wood-accent-dark">
                      {mat.supplierNote}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Joinery Mode Option (standard / craft) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
              <Hammer className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
              รูปแบบการเข้าไม้
            </p>
            <span className="text-[11px] text-wood-muted">
              เลือกเปลี่ยนเป็นโหมดประณีตเพื่อซ่อนสกรูด้วยเดือยไม้และเซาะร่อง
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(["standard", "craft"] as JoineryMode[]).map((mode) => {
              const currentMode: JoineryMode = value.joineryMode ?? "standard";
              const active = currentMode === mode;
              const isCraft = mode === "craft";
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChange({ ...value, joineryMode: mode })}
                  aria-pressed={active}
                  className={`rounded-xl border px-3.5 py-3 text-left transition ${
                    active
                      ? isCraft
                        ? "border-emerald-700 bg-emerald-50/90 ring-1 ring-emerald-600/40"
                        : "border-wood-accent bg-wood-soft/80 ring-1 ring-wood-accent/40"
                      : "border-wood-border bg-wood-bg/50 hover:border-wood-accent/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-wood-text">
                      {isCraft ? "ประณีต (เดือยไม้ / เซาะร่อง)" : "มาตรฐาน (สกรู / กาว)"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isCraft
                          ? "bg-emerald-700 text-white"
                          : "bg-wood-surface text-wood-accent-dark"
                      }`}
                    >
                      {isCraft ? "ไร้สกรูโชว์" : "มือใหม่"}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-wood-muted">
                    {isCraft
                      ? "เข้าเดือยไม้กลม + เซาะร่อง Dado/Rabbet + Z-Clips พร้อมผังเจาะอ้างอิง 2 ขอบทุกแผ่น"
                      : "ใช้กาวไม้และสกรูเจาะผ่าน/เจาะนำ ประกอบเร็วด้วยสว่านพื้นฐาน"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Load Duty Option (normal / heavy) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
              <ShieldPlus className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
              ระดับการรับน้ำหนัก
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-wood-muted">
                {loadCapacity.breakdownTh}
              </span>
              {onOpenPhysics && (
                <button
                  type="button"
                  onClick={onOpenPhysics}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-900 transition hover:bg-sky-100"
                >
                  <Calculator className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                  คำนวณฟิสิกส์โครงสร้าง
                </button>
              )}
            </div>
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-wood-text">
                      {isHeavy ? "รับน้ำหนักสูง (heavy)" : "ใช้งานทั่วไป (normal)"}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isHeavy
                          ? "bg-amber-600 text-white"
                          : "bg-wood-surface text-wood-accent-dark"
                      }`}
                    >
                      ~{kg} kg{isHeavy ? ` (+${deltaKg} kg)` : ""}
                    </span>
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

        {/* Smart Woodworking Warnings (Feature A) */}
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
      </div>
    </section>
  );
}

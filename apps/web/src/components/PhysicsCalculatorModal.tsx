import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ShieldAlert,
  X,
} from "lucide-react";
import type {
  CutListItem,
  DimensionsMm,
  FurnitureItem,
  LoadDuty,
  MaterialOption,
} from "@cm-studio/shared";
import type { LoadCapacitySummary } from "../lib/loadCapacity";
import {
  computeStructuralPhysics,
  type DutyPhysicsSnapshot,
  type LoadDistributionMode,
  type PhysicsStatus,
} from "../lib/structuralPhysics";

interface PhysicsCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  item: FurnitureItem;
  cutList: CutListItem[];
  dims: DimensionsMm;
  selectedMaterial: MaterialOption | null;
  loadDuty: LoadDuty;
  loadCapacity: LoadCapacitySummary;
}

function fmt(val: number, digits = 2): string {
  if (!Number.isFinite(val)) return "—";
  return val.toFixed(digits);
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function statusMeta(status: PhysicsStatus) {
  if (status === "pass") {
    return {
      label: "ผ่านเกณฑ์",
      badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
      stroke: "#059669",
      panelClass: "border-emerald-200 bg-emerald-50 text-emerald-950",
    };
  }
  if (status === "caution") {
    return {
      label: "ใกล้ขีดจำกัด",
      badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
      stroke: "#d97706",
      panelClass: "border-amber-200 bg-amber-50 text-amber-950",
    };
  }
  return {
    label: "เกินเกณฑ์แนะนำ",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-300",
    stroke: "#e11d48",
    panelClass: "border-rose-200 bg-rose-50 text-rose-950",
  };
}

function BeamDeflectionSvg({
  snapshot,
  loadMode,
  testLoadKg,
}: {
  snapshot: DutyPhysicsSnapshot;
  loadMode: LoadDistributionMode;
  testLoadKg: number;
}) {
  const { section, deflection } = snapshot;
  const meta = statusMeta(deflection.status);

  const leftX = 64;
  const rightX = 496;
  const beamW = rightX - leftX;
  const midX = (leftX + rightX) / 2;
  const beamY = 66;

  // Exaggerate visual deflection relative to L/360 limit (clamped to keep SVG tidy)
  const ratio = Math.min(2.2, Math.max(0.08, deflection.deltaMm / Math.max(0.01, deflection.limitL360Mm)));
  const limitDropPx = 18;
  const curveDropPx = ratio * limitDropPx;

  return (
    <div className="rounded-xl border border-wood-border bg-wood-bg/50 p-3">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-wood-text">
          แผนภาพการแอ่นตัวของคาน (ขยายสเกลเพื่อความชัดเจน)
        </span>
        <span className="text-wood-muted">
          ช่วงพาด {fmtCm(section.spanMm)} cm · {section.supportCount} จุดรองรับ
        </span>
      </div>

      <svg
        viewBox="0 0 560 150"
        className="h-36 w-full select-none"
        role="img"
        aria-label="แผนภาพการแอ่นตัวของคาน"
      >
        {/* Load arrows */}
        {loadMode === "udl" ? (
          <g stroke="#0369a1" strokeWidth="1.8" fill="#0369a1">
            {[0.12, 0.27, 0.42, 0.58, 0.73, 0.88].map((t) => {
              const x = leftX + beamW * t;
              return (
                <g key={t}>
                  <line x1={x} y1={24} x2={x} y2={56} />
                  <polygon points={`${x},${60} ${x - 3.5},${52} ${x + 3.5},${52}`} />
                </g>
              );
            })}
            <line x1={leftX + beamW * 0.12} y1={24} x2={leftX + beamW * 0.88} y2={24} strokeWidth="1.4" />
            <text
              x={midX}
              y={16}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#0369a1"
              stroke="none"
            >
              UDL {testLoadKg} kg (กระจายสม่ำเสมอ)
            </text>
          </g>
        ) : (
          <g stroke="#0369a1" strokeWidth="2.4" fill="#0369a1">
            <line x1={midX} y1={22} x2={midX} y2={56} />
            <polygon points={`${midX},${61} ${midX - 5},${50} ${midX + 5},${50}`} />
            <text
              x={midX}
              y={15}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#0369a1"
              stroke="none"
            >
              Point Load {testLoadKg} kg (กดกลางช่วง)
            </text>
          </g>
        )}

        {/* Straight neutral baseline */}
        <line
          x1={leftX}
          y1={beamY}
          x2={rightX}
          y2={beamY}
          stroke="#9ca3af"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* L/360 threshold reference line */}
        <line
          x1={leftX}
          y1={beamY + limitDropPx}
          x2={rightX}
          y2={beamY + limitDropPx}
          stroke="#10b981"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
        <text x={rightX + 6} y={beamY + limitDropPx + 4} fontSize="10" fill="#047857">
          L/360
        </text>

        {/* Deflected curve */}
        <path
          d={`M ${leftX} ${beamY} Q ${midX} ${beamY + curveDropPx * 2} ${rightX} ${beamY}`}
          fill="none"
          stroke={meta.stroke}
          strokeWidth="5"
          strokeLinecap="round"
        />

        {/* Supports */}
        <polygon points={`${leftX},${beamY + 4} ${leftX - 11},${beamY + 24} ${leftX + 11},${beamY + 24}`} fill="#785a3d" />
        <polygon points={`${rightX},${beamY + 4} ${rightX - 11},${beamY + 24} ${rightX + 11},${beamY + 24}`} fill="#785a3d" />
        {section.supportCount === 3 && (
          <g>
            <polygon
              points={`${midX},${beamY + curveDropPx + 4} ${midX - 9},${beamY + curveDropPx + 22} ${midX + 9},${beamY + curveDropPx + 22}`}
              fill="#b45309"
            />
            <text x={midX} y={beamY + curveDropPx + 34} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#92400e">
              ค้ำกลาง (heavy)
            </text>
          </g>
        )}

        {/* Dimension arrow for delta */}
        <text x={leftX} y={134} fontSize="10.5" fill="#4b5563">
          L = {fmtCm(section.spanMm)} cm
        </text>
        <text x={midX} y={134} textAnchor="middle" fontSize="11" fontWeight="700" fill={meta.stroke}>
          δ = {fmt(deflection.deltaMm, 2)} mm (เกณฑ์ {fmt(deflection.limitL360Mm, 2)} mm)
        </text>
        <text x={rightX} y={134} textAnchor="end" fontSize="10.5" fill="#4b5563">
          L / {Math.min(9999, Math.round(deflection.spanOverDelta))}
        </text>
      </svg>
    </div>
  );
}

export function PhysicsCalculatorModal({
  open,
  onClose,
  item,
  cutList,
  dims,
  selectedMaterial,
  loadDuty,
  loadCapacity,
}: PhysicsCalculatorModalProps) {
  const [testLoadKg, setTestLoadKg] = useState<number>(loadCapacity.activeMaxLoadKg);
  const [loadMode, setLoadMode] = useState<LoadDistributionMode>("udl");

  useEffect(() => {
    if (open) {
      setTestLoadKg(loadCapacity.activeMaxLoadKg);
    }
  }, [open, item.id, loadDuty, loadCapacity.activeMaxLoadKg]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const maxSliderKg = Math.max(100, Math.round(loadCapacity.heavyMaxLoadKg * 1.5));

  const report = useMemo(
    () =>
      computeStructuralPhysics({
        item,
        cutList,
        dims,
        selectedMaterial,
        duty: loadDuty,
        testLoadKg,
        loadMode,
      }),
    [item, cutList, dims, selectedMaterial, loadDuty, testLoadKg, loadMode]
  );

  if (!open) return null;

  const { active, normal, heavy, mechanics, selfWeightKg } = report;
  const overallMeta = statusMeta(active.overallStatus);
  const defMeta = statusMeta(active.deflection.status);
  const bendMeta = statusMeta(active.bending.status);
  const supMeta = statusMeta(active.support.status);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[1px] sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="physics-modal-title"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-wood-border pb-3.5">
          <div className="space-y-1">
            <h2
              id="physics-modal-title"
              className="flex items-center gap-2 text-base font-bold text-wood-text sm:text-lg"
            >
              <Calculator className="h-5 w-5 text-wood-accent" aria-hidden="true" />
              คำนวณฟิสิกส์โครงสร้าง
            </h2>
            <p className="text-xs text-wood-muted">
              {item.nameTh} · {fmtCm(dims.widthMm)}×{fmtCm(dims.depthMm)}×{fmtCm(dims.heightMm)} cm ·{" "}
              {selectedMaterial ? `${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)` : mechanics.labelTh} · โหมด{" "}
              <strong className="text-wood-text">{loadDuty}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างคำนวณฟิสิกส์"
            className="rounded-xl border border-wood-border bg-wood-bg p-1.5 text-wood-muted transition hover:bg-wood-soft hover:text-wood-text"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Interactive Controls */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-wood-border bg-wood-bg/60 p-3.5 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor="physics-test-load" className="font-bold text-wood-text">
                  น้ำหนักทดสอบ (kg)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="physics-test-load"
                    type="number"
                    min={1}
                    max={maxSliderKg * 2}
                    value={testLoadKg}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) setTestLoadKg(Math.max(1, Math.min(maxSliderKg * 2, val)));
                    }}
                    className="w-20 rounded-lg border border-wood-border bg-wood-surface px-2 py-1 text-right text-xs font-bold text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                  <span className="text-[11px] text-wood-muted">kg</span>
                </div>
              </div>
              <input
                type="range"
                min={5}
                max={maxSliderKg}
                step={1}
                value={Math.min(maxSliderKg, Math.max(5, testLoadKg))}
                onChange={(e) => setTestLoadKg(Number(e.target.value))}
                className="w-full accent-amber-700"
                aria-label="เลื่อนปรับน้ำหนักทดสอบ"
              />
              <div className="flex justify-between text-[10px] text-wood-muted">
                <span>5 kg</span>
                <span>ค่าประมาณการหน้าหลัก: ~{loadCapacity.activeMaxLoadKg} kg</span>
                <span>{maxSliderKg} kg</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-wood-text">รูปแบบการวางน้ำหนัก</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLoadMode("udl")}
                  aria-pressed={loadMode === "udl"}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                    loadMode === "udl"
                      ? "border-sky-600 bg-sky-50 text-sky-900"
                      : "border-wood-border bg-wood-surface text-wood-muted hover:text-wood-text"
                  }`}
                >
                  กระจายสม่ำเสมอ (UDL)
                </button>
                <button
                  type="button"
                  onClick={() => setLoadMode("point")}
                  aria-pressed={loadMode === "point"}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                    loadMode === "point"
                      ? "border-sky-600 bg-sky-50 text-sky-900"
                      : "border-wood-border bg-wood-surface text-wood-muted hover:text-wood-text"
                  }`}
                >
                  กดจุดกึ่งกลาง (Point)
                </button>
              </div>
              <p className="text-[10px] text-wood-muted">
                Point Load สร้างการแอ่นตัวมากกว่า UDL 1.6 เท่าที่น้ำหนักเท่ากัน
              </p>
            </div>
          </div>

          {/* Verdict Banner */}
          <div className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${overallMeta.panelClass}`}>
            {active.overallStatus === "pass" ? (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : active.overallStatus === "caution" ? (
              <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" aria-hidden="true" />
            ) : (
              <ShieldAlert className="mt-0.5 h-4.5 w-4.5 shrink-0 text-rose-600" aria-hidden="true" />
            )}
            <div className="space-y-0.5">
              <p className="font-bold">
                ผลวิเคราะห์ที่ {testLoadKg} kg ({loadDuty}): {overallMeta.label}
              </p>
              <p className="opacity-90">
                ขีดปลอดภัยเชิงฟิสิกส์ (L/360 · SF ≥ 3 · ยึดแน่น SF ≥ 2.5):{" "}
                <strong>~{active.physicsSafeLoadKg} kg</strong> (จำกัดโดย: {active.governingModeTh})
              </p>
            </div>
          </div>

          {/* Beam Deflection SVG */}
          <BeamDeflectionSvg snapshot={active} loadMode={loadMode} testLoadKg={testLoadKg} />

          {/* 4 Metric Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* 1. Deflection */}
            <div className="rounded-xl border border-wood-border bg-wood-bg/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-wood-text">1. การแอ่นตัว (Deflection)</span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${defMeta.badgeClass}`}>
                  {defMeta.label}
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-wood-text">
                {fmt(active.deflection.deltaMm, 2)} mm
              </p>
              <p className="text-[11px] text-wood-muted">
                เกณฑ์ L/360 = {fmt(active.deflection.limitL360Mm, 2)} mm · L/240 ={" "}
                {fmt(active.deflection.limitL240Mm, 2)} mm
              </p>
              <p className="mt-1 text-[11px] text-wood-muted">
                แอ่นระยะยาว (Creep ×{mechanics.creepFactor}): ~{fmt(active.deflection.longTermDeltaMm, 2)} mm
              </p>
            </div>

            {/* 2. Bending Stress */}
            <div className="rounded-xl border border-wood-border bg-wood-bg/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-wood-text">2. แรงดัด & ค่าความปลอดภัย</span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${bendMeta.badgeClass}`}>
                  SF {fmt(active.bending.safetyFactor, 1)}×
                </span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-wood-text">
                {fmt(active.bending.maxStressMpa, 2)} MPa
              </p>
              <p className="text-[11px] text-wood-muted">
                กำลังดัดเนื้อไม้ (MOR) = {active.bending.morMpa} MPa · เกณฑ์ SF ≥ 3.0×
              </p>
              <p className="mt-1 text-[11px] text-wood-muted">
                โมเมนต์ดัดสูงสุด M_max = {fmt(active.bending.maxMomentNmm / 1000, 1)} N·m
              </p>
            </div>

            {/* 3. Fasteners & Buckling */}
            <div className="rounded-xl border border-wood-border bg-wood-bg/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-wood-text">
                  {active.support.isWallMounted ? "3. พุกยึดผนัง (Shear / Pull-out)" : "3. สกรู & การโก่งเดาะขา"}
                </span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${supMeta.badgeClass}`}>
                  SF {fmt(active.support.overallSF, 1)}×
                </span>
              </div>
              <p className="mt-1 text-[11px] font-medium text-wood-text">
                {active.support.supportLabelTh}
              </p>
              <p className="mt-1 text-[11px] text-wood-muted">
                แรงเฉือน/จุด: {fmt(active.support.shearPerFastenerN, 0)} N (รับได้ {active.support.shearAllowN} N)
              </p>
              {active.support.isWallMounted ? (
                <p className="mt-0.5 text-[11px] text-wood-muted">
                  แรงดึงถอนพุกบน: {fmt(active.support.pulloutPerTopAnchorN ?? 0, 0)} N (รับได้{" "}
                  {active.support.pulloutAllowN ?? 0} N)
                </p>
              ) : (
                <p className="mt-0.5 text-[11px] text-wood-muted">
                  แรงกด/ขา: {fmt(active.support.axialPerLegN ?? 0, 0)} N vs วิกฤต Euler{" "}
                  {fmt((active.support.bucklingPcrN ?? 0) / 1000, 1)} kN (SF{" "}
                  {fmt(active.support.bucklingSF ?? 0, 1)}×)
                </p>
              )}
            </div>

            {/* 4. Self Weight & Stability */}
            <div className="rounded-xl border border-wood-border bg-wood-bg/40 p-3.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-wood-text">4. น้ำหนักตัว & การพลิกคว่ำ</span>
                <span className="rounded-full border border-wood-border bg-wood-surface px-2 py-0.5 text-[10px] font-semibold text-wood-text">
                  ~{selfWeightKg} kg
                </span>
              </div>
              {active.stability.applicable ? (
                <>
                  <p className="mt-1.5 text-lg font-bold text-wood-text">
                    {fmt(active.stability.tipForceKgf, 1)} kgf
                  </p>
                  <p className="text-[11px] text-wood-muted">
                    แรงผลักขอบบนจนเริ่มพลิกคว่ำ · อัตราส่วน H/D = {fmt(active.stability.slendernessRatio, 2)}
                  </p>
                </>
              ) : (
                <p className="mt-1.5 text-[11px] font-semibold text-wood-text">
                  น้ำหนักแผ่นชั้นและโครงรวม ~{selfWeightKg} kg
                </p>
              )}
              <p className="mt-1 text-[11px] text-wood-muted">{active.stability.noteTh}</p>
            </div>
          </div>

          {/* Normal vs Heavy Comparison */}
          <div className="overflow-x-auto rounded-xl border border-wood-border">
            <table className="w-full min-w-[460px] text-left text-xs">
              <thead className="bg-wood-bg/80 text-wood-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">เปรียบเทียบที่ {testLoadKg} kg</th>
                  <th className="px-3 py-2 font-semibold">Normal</th>
                  <th className="px-3 py-2 font-semibold">Heavy (เสริมแรง)</th>
                  <th className="px-3 py-2 font-semibold text-right">ผลต่าง</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border">
                <tr>
                  <td className="px-3 py-2 font-medium text-wood-text">การแอ่นตัว δ</td>
                  <td className="px-3 py-2">{fmt(normal.deflection.deltaMm, 2)} mm</td>
                  <td className="px-3 py-2 font-semibold text-emerald-700">
                    {fmt(heavy.deflection.deltaMm, 2)} mm
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                    ลดลง {report.deflectionReductionPct}%
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-wood-text">Safety Factor แรงดัด</td>
                  <td className="px-3 py-2">{fmt(normal.bending.safetyFactor, 1)}×</td>
                  <td className="px-3 py-2 font-semibold text-emerald-700">
                    {fmt(heavy.bending.safetyFactor, 1)}×
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                    +{report.sfGainPct}%
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-medium text-wood-text">ขีดปลอดภัยเชิงฟิสิกส์</td>
                  <td className="px-3 py-2">~{normal.physicsSafeLoadKg} kg</td>
                  <td className="px-3 py-2 font-semibold text-amber-800">
                    ~{heavy.physicsSafeLoadKg} kg
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-amber-800">
                    +{Math.max(0, heavy.physicsSafeLoadKg - normal.physicsSafeLoadKg)} kg
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Collapsible Engineering Formulas */}
          <details className="rounded-xl border border-wood-border bg-wood-bg/40 p-3 text-xs">
            <summary className="flex cursor-pointer list-none items-center justify-between font-bold text-wood-text">
              <span>สูตรและพารามิเตอร์ทางวิศวกรรม</span>
              <ChevronDown className="h-4 w-4 text-wood-muted" aria-hidden="true" />
            </summary>
            <div className="mt-2.5 space-y-1.5 border-t border-wood-border pt-2.5 text-[11px] leading-relaxed text-wood-muted">
              <p>
                <strong className="text-wood-text">วัสดุ:</strong> {mechanics.labelTh} · E ={" "}
                {mechanics.modulusElasticityMpa.toLocaleString()} MPa · MOR = {mechanics.morMpa} MPa · ρ ={" "}
                {mechanics.densityKgM3} kg/m³
              </p>
              <p>
                <strong className="text-wood-text">หน้าตัด ({active.section.descriptionTh}):</strong> L ={" "}
                {fmt(active.section.spanMm, 0)} mm · b = {fmt(active.section.widthMm, 0)} mm · t ={" "}
                {active.section.thicknessMm} mm
                {active.section.isComposite
                  ? ` + คานเสริม ${active.section.ribWidthMm}×${active.section.ribHeightMm} mm`
                  : ""}{" "}
                · I = {Math.round(active.section.momentInertiaMm4).toLocaleString()} mm⁴ · S ={" "}
                {Math.round(active.section.sectionModulusMm3).toLocaleString()} mm³
              </p>
              <p className="font-mono text-[10px] text-wood-text">
                UDL: δ = 5wL⁴/(384EI), M = FL/8 · Point: δ = FL³/(48EI), M = FL/4 · σ = M/S · SF = MOR/σ · P_cr = π²EI_col/(H)²
              </p>
              <p className="text-[10px] text-amber-800">
                * การคำนวณใช้สมมติฐานวัสดุเนื้อเดียวกัน (Isotropic/Static) เพื่อช่วยประเมินเปรียบเทียบเบื้องต้น ไม่แทนการรับรองจากวิศวกรโครงสร้าง
              </p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

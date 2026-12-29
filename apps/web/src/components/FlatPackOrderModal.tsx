import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Package,
  QrCode,
  X,
} from "lucide-react";
import type {
  DisplayUnit,
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import type { CutLayoutResult } from "../lib/cutLayout";
import type { EdgeBandingSummary } from "../lib/edgeBanding";
import { exportBoqExcel } from "../lib/exportBoqExcel";
import {
  buildFlatPackOrderMessage,
  estimateFlatPackKitPrice,
} from "../lib/flatPackPricing";
import {
  calculateBudget,
  formatBudgetRange,
  formatOverallSize,
  getTotalCutPieces,
} from "../lib/format";
import type { LoadCapacitySummary } from "../lib/loadCapacity";

interface FlatPackOrderModalProps {
  open: boolean;
  onClose: () => void;
  item: FurnitureItem;
  tierPlan: TierPlan;
  unit: DisplayUnit;
  selectedMaterial: MaterialOption | null;
  loadDuty: LoadDuty;
  joineryMode: JoineryMode;
  loadCapacity: LoadCapacitySummary;
  cutLayout: CutLayoutResult;
  edgeSummary: EdgeBandingSummary;
  assembly3dUrl: string;
}

export function FlatPackOrderModal({
  open,
  onClose,
  item,
  tierPlan,
  unit,
  selectedMaterial,
  loadDuty,
  joineryMode,
  loadCapacity,
  cutLayout,
  edgeSummary,
  assembly3dUrl,
}: FlatPackOrderModalProps) {
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const contactUrl = (
    (import.meta.env.VITE_ORDER_CONTACT_URL as string | undefined) ?? ""
  ).trim();

  const budget = useMemo(
    () => calculateBudget(tierPlan.shoppingList),
    [tierPlan.shoppingList]
  );
  const totalPieces = useMemo(
    () => getTotalCutPieces(tierPlan.cutList),
    [tierPlan.cutList]
  );
  const pricing = useMemo(
    () =>
      estimateFlatPackKitPrice({
        materialMinThb: budget.minThb,
        materialMaxThb: budget.maxThb,
        totalSheets: cutLayout.totalSheets,
        totalEdgeMeters: edgeSummary.totalMeters,
        totalPieces,
      }),
    [budget.minThb, budget.maxThb, cutLayout.totalSheets, edgeSummary.totalMeters, totalPieces]
  );

  const orderMessage = useMemo(
    () =>
      buildFlatPackOrderMessage({
        item,
        selectedMaterial,
        defaultThicknessMm: tierPlan.cutList[0]?.thicknessMm,
        loadDuty,
        joineryMode,
        totalSheets: cutLayout.totalSheets,
        totalPieces,
        totalEdgeMeters: edgeSummary.totalMeters,
        pricing,
        assembly3dUrl,
      }),
    [
      item,
      selectedMaterial,
      tierPlan.cutList,
      loadDuty,
      joineryMode,
      cutLayout.totalSheets,
      totalPieces,
      edgeSummary.totalMeters,
      pricing,
      assembly3dUrl,
    ]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setQrError(false);

    (async () => {
      try {
        const QRCode = await import("qrcode");
        const svg = await QRCode.toString(assembly3dUrl, {
          type: "svg",
          margin: 1,
          width: 180,
          color: { dark: "#2b1d12", light: "#ffffff" },
        });
        if (!cancelled) setQrSvg(svg);
      } catch {
        if (!cancelled) {
          setQrSvg(null);
          setQrError(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, assembly3dUrl]);

  if (!open) return null;

  const sizeLabelCm = formatOverallSize(
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    "cm"
  );
  const sizeTag = `${Math.round(item.overallSizeMm.widthMm)}x${Math.round(item.overallSizeMm.depthMm)}x${Math.round(item.overallSizeMm.heightMm)}mm`;
  const qrDataUri = qrSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`
    : null;

  async function copyText(text: string, kind: "spec" | "link") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (kind === "spec" && textareaRef.current) {
        textareaRef.current.select();
        document.execCommand?.("copy");
      }
    }
    if (kind === "spec") {
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 2500);
    } else {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    }
  }

  function handleDownloadQrSvg() {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${item.slug}-${sizeTag}-QR-3D.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleExportExcel() {
    setExportingExcel(true);
    try {
      await exportBoqExcel(item, tierPlan, unit, loadCapacity, joineryMode);
    } finally {
      setExportingExcel(false);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[1px] sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="flatpack-modal-title"
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-wood-border pb-3.5">
          <div className="space-y-1">
            <h2
              id="flatpack-modal-title"
              className="flex items-center gap-2 text-base font-bold text-wood-text sm:text-lg"
            >
              <Package className="h-5 w-5 text-wood-accent" aria-hidden="true" />
              สั่งตัดครบชุดพร้อมประกอบ & QR คู่มือ 3D
            </h2>
            <p className="text-xs text-wood-muted">
              {item.nameTh} · {sizeLabelCm}
              {selectedMaterial ? ` · ${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างสั่งตัดครบชุด"
            className="rounded-xl border border-wood-border bg-wood-bg p-1.5 text-wood-muted transition hover:bg-wood-soft hover:text-wood-text"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
          {/* Left: Spec & Estimated Price */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-1.5 text-xs">
              <span className="rounded-lg bg-wood-bg px-2.5 py-1 font-medium text-wood-text">
                {totalPieces} ชิ้น / {cutLayout.totalSheets} แผ่น (122×244 cm)
              </span>
              <span className="rounded-lg bg-wood-bg px-2.5 py-1 font-medium text-wood-text">
                ปิดขอบ PVC ~{edgeSummary.totalMeters.toFixed(1)} เมตร
              </span>
              <span className="rounded-lg bg-wood-bg px-2.5 py-1 font-medium text-wood-text">
                {joineryMode === "craft" ? "โหมดประณีต" : "โหมดมาตรฐาน"}
              </span>
            </div>

            <div className="rounded-xl border border-wood-border bg-wood-soft/60 p-3.5">
              <p className="text-xs text-wood-muted">ราคาประมาณการชุดพร้อมประกอบ</p>
              <p className="mt-0.5 text-xl font-bold text-wood-accent-dark">
                {formatBudgetRange(pricing.totalMinThb, pricing.totalMaxThb)}
              </p>
              <div className="mt-2 space-y-0.5 text-[11px] text-wood-muted">
                <p>
                  • ค่าวัสดุและฟิตติ้งประมาณ:{" "}
                  {formatBudgetRange(pricing.materialMinThb, pricing.materialMaxThb)}
                </p>
                <p>
                  • ค่าตัดแผ่น ปิดขอบ เจาะนำ แพ็ก และจัดการ:{" "}
                  {formatBudgetRange(pricing.processingMinThb, pricing.processingMaxThb)}
                </p>
              </div>
              <p className="mt-2 text-[11px] font-medium text-wood-accent-dark">
                ยังไม่รวมค่าขนส่งตามระยะจริง (กทม./ปริมณฑล) · ยืนยันยอดจริงก่อนโอน
              </p>
            </div>

            {pricing.isBelowRecommendedTicket && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>หมายเหตุความคุ้มค่าส่ง:</strong> ชิ้นงานนี้ราคาต่ำกว่า 3,500 บาท
                  ค่าขนส่งอาจคิดเป็นสัดส่วนสูงเมื่อเทียบกับตัวชิ้นงาน
                  แนะนำสั่งรวมหลายชิ้นในออเดอร์เดียว หรือดาวน์โหลด BOQ ไปสั่งตัดที่ร้านไม้ใกล้บ้านครับ
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="flatpack-order-message"
                className="text-xs font-semibold text-wood-text"
              >
                สรุปสเปกสำหรับคัดลอกส่งแชท / ร้านตัด
              </label>
              <textarea
                id="flatpack-order-message"
                ref={textareaRef}
                readOnly
                value={orderMessage}
                rows={7}
                className="w-full rounded-xl border border-wood-border bg-wood-bg/70 p-2.5 font-mono text-[11px] leading-relaxed text-wood-text focus:border-wood-accent focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyText(orderMessage, "spec")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-wood-accent-dark"
              >
                {copiedSpec ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedSpec ? "คัดลอกสเปกแล้ว" : "คัดลอกสเปกสั่งตัด"}
              </button>

              <button
                type="button"
                disabled={exportingExcel}
                onClick={() => void handleExportExcel()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                {exportingExcel ? "กำลังสร้าง..." : "ดาวน์โหลด BOQ (.xlsx)"}
              </button>

              {contactUrl && (
                <a
                  href={contactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900 transition hover:bg-sky-100"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                  ส่งสเปกสั่งตัดทางแชท
                </a>
              )}
            </div>
          </div>

          {/* Right: QR Code for 3D Assembly Guide */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-wood-border bg-wood-bg/50 p-4 text-center">
            <div className="space-y-1">
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-wood-text">
                <QrCode className="h-4 w-4 text-wood-accent" aria-hidden="true" />
                QR Code คู่มือประกอบ 3D เฉพาะชิ้นนี้
              </p>
              <p className="text-[11px] text-wood-muted">
                สแกนเพื่อเปิดดูขั้นตอนและ 3D Animation ตรงสเปก {sizeLabelCm}
              </p>
            </div>

            <div className="flex h-[200px] w-[200px] items-center justify-center rounded-xl border border-wood-border bg-white p-2 shadow-xs">
              {qrDataUri ? (
                <img
                  src={qrDataUri}
                  alt={`QR Code คู่มือประกอบ 3D ${item.nameTh}`}
                  width={180}
                  height={180}
                  className="h-[180px] w-[180px]"
                />
              ) : qrError ? (
                <p className="px-3 text-xs text-rose-700">
                  ไม่สามารถสร้าง QR Code ได้ กรุณาใช้ปุ่มคัดลอกลิงก์แทน
                </p>
              ) : (
                <p className="text-xs text-wood-muted">กำลังสร้าง QR Code...</p>
              )}
            </div>

            <div className="w-full space-y-1.5">
              <p className="truncate rounded-lg border border-wood-border/80 bg-wood-surface px-2.5 py-1.5 font-mono text-[10px] text-wood-muted">
                {assembly3dUrl}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText(assembly3dUrl, "link")}
                  className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {copiedLink ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์ 3D"}
                </button>
                <button
                  type="button"
                  disabled={!qrSvg}
                  onClick={handleDownloadQrSvg}
                  className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  ดาวน์โหลด QR (.svg)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  QrCode,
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
  formatOverallSize,
  formatThb,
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

const PAYMENT_OPTIONS = [
  "โอนชำระผ่านธนาคาร / พร้อมเพย์",
  "มัดจำ 50% เมื่อยืนยันแบบ",
] as const;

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
  const [step, setStep] = useState<"review" | "confirmed">("review");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_OPTIONS[0]);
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
        customerName,
        customerPhone,
        shippingAddress,
        paymentMethod,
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
      customerName,
      customerPhone,
      shippingAddress,
      paymentMethod,
    ]
  );

  useEffect(() => {
    if (open) {
      setStep("review");
      setCopiedSpec(false);
      setCopiedLink(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || step !== "confirmed") return;
    let cancelled = false;
    setQrError(false);

    (async () => {
      try {
        const QRCode = await import("qrcode");
        const svg = await QRCode.toString(assembly3dUrl, {
          type: "svg",
          margin: 1,
          width: 164,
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
  }, [open, step, assembly3dUrl]);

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
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="flatpack-modal-title"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-wood-border/80 bg-wood-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal Header (no X button) */}
        <div className="border-b border-wood-border/70 px-6 py-4">
          <h2
            id="flatpack-modal-title"
            className="flex items-center gap-2 text-lg font-bold text-wood-text"
          >
            {step === "confirmed" && (
              <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            )}
            {step === "review" ? "สรุปคำสั่งซื้อ" : "สร้างสรุปคำสั่งซื้อเรียบร้อย"}
          </h2>
        </div>

        {/* Body */}
        {step === "review" ? (
          <div className="space-y-5 px-6 py-5">
            {/* 1. Selected Product Spec */}
            <section className="space-y-2.5 rounded-2xl border border-wood-border/80 bg-wood-bg/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-wood-text">{item.nameTh}</p>
                  <p className="text-xs text-wood-muted">{item.nameEn}</p>
                </div>
                <span className="text-xs font-medium text-wood-muted">
                  {loadDuty === "heavy" ? "รับน้ำหนักสูง" : "ใช้งานทั่วไป"}
                </span>
              </div>
              <dl className="grid grid-cols-1 gap-1.5 border-t border-wood-border/60 pt-2.5 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-wood-muted">ขนาด</dt>
                  <dd className="font-mono font-semibold text-wood-text">{sizeLabelCm}</dd>
                </div>
                <div>
                  <dt className="text-wood-muted">ชนิดไม้</dt>
                  <dd className="font-semibold text-wood-text">
                    {selectedMaterial
                      ? `${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)`
                      : "ตามแบบมาตรฐาน"}
                  </dd>
                </div>
              </dl>
            </section>

            {/* 2. Delivery & Payment */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold text-wood-text">
                ข้อมูลจัดส่งและวิธีชำระเงิน
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs text-wood-muted">ชื่อผู้รับ</span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="ชื่อ–นามสกุล"
                    className="w-full rounded-xl border border-wood-border bg-wood-bg/50 px-3 py-2 text-sm text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-wood-muted">เบอร์โทรศัพท์</span>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="08X-XXX-XXXX"
                    className="w-full rounded-xl border border-wood-border bg-wood-bg/50 px-3 py-2 text-sm text-wood-text focus:border-wood-accent focus:outline-none"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs text-wood-muted">ที่อยู่จัดส่ง</span>
                <textarea
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="บ้านเลขที่ ถนน แขวง/ตำบล เขต/อำเภอ จังหวัด รหัสไปรษณีย์"
                  className="w-full rounded-xl border border-wood-border bg-wood-bg/50 px-3 py-2 text-sm text-wood-text focus:border-wood-accent focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => {
                  const active = paymentMethod === opt;
                  return (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium transition ${
                        active
                          ? "border-wood-accent bg-wood-soft/80 text-wood-accent-dark"
                          : "border-wood-border bg-wood-bg/40 text-wood-text hover:bg-wood-bg"
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={active}
                        onChange={() => setPaymentMethod(opt)}
                        className="accent-wood-accent"
                      />
                      <span>{opt}</span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* 3. Single Net Price */}
            <section className="rounded-2xl bg-wood-soft/60 px-4 py-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-wood-text">ราคาสุทธิ</span>
                <span className="text-2xl font-bold text-wood-accent-dark">
                  {formatThb(pricing.netPriceThb)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-wood-muted">
                ยังไม่รวมค่าขนส่งตามระยะจริง · ยืนยันยอดและกำหนดส่งก่อนชำระเงิน
              </p>
            </section>

            {pricing.isBelowRecommendedTicket && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <p className="leading-relaxed">
                  ชิ้นงานนี้ราคาต่ำกว่า 3,500 บาท ค่าขนส่งอาจคิดเป็นสัดส่วนสูงเมื่อเทียบกับตัวสินค้า
                  แนะนำสั่งรวมหลายชิ้นในออเดอร์เดียว
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 px-6 py-5">
            <p className="text-xs leading-relaxed text-wood-muted">
              คัดลอกข้อความด้านล่างส่งกลับมาที่ทางร้านเพื่อยืนยันคิวผลิตกับโรงไม้
              หรือดาวน์โหลดไฟล์ BOQ เพื่อแนบประกอบได้ทันที
            </p>

            <textarea
              ref={textareaRef}
              readOnly
              value={orderMessage}
              rows={9}
              className="w-full rounded-xl border border-wood-border bg-wood-bg/70 p-3 font-mono text-[11px] leading-relaxed text-wood-text focus:border-wood-accent focus:outline-none"
            />

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyText(orderMessage, "spec")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-semibold text-white transition hover:bg-wood-accent-dark"
              >
                {copiedSpec ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedSpec ? "คัดลอกสเปกแล้ว" : "คัดลอกสเปกคำสั่งซื้อ"}
              </button>

              <button
                type="button"
                disabled={exportingExcel}
                onClick={() => void handleExportExcel()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                {exportingExcel ? "กำลังสร้าง..." : "ดาวน์โหลด BOQ (.xlsx)"}
              </button>

              {contactUrl && (
                <a
                  href={contactUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-900 transition hover:bg-sky-100"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-sky-700" aria-hidden="true" />
                  ส่งคำสั่งซื้อทางแชท
                </a>
              )}
            </div>

            {/* Temporary collapsible Box QR for owner testing */}
            <details className="rounded-2xl border border-wood-border bg-wood-bg/40 p-3.5">
              <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-wood-text">
                <QrCode className="h-4 w-4 text-wood-accent" aria-hidden="true" />
                QR คู่มือประกอบ 3D (สำหรับแนบในกล่องสินค้า)
              </summary>
              <div className="mt-3 flex flex-col items-center gap-2.5">
                <div className="flex h-[180px] w-[180px] items-center justify-center rounded-xl border border-wood-border bg-white p-2">
                  {qrDataUri ? (
                    <img
                      src={qrDataUri}
                      alt={`QR คู่มือประกอบ 3D ${item.nameTh}`}
                      width={164}
                      height={164}
                      className="h-[164px] w-[164px]"
                    />
                  ) : qrError ? (
                    <p className="px-2 text-center text-xs text-rose-700">
                      ไม่สามารถสร้าง QR ได้
                    </p>
                  ) : (
                    <p className="text-xs text-wood-muted">กำลังสร้าง QR...</p>
                  )}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(assembly3dUrl, "link")}
                    className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft"
                  >
                    {copiedLink ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {copiedLink ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์คู่มือ"}
                  </button>
                  <button
                    type="button"
                    disabled={!qrSvg}
                    onClick={handleDownloadQrSvg}
                    className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1.5 text-xs font-semibold text-wood-text hover:bg-wood-soft disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    ดาวน์โหลด QR (.svg)
                  </button>
                </div>
              </div>
            </details>
          </div>
        )}

        {/* Footer: EXACTLY 2 buttons bottom-right */}
        <div className="flex items-center justify-end gap-2 border-t border-wood-border/70 px-6 py-4">
          {step === "review" ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-wood-border bg-wood-bg px-4 py-2 text-sm font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={() => setStep("confirmed")}
                className="rounded-xl bg-wood-accent px-5 py-2 text-sm font-semibold text-white transition hover:bg-wood-accent-dark"
              >
                ยืนยัน
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep("review")}
                className="rounded-xl border border-wood-border bg-wood-bg px-4 py-2 text-sm font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                กลับแก้ไข
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-wood-accent px-5 py-2 text-sm font-semibold text-white transition hover:bg-wood-accent-dark"
              >
                เสร็จสิ้น
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

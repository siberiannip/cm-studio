import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  QrCode,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { FurnitureThumbSvg } from "../components/FurnitureThumbSvg";
import {
  applyCustomization,
  resolveDefaultMaterialId,
} from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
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
import {
  buildAbsoluteShareUrl,
  buildCheckoutHash,
  buildFurnitureHash,
  buildManualHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

interface OrderSummaryPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onBackToDetail: (detailHash: string) => void;
  onProceedToCheckout: (checkoutHash: string) => void;
}

export function OrderSummaryPage({
  item,
  materials,
  initialQuery,
  onBackToDetail,
  onProceedToCheckout,
}: OrderSummaryPageProps) {
  const defaultCustomization = useMemo(
    () => ({
      widthMm: item.overallSizeMm.widthMm,
      depthMm: item.overallSizeMm.depthMm,
      heightMm: item.overallSizeMm.heightMm,
      materialId: resolveDefaultMaterialId(item, materials) || null,
      finishId: item.defaultFinishId ?? null,
      loadDuty: "normal" as const,
      joineryMode: "standard" as const,
    }),
    [item, materials]
  );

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
  const budget = useMemo(
    () => calculateBudget(tierPlan.shoppingList),
    [tierPlan.shoppingList]
  );
  const cutLayout = useMemo(
    () => computeCutLayout(tierPlan.cutList),
    [tierPlan.cutList]
  );
  const edgeSummary = useMemo(
    () => summarizeEdgeBanding(tierPlan.cutList, displayItem.slug),
    [tierPlan.cutList, displayItem.slug]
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

  const detailHash = useMemo(
    () => buildFurnitureHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );
  const checkoutHash = useMemo(
    () => buildCheckoutHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );
  const manualUrl = useMemo(
    () =>
      buildAbsoluteShareUrl(
        buildManualHash(item.slug, customization, defaultCustomization, materials)
      ),
    [item.slug, customization, defaultCustomization, materials]
  );

  const orderMessage = useMemo(
    () =>
      buildFlatPackOrderMessage({
        item: displayItem,
        selectedMaterial: customized.selectedMaterial,
        defaultThicknessMm: tierPlan.cutList[0]?.thicknessMm,
        loadDuty: customized.loadDuty,
        joineryMode: "standard",
        totalSheets: cutLayout.totalSheets,
        totalPieces,
        totalEdgeMeters: edgeSummary.totalMeters,
        pricing,
      }),
    [
      displayItem,
      customized.selectedMaterial,
      tierPlan.cutList,
      customized.loadDuty,
      cutLayout.totalSheets,
      totalPieces,
      edgeSummary.totalMeters,
      pricing,
    ]
  );

  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setQrError(false);

    (async () => {
      try {
        const QRCode = await import("qrcode");
        const svg = await QRCode.toString(manualUrl, {
          type: "svg",
          margin: 1,
          width: 156,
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
  }, [manualUrl]);

  const sizeLabelCm = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );
  const sizeTag = `${Math.round(displayItem.overallSizeMm.widthMm)}x${Math.round(displayItem.overallSizeMm.depthMm)}x${Math.round(displayItem.overallSizeMm.heightMm)}mm`;
  const qrDataUri = qrSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`
    : null;

  async function copyText(text: string, kind: "spec" | "link") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard errors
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
      await exportBoqExcel(displayItem, tierPlan, "cm", customized.loadCapacity, "standard");
    } finally {
      setExportingExcel(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <button
        type="button"
        onClick={() => onBackToDetail(detailHash)}
        className="no-print inline-flex items-center gap-1.5 text-sm font-medium text-wood-muted hover:text-wood-text"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        กลับไปแก้ไขสเปกสินค้า
      </button>

      {/* Centered Bag Hero */}
      <section className="space-y-3 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-wood-text sm:text-3xl">
          สรุปคำสั่งซื้อของคุณ
        </h1>
        <p className="text-lg font-semibold text-wood-accent-dark sm:text-xl">
          ยอดรวมสุทธิ {formatThb(pricing.netPriceThb)}
        </p>
        <p className="text-xs text-wood-muted sm:text-sm">
          ชิ้นไม้ตัด ปิดขอบ และเจาะรูนำครบชุด พร้อมจัดส่งแบบแพ็กแบน
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => onProceedToCheckout(checkoutHash)}
            className="inline-flex min-w-[200px] items-center justify-center rounded-xl bg-wood-accent px-8 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-wood-accent-dark"
          >
            ชำระเงิน
          </button>
        </div>
      </section>

      {/* Line Item (Bag Style with Hairlines) */}
      <section className="border-y border-wood-border py-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="w-full shrink-0 sm:w-44">
              <FurnitureThumbSvg
                item={displayItem}
                className="h-28 w-full rounded-2xl border border-wood-border/60 bg-wood-surface p-2"
              />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-wood-text">
                {displayItem.nameTh}
              </h2>
              <p className="text-xs text-wood-muted">{displayItem.nameEn}</p>
              <ul className="space-y-1 pt-1 text-xs text-wood-text sm:text-sm">
                <li>ขนาดรวม: {sizeLabelCm}</li>
                <li>
                  ชนิดไม้:{" "}
                  {customized.selectedMaterial
                    ? `${customized.selectedMaterial.nameTh} (${customized.selectedMaterial.thicknessMm} mm)`
                    : "ไม้ยางพาราประสาน"}
                </li>
                <li>
                  ระดับรับน้ำหนัก:{" "}
                  {customized.loadDuty === "heavy" ? "รับน้ำหนักสูง" : "ใช้งานทั่วไป"}
                </li>
                <li>จำนวน: 1 ชุด</li>
              </ul>
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="text-lg font-bold text-wood-text sm:text-xl">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
        </div>
      </section>

      {/* Order Totals & Secondary Checkout CTA */}
      <section className="ml-auto max-w-md space-y-3">
        <div className="flex items-center justify-between text-sm text-wood-muted">
          <span>ยอดรวมสินค้า</span>
          <span className="font-medium text-wood-text">
            {formatThb(pricing.netPriceThb)}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm text-wood-muted">
          <span>ค่าจัดส่ง</span>
          <span className="text-xs text-wood-muted">
            คิดตามระยะจริง (ยืนยันก่อนจัดส่ง)
          </span>
        </div>
        <div className="border-t border-wood-border pt-3">
          <div className="flex items-baseline justify-between">
            <span className="text-base font-bold text-wood-text">ยอดรวมสุทธิ</span>
            <span className="text-2xl font-bold text-wood-accent-dark">
              {formatThb(pricing.netPriceThb)}
            </span>
          </div>
        </div>

        {pricing.isBelowRecommendedTicket && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p className="leading-relaxed">
              ชิ้นงานนี้ราคาต่ำกว่า 3,500 บาท ค่าขนส่งอาจคิดเป็นสัดส่วนสูงเมื่อเทียบกับตัวสินค้า
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => onProceedToCheckout(checkoutHash)}
          className="mt-2 inline-flex w-full items-center justify-center rounded-xl bg-wood-accent px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-wood-accent-dark"
        >
          ชำระเงิน
        </button>
      </section>

      {/* Spec Copy, BOQ Download & Manual QR (kept on Order Summary page) */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-bold text-wood-text">
                เอกสารสเปกและ BOQ
              </h3>
              <p className="mt-0.5 text-xs text-wood-muted">
                คัดลอกสเปกหรือดาวน์โหลดไฟล์ BOQ Excel สำหรับประสานงานสั่งตัดกับโรงไม้
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyText(orderMessage, "spec")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                {copiedSpec ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedSpec ? "คัดลอกสเปกแล้ว" : "คัดลอกสเปก"}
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
            </div>
          </div>

          {/* Box QR Manual 3D */}
          <div className="flex flex-col items-center gap-2 rounded-xl border border-wood-border bg-wood-bg/50 p-3.5 text-center sm:min-w-[210px]">
            <p className="inline-flex items-center gap-1.5 text-xs font-bold text-wood-text">
              <QrCode className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
              QR คู่มือประกอบ 3D
            </p>
            <div className="flex h-[144px] w-[144px] items-center justify-center rounded-lg border border-wood-border bg-white p-1.5">
              {qrDataUri ? (
                <img
                  src={qrDataUri}
                  alt={`QR คู่มือประกอบ 3D ${displayItem.nameTh}`}
                  width={132}
                  height={132}
                  className="h-[132px] w-[132px]"
                />
              ) : qrError ? (
                <p className="px-2 text-[11px] text-rose-700">ไม่สามารถสร้าง QR ได้</p>
              ) : (
                <p className="text-[11px] text-wood-muted">กำลังสร้าง QR...</p>
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                onClick={() => void copyText(manualUrl, "link")}
                className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1 text-[11px] font-semibold text-wood-text hover:bg-wood-soft"
              >
                {copiedLink ? (
                  <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3" aria-hidden="true" />
                )}
                {copiedLink ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
              </button>
              <button
                type="button"
                disabled={!qrSvg}
                onClick={handleDownloadQrSvg}
                className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1 text-[11px] font-semibold text-wood-text hover:bg-wood-soft disabled:opacity-40"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                ดาวน์โหลด QR
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

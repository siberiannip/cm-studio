import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { FurnitureThumbSvg } from "../components/FurnitureThumbSvg";
import {
  applyCustomization,
  resolveDefaultMaterialId,
} from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
import { ENABLE_CHECKOUT, ORDER_CONTACT_URL } from "../lib/featureFlags";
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
  buildCheckoutHash,
  buildFurnitureHash,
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
    [
      budget.minThb,
      budget.maxThb,
      cutLayout.totalSheets,
      edgeSummary.totalMeters,
      totalPieces,
    ]
  );

  const detailHash = useMemo(
    () =>
      buildFurnitureHash(
        item.slug,
        customization,
        defaultCustomization,
        materials
      ),
    [item.slug, customization, defaultCustomization, materials]
  );
  const checkoutHash = useMemo(
    () =>
      buildCheckoutHash(
        item.slug,
        customization,
        defaultCustomization,
        materials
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
        pricingMode: ENABLE_CHECKOUT ? "order" : "quote",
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

  const [copiedSpec, setCopiedSpec] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const sizeLabelCm = formatOverallSize(
    displayItem.overallSizeMm.widthMm,
    displayItem.overallSizeMm.depthMm,
    displayItem.overallSizeMm.heightMm,
    "cm"
  );

  async function handleCopySpec() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(orderMessage);
    } catch {
      setCopyError(true);
      return;
    }
    setCopiedSpec(true);
    window.setTimeout(() => setCopiedSpec(false), 2500);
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
      <section className="text-center">
        <h1 className="text-2xl font-bold tracking-tight text-wood-text sm:text-3xl">
          {ENABLE_CHECKOUT ? "สรุปคำสั่งซื้อของคุณ" : "สรุปสเปกและราคาประเมิน"}
        </h1>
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
                  {customized.loadDuty === "heavy"
                    ? "รับน้ำหนักสูง"
                    : "ใช้งานทั่วไป"}
                </li>
                <li>จำนวน: 1 ชุด</li>
              </ul>
            </div>
          </div>

          <div className="shrink-0 text-left sm:text-right">
            <p className="text-lg font-bold text-wood-text sm:text-xl">
              {formatThb(pricing.netPriceThb)}
            </p>
            {!ENABLE_CHECKOUT && (
              <p className="mt-0.5 text-[11px] text-wood-muted">
                ราคาประเมินเบื้องต้น
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Order Totals & CTA */}
      <section className="ml-auto max-w-md space-y-3">
        <div className="flex items-center justify-between text-sm text-wood-muted">
          <span>{ENABLE_CHECKOUT ? "ยอดรวมสินค้า" : "ราคาสินค้าประเมิน"}</span>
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
            <span className="text-base font-bold text-wood-text">
              {ENABLE_CHECKOUT ? "ยอดรวมสุทธิ" : "ราคาประเมินเบื้องต้น"}
            </span>
            <span className="text-2xl font-bold text-wood-accent-dark">
              {formatThb(pricing.netPriceThb)}
            </span>
          </div>
          {!ENABLE_CHECKOUT && (
            <p className="mt-1.5 text-xs leading-relaxed text-wood-muted">
              ยังไม่รวมค่าจัดส่ง · รอโรงไม้ยืนยันราคาตัดจริงและระยะเวลาผลิตก่อนชำระเงิน
            </p>
          )}
        </div>

        {pricing.isBelowRecommendedTicket && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              ชิ้นงานนี้ราคาต่ำกว่า 3,500 บาท ค่าขนส่งอาจคิดเป็นสัดส่วนสูงเมื่อเทียบกับตัวสินค้า
            </p>
          </div>
        )}

        {copyError && (
          <p className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900">
            ไม่สามารถคัดลอกลงคลิปบอร์ดได้อัตโนมัติ กรุณาตรวจสอบสิทธิ์ของเบราว์เซอร์แล้วลองใหม่
          </p>
        )}

        {ENABLE_CHECKOUT ? (
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={() => onProceedToCheckout(checkoutHash)}
              className="inline-flex w-full items-center justify-center rounded-xl bg-wood-accent px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-wood-accent-dark"
            >
              ชำระเงิน
            </button>
            <button
              type="button"
              onClick={() => void handleCopySpec()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              {copiedSpec ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {copiedSpec ? "คัดลอกสเปกแล้ว" : "คัดลอกสเปก"}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => void handleCopySpec()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-wood-accent px-6 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-wood-accent-dark"
            >
              {copiedSpec ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedSpec
                ? "คัดลอกสเปกแล้ว"
                : "คัดลอกสเปกเพื่อขอใบยืนยันราคา"}
            </button>
            {ORDER_CONTACT_URL && (
              <a
                href={ORDER_CONTACT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                ส่งสเปกให้ทางร้าน
              </a>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

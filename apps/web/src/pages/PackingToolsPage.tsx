import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileDown,
  FileText,
  QrCode,
} from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import {
  applyCustomization,
  resolveDefaultMaterialId,
} from "../lib/customizer";
import {
  buildProductSpecCopyText,
  buildWoodPartDetailRows,
  exportBoqPdf,
} from "../lib/exportBoqPdf";
import { computeFlatPackSummary } from "../lib/flatPackPricing";
import {
  getStandaloneProductDoc,
  resolveStandaloneDocUrl,
} from "../lib/standaloneDocs";
import {
  buildAbsoluteShareUrl,
  buildManualHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

interface PackingToolsPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onOpenManual: (manualHash: string) => void;
  onSwitchItem?: (slug: string) => void;
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

export function PackingToolsPage({
  item,
  materials,
  initialQuery,
  onOpenManual,
}: PackingToolsPageProps) {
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

  const hasOrderOverride = Boolean(
    initialQuery &&
      (initialQuery.widthMm !== undefined ||
        initialQuery.depthMm !== undefined ||
        initialQuery.heightMm !== undefined ||
        initialQuery.materialKey !== undefined ||
        initialQuery.loadDuty !== undefined)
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
  const { budget, cutLayout, edgeSummary, totalPieces, pricing } = useMemo(
    () => computeFlatPackSummary(displayItem, tierPlan, customized.selectedMaterial),
    [displayItem, tierPlan, customized.selectedMaterial]
  );

  const partRows = useMemo(
    () =>
      buildWoodPartDetailRows(
        tierPlan.cutList,
        customized.selectedMaterial,
        edgeSummary
      ),
    [tierPlan.cutList, customized.selectedMaterial, edgeSummary]
  );

  const productSpecCopyText = useMemo(
    () =>
      buildProductSpecCopyText({
        item: displayItem,
        selectedMaterial: customized.selectedMaterial,
        partRows,
        totalPieces,
        totalSheets: cutLayout.totalSheets,
        totalEdgeMeters: edgeSummary.totalMeters,
      }),
    [
      displayItem,
      customized.selectedMaterial,
      partRows,
      totalPieces,
      cutLayout.totalSheets,
      edgeSummary.totalMeters,
    ]
  );

  const manualHash = useMemo(
    () => buildManualHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );
  const manualUrl = useMemo(() => buildAbsoluteShareUrl(manualHash), [manualHash]);

  const standaloneDoc = getStandaloneProductDoc(item.slug);
  const adminSpecUrl = standaloneDoc?.adminSpecHtmlPath
    ? resolveStandaloneDocUrl(standaloneDoc.adminSpecHtmlPath)
    : null;

  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);
  const [copiedSpec, setCopiedSpec] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [pdfBlocked, setPdfBlocked] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setQrError(false);

    (async () => {
      try {
        const QRCode = await import("qrcode");
        const svg = await QRCode.toString(manualUrl, {
          type: "svg",
          margin: 1,
          width: 180,
          color: { dark: "#241b14", light: "#ffffff" },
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

  const qrDataUri = qrSvg
    ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(qrSvg)}`
    : null;

  async function copyText(text: string, kind: "spec" | "link") {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopyError(true);
      return;
    }
    if (kind === "spec") {
      setCopiedSpec(true);
      window.setTimeout(() => setCopiedSpec(false), 2500);
    } else {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    }
  }

  function handleExportPdf() {
    setPdfBlocked(false);
    const opened = exportBoqPdf({
      item: displayItem,
      tierPlan,
      selectedMaterial: customized.selectedMaterial,
      partRows,
      totalPieces,
      totalSheets: cutLayout.totalSheets,
      totalEdgeMeters: edgeSummary.totalMeters,
      budget,
      pricing,
    });
    if (!opened) {
      setPdfBlocked(true);
    }
  }

  const mainMaterialLabel = customized.selectedMaterial
    ? `${customized.selectedMaterial.nameTh} (${customized.selectedMaterial.thicknessMm} mm)`
    : "ไม้ตามแบบมาตรฐาน";

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Compact Read-Only Order Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-wood-border bg-wood-soft/75 px-4 py-3">
        <div>
          <h1 className="text-sm font-bold text-wood-text sm:text-base">
            {displayItem.nameTh}
          </h1>
          <p className="text-[11px] text-wood-muted">
            {hasOrderOverride
              ? "สเปกอัตโนมัติจากคิวออเดอร์ (อ่านอย่างเดียว)"
              : "สเปกมาตรฐานของสินค้า (อ่านอย่างเดียว)"}
          </p>
        </div>
        <span className="rounded-full border border-wood-border bg-wood-surface px-3 py-1 text-[11px] font-semibold text-wood-accent-dark">
          {hasOrderOverride ? "จากออเดอร์ลูกค้า" : "ค่าเริ่มต้น"}
        </span>
      </div>

      {copyError && (
        <p className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
          ไม่สามารถคัดลอกลงคลิปบอร์ดได้อัตโนมัติ กรุณาตรวจสอบสิทธิ์ของเบราว์เซอร์แล้วลองใหม่
        </p>
      )}

      {pdfBlocked && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-950">
          เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้แล้วกดดาวน์โหลด BOQ (.pdf) อีกครั้ง
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.28fr_0.92fr] lg:items-start">
        {/* 1. ข้อมูลสินค้า (Centered Header, Top-Right Copy Button, Read-Only Specs & Full Wood Breakdown) */}
        <section className="relative flex flex-col items-center space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div aria-hidden="true" />
            <h2 className="text-center text-base font-bold text-wood-text">
              1. ข้อมูลสินค้า
            </h2>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void copyText(productSpecCopyText, "spec")}
                className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-[11px] font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                {copiedSpec ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copiedSpec ? "คัดลอกแล้ว" : "คัดลอก"}
              </button>
            </div>
          </div>

          {/* Read-Only Overall Dimensions Summary */}
          <div className="w-full space-y-3 rounded-xl border border-wood-border bg-wood-bg/70 p-3.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-wood-muted">ขนาดรวมสินค้า (cm)</span>
              <span className="text-wood-muted">
                {hasOrderOverride ? "ล็อกตามออเดอร์" : "ขนาดมาตรฐาน"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "กว้าง", value: fmtCm(displayItem.overallSizeMm.widthMm) },
                { label: "ลึก", value: fmtCm(displayItem.overallSizeMm.depthMm) },
                { label: "สูง", value: fmtCm(displayItem.overallSizeMm.heightMm) },
              ].map((dim) => (
                <div
                  key={dim.label}
                  className="rounded-xl border border-wood-border bg-wood-surface px-2.5 py-2 text-center"
                >
                  <span className="block text-[10px] text-wood-muted">{dim.label}</span>
                  <span className="tabular-nums mt-0.5 block text-sm font-bold text-wood-text">
                    {dim.value} cm
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-0.5 border-t border-wood-border/70 pt-2.5 text-left text-xs">
              <p className="font-semibold text-wood-text">
                วัสดุหลัก: {mainMaterialLabel}
              </p>
              <p className="text-[11px] text-wood-muted">
                รวม {totalPieces} ชิ้น · แผ่น 122×244 cm ({cutLayout.totalSheets} แผ่น) · ปิดขอบ PVC {edgeSummary.totalMeters.toFixed(1)} ม.
              </p>
            </div>
          </div>

          {/* Detailed Wood Breakdown: Material, Size, Qty, Laminate/Melamine & Edge Banding */}
          <div className="w-full space-y-2 text-left">
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-bold text-wood-text">
                รายการไม้ ผิวลามิเนต และการปิดขอบ
              </h3>
              <span className="text-[11px] text-wood-muted">
                {partRows.length} รายการ ({totalPieces} ชิ้น)
              </span>
            </div>

            <div className="overflow-hidden rounded-xl border border-wood-border divide-y divide-wood-border/70">
              {partRows.map((part, idx) => (
                <div
                  key={part.partId}
                  className={`px-3 py-2.5 ${idx % 2 === 0 ? "bg-wood-surface" : "bg-wood-bg/45"}`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-wood-soft px-1 text-[10px] font-bold text-wood-accent-dark">
                        {part.code}
                      </span>
                      <span className="truncate text-xs font-semibold text-wood-text">
                        {part.partName}
                      </span>
                    </div>
                    <span className="tabular-nums shrink-0 text-[11px] font-bold text-wood-text">
                      {part.widthCm} × {part.lengthCm} cm (×{part.qty})
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-wood-muted">
                    {part.woodTypeTh} · {part.surfaceFinishTh} · {part.edgeBandingTh}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Card 1 Actions: BOQ PDF + Factory Blueprint */}
          <div className="flex w-full flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              ดาวน์โหลด BOQ (.pdf)
            </button>
            {adminSpecUrl ? (
              <a
                href={adminSpecUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                <FileText className="h-4 w-4 text-wood-accent" aria-hidden="true" />
                แบบสเปกโรงไม้
                <ExternalLink className="h-3.5 w-3.5 text-wood-muted" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="รุ่นนี้ยังไม่มีแบบสเปกโรงไม้ A4 แยกเฉพาะรุ่น — ใช้ไฟล์ BOQ (.pdf) ด้านบนแทนได้"
                className="inline-flex w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-4 py-2.5 text-xs font-semibold text-wood-muted opacity-65"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                แบบสเปกโรงไม้ (ยังไม่มีไฟล์เฉพาะรุ่น)
              </button>
            )}
          </div>
        </section>

        {/* 2. QR คู่มือประกอบ (NO "3D", NO Download QR button, 2 Split Buttons) */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-wood-border bg-wood-surface p-5 text-center sm:p-6">
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-wood-text">
              <QrCode className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
              2. QR คู่มือประกอบ
            </h2>
            <p className="mt-1 text-xs text-wood-muted">
              สแกนเพื่อเปิดคู่มือประกอบที่ปรับสัดส่วนตามออเดอร์นี้
            </p>
          </div>

          <div className="flex h-[176px] w-[176px] items-center justify-center rounded-xl border border-wood-border bg-white p-2">
            {qrDataUri ? (
              <img
                src={qrDataUri}
                alt={`QR คู่มือประกอบ ${displayItem.nameTh}`}
                width={160}
                height={160}
                className="h-[160px] w-[160px]"
              />
            ) : qrError ? (
              <p className="px-2 text-xs text-rose-700">ไม่สามารถสร้าง QR ได้</p>
            ) : (
              <p className="text-xs text-wood-muted">กำลังสร้าง QR...</p>
            )}
          </div>

          <div className="flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={() => onOpenManual(manualHash)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              เปิดคู่มือประกอบ
            </button>
            <button
              type="button"
              onClick={() => void copyText(manualUrl, "link")}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedLink ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์คู่มือ"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

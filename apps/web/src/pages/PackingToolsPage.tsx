import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Copy,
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
  buildAbsoluteShareUrl,
  buildManualHash,
  buildSpecHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

interface PackingToolsPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onOpenManual: (manualHash: string) => void;
  onOpenSpec: (specHash: string) => void;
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
  onOpenSpec,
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
  const specHash = useMemo(
    () => buildSpecHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );
  const manualUrl = useMemo(() => buildAbsoluteShareUrl(manualHash), [manualHash]);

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
    : "ไม้ตามแบบ";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {/* Compact Product Strip (Figma 06) */}
      <div className="rounded-2xl border border-wood-border bg-wood-soft/75 px-4 py-3">
        <h1 className="text-sm font-bold text-wood-text sm:text-base">
          {displayItem.nameTh}
        </h1>
      </div>

      {copyError && (
        <p className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs text-rose-900">
          ไม่สามารถคัดลอกลงคลิปบอร์ดได้
        </p>
      )}

      {pdfBlocked && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
          เบราว์เซอร์บล็อกป๊อปอัป กรุณาอนุญาตแล้วกด BOQ (PDF) อีกครั้ง
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.28fr_0.92fr] lg:items-start">
        {/* Card 1: ข้อมูลสินค้า */}
        <section className="flex flex-col items-center space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5">
          <div className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div aria-hidden="true" />
            <h2 className="text-center text-base font-bold text-wood-text">
              ข้อมูลสินค้า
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

          {/* Read-Only Dimensions Summary */}
          <div className="w-full space-y-2.5 rounded-xl border border-wood-border bg-wood-bg/70 p-3.5">
            <span className="block text-[11px] font-semibold text-wood-muted">
              ขนาด (cm)
            </span>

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

            <div className="space-y-0.5 border-t border-wood-border/70 pt-2 text-left text-xs">
              <p className="font-semibold text-wood-text">{mainMaterialLabel}</p>
              <p className="text-[11px] text-wood-muted">
                {totalPieces} ชิ้น · {cutLayout.totalSheets} แผ่น · ขอบ PVC {edgeSummary.totalMeters.toFixed(1)} ม.
              </p>
            </div>
          </div>

          {/* Wood Parts List */}
          <div className="w-full space-y-2 text-left">
            <div className="flex items-center justify-between text-xs">
              <h3 className="font-bold text-wood-text">รายการไม้</h3>
              <span className="text-[11px] text-wood-muted">{totalPieces} ชิ้น</span>
            </div>

            <div className="divide-y divide-wood-border/70 overflow-hidden rounded-xl border border-wood-border">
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
                  <p className="mt-0.5 text-[10.5px] text-wood-muted">
                    {part.woodTypeTh} · {part.surfaceFinishTh} · {part.edgeBandingTh}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Actions: BOQ (PDF) + แบบสเปกโรงไม้ (-> #/spec/:slug) */}
          <div className="flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              BOQ (PDF)
            </button>
            <button
              type="button"
              onClick={() => onOpenSpec(specHash)}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              <FileText className="h-4 w-4 text-wood-accent" aria-hidden="true" />
              แบบสเปกโรงไม้
            </button>
          </div>
        </section>

        {/* Card 2: QR คู่มือประกอบ (NO description!) */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-wood-border bg-wood-surface p-5 text-center">
          <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-wood-text">
            <QrCode className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
            QR คู่มือประกอบ
          </h2>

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
              <p className="px-2 text-xs text-rose-700">สร้าง QR ไม่สำเร็จ</p>
            ) : (
              <p className="text-xs text-wood-muted">กำลังสร้าง...</p>
            )}
          </div>

          <div className="flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={() => onOpenManual(manualHash)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              เปิดคู่มือประกอบ
            </button>
            <button
              type="button"
              onClick={() => void copyText(manualUrl, "link")}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              {copiedLink ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedLink ? "คัดลอกแล้ว" : "คัดลอกลิงก์"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

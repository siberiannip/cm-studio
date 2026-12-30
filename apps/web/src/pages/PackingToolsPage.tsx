import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  QrCode,
  SlidersHorizontal,
} from "lucide-react";
import type { FurnitureItem, LoadDuty, MaterialOption } from "@cm-studio/shared";
import { CATALOG_ITEMS } from "../data";
import {
  applyCustomization,
  resolveDefaultMaterialId,
  type CustomizationState,
} from "../lib/customizer";
import { exportBoqExcel } from "../lib/exportBoqExcel";
import {
  buildFlatPackOrderMessage,
  computeFlatPackSummary,
} from "../lib/flatPackPricing";
import { formatOverallSize, formatThb } from "../lib/format";
import {
  buildAbsoluteShareUrl,
  buildManualHash,
  buildPackingHash,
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

export function PackingToolsPage({
  item,
  materials,
  initialQuery,
  onOpenManual,
  onSwitchItem,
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

  const [customization, setCustomization] = useState<CustomizationState>(() =>
    resolveStorefrontCustomization(item, materials, initialQuery)
  );
  const [dimDrafts, setDimDrafts] = useState({
    widthMm: String(Math.round(customization.widthMm / 10)),
    depthMm: String(Math.round(customization.depthMm / 10)),
    heightMm: String(Math.round(customization.heightMm / 10)),
  });

  useEffect(() => {
    const resolved = resolveStorefrontCustomization(item, materials, initialQuery);
    setCustomization(resolved);
    setDimDrafts({
      widthMm: String(Math.round(resolved.widthMm / 10)),
      depthMm: String(Math.round(resolved.depthMm / 10)),
      heightMm: String(Math.round(resolved.heightMm / 10)),
    });
    // Sync when switching item slug
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);

  useEffect(() => {
    const nextHash = buildPackingHash(
      item.slug,
      customization,
      defaultCustomization,
      materials
    );
    const fullHash = `#${nextHash}`;
    if (window.location.hash !== fullHash) {
      window.history.replaceState(null, "", fullHash);
    }
  }, [item.slug, customization, defaultCustomization, materials]);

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

  const manualHash = useMemo(
    () => buildManualHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );
  const manualUrl = useMemo(() => buildAbsoluteShareUrl(manualHash), [manualHash]);

  const woodshopSpec = useMemo(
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
        pricingMode: "quote",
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
  const [copyError, setCopyError] = useState(false);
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
      await exportBoqExcel(
        displayItem,
        tierPlan,
        "cm",
        customized.loadCapacity,
        "standard"
      );
    } finally {
      setExportingExcel(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="rounded-2xl border border-amber-300/80 bg-amber-50/70 p-5 sm:p-6">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/70 px-3 py-1 text-xs font-semibold text-amber-950">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          หน้าลับฝั่งเจ้าของร้าน · สำหรับส่งโรงไม้และแพ็กกล่อง
        </p>
        <h1 className="mt-3 text-xl font-bold text-wood-text sm:text-2xl">
          {displayItem.nameTh}
        </h1>
        <p className="text-xs text-wood-muted">
          {displayItem.nameEn} · {sizeLabelCm} ·{" "}
          {customized.selectedMaterial
            ? `${customized.selectedMaterial.nameTh} (${customized.selectedMaterial.thicknessMm} mm)`
            : "ไม้ยางพาราประสาน"}
        </p>
      </header>

      {copyError && (
        <p className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
          ไม่สามารถคัดลอกลงคลิปบอร์ดได้อัตโนมัติ กรุณาตรวจสอบสิทธิ์ของเบราว์เซอร์แล้วลองใหม่
        </p>
      )}

      {/* Owner Quick Spec Editor (no manual URL editing needed) */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <h2 className="flex items-center gap-1.5 text-sm font-bold text-wood-text">
          <SlidersHorizontal className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          ปรับสเปกตามออเดอร์ลูกค้า (อัปเดต BOQ & QR ทันที)
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {onSwitchItem && (
            <label className="block text-xs">
              <span className="font-semibold text-wood-muted">แบบเฟอร์นิเจอร์</span>
              <select
                value={item.slug}
                onChange={(e) => onSwitchItem(e.target.value)}
                className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-xs font-semibold text-wood-text"
              >
                {CATALOG_ITEMS.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nameTh}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-3 gap-1.5 text-xs">
            {(
              [
                { key: "widthMm", label: "กว้าง (cm)" },
                { key: "depthMm", label: "ลึก (cm)" },
                { key: "heightMm", label: "สูง (cm)" },
              ] as const
            ).map((d) => (
              <label key={d.key} className="block">
                <span className="block truncate text-[11px] font-semibold text-wood-muted">
                  {d.label}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  step={1}
                  value={dimDrafts[d.key]}
                  onChange={(e) => {
                    const nextText = e.target.value;
                    setDimDrafts((prev) => ({ ...prev, [d.key]: nextText }));
                    const cm = Number(nextText);
                    if (Number.isFinite(cm) && cm >= 15 && cm <= 240) {
                      setCustomization((prev) => ({
                        ...prev,
                        [d.key]: Math.round(cm * 10),
                      }));
                    }
                  }}
                  onBlur={(e) => {
                    const cm = Number(e.target.value);
                    if (Number.isFinite(cm) && cm > 0) {
                      const nextMm = Math.round(cm * 10);
                      setCustomization((prev) => ({ ...prev, [d.key]: nextMm }));
                      setDimDrafts((prev) => ({
                        ...prev,
                        [d.key]: String(
                          Math.round(
                            Math.min(
                              customized.bounds[
                                d.key === "widthMm"
                                  ? "maxWidthMm"
                                  : d.key === "depthMm"
                                    ? "maxDepthMm"
                                    : "maxHeightMm"
                              ],
                              Math.max(
                                customized.bounds[
                                  d.key === "widthMm"
                                    ? "minWidthMm"
                                    : d.key === "depthMm"
                                      ? "minDepthMm"
                                      : "minHeightMm"
                                ],
                                nextMm
                              )
                            ) / 10
                          )
                        ),
                      }));
                    } else {
                      setDimDrafts((prev) => ({
                        ...prev,
                        [d.key]: String(Math.round(displayItem.overallSizeMm[d.key] / 10)),
                      }));
                    }
                  }}
                  className="tabular-nums mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-2 py-2 font-mono text-xs font-bold text-wood-text"
                />
              </label>
            ))}
          </div>

          <label className="block text-xs">
            <span className="font-semibold text-wood-muted">ชนิดไม้</span>
            <select
              value={customization.materialId ?? ""}
              onChange={(e) =>
                setCustomization((prev) => ({
                  ...prev,
                  materialId: e.target.value || null,
                }))
              }
              className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-xs font-semibold text-wood-text"
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nameTh} ({m.thicknessMm} mm)
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs">
            <span className="font-semibold text-wood-muted">ระดับรับน้ำหนัก</span>
            <select
              value={customization.loadDuty}
              onChange={(e) =>
                setCustomization((prev) => ({
                  ...prev,
                  loadDuty: e.target.value as LoadDuty,
                }))
              }
              className="mt-1 w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-xs font-semibold text-wood-text"
            >
              <option value="normal">ใช้งานทั่วไป</option>
              <option value="heavy">รับน้ำหนักสูง (เสริมโครง)</option>
            </select>
          </label>
        </div>

        {pricing.isBelowRecommendedTicket && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p>
              <strong>Owner Margin Note:</strong> ยอดขายประเมินต่ำกว่า 3,500 บาท ควรเช็กสัดส่วนค่าขนส่งและค่าเตรียมชุดก่อนยืนยันราคา
            </p>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* Woodshop Spec & BOQ Export */}
        <section className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-6">
          <div>
            <h2 className="text-base font-bold text-wood-text">
              1. ไฟล์และสเปกส่งโรงตัดไม้
            </h2>
            <p className="mt-1 text-xs text-wood-muted">
              ใช้ส่งขอใบเสนอราคาหรือสั่งตัดกับโรงไม้พาร์ทเนอร์ (BOQ 3 ชีต: BOQ, Cut List + ปิดขอบ PVC, ระยะเจาะ)
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-2.5 rounded-xl border border-wood-border bg-wood-bg/60 p-3.5 text-xs">
            <div>
              <dt className="text-wood-muted">ปริมาณงานตัด</dt>
              <dd className="mt-0.5 font-semibold text-wood-text">
                {totalPieces} ชิ้น / {cutLayout.totalSheets} แผ่น (122×244 cm)
              </dd>
            </div>
            <div>
              <dt className="text-wood-muted">ปิดขอบ PVC รวม</dt>
              <dd className="mt-0.5 font-semibold text-wood-text">
                {edgeSummary.totalMeters.toFixed(1)} เมตร
              </dd>
            </div>
            <div>
              <dt className="text-wood-muted">ต้นทุนวัสดุประมาณการ</dt>
              <dd className="mt-0.5 font-semibold text-wood-text">
                {formatThb(budget.minThb)} – {formatThb(budget.maxThb)}
              </dd>
            </div>
            <div>
              <dt className="text-wood-muted">ราคาขายประเมิน (Phase 0)</dt>
              <dd className="mt-0.5 font-semibold text-wood-accent-dark">
                {formatThb(pricing.netPriceThb)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => void handleExportExcel()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:opacity-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              {exportingExcel ? "กำลังสร้าง..." : "ดาวน์โหลด BOQ (.xlsx)"}
            </button>
            <button
              type="button"
              onClick={() => void copyText(woodshopSpec, "spec")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              {copiedSpec ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              {copiedSpec ? "คัดลอกสเปกแล้ว" : "คัดลอกสเปกส่งโรงไม้"}
            </button>
          </div>
        </section>

        {/* Box QR Manual 3D */}
        <section className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-wood-border bg-wood-surface p-5 text-center sm:p-6">
          <div>
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-wood-text">
              <QrCode className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
              2. QR คู่มือประกอบ 3D (สำหรับแปะในกล่อง)
            </h2>
            <p className="mt-1 text-xs text-wood-muted">
              ลิงก์นี้ไม่แสดงบนหน้าร้าน — พิมพ์ใส่กล่องเฉพาะลูกค้าที่สั่งซื้อเท่านั้น
            </p>
          </div>

          <div className="flex h-[176px] w-[176px] items-center justify-center rounded-xl border border-wood-border bg-white p-2">
            {qrDataUri ? (
              <img
                src={qrDataUri}
                alt={`QR คู่มือประกอบ 3D ${displayItem.nameTh}`}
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

          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              disabled={!qrSvg}
              onClick={handleDownloadQrSvg}
              className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-wood-accent-dark disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              ดาวน์โหลด QR (.svg)
            </button>
            <button
              type="button"
              onClick={() => void copyText(manualUrl, "link")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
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
              onClick={() => onOpenManual(manualHash)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              ตรวจหน้าคู่มือ
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

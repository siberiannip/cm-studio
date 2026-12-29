import { useMemo, useState } from "react";
import { CheckCircle2, Package, PackageCheck, Scissors } from "lucide-react";
import type {
  FurnitureItem,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import { getPartCode } from "../lib/customizer";
import { inferEdgeBanding, type EdgeBandingSummary } from "../lib/edgeBanding";
import { ENABLE_CHECKOUT } from "../lib/featureFlags";
import type { FlatPackPriceEstimate } from "../lib/flatPackPricing";
import {
  formatPartDimensions,
  formatThb,
  getTotalCutPieces,
} from "../lib/format";

export type StorefrontTabKey = "included" | "cutlist";

interface ActionableTabsProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  selectedMaterial: MaterialOption | null;
  edgeSummary?: EdgeBandingSummary;
  pricing: FlatPackPriceEstimate;
  boxHardwareDetailTh: string;
  onBuyNow: () => void;
}

export function ActionableTabs({
  item,
  tierPlan,
  selectedMaterial,
  edgeSummary,
  pricing,
  boxHardwareDetailTh,
  onBuyNow,
}: ActionableTabsProps) {
  const [activeTab, setActiveTab] = useState<StorefrontTabKey>("included");
  const totalPieces = useMemo(
    () => getTotalCutPieces(tierPlan.cutList),
    [tierPlan.cutList]
  );

  const lastPartCode = getPartCode(Math.max(0, tierPlan.cutList.length - 1));
  const materialLabel = selectedMaterial
    ? `${selectedMaterial.nameTh} (หนา ${selectedMaterial.thicknessMm} mm)`
    : "ไม้ตามสเปกที่เลือก";

  const includedItems = [
    {
      title: `ชุดแผ่นไม้ตัดตามขนาดและปิดขอบ PVC เรียบร้อย (${totalPieces} ชิ้น)`,
      detail: `${materialLabel} · ติดสติ๊กเกอร์รหัส A–${lastPartCode} ครบทุกแผ่น`,
    },
    {
      title: "เจาะรูนำพร้อมประกอบครบทุกจุด",
      detail: "เตรียมตำแหน่งประกอบไว้ให้แล้ว ไม่ต้องใช้สว่านหรือวัดเจาะเองที่บ้าน",
    },
    {
      title: "ชุดสกรู ฟิตติ้ง และประแจหกเหลี่ยมพร้อมประกอบ",
      detail: boxHardwareDetailTh,
    },
    {
      title: "QR Code คู่มือประกอบ 3D ทีละขั้นเฉพาะชิ้นของคุณ",
      detail: "แนบมาในกล่อง สแกนเปิดดูบนมือถือพร้อมภาพ 3D หมุนได้ทุกมุม",
    },
  ];

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="ข้อมูลสินค้า">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "included"}
            onClick={() => setActiveTab("included")}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "included"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            สิ่งที่จะได้รับในกล่อง
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cutlist"}
            onClick={() => setActiveTab("cutlist")}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "cutlist"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <Scissors className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            รายการชิ้นไม้ ({totalPieces})
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
          <div className="text-left sm:text-right">
            <p className="text-[11px] font-medium text-wood-muted">
              {ENABLE_CHECKOUT ? "ราคาชุดพร้อมประกอบ" : "ราคาประเมินเบื้องต้น"}
            </p>
            <p className="text-lg font-extrabold leading-tight text-wood-accent-dark">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
          <button
            type="button"
            onClick={onBuyNow}
            className="no-print inline-flex items-center justify-center gap-1.5 rounded-xl bg-wood-accent px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-accent-dark sm:text-sm"
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            {ENABLE_CHECKOUT ? "สั่งซื้อ" : "สรุปสเปกและขอราคา"}
          </button>
        </div>
      </div>

      {/* Box Contents Tab (Single consistent kit price, no raw material cost leak) */}
      {activeTab === "included" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {includedItems.map((entry) => (
              <div
                key={entry.title}
                className="flex items-start gap-2.5 rounded-xl border border-wood-border/80 bg-wood-bg/45 p-3.5"
              >
                <CheckCircle2
                  className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-700"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-wood-text">{entry.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-wood-muted">
                    {entry.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-wood-border bg-wood-soft/45 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-wood-text">
                {ENABLE_CHECKOUT
                  ? "ยอดรวมชุดพร้อมประกอบ"
                  : "ราคาประเมินชุดพร้อมประกอบเบื้องต้น"}
              </p>
              <p className="text-xs text-wood-muted">
                {ENABLE_CHECKOUT
                  ? "ยังไม่รวมค่าขนส่งตามระยะทางจริง"
                  : "ยังไม่รวมค่าขนส่งตามระยะทางจริง · ยืนยันราคาตัดจริงจากโรงไม้ก่อนชำระเงิน"}
              </p>
            </div>
            <p className="text-xl font-extrabold text-wood-accent-dark">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
        </div>
      )}

      {/* Cut List Tab (cm only) */}
      {activeTab === "cutlist" && (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-wood-border text-xs text-wood-muted">
                  <th className="py-2 pr-2 font-semibold">รหัส</th>
                  <th className="py-2 pr-3 font-semibold">ชิ้นส่วน</th>
                  <th className="px-3 py-2 font-semibold">วัสดุ</th>
                  <th className="px-3 py-2 font-semibold">ขนาด (ก × ย × หนา)</th>
                  <th className="px-3 py-2 text-center font-semibold">จำนวน</th>
                  <th className="px-3 py-2 text-center font-semibold">ปิดขอบ PVC</th>
                  <th className="py-2 pl-3 font-semibold">หมายเหตุ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {tierPlan.cutList.map((part, idx) => {
                  const code = getPartCode(idx);
                  const edgeSpec =
                    edgeSummary?.byPartId[part.id] ??
                    inferEdgeBanding(part, item.slug);
                  return (
                    <tr key={part.id} className="hover:bg-wood-bg/60">
                      <td className="py-2.5 pr-2">
                        <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-wood-soft text-[11px] font-bold text-wood-accent-dark">
                          {code}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-wood-text">
                        {part.partName}
                      </td>
                      <td className="px-3 py-2.5 text-wood-muted">{part.material}</td>
                      <td className="px-3 py-2.5 font-mono text-xs text-wood-text">
                        {formatPartDimensions(part.widthMm, part.lengthMm, part.thicknessMm, "cm")}
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-wood-accent-dark">
                        {part.qty}
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs text-wood-muted">
                        {edgeSpec.labelTh}
                      </td>
                      <td className="py-2.5 pl-3 text-xs text-wood-muted">
                        {part.notes ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {edgeSummary && edgeSummary.totalMeters > 0 && (
            <p className="text-[11px] text-wood-muted">
              รวมความยาวปิดขอบ PVC โดยประมาณ {edgeSummary.totalMeters.toFixed(1)} เมตร
            </p>
          )}
        </div>
      )}
    </section>
  );
}

import { useMemo, useState } from "react";
import { Package } from "lucide-react";
import type {
  FurnitureItem,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import { getPartCode } from "../lib/customizer";
import type { EdgeBandingSummary } from "../lib/edgeBanding";
import { ENABLE_CHECKOUT } from "../lib/featureFlags";
import type { FlatPackPriceEstimate } from "../lib/flatPackPricing";
import {
  formatThb,
  formatUnitValue,
  getTotalCutPieces,
} from "../lib/format";
import { resolveMaterialSwatch } from "../lib/materialSwatches";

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

  // Preserve prop compatibility for callers without leaking shop edge metrics into buyer UI
  void item;
  void edgeSummary;

  const lastPartCode = getPartCode(Math.max(0, tierPlan.cutList.length - 1));
  const activeSwatch = resolveMaterialSwatch(selectedMaterial?.code);

  const includedItems = [
    {
      title: "1. ชิ้นไม้พร้อมประกอบครบชุด",
      detail: `ครบทั้ง ${totalPieces} ชิ้นตามขนาดที่คุณเลือก (สี${activeSwatch.colorLabelTh}) พร้อมติดป้ายรหัส A–${lastPartCode} ตรงตามคู่มือ`,
    },
    {
      title: "2. สกรูและประแจครบในกล่อง",
      detail: `${boxHardwareDetailTh} · ไม่ต้องใช้สว่าน ประกอบเองง่ายใน 15–30 นาที`,
    },
    {
      title: "3. QR คู่มือภาพ 3D ทีละขั้น",
      detail: "แนบมาในกล่อง สแกนเปิดบนมือถือ หมุนดูมุมประกอบได้ทุกขั้นตอน",
    },
  ];

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xs sm:p-6">
      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 border-b border-wood-border/60 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="ข้อมูลสินค้า">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "included"}
            onClick={() => setActiveTab("included")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "included"
                ? "bg-wood-ink text-wood-surface"
                : "bg-[#f6f0e6] text-[#5f4f40] hover:bg-wood-soft"
            }`}
          >
            สิ่งที่จะได้รับในกล่อง
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "cutlist"}
            onClick={() => setActiveTab("cutlist")}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "cutlist"
                ? "bg-wood-ink text-wood-surface"
                : "bg-[#f6f0e6] text-[#5f4f40] hover:bg-wood-soft"
            }`}
          >
            สรุปชิ้นไม้ ({totalPieces} ชิ้น)
          </button>
        </div>

        <div className="hidden items-center gap-4 sm:flex">
          <div className="text-right">
            <p className="text-xs text-wood-muted">
              {ENABLE_CHECKOUT ? "ยอดรวมชุดพร้อมประกอบ" : "ราคาชุดพร้อมประกอบ"}
            </p>
            <p className="tabular-nums text-xl font-extrabold leading-tight text-wood-ink">
              {formatThb(pricing.netPriceThb)}
            </p>
          </div>
          <button
            type="button"
            onClick={onBuyNow}
            className="no-print inline-flex items-center justify-center gap-2 rounded-xl bg-wood-ink px-6 py-3 text-sm font-semibold text-wood-surface shadow-xs transition hover:bg-wood-ink-hover"
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            {ENABLE_CHECKOUT ? "สั่งซื้อ" : "สรุปสเปกและขอราคา"}
          </button>
        </div>
      </div>

      {/* Box Contents Tab */}
      {activeTab === "included" && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {includedItems.map((entry) => (
            <div key={entry.title} className="rounded-xl bg-[#faf7f2] p-4">
              <p className="text-xs font-bold text-wood-ink">{entry.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-wood-muted">
                {entry.detail}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Readable Piece Summary Tab (Color + Dimensions in cm + Quantity) */}
      {activeTab === "cutlist" && (
        <div className="divide-y divide-wood-border/60 rounded-xl border border-wood-border/60 bg-[#faf7f2]">
          {tierPlan.cutList.map((part, idx) => {
            const code = getPartCode(idx);
            const wCm = formatUnitValue(part.widthMm, "cm");
            const lCm = formatUnitValue(part.lengthMm, "cm");
            return (
              <div
                key={part.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-wood-soft font-mono text-[11px] font-bold text-wood-ink">
                    {code}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-wood-ink">
                      {part.partName}
                    </p>
                    <p className="mt-0.5 text-xs text-wood-muted">
                      ไม้สี{activeSwatch.colorLabelTh} · ขนาด{" "}
                      <span className="tabular-nums font-mono font-semibold text-wood-ink">
                        {wCm} × {lCm} cm
                      </span>
                    </p>
                  </div>
                </div>
                <span className="tabular-nums shrink-0 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1 font-mono text-xs font-bold text-wood-ink">
                  {part.qty} แผ่น
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

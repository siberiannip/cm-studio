import { useMemo, useState } from "react";
import { Package, Scissors, ShoppingCart } from "lucide-react";
import type {
  DisplayUnit,
  FurnitureItem,
  TierPlan,
} from "@cm-studio/shared";
import { getPartCode } from "../lib/customizer";
import { inferEdgeBanding, type EdgeBandingSummary } from "../lib/edgeBanding";
import {
  formatBudgetRange,
  formatPartDimensions,
  getTotalCutPieces,
  SHOPPING_CATEGORY_LABELS,
} from "../lib/format";

export type StorefrontTabKey = "cutlist" | "shopping";

interface ActionableTabsProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  unit: DisplayUnit;
  onUnitChange: (unit: DisplayUnit) => void;
  edgeSummary?: EdgeBandingSummary;
  onBuyNow: () => void;
}

export function ActionableTabs({
  item,
  tierPlan,
  unit,
  onUnitChange,
  edgeSummary,
  onBuyNow,
}: ActionableTabsProps) {
  const [activeTab, setActiveTab] = useState<StorefrontTabKey>("cutlist");
  const totalPieces = useMemo(() => getTotalCutPieces(tierPlan.cutList), [tierPlan.cutList]);

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      {/* Toolbar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="ข้อมูลสินค้า">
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
            รายการตัดไม้ ({totalPieces})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "shopping"}
            onClick={() => setActiveTab("shopping")}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === "shopping"
                ? "bg-wood-accent text-white"
                : "bg-wood-bg text-wood-text hover:bg-wood-soft"
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            รายการวัสดุและราคา ({tierPlan.shoppingList.length})
          </button>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-wood-border bg-wood-bg p-0.5 text-xs font-semibold">
            {(["mm", "cm"] as DisplayUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnitChange(u)}
                aria-pressed={unit === u}
                className={`rounded-md px-2.5 py-1 transition ${
                  unit === u
                    ? "bg-wood-surface text-wood-accent-dark shadow-xs"
                    : "text-wood-muted hover:text-wood-text"
                }`}
              >
                {u}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onBuyNow}
            className="inline-flex items-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-wood-accent-dark sm:text-sm"
          >
            <Package className="h-4 w-4" aria-hidden="true" />
            สั่งซื้อ
          </button>
        </div>
      </div>

      {/* Cut List Tab */}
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
                        {formatPartDimensions(part.widthMm, part.lengthMm, part.thicknessMm, unit)}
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

      {/* Shopping List Tab */}
      {activeTab === "shopping" && (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-wood-border text-xs text-wood-muted">
                  <th className="py-2 pr-3 font-semibold">รายการ</th>
                  <th className="px-3 py-2 font-semibold">หมวด</th>
                  <th className="px-3 py-2 font-semibold">สเปก</th>
                  <th className="px-3 py-2 text-center font-semibold">จำนวน</th>
                  <th className="py-2 pl-3 text-right font-semibold">ราคาวัสดุ (THB)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {tierPlan.shoppingList.map((s) => (
                  <tr key={s.id} className="hover:bg-wood-bg/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-wood-text">{s.name}</p>
                      {s.whereToBuy && (
                        <p className="text-[11px] text-wood-muted">แหล่งซื้อ: {s.whereToBuy}</p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-wood-muted">
                      {SHOPPING_CATEGORY_LABELS[s.category]}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-wood-muted">{s.spec}</td>
                    <td className="px-3 py-2.5 text-center text-wood-text">
                      {s.qty} {s.unit}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-medium text-wood-text">
                      {formatBudgetRange(s.priceMinThb * s.qty, s.priceMaxThb * s.qty)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-wood-muted">{item.reviewMeta.priceDisclaimer}</p>
        </div>
      )}
    </section>
  );
}

import { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Layers,
  Plus,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { DEFAULT_MATERIALS, type FurnitureItem, type MaterialOption } from "@cm-studio/shared";
import { CATALOG_ITEMS } from "../data";
import {
  computeBatchCutLayout,
  createDemoOrderLeads,
  type BatchSheetLayout,
} from "../lib/batchCutLayout";
import { resolveDefaultMaterialId } from "../lib/customizer";
import { formatOverallSize, formatThb } from "../lib/format";
import {
  deleteOrderLeadLocally,
  loadOrderLeads,
  parseImportedOrderLeads,
  persistOrderLeads,
  type OrderLeadRecord,
} from "../lib/orderSubmission";
import { STANDALONE_PRODUCT_DOCS } from "../lib/standaloneDocs";
import { buildPackingHash } from "../lib/urlState";

interface AdminBatchPageProps {
  catalogItems?: FurnitureItem[];
  materials?: MaterialOption[];
  onNavigateHash: (hash: string) => void;
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function BatchSheetSvg({ sheet }: { sheet: BatchSheetLayout }) {
  const scale = 0.24;
  const pad = 26;
  const boardW = sheet.heightMm * scale;
  const boardH = sheet.widthMm * scale;
  const svgW = boardW + pad * 2;
  const svgH = boardH + pad * 2;

  return (
    <div className="space-y-2 rounded-xl border border-wood-border bg-wood-bg/45 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-wood-text">
            แผ่นที่ {sheet.sheetIndex + 1} · {sheet.materialGroup}
          </span>
        </div>
        <span className="tabular-nums rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
          ใช้พื้นที่ {sheet.utilizationPct.toFixed(0)}%
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full rounded-lg border border-wood-border bg-[#f6f1e9]"
        role="img"
        aria-label={`แผนตัดรวมแผ่นที่ ${sheet.sheetIndex + 1} ${sheet.materialGroup}`}
      >
        <rect
          x={pad}
          y={pad}
          width={boardW}
          height={boardH}
          fill="#fffdf9"
          stroke="#8b5a2b"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />

        {sheet.parts.map((part, idx) => {
          const rx = pad + part.yMm * scale;
          const ry = pad + part.xMm * scale;
          const rw = Math.max(2, part.lengthMm * scale);
          const rh = Math.max(2, part.widthMm * scale);
          const showLabel = rw >= 44 && rh >= 22;
          return (
            <g key={`${part.sourceId}-${idx}`}>
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                rx="2"
                fill={part.colorHex}
                fillOpacity="0.26"
                stroke={part.colorHex}
                strokeWidth="1.5"
              />
              <title>
                {`${part.orderLabel} · ${part.partName} (${fmtCm(part.widthMm)}×${fmtCm(part.lengthMm)} cm)`}
              </title>
              {showLabel && (
                <>
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 - 4}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#2b2118"
                  >
                    #{part.orderIndex} {part.partName.slice(0, 12)}
                  </text>
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 + 8}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#4b3a2b"
                  >
                    {fmtCm(part.widthMm)}×{fmtCm(part.lengthMm)} cm
                  </text>
                </>
              )}
            </g>
          );
        })}

        <text
          x={pad + boardW / 2}
          y={pad - 8}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="#6f5e4d"
        >
          244 cm
        </text>
        <text
          x={pad - 8}
          y={pad + boardH / 2}
          textAnchor="middle"
          fontSize="10"
          fontWeight="600"
          fill="#6f5e4d"
          transform={`rotate(-90 ${pad - 8} ${pad + boardH / 2})`}
        >
          122 cm
        </text>
      </svg>

      <p className="text-[11px] text-wood-muted">
        {sheet.parts.length} ชิ้น จาก {sheet.orderIdsOnSheet.length} ออเดอร์ (122×244 cm · kerf 3 mm)
      </p>
    </div>
  );
}

export function AdminBatchPage({
  catalogItems = CATALOG_ITEMS,
  materials = DEFAULT_MATERIALS,
  onNavigateHash,
}: AdminBatchPageProps) {
  const [orders, setOrders] = useState<OrderLeadRecord[]>(() => loadOrderLeads());
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const o of loadOrderLeads()) initial[o.id] = true;
    return initial;
  });
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [selectedDocSlug, setSelectedDocSlug] = useState<string>(() => {
    const firstWithDoc = catalogItems.find((c) => Boolean(STANDALONE_PRODUCT_DOCS[c.slug]));
    return firstWithDoc?.slug ?? catalogItems[0]?.slug ?? "";
  });

  const selectedDocItem = useMemo(
    () => catalogItems.find((c) => c.slug === selectedDocSlug) ?? catalogItems[0],
    [catalogItems, selectedDocSlug]
  );

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedIds[o.id]),
    [orders, selectedIds]
  );

  const batchResult = useMemo(
    () => computeBatchCutLayout(selectedOrders),
    [selectedOrders]
  );

  const savingPct =
    batchResult.separateSheetsTotal > 0
      ? Math.round((batchResult.sheetsSaved / batchResult.separateSheetsTotal) * 100)
      : 0;

  function handleAddDemoOrders() {
    const demos = createDemoOrderLeads(catalogItems, materials);
    const existingIds = new Set(orders.map((o) => o.id));
    const fresh = demos.filter((d) => !existingIds.has(d.id));
    const merged = [...fresh, ...orders];
    persistOrderLeads(merged);
    setOrders(merged);
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const d of demos) next[d.id] = true;
      return next;
    });
  }

  function handleImportJson() {
    setImportError(null);
    try {
      const parsed = parseImportedOrderLeads(importText);
      if (parsed.length === 0) {
        setImportError("ไม่พบข้อมูล SpecJSON ที่ถูกต้อง");
        return;
      }
      const existingMap = new Map(orders.map((o) => [o.id, o]));
      for (const rec of parsed) existingMap.set(rec.id, rec);
      const merged = Array.from(existingMap.values());
      persistOrderLeads(merged);
      setOrders(merged);
      setSelectedIds((prev) => {
        const next = { ...prev };
        for (const rec of parsed) next[rec.id] = true;
        return next;
      });
      setImportText("");
      setShowImport(false);
    } catch {
      setImportError("รูปแบบ JSON ไม่ถูกต้อง กรุณาวาง JSON จากคอลัมน์ SpecJSON หรือ endpoint ของ Google Sheet");
    }
  }

  function handleDeleteOrder(id: string) {
    const next = deleteOrderLeadLocally(id);
    setOrders(next);
    setSelectedIds((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
  }

  function toggleOrder(id: string) {
    setSelectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function buildDefaultPackingHash(item: FurnitureItem) {
    const defaults = {
      widthMm: item.overallSizeMm.widthMm,
      depthMm: item.overallSizeMm.depthMm,
      heightMm: item.overallSizeMm.heightMm,
      materialId: resolveDefaultMaterialId(item, materials) || null,
      finishId: item.defaultFinishId ?? null,
      loadDuty: "normal" as const,
      joineryMode: "standard" as const,
    };
    return buildPackingHash(item.slug, defaults, defaults, materials);
  }

  function buildOrderPackingHash(order: OrderLeadRecord) {
    const item = catalogItems.find((c) => c.slug === order.itemSlug);
    if (!item) return "/";
    const defaults = {
      widthMm: item.overallSizeMm.widthMm,
      depthMm: item.overallSizeMm.depthMm,
      heightMm: item.overallSizeMm.heightMm,
      materialId: resolveDefaultMaterialId(item, materials) || null,
      finishId: item.defaultFinishId ?? null,
      loadDuty: "normal" as const,
      joineryMode: "standard" as const,
    };
    const mat = materials.find((m) => m.code === order.materialCode);
    const custom = {
      ...defaults,
      ...order.dimensionsMm,
      materialId: mat?.id ?? defaults.materialId,
      loadDuty: order.loadDuty,
    };
    return buildPackingHash(item.slug, custom, defaults, materials);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
      {/* Card 1: คลังข้อมูลสินค้า & คู่มือ (Single Entry -> Packing Tools) */}
      {selectedDocItem && (
        <section className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
          <h1 className="text-base font-bold text-wood-text">
            คลังข้อมูลสินค้าและคู่มือ
          </h1>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1 space-y-1.5">
              <label
                className="block text-[11px] font-semibold text-wood-muted"
                htmlFor="admin-doc-product"
              >
                เลือกสินค้า
              </label>
              <select
                id="admin-doc-product"
                value={selectedDocItem.slug}
                onChange={(e) => setSelectedDocSlug(e.target.value)}
                className="w-full rounded-xl border border-wood-border bg-wood-bg px-3 py-2.5 text-sm font-medium text-wood-text focus:border-wood-accent focus:outline-none"
              >
                {catalogItems.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.nameTh}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => onNavigateHash(buildDefaultPackingHash(selectedDocItem))}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover sm:w-auto sm:shrink-0"
            >
              <span>เปิดข้อมูลสินค้าและคู่มือ</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Card 2: 1. คิวออเดอร์จำลองตัดรวมแผ่น (Full-Width Clickable Cards, Zero Horizontal Slide) */}
      <section className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-wood-text sm:text-base">
            1. คิวออเดอร์จำลองตัดรวมแผ่น
          </h2>
          <button
            type="button"
            onClick={() => setShowImport((prev) => !prev)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-wood-border bg-wood-bg px-2.5 py-1.5 text-[11px] font-semibold text-wood-text transition hover:bg-wood-soft"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            นำเข้า JSON
          </button>
        </div>

        {/* Compact Utility Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-wood-muted">
          <span>
            เลือกตัดรวม {selectedOrders.length} / {orders.length} ออเดอร์
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {orders.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const all: Record<string, boolean> = {};
                    for (const o of orders) all[o.id] = true;
                    setSelectedIds(all);
                  }}
                  className="font-semibold text-wood-accent-dark hover:underline"
                >
                  เลือกทั้งหมด
                </button>
                <span className="text-wood-border">·</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds({})}
                  className="font-semibold text-wood-muted hover:underline"
                >
                  ล้าง
                </button>
                <span className="text-wood-border">·</span>
              </>
            )}
            <button
              type="button"
              onClick={handleAddDemoOrders}
              className="inline-flex items-center gap-1 font-semibold text-wood-muted hover:text-wood-text hover:underline"
            >
              <PlusCircle className="h-3 w-3" aria-hidden="true" />
              ข้อมูลจำลอง 3 รายการ
            </button>
          </div>
        </div>

        {/* Collapsible Google Sheet JSON Importer */}
        {showImport && (
          <div className="space-y-2.5 rounded-xl border border-wood-border bg-wood-bg/60 p-3.5">
            <p className="text-xs font-bold text-wood-text">
              วาง JSON จากคอลัมน์ SpecJSON หรือผลลัพธ์ GET ของ Google Apps Script
            </p>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='[{"id":"CM-...","itemSlug":"open-cabinet-40x30x54",...}]'
              className="w-full rounded-xl border border-wood-border bg-wood-surface p-3 font-mono text-xs text-wood-text focus:border-wood-accent focus:outline-none"
            />
            {importError && (
              <p className="text-xs font-medium text-rose-700">{importError}</p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleImportJson}
                className="rounded-xl bg-wood-ink px-4 py-2 text-xs font-bold text-white hover:bg-wood-ink-hover"
              >
                นำเข้าสู่คิวตัดรวม
              </button>
              <button
                type="button"
                onClick={() => setShowImport(false)}
                className="rounded-xl border border-wood-border bg-wood-surface px-4 py-2 text-xs font-semibold text-wood-text"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )}

        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-wood-border bg-wood-bg/40 p-5 text-center">
            <p className="text-xs font-semibold text-wood-text">
              ยังไม่มีรายการออเดอร์ในคิวจำลอง
            </p>
            <p className="mt-1 text-[11px] text-wood-muted">
              กด &ldquo;+ นำเข้า JSON&rdquo; จาก Google Sheet หรือกด &ldquo;ข้อมูลจำลอง 3 รายการ&rdquo; เพื่อทดลองวางตัดรวมแผ่น
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {orders.map((order) => {
              const checked = Boolean(selectedIds[order.id]);
              const color = batchResult.orderColorMap[order.id];
              const sizeText = formatOverallSize(
                order.dimensionsMm.widthMm,
                order.dimensionsMm.depthMm,
                order.dimensionsMm.heightMm,
                "cm"
              );
              const packingHash = buildOrderPackingHash(order);

              return (
                <div
                  key={order.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onNavigateHash(packingHash)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onNavigateHash(packingHash);
                    }
                  }}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition ${
                    checked
                      ? "border-wood-accent bg-wood-bg/75 hover:bg-wood-soft/60"
                      : "border-wood-border bg-wood-surface hover:bg-wood-bg/50"
                  }`}
                >
                  {/* Checkbox to include/exclude in batch nesting */}
                  <button
                    type="button"
                    aria-label={`เลือกออเดอร์ ${order.id} เข้ารอบตัดรวม`}
                    aria-pressed={checked}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleOrder(order.id);
                    }}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition ${
                      checked
                        ? "border-wood-ink bg-wood-ink text-white"
                        : "border-wood-border bg-wood-surface text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                  </button>

                  {/* Order details (entire row opens Packing Tools) */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {color && (
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                      )}
                      <p className="truncate text-xs font-bold text-wood-text">
                        {order.id} · {order.itemNameTh}
                      </p>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-wood-muted">
                      {sizeText} · {order.materialNameTh} · {order.customerName}
                    </p>
                  </div>

                  {/* Right actions: BOQ -> + subtle delete */}
                  <div className="flex shrink-0 items-center gap-1">
                    <span className="inline-flex items-center rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1 text-[11px] font-bold text-wood-accent-dark">
                      BOQ →
                    </span>
                    <button
                      type="button"
                      aria-label={`ลบออเดอร์ ${order.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteOrder(order.id);
                      }}
                      className="rounded-lg p-1.5 text-wood-muted transition hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Card 3: 2. ผลจำลองตัดรวมแผ่น (122×244 cm) — 2-Col KPI + 2D Nesting */}
      {selectedOrders.length > 0 && (
        <section className="space-y-3.5 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-wood-text sm:text-base">
              <Layers className="h-4 w-4 text-wood-accent" aria-hidden="true" />
              2. ผลจำลองตัดรวมแผ่น (122×244 cm)
            </h2>
            <span className="shrink-0 rounded-full bg-wood-soft px-2.5 py-0.5 text-[11px] font-bold text-wood-accent-dark">
              {selectedOrders.length} ออเดอร์
            </span>
          </div>

          {/* 2-Column KPI Summary matching Figma 07 */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-wood-border bg-wood-bg/75 p-3">
              <p className="text-[11px] text-wood-muted">จำนวนแผ่นรวม</p>
              <p className="tabular-nums mt-0.5 text-sm font-extrabold text-wood-text">
                {batchResult.batchedSheetsTotal} แผ่น (ใช้งาน {batchResult.batchedAvgUtilizationPct}%)
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/85 p-3">
              <p className="text-[11px] font-medium text-emerald-900">
                ประหยัดเมื่อตัดรวม
              </p>
              <p className="tabular-nums mt-0.5 text-sm font-extrabold text-emerald-800">
                ประหยัด {batchResult.sheetsSaved} แผ่น ({savingPct}%)
              </p>
              {batchResult.estimatedWoodSavingThb > 0 && (
                <p className="tabular-nums mt-0.5 text-[10px] text-emerald-800/80">
                  ประหยัดไม้ ~{formatThb(batchResult.estimatedWoodSavingThb)}
                </p>
              )}
            </div>
          </div>

          {/* Order Color Legend */}
          <div className="flex flex-wrap gap-1.5">
            {selectedOrders.map((order) => (
              <span
                key={order.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-wood-border bg-wood-bg px-2.5 py-0.5 text-[11px] font-semibold text-wood-text"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: batchResult.orderColorMap[order.id] }}
                />
                {batchResult.orderLabelMap[order.id]}
              </span>
            ))}
          </div>

          {/* 2D SVG Sheets */}
          <div className="space-y-3">
            {batchResult.sheets.map((sheet) => (
              <BatchSheetSvg key={sheet.sheetIndex} sheet={sheet} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

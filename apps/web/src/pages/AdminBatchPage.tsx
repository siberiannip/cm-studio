import { useMemo, useState } from "react";
import {
  BookOpen,
  CheckSquare,
  ExternalLink,
  FileText,
  Layers,
  Lock,
  MapPin,
  PlusCircle,
  Square,
  Trash2,
  Upload,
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
import { buildManualHash, buildPackingHash } from "../lib/urlState";

interface AdminBatchPageProps {
  catalogItems?: FurnitureItem[];
  materials?: MaterialOption[];
  onNavigateHash: (hash: string) => void;
}

interface StandaloneProductDoc {
  /** Path relative to apps/web/public/ (served via import.meta.env.BASE_URL) */
  manualHtmlPath?: string;
  adminSpecHtmlPath?: string;
  noteTh?: string;
}

/**
 * Registry of standalone 2D/3D HTML manuals & A4 factory blueprints per product slug.
 * Add a new slug entry here whenever a static A4 document is added under apps/web/public/manuals/.
 */
const STANDALONE_PRODUCT_DOCS: Partial<Record<string, StandaloneProductDoc>> = {
  "bedside-nightstand": {
    manualHtmlPath: "manuals/bedside-nightstand-user-manual.html",
    adminSpecHtmlPath: "manuals/bedside-nightstand-admin-spec.html",
    noteTh: "รุ่นต้นแบบขนาดมาตรฐาน 45×40×55 cm (โหมดประณีต)",
  },
};

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function BatchSheetSvg({ sheet }: { sheet: BatchSheetLayout }) {
  // Display sheet horizontally (2440 width × 1220 height in SVG coordinates for better widescreen fit)
  const scale = 0.24; // 2440*0.24 = 585.6, 1220*0.24 = 292.8
  const pad = 26;
  const boardW = sheet.heightMm * scale;
  const boardH = sheet.widthMm * scale;
  const svgW = boardW + pad * 2;
  const svgH = boardH + pad * 2;

  return (
    <div className="rounded-xl border border-wood-border bg-wood-bg/45 p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-wood-text px-2.5 py-0.5 text-[11px] font-bold text-white">
            แผ่นที่ {sheet.sheetIndex + 1}
          </span>
          <span className="font-bold text-wood-text">{sheet.materialGroup}</span>
          <span className="text-wood-muted">(122 × 244 cm · kerf 3 mm)</span>
        </div>
        <div className="tabular-nums flex items-center gap-2">
          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
            ใช้พื้นที่ {sheet.utilizationPct.toFixed(1)}%
          </span>
          <span className="rounded-full bg-wood-surface px-2 py-0.5 text-[11px] font-semibold text-wood-muted">
            เหลือว่าง {sheet.wastePct.toFixed(1)}%
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full rounded-lg border border-wood-border bg-[#f6f1e9]"
        role="img"
        aria-label={`แผนตัดรวมแผ่นที่ ${sheet.sheetIndex + 1} ${sheet.materialGroup}`}
      >
        {/* Sheet outline (rotated landscape: Y -> X, X -> Y) */}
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

        {/* Placed multi-order parts */}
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
                fillOpacity="0.22"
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

        {/* Sheet dimension labels */}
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

      <p className="mt-2 text-[11px] text-wood-muted">
        มีทั้งหมด {sheet.parts.length} ชิ้น จาก {sheet.orderIdsOnSheet.length} ออเดอร์บนแผ่นนี้
        {sheet.wastePct >= 25
          ? " · ยังมีพื้นที่ว่างรองรับออเดอร์ถัดไปในชนิดไม้เดียวกันได้"
          : " · ใช้พื้นที่คุ้มค่ามากพร้อมส่งโรงตัด"}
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
  const selectedStandaloneDoc = selectedDocItem
    ? STANDALONE_PRODUCT_DOCS[selectedDocItem.slug]
    : undefined;

  const selectedOrders = useMemo(
    () => orders.filter((o) => selectedIds[o.id]),
    [orders, selectedIds]
  );

  const batchResult = useMemo(
    () => computeBatchCutLayout(selectedOrders),
    [selectedOrders]
  );

  const provinceStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of orders) {
      counts.set(o.province, (counts.get(o.province) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [orders]);

  const totalRevenueThb = useMemo(
    () => orders.reduce((s, o) => s + o.estimatedPriceThb, 0),
    [orders]
  );
  const totalAreaM2 = useMemo(
    () => orders.reduce((s, o) => s + o.usedAreaM2, 0),
    [orders]
  );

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

  function buildDefaultItemRouteHash(item: FurnitureItem, kind: "packing" | "manual") {
    const defaults = {
      widthMm: item.overallSizeMm.widthMm,
      depthMm: item.overallSizeMm.depthMm,
      heightMm: item.overallSizeMm.heightMm,
      materialId: resolveDefaultMaterialId(item, materials) || null,
      finishId: item.defaultFinishId ?? null,
      loadDuty: "normal" as const,
      joineryMode: "standard" as const,
    };
    return kind === "packing"
      ? buildPackingHash(item.slug, defaults, defaults, materials)
      : buildManualHash(item.slug, defaults, defaults, materials);
  }

  function buildOrderRouteHash(order: OrderLeadRecord, kind: "packing" | "manual") {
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
    return kind === "packing"
      ? buildPackingHash(item.slug, custom, defaults, materials)
      : buildManualHash(item.slug, custom, defaults, materials);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="rounded-2xl border border-amber-300/80 bg-amber-50/70 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-200/75 px-3 py-1 text-xs font-semibold text-amber-950">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              หน้า Admin · คลังเอกสารผลิต &amp; จำลองตัดรวมแผ่น
            </p>
            <h1 className="mt-2.5 text-xl font-bold text-wood-text sm:text-2xl">
              เครื่องมือเจ้าของร้าน (Manual, Blueprint &amp; Batch Simulator)
            </h1>
            <p className="mt-1 text-xs text-wood-muted">
              คิวออเดอร์หลักจัดการผ่าน Google Sheet (คลิกลิงก์ PackingURL เปิด BOQ/QR ได้ทันที) · หน้านี้ใช้เปิดเอกสารรายสินค้าและจำลองวางตัดหลายออเดอร์
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowImport((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-wood-ink px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              นำเข้า JSON จาก Google Sheet
            </button>
            {selectedDocItem && (
              <button
                type="button"
                onClick={() =>
                  onNavigateHash(buildDefaultItemRouteHash(selectedDocItem, "packing"))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                เปิดหน้าส่งโรงไม้ (#/packing)
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Optional Google Sheet JSON Importer */}
      {showImport && (
        <section className="space-y-2.5 rounded-2xl border border-wood-border bg-wood-surface p-4">
          <p className="text-xs font-bold text-wood-text">
            วาง JSON จากคอลัมน์ SpecJSON หรือผลลัพธ์ GET ของ Google Apps Script
          </p>
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='[{"id":"CM-...","itemSlug":"open-cabinet-40x30x54",...}]'
            className="w-full rounded-xl border border-wood-border bg-wood-bg p-3 font-mono text-xs text-wood-text focus:border-wood-accent focus:outline-none"
          />
          {importError && (
            <p className="text-xs font-medium text-rose-700">{importError}</p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleImportJson}
              className="rounded-xl bg-wood-accent px-4 py-2 text-xs font-bold text-white hover:bg-wood-accent-dark"
            >
              นำเข้าสู่ตารางรอบตัด
            </button>
            <button
              type="button"
              onClick={() => setShowImport(false)}
              className="rounded-xl border border-wood-border bg-wood-bg px-4 py-2 text-xs font-semibold text-wood-text"
            >
              ยกเลิก
            </button>
          </div>
        </section>
      )}

      {/* Product-Scoped Manual & Blueprint Library (Extensible Registry) */}
      {selectedDocItem && (
        <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <h2 className="text-sm font-bold text-wood-text">
                  คลังคู่มือประกอบ 2D/3D และแบบสเปกผลิตตามสินค้า
                </h2>
                <p className="mt-0.5 text-xs text-wood-muted">
                  เลือกแบบเฟอร์นิเจอร์เพื่อเปิดคู่มือประกอบ 3D, เครื่องมือ BOQ/QR หรือเอกสาร PDF ขนาด A4 (รุ่นที่มีไฟล์สเปกเฉพาะ)
                </p>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label className="text-xs font-semibold text-wood-muted" htmlFor="admin-doc-product">
                  เลือกสินค้า:
                </label>
                <select
                  id="admin-doc-product"
                  value={selectedDocItem.slug}
                  onChange={(e) => setSelectedDocSlug(e.target.value)}
                  className="w-full max-w-sm rounded-xl border border-wood-border bg-wood-bg px-3 py-2 text-xs font-semibold text-wood-text focus:border-wood-accent focus:outline-none"
                >
                  {catalogItems.map((c) => {
                    const hasStatic = Boolean(STANDALONE_PRODUCT_DOCS[c.slug]);
                    return (
                      <option key={c.slug} value={c.slug}>
                        {c.nameTh}
                        {hasStatic ? " · มีไฟล์คู่มือ & สเปก A4" : ""}
                      </option>
                    );
                  })}
                </select>
                {selectedStandaloneDoc?.noteTh && (
                  <span className="inline-flex items-center rounded-full bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    {selectedStandaloneDoc.noteTh}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedStandaloneDoc?.manualHtmlPath && (
                <a
                  href={`${import.meta.env.BASE_URL}${selectedStandaloneDoc.manualHtmlPath}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-wood-ink px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
                >
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  คู่มือประกอบ 2D &amp; 3D (A4 PDF)
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
              {selectedStandaloneDoc?.adminSpecHtmlPath && (
                <a
                  href={`${import.meta.env.BASE_URL}${selectedStandaloneDoc.adminSpecHtmlPath}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-bg px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
                >
                  <FileText className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
                  แบบสเปกผลิตโรงไม้ (A4 PDF)
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  onNavigateHash(buildDefaultItemRouteHash(selectedDocItem, "manual"))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                <BookOpen className="h-3.5 w-3.5 text-wood-muted" aria-hidden="true" />
                คู่มือ 3D ปรับขนาด
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigateHash(buildDefaultItemRouteHash(selectedDocItem, "packing"))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-3.5 py-2 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
              >
                BOQ Excel &amp; QR
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          </div>

          {!selectedStandaloneDoc && (
            <p className="mt-2.5 text-[11px] text-wood-muted">
              รุ่นนี้ใช้คู่มือ 3D ปรับขนาดอัตโนมัติและ BOQ Excel 3 ชีตเป็นหลัก (ยังไม่มีเอกสาร A4 แบบคงที่เฉพาะรุ่น)
            </p>
          )}
        </section>
      )}

      {/* Selectable Order Queue (Primary operational table) */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-wood-text">
            1. คิวออเดอร์สำหรับจำลองตัดรวมแผ่น ({selectedOrders.length}/{orders.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs">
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
                <span className="text-wood-border">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds({})}
                  className="font-semibold text-wood-muted hover:underline"
                >
                  ล้างการเลือก
                </button>
                <span className="text-wood-border">|</span>
              </>
            )}
            <button
              type="button"
              onClick={handleAddDemoOrders}
              className="inline-flex items-center gap-1 font-semibold text-wood-muted hover:text-wood-text hover:underline"
            >
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              โหลดข้อมูลจำลอง 3 รายการ
            </button>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-wood-border bg-wood-bg/40 p-6 text-center">
            <p className="text-sm font-semibold text-wood-text">
              ยังไม่มีรายการคำขอในเครื่องนี้
            </p>
            <p className="mt-1 text-xs text-wood-muted">
              สำหรับการรับออเดอร์จริง แนะนำเปิดดูใน Google Sheet และคลิกลิงก์ PackingURL เพื่อสร้าง BOQ/QR ได้ทันที หรือวาง SpecJSON จากชีตเพื่อจำลองตัดรวมแผ่นที่นี่
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-wood-border text-wood-muted">
                  <th className="py-2 pr-2 font-semibold">รวมตัด</th>
                  <th className="px-2 py-2 font-semibold">รหัส / ลูกค้า</th>
                  <th className="px-2 py-2 font-semibold">จังหวัด</th>
                  <th className="px-2 py-2 font-semibold">แบบ & ขนาด (cm)</th>
                  <th className="px-2 py-2 font-semibold">ชนิดไม้</th>
                  <th className="px-2 py-2 text-right font-semibold">พื้นที่ (ตร.ม.)</th>
                  <th className="px-2 py-2 text-right font-semibold">ราคาประเมิน</th>
                  <th className="py-2 pl-2 text-right font-semibold">เครื่องมือ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-wood-border/60">
                {orders.map((order) => {
                  const checked = Boolean(selectedIds[order.id]);
                  const color = batchResult.orderColorMap[order.id];
                  return (
                    <tr
                      key={order.id}
                      className={checked ? "bg-wood-bg/45" : "opacity-65"}
                    >
                      <td className="py-2.5 pr-2">
                        <button
                          type="button"
                          onClick={() => toggleOrder(order.id)}
                          aria-pressed={checked}
                          className="inline-flex items-center gap-1.5 font-bold text-wood-text"
                        >
                          {checked ? (
                            <CheckSquare className="h-4 w-4 text-wood-accent" />
                          ) : (
                            <Square className="h-4 w-4 text-wood-muted" />
                          )}
                          {color && (
                            <span
                              className="inline-block h-3 w-3 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                          )}
                        </button>
                      </td>
                      <td className="px-2 py-2.5">
                        <p className="font-mono font-bold text-wood-text">
                          {order.id}
                        </p>
                        <p className="text-[11px] text-wood-muted">
                          {order.customerName} · {order.email}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 font-medium text-wood-text">
                        {order.province}
                      </td>
                      <td className="px-2 py-2.5">
                        <p className="font-semibold text-wood-text">
                          {order.itemNameTh}
                        </p>
                        <p className="tabular-nums font-mono text-[11px] text-wood-muted">
                          {formatOverallSize(
                            order.dimensionsMm.widthMm,
                            order.dimensionsMm.depthMm,
                            order.dimensionsMm.heightMm,
                            "cm"
                          )}
                        </p>
                      </td>
                      <td className="px-2 py-2.5 text-wood-muted">
                        {order.materialNameTh}
                      </td>
                      <td className="tabular-nums px-2 py-2.5 text-right font-mono font-semibold text-wood-text">
                        {order.usedAreaM2.toFixed(2)}
                      </td>
                      <td className="tabular-nums px-2 py-2.5 text-right font-bold text-wood-accent-dark">
                        {formatThb(order.estimatedPriceThb)}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateHash(buildOrderRouteHash(order, "packing"))
                            }
                            className="inline-flex items-center gap-0.5 rounded-lg border border-wood-border bg-wood-surface px-2 py-1 text-[11px] font-semibold text-wood-text hover:bg-wood-soft"
                          >
                            BOQ
                            <ExternalLink className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateHash(buildOrderRouteHash(order, "manual"))
                            }
                            className="inline-flex items-center gap-0.5 rounded-lg border border-wood-border bg-wood-surface px-2 py-1 text-[11px] font-semibold text-wood-text hover:bg-wood-soft"
                          >
                            3D
                            <ExternalLink className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(order.id)}
                            aria-label={`ลบคำขอ ${order.id}`}
                            className="rounded-lg p-1 text-wood-muted hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Compact Summary + Top Provinces (only shown when orders exist) */}
      {orders.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_1fr]">
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-wood-border bg-wood-surface p-4">
              <p className="text-[11px] text-wood-muted">คำขอทั้งหมด</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-wood-text">
                {orders.length}
              </p>
            </div>
            <div className="rounded-2xl border border-wood-border bg-wood-surface p-4">
              <p className="text-[11px] text-wood-muted">พื้นที่ไม้รวม</p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-wood-text">
                {totalAreaM2.toFixed(2)}{" "}
                <span className="text-xs font-semibold text-wood-muted">ตร.ม.</span>
              </p>
            </div>
            <div className="rounded-2xl border border-wood-border bg-wood-surface p-4">
              <p className="text-[11px] text-wood-muted">ยอดประเมินรวม</p>
              <p className="tabular-nums mt-1 text-xl font-extrabold text-wood-accent-dark">
                {formatThb(totalRevenueThb)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4">
              <p className="text-[11px] font-semibold text-emerald-900">
                ประหยัดแผ่นไม้ (Batch)
              </p>
              <p className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-800">
                {batchResult.sheetsSaved}{" "}
                <span className="text-xs font-semibold">แผ่น</span>
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-wood-border bg-wood-surface p-4">
            <h2 className="flex items-center gap-1.5 text-xs font-bold text-wood-text">
              <MapPin className="h-3.5 w-3.5 text-wood-accent" aria-hidden="true" />
              จังหวัดที่มีความสนใจสูงสุด
            </h2>
            <div className="mt-2.5 space-y-1.5">
              {provinceStats.map(([prov, count]) => (
                <div key={prov} className="flex items-center gap-2 text-xs">
                  <span className="w-28 truncate font-medium text-wood-text">
                    {prov}
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-wood-bg">
                    <div
                      className="h-full rounded-full bg-wood-accent"
                      style={{
                        width: `${Math.round((count / Math.max(1, orders.length)) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="tabular-nums w-8 text-right font-bold text-wood-accent-dark">
                    {count}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Multi-Order Sheet Nesting Visualization */}
      {selectedOrders.length > 0 && (
        <section className="space-y-4 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-wood-text">
              <Layers className="h-4.5 w-4.5 text-wood-accent" aria-hidden="true" />
              2. แผนผังตัดรวมหลายออเดอร์บนแผ่นเดียวกัน (2D Sheet Nesting)
            </h2>
          </div>

          {/* Before vs After Batch Comparison */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-wood-border bg-wood-bg/60 p-3.5 text-xs">
              <p className="text-wood-muted">ถ้าตัดแยกทีละออเดอร์</p>
              <p className="tabular-nums mt-1 text-lg font-extrabold text-wood-text">
                ใช้ {batchResult.separateSheetsTotal} แผ่น
              </p>
              <p className="mt-0.5 text-[11px] text-wood-muted">
                ใช้พื้นที่เฉลี่ย {batchResult.separateAvgUtilizationPct}% ต่อแผ่น
              </p>
            </div>
            <div className="rounded-xl border border-sky-200 bg-sky-50/75 p-3.5 text-xs">
              <p className="font-semibold text-sky-900">เมื่อตัดรวม Batch ในแผ่นเดียวกัน</p>
              <p className="tabular-nums mt-1 text-lg font-extrabold text-sky-950">
                ใช้เหลือ {batchResult.batchedSheetsTotal} แผ่น
              </p>
              <p className="mt-0.5 text-[11px] text-sky-900">
                ใช้พื้นที่เฉลี่ยเพิ่มขึ้นเป็น {batchResult.batchedAvgUtilizationPct}%
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-xs">
              <p className="font-semibold text-emerald-900">ประหยัดต้นทุนไม้ได้</p>
              <p className="tabular-nums mt-1 text-lg font-extrabold text-emerald-800">
                {batchResult.sheetsSaved} แผ่น (~{formatThb(batchResult.estimatedWoodSavingThb)})
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-900">
                นำพื้นที่ว่างในแผ่นเดียวกันตัดให้ออเดอร์ถัดไปได้ทันที
              </p>
            </div>
          </div>

          {/* Order Color Legend */}
          <div className="flex flex-wrap gap-2">
            {selectedOrders.map((order) => (
              <span
                key={order.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-wood-border bg-wood-bg px-3 py-1 text-xs font-semibold text-wood-text"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: batchResult.orderColorMap[order.id] }}
                />
                {batchResult.orderLabelMap[order.id]}
              </span>
            ))}
          </div>

          {/* 2D SVG Sheets */}
          <div className="space-y-4">
            {batchResult.sheets.map((sheet) => (
              <BatchSheetSvg key={sheet.sheetIndex} sheet={sheet} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

import { useMemo, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Search, Sparkles } from "lucide-react";
import type {
  ComplexityLevel,
  FurnitureCategory,
  FurnitureItem,
} from "@cm-studio/shared";
import { isParametricOpenCabinet } from "../lib/customizer";
import { computeCutLayout } from "../lib/cutLayout";
import { summarizeEdgeBanding } from "../lib/edgeBanding";
import { estimateFlatPackKitPrice } from "../lib/flatPackPricing";
import {
  calculateBudget,
  formatBudgetRange,
  formatOverallSize,
  getTotalCutPieces,
} from "../lib/format";

interface CatalogPageProps {
  catalogItems: FurnitureItem[];
  onOpenItem: (slug: string) => void;
}

const CATEGORY_OPTIONS: Array<{ value: "all" | FurnitureCategory; label: string }> = [
  { value: "all", label: "ทั้งหมด" },
  { value: "storage", label: "ชั้นวางของ" },
  { value: "seating", label: "ม้านั่ง" },
  { value: "table", label: "โต๊ะกลาง" },
  { value: "desk", label: "โต๊ะทำงาน" },
  { value: "cabinet", label: "ตู้เก็บของ" },
];

const COMPLEXITY_ORDER: Record<ComplexityLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

export function sortFurnitureByComplexity(items: FurnitureItem[]): FurnitureItem[] {
  return [...items].sort((a, b) => {
    const byComplexity = COMPLEXITY_ORDER[a.complexity] - COMPLEXITY_ORDER[b.complexity];
    if (byComplexity !== 0) return byComplexity;
    const byHours = a.tiers.beginner.estimatedHours - b.tiers.beginner.estimatedHours;
    if (byHours !== 0) return byHours;
    return a.nameTh.localeCompare(b.nameTh, "th");
  });
}

function CategoryIcon({ category }: { category: "all" | FurnitureCategory }) {
  return (
    <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
      {category === "all" && (
        <g fill="currentColor">
          <rect x="2" y="2" width="7" height="7" rx="1.5" />
          <rect x="11" y="2" width="7" height="7" rx="1.5" />
          <rect x="2" y="11" width="7" height="7" rx="1.5" />
          <rect x="11" y="11" width="7" height="7" rx="1.5" />
        </g>
      )}
      {category === "storage" && (
        <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <line x1="2" y1="8" x2="18" y2="8" />
          <line x1="5" y1="8" x2="5" y2="15" />
          <line x1="15" y1="8" x2="15" y2="15" />
        </g>
      )}
      {category === "seating" && (
        <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="2" y="7" width="16" height="3" rx="0.5" />
          <line x1="4" y1="10" x2="4" y2="17" />
          <line x1="16" y1="10" x2="16" y2="17" />
        </g>
      )}
      {category === "table" && (
        <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <line x1="2" y1="6" x2="18" y2="6" />
          <line x1="4" y1="6" x2="4" y2="16" />
          <line x1="16" y1="6" x2="16" y2="16" />
          <line x1="4" y1="12" x2="16" y2="12" />
        </g>
      )}
      {category === "desk" && (
        <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <line x1="2" y1="6" x2="18" y2="6" />
          <rect x="3" y="6" width="7" height="4" rx="0.5" />
          <rect x="10" y="6" width="7" height="4" rx="0.5" />
          <line x1="4" y1="10" x2="4" y2="17" />
          <line x1="16" y1="10" x2="16" y2="17" />
        </g>
      )}
      {category === "cabinet" && (
        <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <rect x="4" y="2" width="12" height="16" rx="1" />
          <line x1="4" y1="10" x2="16" y2="10" />
        </g>
      )}
    </svg>
  );
}

function FurnitureThumb({ item }: { item: FurnitureItem }) {
  const isOpenBox = isParametricOpenCabinet(item.tiers.beginner.cutList);
  const category = item.category;
  const slug = item.slug;
  return (
    <svg
      viewBox="0 0 180 110"
      className="h-28 w-full rounded-xl bg-wood-bg/80 p-2"
      aria-hidden="true"
    >
      <ellipse cx="90" cy="96" rx="62" ry="6" fill="#e5d8c6" />
      {slug === "bedside-nightstand" && (
        <g>
          <rect x="58" y="76" width="6" height="18" rx="1" fill="#a67d50" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="116" y="76" width="6" height="18" rx="1" fill="#a67d50" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="64" y="80" width="52" height="5" fill="#c29c70" stroke="#6c431d" strokeWidth="1" />
          <rect x="54" y="24" width="72" height="52" rx="1.5" fill="#d7b68d" stroke="#6c431d" strokeWidth="1.4" />
          <rect x="58" y="28" width="64" height="18" rx="1" fill="#f2e1ca" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="82" y="28" width="16" height="3.2" rx="0.6" fill="#6c431d" opacity="0.7" />
          <rect x="58" y="50" width="64" height="22" rx="1" fill="#efe3d0" stroke="#9e7f5a" strokeWidth="1" strokeDasharray="3 2" />
        </g>
      )}
      {slug === "shoe-storage-bench" && (
        <g>
          <rect x="28" y="34" width="124" height="9" rx="1.5" fill="#ebd3b3" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="33" y="43" width="114" height="47" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.4" />
          <rect x="38" y="47" width="49" height="17" fill="#efe3d0" stroke="#6c431d" strokeWidth="1" />
          <rect x="93" y="47" width="49" height="17" fill="#efe3d0" stroke="#6c431d" strokeWidth="1" />
          <rect x="38" y="67" width="49" height="17" fill="#efe3d0" stroke="#6c431d" strokeWidth="1" />
          <rect x="93" y="67" width="49" height="17" fill="#efe3d0" stroke="#6c431d" strokeWidth="1" />
          <rect x="38" y="84" width="104" height="6" fill="#a67d50" stroke="#6c431d" strokeWidth="1" />
        </g>
      )}
      {slug === "coffee-table" && (
        <g>
          <rect x="30" y="36" width="120" height="9" rx="1.5" fill="#ebd3b3" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="40" y="45" width="100" height="12" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="36" y="45" width="8" height="47" rx="1" fill="#b88d5d" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="136" y="45" width="8" height="47" rx="1" fill="#b88d5d" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="44" y="72" width="92" height="6" rx="1" fill="#dfc097" stroke="#6c431d" strokeWidth="1.1" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "storage" && (
        <g>
          <rect x="36" y="48" width="108" height="10" rx="2" fill="#dfc097" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="52" y="58" width="7" height="22" rx="1" fill="#4b5563" />
          <rect x="121" y="58" width="7" height="22" rx="1" fill="#4b5563" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "seating" && (
        <g>
          <rect x="30" y="44" width="120" height="10" rx="2" fill="#dfc097" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="38" y="54" width="104" height="10" rx="1" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="36" y="54" width="9" height="38" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="135" y="54" width="9" height="38" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="45" y="76" width="90" height="6" rx="1" fill="#cfa97e" stroke="#6c431d" strokeWidth="1" />
        </g>
      )}
      {category === "desk" && (
        <g>
          <rect x="26" y="29" width="128" height="8" rx="1.5" fill="#ebd3b3" stroke="#6c431d" strokeWidth="1.4" />
          <rect x="26" y="37" width="128" height="19" rx="1" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="30" y="40" width="58" height="13" rx="1" fill="#f2e1ca" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="52" y="40" width="14" height="3.2" rx="0.6" fill="#6c431d" opacity="0.7" />
          <rect x="92" y="40" width="58" height="13" rx="1" fill="#f2e1ca" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="114" y="40" width="14" height="3.2" rx="0.6" fill="#6c431d" opacity="0.7" />
          <rect x="32" y="56" width="7" height="37" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="141" y="56" width="7" height="37" rx="1" fill="#c29c70" stroke="#6c431d" strokeWidth="1.1" />
          <rect x="39" y="80" width="102" height="5" rx="0.8" fill="#d5b084" stroke="#6c431d" strokeWidth="0.9" opacity="0.85" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "cabinet" && isOpenBox && (
        <g>
          {/* Open 5-sided box with recessed back & middle shelf */}
          <rect x="61" y="24" width="58" height="62" fill="#efe3d0" stroke="#9e7f5a" strokeWidth="1" strokeDasharray="3 2" />
          <rect x="59" y="18" width="62" height="7" fill="#ebd3b3" stroke="#6c431d" strokeWidth="1.3" />
          <rect x="59" y="85" width="62" height="7" fill="#dfc097" stroke="#6c431d" strokeWidth="1.3" />
          <rect x="59" y="51.5" width="62" height="7" fill="#dfc097" stroke="#6c431d" strokeWidth="1.3" />
          <rect x="52" y="18" width="7" height="74" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.3" />
          <rect x="121" y="18" width="7" height="74" fill="#cfa97e" stroke="#6c431d" strokeWidth="1.3" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "cabinet" && !isOpenBox && (
        <g>
          <rect x="52" y="20" width="76" height="68" rx="2" fill="#d7b68d" stroke="#6c431d" strokeWidth="1.5" />
          <rect x="56" y="25" width="32" height="58" rx="1" fill="#efe0cb" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="92" y="25" width="32" height="58" rx="1" fill="#efe0cb" stroke="#6c431d" strokeWidth="1.2" />
          <rect x="83" y="49" width="2.5" height="10" rx="1" fill="#6c431d" />
          <rect x="94.5" y="49" width="2.5" height="10" rx="1" fill="#6c431d" />
          <rect x="56" y="88" width="9" height="6" rx="1" fill="#a67d50" stroke="#6c431d" strokeWidth="1" />
          <rect x="115" y="88" width="9" height="6" rx="1" fill="#a67d50" stroke="#6c431d" strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}

function ScaleThumb160cm({ item }: { item: FurnitureItem }) {
  const groundY = 98;
  const pxPerMm = 76 / 1600;
  const itemW = Math.max(18, Math.min(82, item.overallSizeMm.widthMm * pxPerMm));
  const itemH = Math.max(10, Math.min(78, item.overallSizeMm.heightMm * pxPerMm));
  const itemX = 86;
  const itemY =
    item.slug === "wall-shelf"
      ? groundY - 1320 * pxPerMm - itemH
      : groundY - itemH;
  const wCm = (item.overallSizeMm.widthMm / 10).toFixed(0);
  const hCm = (item.overallSizeMm.heightMm / 10).toFixed(0);

  return (
    <svg
      viewBox="0 0 180 110"
      className="h-28 w-full rounded-xl bg-wood-bg/80 p-2"
      aria-hidden="true"
    >
      <line x1="18" y1={groundY} x2="166" y2={groundY} stroke="#c8b8a6" strokeWidth="1.2" />
      {/* 160 cm silhouette */}
      <line x1="34" y1={groundY} x2="34" y2={groundY - 76} stroke="#8c7a68" strokeWidth="1" strokeDasharray="2 2" />
      <text x="34" y={groundY - 80} textAnchor="middle" fontSize="7" fill="#6b5b4b" fontWeight="600">
        160 cm
      </text>
      <circle cx="56" cy={groundY - 70} r="5.5" fill="#a69b8e" />
      <rect x="49" y={groundY - 63} width="14" height="27" rx="5" fill="#a69b8e" />
      <rect x="50.5" y={groundY - 37} width="4.5" height="37" rx="2" fill="#a69b8e" />
      <rect x="57" y={groundY - 37} width="4.5" height="37" rx="2" fill="#a69b8e" />

      {/* Furniture block to scale */}
      <rect
        x={itemX}
        y={itemY}
        width={itemW}
        height={itemH}
        rx="2"
        fill="#dfc097"
        stroke="#6c431d"
        strokeWidth="1.3"
      />
      <text
        x={itemX + itemW / 2}
        y={Math.max(12, itemY - 4)}
        textAnchor="middle"
        fontSize="7"
        fill="#5b3b18"
        fontWeight="700"
      >
        {wCm}×{hCm} cm
      </text>
    </svg>
  );
}

function CardMediaSlider({ item }: { item: FurnitureItem }) {
  const slides = useMemo(() => {
    const list: Array<{ id: string; kind: "thumb" | "scale" | "image"; url?: string }> = [
      { id: "thumb", kind: "thumb" },
      { id: "scale", kind: "scale" },
    ];
    for (const asset of item.assets ?? []) {
      if (asset.kind === "photo" || asset.kind === "cover") {
        list.push({ id: asset.id, kind: "image", url: asset.url });
      }
    }
    return list;
  }, [item.assets]);

  const [idx, setIdx] = useState(0);
  const current = slides[idx % slides.length];

  return (
    <div className="relative">
      {current.kind === "thumb" && <FurnitureThumb item={item} />}
      {current.kind === "scale" && <ScaleThumb160cm item={item} />}
      {current.kind === "image" && current.url && (
        <img
          src={current.url}
          alt={item.nameTh}
          className="h-28 w-full rounded-xl bg-wood-bg/80 object-cover"
        />
      )}

      {slides.length > 1 && (
        <>
          <button
            type="button"
            aria-label="รูปก่อนหน้า"
            onClick={(e) => {
              e.stopPropagation();
              setIdx((prev) => (prev - 1 + slides.length) % slides.length);
            }}
            className="absolute top-1/2 left-1.5 -translate-y-1/2 rounded-full border border-wood-border bg-wood-surface/90 p-1 text-wood-text opacity-85 transition hover:bg-wood-soft hover:opacity-100"
          >
            <ChevronLeft className="h-3 w-3" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="รูปถัดไป"
            onClick={(e) => {
              e.stopPropagation();
              setIdx((prev) => (prev + 1) % slides.length);
            }}
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full border border-wood-border bg-wood-surface/90 p-1 text-wood-text opacity-85 transition hover:bg-wood-soft hover:opacity-100"
          >
            <ChevronRight className="h-3 w-3" aria-hidden="true" />
          </button>
          <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1">
            {slides.map((s, sIdx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  sIdx === idx % slides.length
                    ? "w-3.5 bg-wood-accent"
                    : "w-1.5 bg-wood-border"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function CatalogPage({
  catalogItems,
  onOpenItem,
}: CatalogPageProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | FurnitureCategory>("all");

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = catalogItems.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      const haystack = `${item.nameTh} ${item.nameEn} ${item.summary} ${item.tags.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
    return sortFurnitureByComplexity(filtered);
  }, [catalogItems, query, category]);

  function renderCard(item: FurnitureItem) {
    const beginnerBudget = calculateBudget(item.tiers.beginner.shoppingList);
    const cutLayout = computeCutLayout(item.tiers.beginner.cutList);
    const edgeSummary = summarizeEdgeBanding(item.tiers.beginner.cutList, item.slug);
    const kitPrice = estimateFlatPackKitPrice({
      materialMinThb: beginnerBudget.minThb,
      materialMaxThb: beginnerBudget.maxThb,
      totalSheets: cutLayout.totalSheets,
      totalEdgeMeters: edgeSummary.totalMeters,
      totalPieces: getTotalCutPieces(item.tiers.beginner.cutList),
    });

    return (
      <article
        key={item.slug}
        className="group flex flex-col rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-wood-accent/60 hover:shadow-sm"
      >
        <CardMediaSlider item={item} />

        <div className="mt-3 flex-1">
          <h3 className="text-base font-bold text-wood-text group-hover:text-wood-accent-dark">
            {item.nameTh}
          </h3>
          <p className="text-xs text-wood-muted">{item.nameEn}</p>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-wood-muted">
            {item.summary}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-md bg-wood-bg px-2 py-1 font-mono text-wood-text">
              {formatOverallSize(
                item.overallSizeMm.widthMm,
                item.overallSizeMm.depthMm,
                item.overallSizeMm.heightMm,
                item.defaultUnit
              )}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-wood-accent-dark">
              ราคาประมาณการ {formatBudgetRange(kitPrice.totalMinThb, kitPrice.totalMaxThb)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenItem(item.slug)}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-wood-accent px-3 py-2 text-sm font-semibold text-white transition hover:bg-wood-accent-dark"
        >
          ดูรายละเอียดและสั่งซื้อ
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-7">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-wood-soft px-3 py-1 text-xs font-semibold text-wood-accent-dark">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            CM Studio
          </p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-wood-text sm:text-3xl">
            เฟอร์นิเจอร์ไม้พร้อมประกอบ สั่งปรับขนาดได้
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-wood-muted">
            เลือกแบบที่ชอบ ปรับขนาดและชนิดไม้ตามพื้นที่จริง
            ตัดแผ่น ปิดขอบ และเจาะรูนำพร้อมประกอบได้ง่ายด้วยไขควง ตลับเมตร และกาวงานไม้
          </p>
        </div>
      </section>

      {/* Unified Catalog Container (Search, Filters & Grid) */}
      <section className="overflow-hidden rounded-2xl border border-wood-border bg-wood-surface shadow-xs">
        {/* Header & Search/Filter Toolbar */}
        <div className="space-y-3 border-b border-wood-border bg-wood-surface p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-wood-text">
                แบบเฟอร์นิเจอร์
              </h2>
              <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-xs font-semibold text-wood-accent-dark">
                {filteredCatalog.length} แบบ
              </span>
            </div>

            <div className="relative w-full sm:max-w-sm">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-wood-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาแบบเฟอร์นิเจอร์หรือวัสดุ..."
                className="w-full rounded-xl border border-wood-border bg-wood-bg py-2 pr-3 pl-9 text-sm text-wood-text placeholder:text-wood-muted/80 focus:border-wood-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-wood-border/80 bg-wood-bg/60 p-2.5">
            {CATEGORY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  category === opt.value
                    ? "bg-wood-accent text-white shadow-xs"
                    : "bg-wood-surface text-wood-text hover:bg-wood-soft"
                }`}
              >
                <CategoryIcon category={opt.value} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid Body */}
        <div className="bg-wood-bg/35 p-4 sm:p-5">
          {filteredCatalog.length === 0 ? (
            <div className="rounded-xl border border-dashed border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
              ไม่พบแบบเฟอร์นิเจอร์ที่ตรงกับเงื่อนไข ลองเปลี่ยนคำค้นหรือหมวดหมู่
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCatalog.map((item) => renderCard(item))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

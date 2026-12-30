import { useMemo, useState } from "react";
import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Ruler,
  Scissors,
  Search,
  Sparkles,
} from "lucide-react";
import {
  DEFAULT_MATERIALS,
  type ComplexityLevel,
  type FurnitureCategory,
  type FurnitureItem,
  type MaterialOption,
} from "@cm-studio/shared";
import { FurnitureThumbSvg } from "../components/FurnitureThumbSvg";
import { applyCustomization } from "../lib/customizer";
import { ENABLE_CHECKOUT } from "../lib/featureFlags";
import { computeFlatPackSummary } from "../lib/flatPackPricing";
import { formatOverallSize, formatThb } from "../lib/format";
import { resolveStorefrontCustomization } from "../lib/urlState";

interface CatalogPageProps {
  catalogItems: FurnitureItem[];
  materials?: MaterialOption[];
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

  return (
    <svg
      viewBox="0 0 180 110"
      className="h-28 w-full rounded-xl bg-wood-bg/80 p-2"
      aria-hidden="true"
    >
      <line x1="18" y1={groundY} x2="166" y2={groundY} stroke="#c8b8a6" strokeWidth="1.2" />
      {/* Clean label-free human silhouette */}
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
    </svg>
  );
}

function CardMediaSlider({
  item,
  materialCode,
}: {
  item: FurnitureItem;
  materialCode?: string | null;
}) {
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
      {current.kind === "thumb" && (
        <FurnitureThumbSvg
          item={item}
          materialCode={materialCode}
          className="h-32 w-full rounded-xl bg-wood-bg/80 p-2.5"
        />
      )}
      {current.kind === "scale" && <ScaleThumb160cm item={item} />}
      {current.kind === "image" && current.url && (
        <img
          src={current.url}
          alt={item.nameTh}
          className="h-32 w-full rounded-xl bg-wood-bg/80 object-cover"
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
  materials = DEFAULT_MATERIALS,
  onOpenItem,
}: CatalogPageProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | FurnitureCategory>("all");

  const visibleCategories = useMemo(() => {
    const present = new Set(catalogItems.map((i) => i.category));
    return CATEGORY_OPTIONS.filter(
      (opt) => opt.value === "all" || present.has(opt.value)
    );
  }, [catalogItems]);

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
    const defaultCustom = resolveStorefrontCustomization(item, materials);
    const customized = applyCustomization(
      item,
      item.tiers.beginner,
      defaultCustom,
      materials,
      []
    );
    const { pricing: kitPrice } = computeFlatPackSummary(
      customized.item,
      customized.tierPlan,
      customized.selectedMaterial
    );

    return (
      <article
        key={item.slug}
        onClick={() => onOpenItem(item.slug)}
        className="group flex cursor-pointer flex-col rounded-2xl border border-wood-border bg-wood-surface p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-wood-accent/60 hover:shadow-md sm:p-5"
      >
        <CardMediaSlider
          item={item}
          materialCode={customized.selectedMaterial?.code}
        />

        <div className="mt-3.5 flex-1">
          <h3 className="text-lg font-bold text-wood-text group-hover:text-wood-accent-dark">
            {item.nameTh}
          </h3>
          <p className="text-xs text-wood-muted">{item.nameEn}</p>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-wood-muted">
            {item.summary}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="tabular-nums rounded-md bg-wood-bg px-2.5 py-1 font-mono font-medium text-wood-text">
              {formatOverallSize(
                item.overallSizeMm.widthMm,
                item.overallSizeMm.depthMm,
                item.overallSizeMm.heightMm,
                "cm"
              )}
            </span>
            <span className="rounded-md bg-wood-soft/60 px-2 py-1 font-medium text-wood-accent-dark">
              ปรับขนาดได้ตามพื้นที่
            </span>
          </div>

          <div className="mt-3.5 flex items-baseline justify-between gap-2 border-t border-wood-border/60 pt-3">
            <span className="text-xs text-wood-muted">ราคาประเมินเริ่มต้น</span>
            <span className="tabular-nums text-base font-extrabold text-wood-accent-dark">
              {formatThb(kitPrice.netPriceThb)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenItem(item.slug);
          }}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-wood-accent px-4 py-2.5 text-sm font-bold text-white transition hover:bg-wood-accent-dark"
        >
          {ENABLE_CHECKOUT ? "ปรับขนาดและสั่งซื้อ" : "ปรับขนาดและขอราคา"}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </article>
    );
  }

  const isCuratedCompact = catalogItems.length <= 3;

  return (
    <div className="space-y-6">
      {/* Hero + 3-Step Value Strip */}
      <section className="rounded-2xl border border-wood-border bg-wood-surface p-5 sm:p-7">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-wood-soft px-3 py-1 text-xs font-semibold text-wood-accent-dark">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            CM Studio · สั่งตัดตามขนาดจริง
          </p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-wood-text sm:text-3xl">
            เฟอร์นิเจอร์ไม้พร้อมประกอบ
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-wood-muted">
            เลือกแบบที่ชอบ ปรับขนาดและเลือกชนิดไม้ให้พอดีกับพื้นที่จริง
            โรงไม้ตัด ปิดขอบ และเจาะรูนำให้ครบ ประกอบเองได้ง่ายใน 20–30 นาที
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 border-t border-wood-border/70 pt-4 sm:grid-cols-3">
          <div className="flex items-start gap-2.5 rounded-xl bg-wood-bg/60 p-3">
            <Ruler className="mt-0.5 h-4.5 w-4.5 shrink-0 text-wood-accent" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-bold text-wood-text">1. ปรับขนาดเป๊ะตามมุมบ้าน</p>
              <p className="mt-0.5 text-wood-muted">กำหนด ก×ล×ส เป็น cm และเลือกชนิดไม้ที่ชอบ</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-wood-bg/60 p-3">
            <Scissors className="mt-0.5 h-4.5 w-4.5 shrink-0 text-wood-accent" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-bold text-wood-text">2. ตัด ปิดขอบ เจาะรูนำครบ</p>
              <p className="mt-0.5 text-wood-muted">ไม่ต้องใช้สว่าน แถมสกรูและประแจหกเหลี่ยมในกล่อง</p>
            </div>
          </div>
          <div className="flex items-start gap-2.5 rounded-xl bg-wood-bg/60 p-3">
            <Box className="mt-0.5 h-4.5 w-4.5 shrink-0 text-wood-accent" aria-hidden="true" />
            <div className="text-xs">
              <p className="font-bold text-wood-text">3. สแกน QR ดู 3D ประกอบทีละขั้น</p>
              <p className="mt-0.5 text-wood-muted">คู่มือภาพ 3D หมุนได้พร้อมป้ายรหัส A, B, C ตรงแผ่นจริง</p>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Container */}
      <section className="overflow-hidden rounded-2xl border border-wood-border bg-wood-surface shadow-xs">
        <div className="space-y-3 border-b border-wood-border bg-wood-surface p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-wood-text">
                {isCuratedCompact ? "รุ่นแนะนำพร้อมสั่งตัด" : "แบบเฟอร์นิเจอร์"}
              </h2>
              <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-xs font-semibold text-wood-accent-dark">
                {filteredCatalog.length} แบบ
              </span>
            </div>

            {!isCuratedCompact && (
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
            )}
          </div>

          {!isCuratedCompact && visibleCategories.length > 2 && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-wood-border/80 bg-wood-bg/60 p-2.5">
              {visibleCategories.map((opt) => (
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
          )}
        </div>

        {/* Product Grid Body */}
        <div className="bg-wood-bg/35 p-4 sm:p-5">
          {filteredCatalog.length === 0 ? (
            <div className="rounded-xl border border-dashed border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
              ไม่พบแบบเฟอร์นิเจอร์ที่ตรงกับเงื่อนไข ลองเปลี่ยนคำค้นหรือหมวดหมู่
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
                filteredCatalog.length > 2 ? "lg:grid-cols-3" : ""
              }`}
            >
              {filteredCatalog.map((item) => renderCard(item))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

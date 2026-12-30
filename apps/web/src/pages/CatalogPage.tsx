import { useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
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
import {
  HERO_BANNER_PHOTO_URL,
  resolveBuyerSummaryTh,
  resolveProductPhotoUrl,
} from "../lib/materialSwatches";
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

  const catalogEntries = useMemo(() => {
    return sortFurnitureByComplexity(catalogItems).map((item) => {
      const defaultCustom = resolveStorefrontCustomization(item, materials);
      const customized = applyCustomization(
        item,
        item.tiers.beginner,
        defaultCustom,
        materials,
        []
      );
      const { pricing } = computeFlatPackSummary(
        customized.item,
        customized.tierPlan,
        customized.selectedMaterial
      );
      return {
        item,
        materialCode: customized.selectedMaterial?.code,
        bounds: customized.bounds,
        priceThb: pricing.netPriceThb,
      };
    });
  }, [catalogItems, materials]);

  const minStartingPriceThb = useMemo(() => {
    if (catalogEntries.length === 0) return null;
    return Math.min(...catalogEntries.map((entry) => entry.priceThb));
  }, [catalogEntries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogEntries.filter(({ item }) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      const haystack = `${item.nameTh} ${item.nameEn} ${item.summary} ${item.tags.join(" ")}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [catalogEntries, query, category]);

  const isCuratedCompact = catalogItems.length <= 3;

  function scrollToProducts() {
    document
      .getElementById("catalog-products")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <div>
      {/* Full-Bleed Architectural Hero */}
      <section className="relative overflow-hidden bg-[#ebe3d6]">
        <div className="relative flex min-h-[370px] flex-col justify-between sm:min-h-[500px]">
          <img
            src={HERO_BANNER_PHOTO_URL}
            alt="ม้านั่งเก็บรองเท้าพร้อมประกอบ CM Studio"
            fetchPriority="high"
            className="cm-reveal-scale absolute inset-0 h-full w-full object-cover object-[76%_center] sm:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-wood-bg/96 via-wood-bg/65 to-transparent sm:bg-gradient-to-r sm:from-wood-bg/94 sm:via-wood-bg/58 sm:to-transparent" />

          <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-7 pb-32 sm:px-8 sm:pt-14 sm:pb-16">
            <div className="max-w-lg">
              <h1 className="cm-reveal-up text-[28px] leading-[1.16] font-bold tracking-tight text-wood-ink sm:text-[46px] sm:leading-[1.12]">
                พอดีมุมห้อง
                <br />
                เป๊ะทุกเซนติเมตร
              </h1>
              <p className="cm-reveal-up cm-delay-1 mt-3.5 max-w-md text-sm leading-relaxed text-[#4f4135]">
                เฟอร์นิเจอร์ไม้พร้อมประกอบ ปรับขนาดให้ลงตัวกับพื้นที่จริงได้ง่ายๆ
                ส่งครบชุดถึงบ้าน ประกอบเองสบายใน 15–30 นาที
              </p>
              <div className="cm-reveal-up cm-delay-2 mt-6 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToProducts}
                  className="inline-flex items-center gap-2 rounded-full bg-wood-ink px-6 py-3 text-sm font-semibold text-wood-surface transition hover:bg-wood-ink-hover"
                >
                  เลือกแบบและปรับขนาด
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {minStartingPriceThb !== null && (
                  <span className="tabular-nums font-mono text-xs text-[#5f4f40]">
                    เริ่มต้น {formatThb(minStartingPriceThb)}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Compact 2-Point Strip */}
      <section className="border-y border-wood-border bg-wood-bg">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-wood-border">
          <div className="px-4 py-3.5 sm:px-8 sm:py-5">
            <span className="font-mono text-xs font-semibold text-wood-accent">01</span>
            <h2 className="mt-0.5 text-xs font-bold text-wood-ink sm:text-sm">
              ปรับขนาดได้ตามใจนึก
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-wood-muted">
              กำหนดกว้าง ลึก สูง เป็น cm ให้พอดีกับมุมห้องของคุณ
            </p>
          </div>
          <div className="px-4 py-3.5 sm:px-8 sm:py-5">
            <span className="font-mono text-xs font-semibold text-wood-accent">02</span>
            <h2 className="mt-0.5 text-xs font-bold text-wood-ink sm:text-sm">
              สแกน QR ดูคู่มือ 3D ทีละขั้น
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-wood-muted">
              เปิดมือถือหมุนดูได้ทุกมุม ประกอบตามได้ง่าย ไม่ต้องงงคู่มือกระดาษ
            </p>
          </div>
        </div>
      </section>

      {/* Framed Product Cards */}
      <section
        id="catalog-products"
        className="bg-[#f2ebe0]/65 px-4 py-8 sm:px-8 sm:py-12"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-baseline sm:justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-wood-ink sm:text-2xl">
                เลือกแบบที่เหมาะกับมุมห้อง
              </h2>
              <p className="mt-0.5 text-xs text-wood-muted">
                คลิกเพื่อปรับขนาด เลือกผิวไม้ และดูตัวอย่าง 3D
              </p>
            </div>

            {!isCuratedCompact && (
              <div className="relative w-full sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-wood-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ค้นหาแบบเฟอร์นิเจอร์..."
                  className="w-full rounded-xl border border-wood-border bg-wood-surface py-2 pr-3 pl-9 text-sm text-wood-ink placeholder:text-wood-muted/80 focus:border-wood-ink focus:outline-none"
                />
              </div>
            )}
          </div>

          {!isCuratedCompact && visibleCategories.length > 2 && (
            <div className="mb-6 flex flex-wrap items-center gap-1.5">
              {visibleCategories.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setCategory(opt.value)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    category === opt.value
                      ? "bg-wood-ink text-wood-surface"
                      : "border border-wood-border bg-wood-surface text-wood-text hover:bg-wood-soft"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
              ไม่พบแบบเฟอร์นิเจอร์ที่ตรงกับเงื่อนไข ลองเปลี่ยนคำค้นหรือหมวดหมู่
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-8 ${
                filteredEntries.length > 2 ? "lg:grid-cols-3" : ""
              }`}
            >
              {filteredEntries.map(({ item, materialCode, bounds, priceThb }) => {
                const photoUrl = resolveProductPhotoUrl(item.slug);
                const minWCm = Math.round(bounds.minWidthMm / 10);
                const maxWCm = Math.round(bounds.maxWidthMm / 10);
                return (
                  <article
                    key={item.slug}
                    onClick={() => onOpenItem(item.slug)}
                    className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-wood-border bg-wood-surface shadow-xs transition hover:-translate-y-0.5 hover:border-[#c9b79f] hover:shadow-md"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#efe8dc]">
                      {photoUrl ? (
                        <img
                          src={photoUrl}
                          alt={item.nameTh}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-4">
                          <FurnitureThumbSvg
                            item={item}
                            materialCode={materialCode}
                            className="h-full w-full"
                          />
                        </div>
                      )}
                      <span className="tabular-nums absolute top-3 left-3 rounded-full bg-wood-surface/92 px-3 py-1 font-mono text-xs font-medium text-wood-ink backdrop-blur">
                        {formatOverallSize(
                          item.overallSizeMm.widthMm,
                          item.overallSizeMm.depthMm,
                          item.overallSizeMm.heightMm,
                          "cm"
                        )}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-bold text-wood-ink transition group-hover:text-wood-accent-dark">
                            {item.nameTh}
                          </h3>
                          <p className="text-xs text-wood-muted">{item.nameEn}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-xs text-wood-muted">เริ่มต้น</span>
                          <span className="tabular-nums text-lg font-extrabold text-wood-ink">
                            {formatThb(priceThb)}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2.5 flex-1 text-xs leading-relaxed text-[#5f4f40]">
                        {resolveBuyerSummaryTh(item.slug, item.summary)}
                      </p>

                      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-wood-muted">
                        <span className="tabular-nums rounded-lg bg-[#f6f0e6] px-2.5 py-1">
                          ปรับกว้างได้ {minWCm}–{maxWCm} cm
                        </span>
                        <span className="rounded-lg bg-[#f6f0e6] px-2.5 py-1">
                          ประกอบง่าย 15–30 นาที
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenItem(item.slug);
                        }}
                        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-wood-ink py-3 text-sm font-semibold text-wood-surface transition hover:bg-wood-ink-hover"
                      >
                        {ENABLE_CHECKOUT ? "ปรับขนาดและสั่งซื้อ" : "ปรับขนาดและขอราคา"}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

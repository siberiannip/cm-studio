import { lazy, Suspense, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import type {
  FurnitureItem,
  LoadDuty,
  SvgColorPalette,
  TierPlan,
} from "@cm-studio/shared";
import type { ShowcaseCameraPreset } from "./AssemblyViewer3D";

const AssemblyViewer3D = lazy(() => import("./AssemblyViewer3D"));

type GallerySlide =
  | { id: string; kind: "3d"; preset: ShowcaseCameraPreset; label: string }
  | { id: string; kind: "image"; url: string; label: string };

const INTERACTIVE_SLUGS = new Set([
  "sample-cabinet",
  "bedside-nightstand",
  "desk-with-drawer",
]);

interface ProductShowcaseGalleryProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  palette?: SvgColorPalette;
  screwsPerEdge: number;
  materialCode?: string | null;
  loadDuty: LoadDuty;
}

export function ProductShowcaseGallery({
  item,
  tierPlan,
  palette,
  screwsPerEdge,
  materialCode,
  loadDuty,
}: ProductShowcaseGalleryProps) {
  const slides = useMemo<GallerySlide[]>(() => {
    const list: GallerySlide[] = [
      { id: "3d-iso", kind: "3d", preset: "iso", label: "3D โต้ตอบ" },
      { id: "3d-front", kind: "3d", preset: "front", label: "มุมหน้าตรง" },
      { id: "3d-side", kind: "3d", preset: "side", label: "มุมด้านข้าง" },
    ];
    if (INTERACTIVE_SLUGS.has(item.slug)) {
      list.push({
        id: "3d-open",
        kind: "3d",
        preset: "open",
        label: item.slug === "sample-cabinet" ? "มุมเปิดบานตู้" : "มุมเปิดลิ้นชัก",
      });
    }
    for (const asset of item.assets ?? []) {
      if (asset.kind === "photo" || asset.kind === "cover") {
        list.push({
          id: asset.id,
          kind: "image",
          url: asset.url,
          label: asset.title ?? "ภาพประกอบ",
        });
      }
    }
    return list;
  }, [item.slug, item.assets]);

  const [activeIndex, setActiveIndex] = useState(0);
  const safeIndex = activeIndex < slides.length ? activeIndex : 0;
  const activeSlide = slides[safeIndex];
  const lastPreset: ShowcaseCameraPreset =
    activeSlide.kind === "3d" ? activeSlide.preset : "iso";

  function goPrev() {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }

  function goNext() {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }

  return (
    <section className="rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
      <div className="relative">
        <div className={activeSlide.kind === "3d" ? "block" : "hidden"}>
          <Suspense
            fallback={
              <div className="flex h-[380px] items-center justify-center rounded-xl border border-wood-border bg-wood-bg text-xs text-wood-muted sm:h-[460px]">
                กำลังโหลดตัวอย่าง 3D...
              </div>
            }
          >
            <AssemblyViewer3D
              item={item}
              tierPlan={tierPlan}
              checklist={tierPlan.checklist}
              palette={palette}
              screwsPerEdge={screwsPerEdge}
              materialCode={materialCode}
              loadDuty={loadDuty}
              joineryMode="standard"
              mode="showcase"
              cameraPreset={lastPreset}
              showHumanDefault
              hideStepControls
            />
          </Suspense>
        </div>

        {activeSlide.kind === "image" && (
          <div className="flex h-[380px] items-center justify-center overflow-hidden rounded-xl border border-wood-border bg-wood-bg sm:h-[460px]">
            <img
              src={activeSlide.url}
              alt={activeSlide.label}
              className="h-full w-full object-contain"
            />
          </div>
        )}

        {slides.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="มุมก่อนหน้า"
              className="no-print absolute top-1/2 left-2.5 -translate-y-1/2 rounded-full border border-wood-border bg-wood-surface/90 p-2 text-wood-text shadow-sm backdrop-blur transition hover:bg-wood-soft"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="มุมถัดไป"
              className="no-print absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full border border-wood-border bg-wood-surface/90 p-2 text-wood-text shadow-sm backdrop-blur transition hover:bg-wood-soft"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}
      </div>

      {/* Slide Selector Strip */}
      <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="มุมมองสินค้า">
          {slides.map((slide, idx) => {
            const active = idx === safeIndex;
            return (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveIndex(idx)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "border-wood-accent bg-wood-accent text-white shadow-xs"
                    : "border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
                }`}
              >
                {slide.kind === "image" && (
                  <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{slide.label}</span>
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-medium text-wood-muted">
          {safeIndex + 1} / {slides.length}
        </span>
      </div>
    </section>
  );
}

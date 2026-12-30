import { lazy, Suspense, useEffect, useState } from "react";
import type {
  FurnitureItem,
  LoadDuty,
  SvgColorPalette,
  TierPlan,
} from "@cm-studio/shared";
import { isParametricOpenCabinet } from "../lib/customizer";
import { resolveMaterialSwatch } from "../lib/materialSwatches";

const AssemblyViewer3D = lazy(() => import("./AssemblyViewer3D"));

type PreviewView = "3d" | "scale";

const INTERACTIVE_SLUGS = new Set([
  "sample-cabinet",
  "bedside-nightstand",
  "desk-with-drawer",
]);

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function HumanScaleIllustrationSvg({
  item,
  materialCode,
}: {
  item: FurnitureItem;
  materialCode?: string | null;
}) {
  const sw = resolveMaterialSwatch(materialCode);
  const groundY = 252;
  const personHeightPx = 186;
  const pxPerMm = personHeightPx / 1600;
  const itemW = Math.max(28, Math.min(240, item.overallSizeMm.widthMm * pxPerMm));
  const itemH = Math.max(18, Math.min(210, item.overallSizeMm.heightMm * pxPerMm));
  const personX = 165;
  const itemX = Math.min(395 - itemW / 2, personX + 76 + itemW / 2) - itemW / 2;
  const isWallShelf = item.slug === "wall-shelf";
  const itemY = isWallShelf
    ? groundY - 1320 * pxPerMm - itemH
    : groundY - itemH;
  const isOpenBox = isParametricOpenCabinet(item.tiers.beginner.cutList);

  const renderFurnitureShape = () => {
    const slug = item.slug;
    if (slug === "wall-shelf") {
      return (
        <g>
          <rect x={itemX} y={itemY} width={itemW} height={Math.max(12, itemH * 0.45)} rx="2" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.6" />
          <rect x={itemX + itemW * 0.16} y={itemY + Math.max(12, itemH * 0.45)} width="7" height={Math.max(16, itemH * 0.6)} rx="1.5" fill="#4b5563" />
          <rect x={itemX + itemW * 0.84 - 7} y={itemY + Math.max(12, itemH * 0.45)} width="7" height={Math.max(16, itemH * 0.6)} rx="1.5" fill="#4b5563" />
        </g>
      );
    }
    if (slug === "wood-bench") {
      return (
        <g>
          <rect x={itemX} y={itemY} width={itemW} height="12" rx="2" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x={itemX + 6} y={itemY + 12} width={Math.max(10, itemW - 12)} height="12" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x={itemX + 5} y={itemY + 12} width="10" height={Math.max(12, itemH - 12)} rx="1.5" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x={itemX + itemW - 15} y={itemY + 12} width="10" height={Math.max(12, itemH - 12)} rx="1.5" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x={itemX + 14} y={groundY - Math.max(14, itemH * 0.28)} width={Math.max(8, itemW - 28)} height="8" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.1" />
        </g>
      );
    }
    if (slug === "coffee-table") {
      return (
        <g>
          <rect x={itemX} y={itemY} width={itemW} height="11" rx="2" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x={itemX + 8} y={itemY + 11} width={Math.max(10, itemW - 16)} height="12" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x={itemX + 5} y={itemY + 11} width="9" height={Math.max(12, itemH - 11)} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x={itemX + itemW - 14} y={itemY + 11} width="9" height={Math.max(12, itemH - 11)} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x={itemX + 12} y={groundY - Math.max(18, itemH * 0.34)} width={Math.max(8, itemW - 24)} height="7" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.1" />
        </g>
      );
    }
    if (slug === "shoe-storage-bench") {
      const topH = 11;
      const bodyH = Math.max(20, itemH - topH);
      const innerW = Math.max(10, (itemW - 18) / 2);
      const innerH = Math.max(8, (bodyH - 16) / 2);
      return (
        <g>
          <rect x={itemX} y={itemY} width={itemW} height={topH} rx="2" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x={itemX + 3} y={itemY + topH} width={Math.max(12, itemW - 6)} height={bodyH} fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.4" />
          <rect x={itemX + 7} y={itemY + topH + 4} width={innerW} height={innerH} fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x={itemX + 11 + innerW} y={itemY + topH + 4} width={innerW} height={innerH} fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x={itemX + 7} y={itemY + topH + 8 + innerH} width={innerW} height={innerH} fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x={itemX + 11 + innerW} y={itemY + topH + 8 + innerH} width={innerW} height={innerH} fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
        </g>
      );
    }
    if (slug === "bedside-nightstand") {
      const legH = Math.max(14, itemH * 0.25);
      const boxH = Math.max(24, itemH - legH);
      return (
        <g>
          <rect x={itemX + 5} y={itemY + boxH} width="8" height={legH} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x={itemX + itemW - 13} y={itemY + boxH} width="8" height={legH} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x={itemX} y={itemY} width={itemW} height={boxH} rx="2" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x={itemX + 5} y={itemY + 6} width={Math.max(8, itemW - 10)} height={boxH * 0.36} rx="1" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x={itemX + itemW / 2 - 7} y={itemY + 6} width="14" height="3.5" rx="0.8" fill={sw.strokeHex} opacity="0.72" />
          <rect x={itemX + 5} y={itemY + boxH * 0.48} width={Math.max(8, itemW - 10)} height={boxH * 0.42} rx="1" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" strokeDasharray="3 2" opacity="0.85" />
        </g>
      );
    }
    if (slug === "desk-with-drawer") {
      const topH = 9;
      const apronH = Math.max(16, itemH * 0.22);
      const legH = Math.max(20, itemH - topH - apronH);
      const halfDrW = Math.max(10, (itemW - 16) / 2);
      return (
        <g>
          <rect x={itemX} y={itemY} width={itemW} height={topH} rx="1.5" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x={itemX + 2} y={itemY + topH} width={Math.max(14, itemW - 4)} height={apronH} fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x={itemX + 6} y={itemY + topH + 3} width={halfDrW} height={Math.max(8, apronH - 6)} rx="1" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1" />
          <rect x={itemX + 10 + halfDrW} y={itemY + topH + 3} width={halfDrW} height={Math.max(8, apronH - 6)} rx="1" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1" />
          <rect x={itemX + 5} y={itemY + topH + apronH} width="8" height={legH} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x={itemX + itemW - 13} y={itemY + topH + apronH} width="8" height={legH} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.3" />
        </g>
      );
    }
    if (isOpenBox) {
      return (
        <g>
          <rect x={itemX} y={itemY} width={itemW} height={itemH} rx="1.5" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x={itemX} y={itemY} width={itemW} height="7" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x={itemX} y={itemY + itemH - 7} width={itemW} height="7" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x={itemX} y={itemY + itemH / 2 - 3.5} width={itemW} height="7" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x={itemX} y={itemY} width="7" height={itemH} fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x={itemX + itemW - 7} y={itemY} width="7" height={itemH} fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.1" />
        </g>
      );
    }
    // Double-door cabinet default
    const legH = Math.min(12, itemH * 0.1);
    const bodyH = Math.max(20, itemH - legH);
    const doorW = Math.max(8, (itemW - 14) / 2);
    return (
      <g>
        <rect x={itemX} y={itemY} width={itemW} height={bodyH} rx="2" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.5" />
        <rect x={itemX + 5} y={itemY + 5} width={doorW} height={Math.max(10, bodyH - 10)} rx="1" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.2" />
        <rect x={itemX + 9 + doorW} y={itemY + 5} width={doorW} height={Math.max(10, bodyH - 10)} rx="1" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.2" />
        <rect x={itemX + 5 + doorW - 4} y={itemY + bodyH * 0.42} width="2.5" height="12" rx="1" fill={sw.strokeHex} />
        <rect x={itemX + 10.5 + doorW} y={itemY + bodyH * 0.42} width="2.5" height="12" rx="1" fill={sw.strokeHex} />
        <rect x={itemX + 6} y={itemY + bodyH} width="10" height={legH} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.1" />
        <rect x={itemX + itemW - 16} y={itemY + bodyH} width="10" height={legH} rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.1" />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 560 290"
      className="h-[360px] w-full rounded-xl border border-wood-border bg-[#f3ede4] sm:h-[440px]"
      role="img"
      aria-label={`ภาพจำลองสัดส่วน ${item.nameTh} เทียบกับคน`}
    >
      {/* Clean studio horizon & floor */}
      <rect x="0" y={groundY} width="560" height={290 - groundY} fill="#ebe2d5" />
      <line x1="28" y1={groundY} x2="532" y2={groundY} stroke="#c8b8a6" strokeWidth="1.5" />

      {/* Ground shadows */}
      <ellipse cx={personX} cy={groundY + 2} rx="30" ry="5" fill="#d3c5b4" />
      <ellipse cx={itemX + itemW / 2} cy={groundY + 2} rx={Math.max(24, itemW * 0.56)} ry="5" fill="#d3c5b4" />

      {/* Minimalist label-free human silhouette (exact 160 cm proportion) */}
      <g fill="#9e9285">
        <circle cx={personX} cy={groundY - 172} r="13.5" />
        <rect x={personX - 5.5} y={groundY - 160} width="11" height="10" rx="4" />
        <rect x={personX - 18.5} y={groundY - 151} width="37" height="66" rx="14" />
        <rect x={personX - 27.5} y={groundY - 147} width="9.5" height="58" rx="4.75" transform={`rotate(4 ${personX - 22.75} ${groundY - 147})`} />
        <rect x={personX + 18} y={groundY - 147} width="9.5" height="58" rx="4.75" transform={`rotate(-4 ${personX + 22.75} ${groundY - 147})`} />
        <rect x={personX - 14.5} y={groundY - 90} width="12.5" height="90" rx="6" />
        <rect x={personX + 2} y={groundY - 90} width="12.5" height="90" rx="6" />
      </g>

      {/* Proportional furniture silhouette (label-free) */}
      {renderFurnitureShape()}
    </svg>
  );
}

interface ProductPreviewModalProps {
  open: boolean;
  onClose: () => void;
  item: FurnitureItem;
  tierPlan: TierPlan;
  palette?: SvgColorPalette;
  screwsPerEdge: number;
  materialCode?: string | null;
  loadDuty: LoadDuty;
}

export function ProductPreviewModal({
  open,
  onClose,
  item,
  tierPlan,
  palette,
  screwsPerEdge,
  materialCode,
  loadDuty,
}: ProductPreviewModalProps) {
  const [view, setView] = useState<PreviewView>("3d");

  useEffect(() => {
    if (open) setView("3d");
  }, [open, item.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const wCm = fmtCm(item.overallSizeMm.widthMm);
  const dCm = fmtCm(item.overallSizeMm.depthMm);
  const hCm = fmtCm(item.overallSizeMm.heightMm);
  const isInteractive = INTERACTIVE_SLUGS.has(item.slug);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-preview-title"
        className="w-full max-w-3xl overflow-hidden rounded-3xl border border-wood-border/80 bg-wood-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Compact 2-Row Mobile / 1-Row Desktop Sheet Header */}
        <div className="space-y-3 border-b border-wood-border/70 px-4 py-3.5 sm:flex sm:items-center sm:justify-between sm:space-y-0 sm:px-5 sm:py-4">
          <div className="flex items-center justify-between gap-2 sm:contents">
            <h2
              id="product-preview-title"
              className="text-base font-bold text-wood-text sm:text-lg"
            >
              แสดงตัวอย่างสินค้า
            </h2>

            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-3 py-1.5 text-sm font-semibold text-wood-accent-dark transition hover:bg-wood-soft sm:order-3"
            >
              เสร็จสิ้น
            </button>
          </div>

          <div
            className="grid grid-cols-2 rounded-full bg-wood-bg p-1 sm:order-2 sm:inline-flex"
            role="tablist"
            aria-label="มุมมองตัวอย่างสินค้า"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === "3d"}
              onClick={() => setView("3d")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                view === "3d"
                  ? "bg-wood-surface text-wood-text shadow-xs"
                  : "text-wood-muted hover:text-wood-text"
              }`}
            >
              เฉพาะตัวสินค้า (3D)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "scale"}
              onClick={() => setView("scale")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                view === "scale"
                  ? "bg-wood-surface text-wood-text shadow-xs"
                  : "text-wood-muted hover:text-wood-text"
              }`}
            >
              เทียบขนาดกับคน
            </button>
          </div>
        </div>

        {/* Preview Viewport */}
        <div className="p-4 sm:p-5">
          {view === "3d" ? (
            <Suspense
              fallback={
                <div className="flex h-[360px] items-center justify-center rounded-xl border border-wood-border bg-wood-bg text-xs text-wood-muted sm:h-[440px]">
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
                hideStepControls
              />
            </Suspense>
          ) : (
            <HumanScaleIllustrationSvg
              item={item}
              materialCode={materialCode}
            />
          )}

          {/* Bottom Description */}
          <p className="mt-3 text-center text-xs leading-relaxed text-wood-muted">
            {view === "3d"
              ? `ขนาดสินค้าที่เลือก กว้าง ${wCm} × ลึก ${dCm} × สูง ${hCm} cm · ลากหมุนดูได้รอบทิศทาง${
                  isInteractive ? " หรือคลิกที่บานประตู/ลิ้นชักเพื่อลองเปิด–ปิด" : ""
                }`
              : `ภาพจำลองสัดส่วนสินค้าขนาด กว้าง ${wCm} × ลึก ${dCm} × สูง ${hCm} cm เทียบกับสัดส่วนผู้ใหญ่ความสูงเฉลี่ย 160 cm`}
          </p>
        </div>
      </div>
    </div>
  );
}

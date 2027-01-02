import { useMemo, useState } from "react";
import { ArrowLeft, ExternalLink, FileDown, FileSpreadsheet } from "lucide-react";
import type { FurnitureItem, MaterialOption } from "@cm-studio/shared";
import { BoardDrillingMapSvg } from "../components/BoardDrillingMapSvg";
import { applyCustomization, resolveDefaultMaterialId } from "../lib/customizer";
import type { SheetLayout } from "../lib/cutLayout";
import {
  buildFactorySpecRows,
  collectDrillingGuides,
  exportFactoryCutListCsv,
  exportFactorySpecPdf,
} from "../lib/exportFactorySpec";
import { computeFlatPackSummary } from "../lib/flatPackPricing";
import {
  getStandaloneProductDoc,
  resolveStandaloneDocUrl,
} from "../lib/standaloneDocs";
import {
  buildPackingHash,
  resolveStorefrontCustomization,
  type FurnitureQueryParams,
} from "../lib/urlState";

interface FactorySpecPageProps {
  item: FurnitureItem;
  materials: MaterialOption[];
  initialQuery?: FurnitureQueryParams;
  onBackToPacking: (packingHash: string) => void;
}

function FactorySheetSvg({ sheet }: { sheet: SheetLayout }) {
  const scale = 0.24;
  const pad = 22;
  const boardW = sheet.heightMm * scale;
  const boardH = sheet.widthMm * scale;
  const svgW = boardW + pad * 2;
  const svgH = boardH + pad * 2;

  return (
    <div className="space-y-1.5">
      <p className="text-[11px] font-medium text-wood-muted">
        แผ่นที่ {sheet.sheetIndex + 1} · {sheet.materialGroup} ({sheet.utilizationPct.toFixed(0)}%)
      </p>
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full rounded-xl border border-wood-border bg-[#faf7f2]"
        role="img"
        aria-label={`แผนผังตัดแผ่นที่ ${sheet.sheetIndex + 1} ${sheet.materialGroup}`}
      >
        <rect
          x={pad}
          y={pad}
          width={boardW}
          height={boardH}
          rx="2"
          fill="#efe9df"
          stroke="#241b14"
          strokeWidth="1.4"
        />

        {sheet.parts.map((p, idx) => {
          const rx = pad + p.yMm * scale;
          const ry = pad + p.xMm * scale;
          const rw = Math.max(2, p.lengthMm * scale);
          const rh = Math.max(2, p.widthMm * scale);
          const showLbl = rw >= 42 && rh >= 20;
          return (
            <g key={`${p.sourceId}-${idx}`}>
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                fill={idx % 2 === 0 ? "#d5b289" : "#e4c6a0"}
                stroke="#241b14"
                strokeWidth="1.1"
              />
              <title>{`${p.partName} (${Math.round(p.lengthMm)} × ${Math.round(p.widthMm)} mm)`}</title>
              {showLbl && (
                <>
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 - 2}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="#241b14"
                  >
                    {p.partName.slice(0, 12)}
                  </text>
                  <text
                    x={rx + rw / 2}
                    y={ry + rh / 2 + 8}
                    textAnchor="middle"
                    fontSize="8"
                    fill="#4b3a2b"
                  >
                    {Math.round(p.lengthMm)}×{Math.round(p.widthMm)}
                  </text>
                </>
              )}
            </g>
          );
        })}

        <text
          x={pad + boardW / 2}
          y={pad - 7}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          fill="#5c5147"
        >
          2440 mm
        </text>
        <text
          x={pad - 7}
          y={pad + boardH / 2}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          fill="#5c5147"
          transform={`rotate(-90 ${pad - 7} ${pad + boardH / 2})`}
        >
          1220
        </text>
      </svg>
    </div>
  );
}

export function FactorySpecPage({
  item,
  materials,
  initialQuery,
  onBackToPacking,
}: FactorySpecPageProps) {
  const defaultCustomization = useMemo(
    () => ({
      widthMm: item.overallSizeMm.widthMm,
      depthMm: item.overallSizeMm.depthMm,
      heightMm: item.overallSizeMm.heightMm,
      materialId: resolveDefaultMaterialId(item, materials) || null,
      finishId: item.defaultFinishId ?? null,
      loadDuty: "normal" as const,
      joineryMode: "standard" as const,
    }),
    [item, materials]
  );

  const customization = useMemo(
    () => resolveStorefrontCustomization(item, materials, initialQuery),
    [item, materials, initialQuery]
  );

  const customized = useMemo(
    () =>
      applyCustomization(
        item,
        item.tiers.beginner,
        customization,
        materials,
        []
      ),
    [item, customization, materials]
  );

  const displayItem = customized.item;
  const tierPlan = customized.tierPlan;
  const { cutLayout, edgeSummary } = useMemo(
    () => computeFlatPackSummary(displayItem, tierPlan, customized.selectedMaterial),
    [displayItem, tierPlan, customized.selectedMaterial]
  );

  const drillingGuides = useMemo(
    () => collectDrillingGuides(tierPlan),
    [tierPlan]
  );

  const specRows = useMemo(
    () =>
      buildFactorySpecRows(
        tierPlan.cutList,
        customized.selectedMaterial,
        edgeSummary,
        drillingGuides
      ),
    [tierPlan.cutList, customized.selectedMaterial, edgeSummary, drillingGuides]
  );

  const packingHash = useMemo(
    () => buildPackingHash(item.slug, customization, defaultCustomization, materials),
    [item.slug, customization, defaultCustomization, materials]
  );

  const standaloneDoc = getStandaloneProductDoc(item.slug);
  const cadBlueprintUrl = standaloneDoc?.adminSpecHtmlPath
    ? resolveStandaloneDocUrl(standaloneDoc.adminSpecHtmlPath)
    : null;

  const [pdfBlocked, setPdfBlocked] = useState(false);

  const wMm = Math.round(displayItem.overallSizeMm.widthMm);
  const dMm = Math.round(displayItem.overallSizeMm.depthMm);
  const hMm = Math.round(displayItem.overallSizeMm.heightMm);

  const mappedGuides = drillingGuides.filter(
    (g) => Boolean(g.boardWidthMm && g.boardLengthMm && (g.markers?.length ?? 0) > 0)
  );

  const exportPayload = {
    item: displayItem,
    tierPlan,
    selectedMaterial: customized.selectedMaterial,
    cutLayout,
    rows: specRows,
    totalEdgeMeters: edgeSummary.totalMeters,
  };

  function handleExportPdf() {
    setPdfBlocked(false);
    const ok = exportFactorySpecPdf(exportPayload);
    if (!ok) setPdfBlocked(true);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onBackToPacking(packingHash)}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-wood-muted transition hover:bg-wood-soft hover:text-wood-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Packing
        </button>
        {cadBlueprintUrl && (
          <a
            href={cadBlueprintUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-wood-border bg-wood-surface px-2.5 py-1 text-[11px] font-semibold text-wood-text hover:bg-wood-soft"
          >
            แบบเจาะ A4 ฉบับเต็ม
            <ExternalLink className="h-3 w-3 text-wood-muted" aria-hidden="true" />
          </a>
        )}
      </div>

      {pdfBlocked && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
          เบราว์เซอร์บล็อกป๊อปอัป กรุณาอนุญาตแล้วกด Export สเปกโรงไม้ (PDF) อีกครั้ง
        </p>
      )}

      {/* Top Spec KPI Card (mm) */}
      <section className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-wood-text sm:text-lg">
              {displayItem.nameTh}
            </h1>
            <p className="text-[11px] text-wood-muted">{displayItem.slug}</p>
          </div>
          <span className="shrink-0 rounded-full bg-wood-ink px-2.5 py-1 text-[10px] font-bold text-white">
            mm
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-wood-border bg-wood-bg px-2.5 py-2 text-center">
            <span className="block text-[10px] text-wood-muted">ขนาด (mm)</span>
            <span className="tabular-nums mt-0.5 block text-xs font-bold text-wood-text">
              {wMm}×{dMm}×{hMm}
            </span>
          </div>
          <div className="rounded-xl border border-wood-border bg-wood-bg px-2.5 py-2 text-center">
            <span className="block text-[10px] text-wood-muted">ใบเลื่อย</span>
            <span className="tabular-nums mt-0.5 block text-xs font-bold text-wood-text">
              3 mm
            </span>
          </div>
          <div className="rounded-xl border border-wood-border bg-wood-bg px-2.5 py-2 text-center">
            <span className="block text-[10px] text-wood-muted">1220×2440</span>
            <span className="tabular-nums mt-0.5 block text-xs font-bold text-wood-text">
              {cutLayout.totalSheets} แผ่น ({cutLayout.averageUtilizationPct.toFixed(0)}%)
            </span>
          </div>
        </div>
      </section>

      {/* 1. Panel-Saw Cutting Diagram */}
      <section className="space-y-3 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-wood-text">แผนผังตัดแผ่น</h2>
          <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-[10px] font-semibold text-wood-accent-dark">
            ลายไม้ →
          </span>
        </div>

        <div className="space-y-3">
          {cutLayout.sheets.map((sheet) => (
            <FactorySheetSvg key={`${sheet.materialGroup}-${sheet.sheetIndex}`} sheet={sheet} />
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-900">
            แนวซอย
          </span>
          <span className="rounded-md bg-wood-soft px-2 py-0.5 text-[10px] font-medium text-wood-muted">
            เศษไม้
          </span>
        </div>
      </section>

      {/* 2. Woodshop Cut, Edge-Banding & Machining Schedule (mm) */}
      <section className="space-y-2.5 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-wood-text">ตารางตัด (mm)</h2>
          <span className="text-[10px] font-semibold text-wood-muted">
            G เซาะ · D เดือย · P รูนำ
          </span>
        </div>

        <div className="divide-y divide-wood-border/70 overflow-hidden rounded-xl border border-wood-border">
          {specRows.map((row, idx) => (
            <div
              key={row.partId}
              className={`space-y-1 px-3 py-2.5 ${idx % 2 === 0 ? "bg-wood-surface" : "bg-wood-bg/50"}`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-md bg-wood-ink px-1.5 text-[10px] font-bold text-white">
                    {row.code}
                  </span>
                  <span className="truncate text-xs font-semibold text-wood-text">
                    {row.partName}
                  </span>
                </div>
                <span className="tabular-nums shrink-0 text-[11px] font-bold text-wood-text">
                  {row.lengthMm} × {row.widthMm} × {row.thicknessMm} (×{row.qty})
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[10.5px] text-wood-muted">
                  {row.grainTh} · {row.edgeShortTh}
                </span>
                <span className="shrink-0 rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                  {row.machiningTag}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 2D Machining & Drilling Blueprint (mm) */}
      <section className="space-y-2.5 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-wood-text">แบบเจาะ 2D (mm)</h2>
          <span className="rounded-full bg-wood-soft px-2.5 py-0.5 text-[10px] font-semibold text-wood-text">
            Datum หน้า–บน
          </span>
        </div>

        {mappedGuides.length > 0 ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {mappedGuides.map((guide, i) => (
              <div
                key={`${guide.boardName}-${i}`}
                className="rounded-xl border border-wood-border bg-wood-bg/45 p-2.5"
              >
                <p className="text-xs font-bold text-wood-text">{guide.boardName}</p>
                <p className="text-[10px] text-wood-muted">
                  {guide.fromEdgeX} · {guide.fromEdgeY} {guide.drillSpec ? `· ${guide.drillSpec}` : ""}
                </p>
                <BoardDrillingMapSvg guide={guide} unit="mm" />
              </div>
            ))}
          </div>
        ) : drillingGuides.length > 0 ? (
          <div className="divide-y divide-wood-border/70 rounded-xl border border-wood-border">
            {drillingGuides.map((g, i) => (
              <div key={`${g.boardName}-${i}`} className="px-3 py-2 text-xs">
                <p className="font-bold text-wood-text">{g.boardName}</p>
                <p className="text-[11px] text-wood-muted">
                  {g.fromEdgeX} · {g.fromEdgeY} {g.drillSpec ? `· ${g.drillSpec}` : ""}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-wood-border bg-wood-bg/50 px-3 py-2.5 text-xs text-wood-muted">
            ตัดตรงมาตรฐาน (ไม่มีระยะเจาะพิเศษ)
          </p>
        )}

        <p className="text-[10px] text-wood-muted">
          เดือย Ø8 · ร่อง Dado · ร่องพื้น · รูนำราง
        </p>
      </section>

      {/* Export Actions (PDF + Standard CutList CSV) */}
      <section className="flex flex-col gap-2 rounded-2xl border border-wood-border bg-wood-surface p-4 sm:p-5">
        <button
          type="button"
          onClick={handleExportPdf}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-wood-ink px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-wood-ink-hover"
        >
          <FileDown className="h-4 w-4" aria-hidden="true" />
          Export สเปกโรงไม้ (PDF)
        </button>
        <button
          type="button"
          onClick={() => exportFactoryCutListCsv(exportPayload)}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-wood-border bg-wood-surface px-4 py-2.5 text-xs font-semibold text-wood-text transition hover:bg-wood-soft"
        >
          <FileSpreadsheet className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          Export ตารางตัด (.csv)
        </button>
      </section>
    </div>
  );
}

import { useMemo, useState } from "react";
import { AlertTriangle, LayoutGrid, Maximize2, Minimize2, RotateCw } from "lucide-react";
import type { CutListItem, DisplayUnit } from "@cm-studio/shared";
import { computeCutLayout, DEFAULT_KERF_MM, type PlacedPart } from "../lib/cutLayout";
import { getPartCode } from "../lib/customizer";
import { formatLength, formatUnitValue } from "../lib/format";

interface CutLayoutSvgProps {
  cutList: CutListItem[];
  unit: DisplayUnit;
  highlightPartId?: string | null;
  onSelectPart?: (partId: string) => void;
  kerfMm?: number;
}

const ROLE_COLORS: Record<NonNullable<CutListItem["role"]> | "default", { fill: string; stroke: string; text: string }> = {
  panel: { fill: "#f2dec4", stroke: "#8b5a2b", text: "#3b2714" },
  shelf: { fill: "#e6d2b5", stroke: "#7a4d22", text: "#3b2714" },
  frame: { fill: "#d9c3a3", stroke: "#6c431d", text: "#2f1f10" },
  leg: { fill: "#c9b393", stroke: "#5c3918", text: "#2b1b0e" },
  door: { fill: "#e8d8c5", stroke: "#7d5432", text: "#3b2714" },
  drawer: { fill: "#f4e6d2", stroke: "#9c6b3b", text: "#3b2714" },
  default: { fill: "#efe5d8", stroke: "#8b5a2b", text: "#2b2118" },
};

export function CutLayoutSvg({
  cutList,
  unit,
  highlightPartId,
  onSelectPart,
  kerfMm = DEFAULT_KERF_MM,
}: CutLayoutSvgProps) {
  const [hoveredPartId, setHoveredPartId] = useState<string | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [viewMode, setViewMode] = useState<"crop" | "full">("crop");

  const layout = useMemo(() => computeCutLayout(cutList, { kerfMm }), [cutList, kerfMm]);

  const codeByPartId = useMemo(() => {
    const map = new Map<string, string>();
    cutList.forEach((item, idx) => map.set(item.id, getPartCode(idx)));
    return map;
  }, [cutList]);

  const safeSheetIdx = Math.min(activeSheetIdx, Math.max(0, layout.sheets.length - 1));
  const activeSheet = layout.sheets[safeSheetIdx];

  const effectiveHighlightId = hoveredPartId ?? highlightPartId ?? null;

  const activeInfo: { item: CutListItem; code: string; rotated: boolean } | null = useMemo(() => {
    if (!effectiveHighlightId) return null;
    const item = cutList.find((c) => c.id === effectiveHighlightId);
    if (!item) return null;
    let rotated = false;
    for (const sheet of layout.sheets) {
      const found: PlacedPart | undefined = sheet.parts.find(
        (p) => p.sourceId === effectiveHighlightId
      );
      if (found) {
        rotated = found.rotated;
        break;
      }
    }
    return { item, code: codeByPartId.get(item.id) ?? "?", rotated };
  }, [effectiveHighlightId, cutList, layout.sheets, codeByPartId]);

  // Landscape orientation: X = sheetHeight (2440), Y = sheetWidth (1220)
  const pad = 36;
  const viewBox = useMemo(() => {
    if (!activeSheet) return `0 0 100 100`;
    if (viewMode === "full") {
      return `0 0 ${activeSheet.heightMm + pad * 2} ${activeSheet.widthMm + pad * 2}`;
    }
    const maxUsedX = Math.max(...activeSheet.parts.map((p) => p.yMm + p.lengthMm), 400);
    const maxUsedY = Math.max(...activeSheet.parts.map((p) => p.xMm + p.widthMm), 300);
    const cropW = Math.min(activeSheet.heightMm, maxUsedX + 60);
    const cropH = Math.min(activeSheet.widthMm, maxUsedY + 60);
    return `0 0 ${cropW + pad * 2} ${cropH + pad * 2}`;
  }, [activeSheet, viewMode]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-wood-text">
            <LayoutGrid className="h-4 w-4 text-wood-accent" aria-hidden="true" />
            <span>แผนผังตัดไม้</span>
          </h3>
          <p className="mt-0.5 text-xs text-wood-muted">
            แผ่นมาตรฐาน 122×244 cm · แสดงรหัสชิ้นงานคู่กับรายการด้านข้าง · เผื่อใบเลื่อย {layout.kerfMm} mm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-wood-border bg-wood-bg px-3 py-1 font-medium text-wood-text">
            รวม {layout.totalSheets} แผ่น
          </span>
          <span className="rounded-full border border-wood-border bg-wood-soft/70 px-3 py-1 font-medium text-wood-accent-dark">
            ใช้พื้นที่เฉลี่ย {layout.averageUtilizationPct.toFixed(1)}%
          </span>
          <button
            type="button"
            onClick={() => setViewMode((m) => (m === "crop" ? "full" : "crop"))}
            className="inline-flex items-center gap-1 rounded-full border border-wood-border bg-wood-bg px-3 py-1 font-semibold text-wood-text hover:bg-wood-soft"
          >
            {viewMode === "crop" ? (
              <>
                <Maximize2 className="h-3 w-3" aria-hidden="true" />
                ดูแผ่นเต็ม
              </>
            ) : (
              <>
                <Minimize2 className="h-3 w-3" aria-hidden="true" />
                ซูมพื้นที่ใช้งาน
              </>
            )}
          </button>
        </div>
      </div>

      {layout.oversizedParts.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">พบชิ้นส่วนขนาดใหญ่กว่าแผ่นไม้มาตรฐาน 122×244 cm</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">
              {layout.oversizedParts.map((part) => (
                <li key={part.id}>
                  [{codeByPartId.get(part.id)}] {part.partName} (
                  {formatLength(part.widthMm, unit)} × {formatLength(part.lengthMm, unit)})
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Fixed-height hover/selection info bar (prevents layout shift!) */}
      <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 rounded-xl border border-wood-border bg-wood-soft/50 px-3.5 py-2 text-xs text-wood-text">
        {activeInfo ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-wood-accent px-1.5 text-[11px] font-bold text-white">
                {activeInfo.code}
              </span>
              <span className="font-semibold text-wood-accent-dark">
                {activeInfo.item.partName}
              </span>
              <span className="text-wood-muted">
                {activeInfo.item.material} ({activeInfo.item.thicknessMm}mm) × {activeInfo.item.qty}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span>
                {formatUnitValue(activeInfo.item.widthMm, unit)} × {formatUnitValue(activeInfo.item.lengthMm, unit)}{" "}
                {unit}
              </span>
              {activeInfo.rotated && (
                <span className="inline-flex items-center gap-1 rounded bg-wood-surface px-1.5 py-0.5 text-wood-accent-dark">
                  <RotateCw className="h-3 w-3" aria-hidden="true" />
                  หมุน 90°
                </span>
              )}
            </div>
          </>
        ) : (
          <span className="text-wood-muted">
            ชี้เมาส์หรือคลิกที่รหัสชิ้นงาน (A, B, C...) บนแผนผังหรือรายการด้านข้างเพื่อดูรายละเอียด
          </span>
        )}
      </div>

      {/* Sheet selector tabs */}
      {layout.sheets.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {layout.sheets.map((sheet, idx) => (
            <button
              key={`${sheet.sheetIndex}-${sheet.materialGroup}`}
              type="button"
              onClick={() => setActiveSheetIdx(idx)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                idx === safeSheetIdx
                  ? "bg-wood-accent text-white"
                  : "border border-wood-border bg-wood-bg text-wood-text hover:bg-wood-soft"
              }`}
            >
              แผ่นที่ {idx + 1} · {sheet.materialGroup} ({sheet.utilizationPct.toFixed(0)}%)
            </button>
          ))}
        </div>
      )}

      {!activeSheet ? (
        <div className="rounded-xl border border-dashed border-wood-border bg-wood-bg/50 p-8 text-center text-sm text-wood-muted">
          ไม่มีรายการชิ้นไม้ที่จัดวางบนแผ่นมาตรฐานได้
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px]">
          {/* Compact Landscape Sheet SVG */}
          <figure className="rounded-xl border border-wood-border bg-wood-bg/50 p-3">
            <figcaption className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold text-wood-text">
                  แผ่นที่ {activeSheet.sheetIndex + 1}
                </span>
                <span className="ml-2 text-wood-muted">{activeSheet.materialGroup}</span>
              </div>
              <span className="text-wood-muted">
                ใช้ไป {activeSheet.utilizationPct.toFixed(1)}% · เศษ{" "}
                {activeSheet.wastePct.toFixed(1)}%
              </span>
            </figcaption>

            <svg
              viewBox={viewBox}
              className="h-auto max-h-[260px] w-full select-none"
              role="img"
              aria-label={`แผนตัดไม้แผ่นที่ ${activeSheet.sheetIndex + 1} ${activeSheet.materialGroup}`}
            >
              {/* Full sheet boundary (landscape: X=2440, Y=1220) */}
              <rect
                x={pad}
                y={pad}
                width={activeSheet.heightMm}
                height={activeSheet.widthMm}
                fill="#fffdf9"
                stroke="#6f5e4d"
                strokeWidth="6"
                rx="4"
              />

              {activeSheet.parts.map((part, idx) => {
                const colors = ROLE_COLORS[part.role ?? "default"];
                const code = codeByPartId.get(part.sourceId) ?? "?";
                const isActive = effectiveHighlightId === part.sourceId;
                const isDimmed = Boolean(effectiveHighlightId && !isActive);

                // Landscape swap: x = part.yMm, y = part.xMm, w = part.lengthMm, h = part.widthMm
                const px = pad + part.yMm;
                const py = pad + part.xMm;
                const pw = part.lengthMm;
                const ph = part.widthMm;
                const codeFontSize = Math.max(28, Math.min(68, Math.min(pw, ph) * 0.34));
                const dimFontSize = Math.max(20, codeFontSize * 0.45);

                return (
                  <g
                    key={`${part.sourceId}-${idx}`}
                    className="cursor-pointer transition-opacity"
                    style={{ opacity: isDimmed ? 0.35 : 1 }}
                    onMouseEnter={() => setHoveredPartId(part.sourceId)}
                    onMouseLeave={() => setHoveredPartId(null)}
                    onClick={() => onSelectPart?.(part.sourceId)}
                  >
                    <rect
                      x={px}
                      y={py}
                      width={pw}
                      height={ph}
                      fill={isActive ? "#e8b474" : colors.fill}
                      stroke={isActive ? "#4a280a" : colors.stroke}
                      strokeWidth={isActive ? 8 : 4}
                      rx="3"
                    />
                    <text
                      x={px + pw / 2}
                      y={py + ph / 2 - dimFontSize * 0.1}
                      textAnchor="middle"
                      fontSize={codeFontSize}
                      fontWeight="700"
                      fill={colors.text}
                    >
                      {code}
                    </text>
                    {pw >= 140 && ph >= 110 && (
                      <text
                        x={px + pw / 2}
                        y={py + ph / 2 + dimFontSize * 1.15}
                        textAnchor="middle"
                        fontSize={dimFontSize}
                        fill={colors.text}
                        opacity="0.85"
                      >
                        {formatUnitValue(part.widthMm, unit)}×{formatUnitValue(part.lengthMm, unit)}
                      </text>
                    )}
                    <title>
                      [{code}] {part.partName} ({formatUnitValue(part.widthMm, unit)}×
                      {formatUnitValue(part.lengthMm, unit)}×{part.thicknessMm}mm)
                    </title>
                  </g>
                );
              })}
            </svg>
          </figure>

          {/* Part Code Key / Legend */}
          <aside className="rounded-xl border border-wood-border bg-wood-bg/50 p-3">
            <h4 className="mb-2.5 text-sm font-bold text-wood-text">
              รหัสชิ้นงาน ({cutList.length})
            </h4>
            <ul className="space-y-1.5">
              {cutList.map((part, idx) => {
                const code = getPartCode(idx);
                const isActive = effectiveHighlightId === part.id;
                const colors = ROLE_COLORS[part.role ?? "default"];
                return (
                  <li key={part.id}>
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredPartId(part.id)}
                      onMouseLeave={() => setHoveredPartId(null)}
                      onClick={() => onSelectPart?.(part.id)}
                      className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                        isActive
                          ? "border-wood-accent bg-wood-soft/90"
                          : "border-transparent bg-wood-surface hover:border-wood-border"
                      }`}
                    >
                      <span
                        className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold"
                        style={{
                          backgroundColor: isActive ? "#8b5a2b" : colors.fill,
                          color: isActive ? "#ffffff" : colors.text,
                          border: `1px solid ${colors.stroke}`,
                        }}
                      >
                        {code}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-wood-text">
                          {part.partName}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[13px] font-bold text-wood-text sm:text-sm">
                          <span>
                            {formatUnitValue(part.widthMm, unit)} × {formatUnitValue(part.lengthMm, unit)} {unit}
                          </span>
                          <span className="text-xs font-semibold text-wood-muted">
                            หนา {part.thicknessMm} mm
                          </span>
                          <span className="rounded bg-wood-soft px-1.5 py-0.5 text-xs font-bold text-wood-accent-dark">
                            ×{part.qty}
                          </span>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}

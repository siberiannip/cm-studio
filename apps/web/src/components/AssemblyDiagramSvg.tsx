import { Layers } from "lucide-react";
import type {
  ChecklistStep,
  CutListItem,
  DisplayUnit,
  FurnitureItem,
  JoineryMode,
  SvgColorPalette,
  TierPlan,
} from "@cm-studio/shared";
import { isParametricOpenCabinet } from "../lib/customizer";
import { resolveModelKind } from "../lib/joineryCraft";
import { formatOverallSize, formatUnitValue, PHASE_LABELS } from "../lib/format";

interface AssemblyDiagramSvgProps {
  item: FurnitureItem;
  tierPlan: TierPlan;
  activeStep?: ChecklistStep;
  unit: DisplayUnit;
  palette?: SvgColorPalette;
  customBadge?: string;
  joineryMode?: JoineryMode;
}

function getHighlightedRoles(
  cutList: CutListItem[],
  highlightIds?: string[]
): Set<NonNullable<CutListItem["role"]>> {
  const roles = new Set<NonNullable<CutListItem["role"]>>();
  if (!highlightIds || highlightIds.length === 0) return roles;
  const idSet = new Set(highlightIds);
  for (const part of cutList) {
    if (idSet.has(part.id) && part.role) {
      roles.add(part.role);
    }
  }
  return roles;
}

function partStyle(active: boolean, baseFill: string, strokeColor: string) {
  return {
    fill: active ? "#f0b463" : baseFill,
    stroke: active ? "#6c3305" : strokeColor,
    strokeWidth: active ? 2.6 : 1.4,
  };
}

export function AssemblyDiagramSvg({
  item,
  tierPlan,
  activeStep,
  unit,
  palette,
  customBadge,
  joineryMode = "standard",
}: AssemblyDiagramSvgProps) {
  const highlightedIds = activeStep?.highlightPartIds ?? [];
  const highlightedRoles = getHighlightedRoles(tierPlan.cutList, highlightedIds);
  const hasHighlight = highlightedIds.length > 0;
  const modelKind = resolveModelKind(item);
  const isOpenBox = modelKind === "open-cabinet" || isParametricOpenCabinet(tierPlan.cutList);
  const isCraft = joineryMode === "craft";

  const topColor = palette?.top ?? "#ebd3b3";
  const frontColor = palette?.front ?? "#dfc097";
  const sideColor = palette?.side ?? "#cfa97e";
  const accentColor = palette?.accent ?? "#c29c70";
  const strokeColor = palette?.stroke ?? "#6c431d";

  const isRoleActive = (role: NonNullable<CutListItem["role"]>) =>
    highlightedRoles.has(role);
  const isIdActive = (id: string) => highlightedIds.includes(id);

  const wMm = item.overallSizeMm.widthMm;
  const dMm = item.overallSizeMm.depthMm;
  const hMm = item.overallSizeMm.heightMm;

  const sideThickMm =
    tierPlan.cutList.find((c) => c.id === "part_side")?.thicknessMm ?? 18;
  const backThickMm =
    tierPlan.cutList.find((c) => c.id === "part_back")?.thicknessMm ?? 9;

  const wLabel = `${formatUnitValue(wMm, unit)} ${unit}`;
  const dLabel = `${formatUnitValue(dMm, unit)} ${unit}`;
  const hLabel = `${formatUnitValue(hMm, unit)} ${unit}`;
  const sizeLabel = formatOverallSize(wMm, dMm, hMm, unit);

  const highlightedParts = hasHighlight
    ? tierPlan.cutList.filter((c) => highlightedIds.includes(c.id))
    : [];

  // Shared 2-view orthographic layout (Front + Side) for ALL furniture types
  const gap = 38;
  const availW = 290;
  const availH = 165;
  const scale = Math.min(availW / Math.max(1, wMm + dMm), availH / Math.max(1, hMm));
  const drawW = Math.max(52, wMm * scale);
  const drawD = Math.max(40, dMm * scale);
  const drawH = Math.max(50, hMm * scale);
  const tPx = Math.max(5, Math.min(14, sideThickMm * scale));
  const backTPx = Math.max(3, Math.min(8, backThickMm * scale));
  const recessPx = Math.max(3, Math.min(10, 10 * scale));
  const bottomY = 224;
  const y0 = bottomY - drawH;
  const totalW = drawW + gap + drawD;
  const frontX = 222 - totalW / 2;
  const sideX = frontX + drawW + gap;

  const shelfY = y0 + drawH / 2 - tPx / 2;
  const sideBackX = sideX + recessPx;
  const sideShelfStart = sideBackX + backTPx;
  const sideShelfW = Math.max(10, sideX + drawD - sideShelfStart);

  const sideLabelText =
    isOpenBox || item.category === "cabinet" ? "ด้านข้าง (ตัดขวาง)" : "ด้านข้าง";
  const craftSuffix = isCraft ? " · โหมดประณีต (เดือยไม้/เซาะร่อง ไร้สกรูโชว์)" : "";
  const footerNote = (isOpenBox
    ? "สัดส่วนปรับตามขนาดจริง · แผ่นหลัง 9 mm เว้นถอย 1 cm จากขอบหลังตู้"
    : modelKind === "wall-shelf"
      ? isCraft
        ? "สัดส่วนปรับตามขนาดจริง · ชั้นลอยซ่อนแกนเหล็ก Ø10 mm ในสันหลังแผ่นชั้น"
        : "สัดส่วนปรับตามขนาดจริง · ชั้นวางเดี่ยวพร้อมฉากเหล็ก L-Bracket และพุกยึดผนัง"
      : modelKind === "wood-bench"
        ? "สัดส่วนปรับตามขนาดจริง · โครงคานคู่ใต้ที่นั่ง (หน้า–หลัง) + คานขวางล่างกันโยก"
        : modelKind === "bedside-nightstand"
          ? "สัดส่วนปรับตามขนาดจริง · ลิ้นชักเดี่ยวรางลูกปืน 3 ตอน 35 cm + ช่องวางของล่าง + ขาไม้สูง 15 cm"
          : modelKind === "shoe-storage-bench"
            ? "สัดส่วนปรับตามขนาดจริง · ท็อปนั่ง 25 mm + แผงกั้นกลางรับน้ำหนัก + คิ้วตีนตู้ 6 cm"
            : modelKind === "coffee-table"
              ? "สัดส่วนปรับตามขนาดจริง · ท็อป 25 mm ชายยื่น 3 cm + โครงขา–คานร่น 5 mm + ชั้นล่าง"
              : modelKind === "desk-with-drawer"
                ? "สัดส่วนปรับตามขนาดจริง · ลิ้นชักคู่ยาวสุดท็อปโต๊ะ · รางลูกปืน 3 ตอน 2 คู่ · โครงขาคู่กันโยก"
                : "สัดส่วนปรับตามขนาดจริง · บานคู่ทับขอบ (ขอบนอก 2 mm · ช่องไฟกลาง 4 mm · บานพับถ้วย 35 mm)") + craftSuffix;

  return (
    <div className="space-y-3 print-break-inside-avoid">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-base font-semibold text-wood-text">
          <Layers className="h-4 w-4 text-wood-accent" aria-hidden="true" />
          <span>แบบร่าง 2D</span>
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {customBadge && (
            <span className="rounded-full border border-wood-border bg-wood-soft px-2.5 py-1 text-[11px] font-semibold text-wood-accent-dark">
              {customBadge}
            </span>
          )}
          <span className="rounded-full border border-wood-border bg-wood-bg px-3 py-1 text-xs font-medium text-wood-muted">
            ขนาดรวม {sizeLabel}
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-wood-border bg-wood-bg/60 p-3 sm:p-4">
        <svg
          viewBox="0 0 460 270"
          className="mx-auto h-auto w-full max-w-[540px]"
          role="img"
          aria-label={`แบบร่าง 2D ${item.nameTh}`}
        >
          {/* Ground shadows */}
          <ellipse cx={frontX + drawW / 2} cy={bottomY + 4} rx={drawW * 0.56} ry="6" fill="#e5d8c6" opacity="0.7" />
          <ellipse cx={sideX + drawD / 2} cy={bottomY + 4} rx={drawD * 0.58} ry="6" fill="#e5d8c6" opacity="0.7" />

          {/* === 1. OPEN STORAGE CABINET === */}
          {isOpenBox && (
            <g>
              {/* Front View */}
              <rect x={frontX + tPx} y={y0 + tPx} width={Math.max(4, drawW - 2 * tPx)} height={Math.max(4, drawH - 2 * tPx)} rx="1" {...partStyle(isIdActive("part_back"), "#efe3d0", strokeColor)} strokeDasharray={isIdActive("part_back") ? undefined : "4 3"} />
              <rect x={frontX + tPx} y={y0} width={Math.max(4, drawW - 2 * tPx)} height={tPx} rx="1" {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)} />
              <rect x={frontX + tPx} y={bottomY - tPx} width={Math.max(4, drawW - 2 * tPx)} height={tPx} rx="1" {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)} />
              <rect x={frontX + tPx} y={shelfY} width={Math.max(4, drawW - 2 * tPx)} height={tPx} rx="1" {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)} />
              <rect x={frontX} y={y0} width={tPx} height={drawH} rx="1" {...partStyle(isIdActive("part_side"), sideColor, strokeColor)} />
              <rect x={frontX + drawW - tPx} y={y0} width={tPx} height={drawH} rx="1" {...partStyle(isIdActive("part_side"), sideColor, strokeColor)} />
              {[y0 + tPx / 2, y0 + drawH / 2, bottomY - tPx / 2].map((sy, i) =>
                isCraft ? (
                  <g key={i}>
                    {i === 1 ? (
                      <>
                        <line x1={frontX + 2} y1={shelfY} x2={frontX + tPx} y2={shelfY} stroke="#78350f" strokeWidth="1.6" strokeDasharray="2 1" />
                        <line x1={frontX + drawW - tPx} y1={shelfY} x2={frontX + drawW - 2} y2={shelfY} stroke="#78350f" strokeWidth="1.6" strokeDasharray="2 1" />
                      </>
                    ) : (
                      <>
                        <rect x={frontX + tPx * 0.35} y={sy - 1.8} width={tPx * 1.1} height="3.6" rx="1" fill="#78350f" opacity="0.85" />
                        <rect x={frontX + drawW - tPx * 1.45} y={sy - 1.8} width={tPx * 1.1} height="3.6" rx="1" fill="#78350f" opacity="0.85" />
                      </>
                    )}
                  </g>
                ) : (
                  <g key={i}>
                    <circle cx={frontX - 5} cy={sy} r="2.6" fill="#d97706" />
                    <circle cx={frontX + drawW + 5} cy={sy} r="2.6" fill="#d97706" />
                  </g>
                )
              )}
              <line x1={frontX - 24} y1={y0 + drawH / 2} x2={frontX - 10} y2={y0 + drawH / 2} stroke="#6f5e4d" strokeWidth="1" strokeDasharray="3 2" />
              <text x={frontX - 27} y={y0 + drawH / 2 + 3.5} textAnchor="end" fontSize="9.5" fill="#6f5e4d">H/2</text>

              {/* Side Section View */}
              <rect x={sideX} y={y0} width={drawD} height={drawH} rx="1" {...partStyle(isIdActive("part_side"), "#f6ede0", strokeColor)} />
              <rect x={sideX} y={y0} width={drawD} height={tPx} {...partStyle(isIdActive("part_top_bottom"), topColor, strokeColor)} opacity="0.9" />
              <rect x={sideX} y={bottomY - tPx} width={drawD} height={tPx} {...partStyle(isIdActive("part_top_bottom"), frontColor, strokeColor)} opacity="0.9" />
              <rect x={sideBackX} y={y0 + tPx} width={backTPx} height={Math.max(4, drawH - 2 * tPx)} {...partStyle(isIdActive("part_back"), sideColor, strokeColor)} />
              <rect x={sideShelfStart} y={shelfY} width={sideShelfW} height={tPx} {...partStyle(isIdActive("part_shelf"), frontColor, strokeColor)} />
            </g>
          )}

          {/* === 2. WALL SHELF (single shelf + L-brackets OR craft hidden floating rods) === */}
          {!isOpenBox && modelKind === "wall-shelf" && (() => {
            const shelfYPos = y0 + drawH * 0.24;
            const arm = Math.max(18, Math.min(34, drawD * 0.68));
            const b1X = frontX + drawW * 0.16;
            const b2X = frontX + drawW * 0.84 - 6;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX - 8} y={y0 - 6} width={drawW + 16} height={drawH + 12} rx="2" fill="#efe6d8" opacity="0.45" />
                <rect x={frontX} y={shelfYPos} width={drawW} height={tPx} rx="1" {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), frontColor, strokeColor)} />
                {isCraft ? (
                  <>
                    <rect x={b1X - 2} y={shelfYPos + tPx * 0.28} width="10" height={Math.max(3, tPx * 0.44)} rx="1.5" fill="none" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 1" />
                    <rect x={b2X - 2} y={shelfYPos + tPx * 0.28} width="10" height={Math.max(3, tPx * 0.44)} rx="1.5" fill="none" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 1" />
                  </>
                ) : (
                  <>
                    <rect x={b1X} y={shelfYPos + tPx} width="6" height={arm} rx="1" fill="#4b5563" />
                    <rect x={b2X} y={shelfYPos + tPx} width="6" height={arm} rx="1" fill="#4b5563" />
                    <circle cx={b1X + 3} cy={shelfYPos + tPx + arm * 0.35} r="2" fill="#d97706" />
                    <circle cx={b1X + 3} cy={shelfYPos + tPx + arm * 0.78} r="2" fill="#d97706" />
                    <circle cx={b2X + 3} cy={shelfYPos + tPx + arm * 0.35} r="2" fill="#d97706" />
                    <circle cx={b2X + 3} cy={shelfYPos + tPx + arm * 0.78} r="2" fill="#d97706" />
                  </>
                )}

                {/* Side View */}
                <line x1={sideX} y1={y0 - 8} x2={sideX} y2={bottomY + 2} stroke="#8c7a66" strokeWidth="2.5" />
                <rect x={sideX} y={shelfYPos} width={drawD} height={tPx} rx="1" {...partStyle(isRoleActive("shelf") || isRoleActive("panel"), sideColor, strokeColor)} />
                {isCraft ? (
                  <rect x={sideX - 10} y={shelfYPos + tPx / 2 - 2} width={Math.max(18, drawD * 0.56) + 10} height="4" rx="1.5" fill="#64748b" stroke="#334155" strokeWidth="0.7" />
                ) : (
                  <>
                    <polygon points={`${sideX},${shelfYPos + tPx} ${sideX + arm},${shelfYPos + tPx} ${sideX},${shelfYPos + tPx + arm}`} fill="#4b5563" opacity="0.88" />
                    <rect x={sideX - 9} y={shelfYPos + tPx + arm * 0.25 - 1.5} width="9" height="3" rx="1" fill="#9ca3af" stroke="#4b5563" strokeWidth="0.6" />
                    <rect x={sideX - 9} y={shelfYPos + tPx + arm * 0.72 - 1.5} width="9" height="3" rx="1" fill="#9ca3af" stroke="#4b5563" strokeWidth="0.6" />
                    <circle cx={sideX + arm * 0.55} cy={shelfYPos + tPx + 1.5} r="2" fill="#d97706" />
                  </>
                )}
              </g>
            );
          })()}

          {/* === 3. SOLID WOOD BENCH (dual upper aprons + lower cross stretcher) === */}
          {!isOpenBox && modelKind === "wood-bench" && (() => {
            const seatT = Math.max(6, Math.min(12, tPx));
            const legH = Math.max(20, drawH - seatT);
            const legInset = Math.max(10, drawW * 0.12);
            const legW = Math.max(6, Math.min(11, tPx));
            const railH = Math.max(9, Math.min(16, legH * 0.19));
            const apronY = y0 + seatT;
            const lowY = bottomY - legH * 0.28 - railH / 2;
            const sideLegW = drawD * 0.88;
            const sideLegX = sideX + (drawD - sideLegW) / 2;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX + legInset} y={y0 + seatT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + drawW - legInset - legW} y={y0 + seatT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                {/* Upper front/rear apron rail under seat */}
                <rect x={frontX + legInset + legW} y={apronY} width={Math.max(12, drawW - 2 * legInset - 2 * legW)} height={railH} rx="1" {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                {/* Lower cross stretcher */}
                <rect x={frontX + legInset + legW} y={lowY} width={Math.max(12, drawW - 2 * legInset - 2 * legW)} height={railH} rx="1" {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={frontX} y={y0} width={drawW} height={seatT} rx="1" {...partStyle(isRoleActive("panel"), frontColor, strokeColor)} />
                {isCraft ? (
                  <>
                    <rect x={frontX + legInset + legW * 0.35} y={apronY + railH * 0.32} width={legW * 1.1} height="3" rx="1" fill="#78350f" />
                    <rect x={frontX + drawW - legInset - legW * 1.45} y={apronY + railH * 0.32} width={legW * 1.1} height="3" rx="1" fill="#78350f" />
                    <rect x={frontX + legInset + legW * 0.35} y={lowY + railH * 0.32} width={legW * 1.1} height="3" rx="1" fill="#78350f" />
                    <rect x={frontX + drawW - legInset - legW * 1.45} y={lowY + railH * 0.32} width={legW * 1.1} height="3" rx="1" fill="#78350f" />
                  </>
                ) : (
                  <>
                    <circle cx={frontX + legInset - 4} cy={apronY + railH / 2} r="2.2" fill="#d97706" />
                    <circle cx={frontX + drawW - legInset + 4} cy={apronY + railH / 2} r="2.2" fill="#d97706" />
                    <circle cx={frontX + legInset - 4} cy={lowY + railH / 2} r="2.2" fill="#d97706" />
                    <circle cx={frontX + drawW - legInset + 4} cy={lowY + railH / 2} r="2.2" fill="#d97706" />
                  </>
                )}

                {/* Side View (dual front/rear aprons + lower cross stretcher) */}
                <rect x={sideLegX} y={y0 + seatT} width={sideLegW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideLegX + 3} y={apronY} width={legW * 0.8} height={railH} rx="1" {...partStyle(isRoleActive("frame"), "#f3e5d0", strokeColor)} strokeDasharray="3 2" />
                <rect x={sideLegX + sideLegW - 3 - legW * 0.8} y={apronY} width={legW * 0.8} height={railH} rx="1" {...partStyle(isRoleActive("frame"), "#f3e5d0", strokeColor)} strokeDasharray="3 2" />
                <rect x={sideX + drawD / 2 - legW * 0.4} y={lowY} width={legW * 0.8} height={railH} rx="1" {...partStyle(isRoleActive("frame"), "#f3e5d0", strokeColor)} strokeDasharray="3 2" />
                <rect x={sideX} y={y0} width={drawD} height={seatT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
                <circle cx={sideLegX + 7} cy={apronY + railH / 2} r="2" fill="#d97706" />
                <circle cx={sideLegX + sideLegW - 7} cy={apronY + railH / 2} r="2" fill="#d97706" />
                <circle cx={sideX + drawD / 2} cy={lowY + railH / 2} r="2" fill="#d97706" />
              </g>
            );
          })()}

          {/* === 4. MINIMAL FULL-WIDTH TWO-DRAWER WORK DESK (desk) === */}
          {!isOpenBox && modelKind === "desk-with-drawer" && (() => {
            const topT = Math.max(5, Math.min(9, tPx));
            const apronH = Math.max(16, Math.min(28, drawH * 0.175));
            const legH = Math.max(30, drawH - topT - apronH);
            const legW = Math.max(5, Math.min(8, tPx * 0.8));
            const legInset = Math.max(5, drawW * 0.035);
            const divW = Math.max(3, Math.min(5, tPx * 0.55));
            const bayW = Math.max(16, (drawW - divW * 3) / 2);
            const drY = y0 + topT + 2;
            const drH = Math.max(11, apronH - 6);
            const pullW = Math.max(12, bayW * 0.28);
            const pullH = Math.max(3, drH * 0.26);
            const tieY = bottomY - legH * 0.28;
            const sideApronW = drawD * 0.96;
            const sideApronX = sideX + drawD - sideApronW;
            const sideLegW = sideApronW * 0.92;
            const sideLegX = sideApronX + (sideApronW - sideLegW) / 2;
            const drSideW = sideApronW * 0.78;
            return (
              <g>
                {/* Front View */}
                {/* Rear cross stretcher */}
                <rect x={frontX + legInset + legW} y={tieY} width={Math.max(16, drawW - 2 * legInset - 2 * legW)} height={Math.max(5, legW * 0.9)} rx="0.8" {...partStyle(isRoleActive("frame"), "#efe3d0", strokeColor)} strokeDasharray={isRoleActive("frame") ? undefined : "3 2"} />
                {/* Left & Right leg frames */}
                <rect x={frontX + legInset} y={y0 + topT + apronH} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + drawW - legInset - legW} y={y0 + topT + apronH} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                {/* Full-width 2-bay apron box */}
                <rect x={frontX} y={y0 + topT} width={drawW} height={apronH} rx="1" {...partStyle(isRoleActive("frame"), sideColor, strokeColor)} />
                {/* Center divider */}
                <rect x={frontX + drawW / 2 - divW / 2} y={y0 + topT} width={divW} height={apronH - 3} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                {/* Left & Right full-width inset drawers + top-center finger-pull cutouts */}
                <rect x={frontX + divW} y={drY} width={bayW} height={drH} rx="1" {...partStyle(isRoleActive("drawer"), frontColor, strokeColor)} />
                <rect x={frontX + divW + (bayW - pullW) / 2} y={drY} width={pullW} height={pullH} rx="0.8" fill={strokeColor} opacity="0.65" />
                <rect x={frontX + divW * 2 + bayW} y={drY} width={bayW} height={drH} rx="1" {...partStyle(isRoleActive("drawer"), frontColor, strokeColor)} />
                <rect x={frontX + divW * 2 + bayW + (bayW - pullW) / 2} y={drY} width={pullW} height={pullH} rx="0.8" fill={strokeColor} opacity="0.65" />
                {/* Tabletop */}
                <rect x={frontX} y={y0} width={drawW} height={topT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />

                {/* Side View */}
                {/* U-frame side leg (front post, rear post, upper & lower crossbars) */}
                <rect x={sideLegX} y={y0 + topT + apronH} width={legW} height={legH} rx="0.8" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideLegX + sideLegW - legW} y={y0 + topT + apronH} width={legW} height={legH} rx="0.8" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideLegX} y={y0 + topT + apronH} width={sideLegW} height={legW * 0.85} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={sideLegX} y={tieY} width={sideLegW} height={legW * 0.85} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                {/* Apron box + dashed drawer profile + lower-side ball-bearing slide rail indicator */}
                <rect x={sideApronX} y={y0 + topT} width={sideApronW} height={apronH} rx="1" {...partStyle(isRoleActive("frame"), "#f6ede0", strokeColor)} />
                <rect x={sideApronX + sideApronW - drSideW} y={drY} width={drSideW} height={drH} rx="0.8" {...partStyle(isRoleActive("drawer"), frontColor, strokeColor)} strokeDasharray={isRoleActive("drawer") ? undefined : "3 2"} />
                <line x1={sideApronX + sideApronW - drSideW + 2} y1={drY + drH * 0.78} x2={sideApronX + sideApronW - 2} y2={drY + drH * 0.78} stroke="#4b5563" strokeWidth="2.4" />
                <line x1={sideApronX + sideApronW - drSideW + 3} y1={drY + drH * 0.78} x2={sideApronX + sideApronW - 3} y2={drY + drH * 0.78} stroke="#cbd5e1" strokeWidth="0.9" strokeDasharray="2 2" />
                {/* Tabletop with subtle rear overhang */}
                <rect x={sideX} y={y0} width={drawD} height={topT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
              </g>
            );
          })()}

          {/* === 6. BEDSIDE NIGHTSTAND (1 drawer + open bay + 4-leg base) === */}
          {!isOpenBox && modelKind === "bedside-nightstand" && (() => {
            const legH = Math.max(22, drawH * 0.27);
            const boxH = drawH - legH;
            const drH = Math.max(18, boxH * 0.34);
            const legW = Math.max(6, tPx * 1.1);
            const pullW = Math.max(14, drawW * 0.24);
            return (
              <g>
                {/* Front View */}
                <rect x={frontX + 6} y={y0 + boxH} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + drawW - 6 - legW} y={y0 + boxH} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + 6 + legW} y={y0 + boxH} width={Math.max(8, drawW - 12 - 2 * legW)} height={Math.max(5, legH * 0.28)} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={frontX} y={y0} width={drawW} height={boxH} rx="1" {...partStyle(isRoleActive("panel"), sideColor, strokeColor)} />
                <rect x={frontX + tPx} y={y0 + tPx + 2} width={Math.max(14, drawW - 2 * tPx)} height={drH} rx="1" {...partStyle(isRoleActive("drawer"), frontColor, strokeColor)} />
                <rect x={frontX + drawW / 2 - pullW / 2} y={y0 + tPx + 2} width={pullW} height={Math.max(3, drH * 0.22)} rx="0.8" fill={strokeColor} opacity="0.65" />
                <rect x={frontX + tPx} y={y0 + tPx + drH + 4} width={Math.max(14, drawW - 2 * tPx)} height={Math.max(14, boxH - 2 * tPx - drH - 4)} fill="#efe3d0" stroke={strokeColor} strokeWidth="0.9" strokeDasharray={isCraft ? "2 2" : "4 3"} />
                <rect x={frontX} y={y0 + tPx + drH + 2} width={drawW} height={Math.max(3, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />

                {/* Side Section View */}
                <rect x={sideX + 5} y={y0 + boxH} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideX + drawD - 5 - legW} y={y0 + boxH} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideX + 5 + legW} y={y0 + boxH} width={Math.max(8, drawD - 10 - 2 * legW)} height={Math.max(5, legH * 0.28)} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={sideX} y={y0} width={drawD} height={boxH} rx="1" {...partStyle(isRoleActive("panel"), "#f6ede0", strokeColor)} />
                <rect x={sideBackX} y={y0 + tPx} width={backTPx} height={Math.max(10, boxH - 2 * tPx)} {...partStyle(isRoleActive("panel"), accentColor, strokeColor)} />
                <rect x={sideShelfStart} y={y0 + tPx + drH + 2} width={sideShelfW} height={Math.max(3, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={sideShelfStart + 4} y={y0 + tPx + 3} width={Math.max(14, sideShelfW - 8)} height={Math.max(12, drH - 3)} fill="none" stroke={strokeColor} strokeWidth="1" strokeDasharray="3 2" />
                <line x1={sideShelfStart + 6} y1={y0 + tPx + drH * 0.72} x2={sideX + drawD - 4} y2={y0 + tPx + drH * 0.72} stroke="#4b5563" strokeWidth="2.2" />
              </g>
            );
          })()}

          {/* === 7. SHOE STORAGE BENCH (25mm seat + center divider + 2 shoe bays + toe kick) === */}
          {!isOpenBox && modelKind === "shoe-storage-bench" && (() => {
            const seatT = Math.max(6, Math.min(11, tPx * 1.15));
            const kickH = Math.max(8, drawH * 0.125);
            const innerH = Math.max(24, drawH - seatT - kickH - tPx);
            const divW = Math.max(4, tPx * 0.8);
            const bayW = Math.max(14, (drawW - 2 * tPx - divW) / 2);
            const bayTop = y0 + seatT;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX + 4} y={bottomY - kickH} width={Math.max(16, drawW - 8)} height={kickH} fill="#a67d50" stroke={strokeColor} strokeWidth="1.2" />
                <rect x={frontX + 2} y={bayTop} width={drawW - 4} height={drawH - seatT - kickH} {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + tPx} y={bayTop} width={bayW} height={innerH} fill="#efe3d0" stroke={strokeColor} strokeWidth="0.9" />
                <rect x={frontX + tPx + bayW + divW} y={bayTop} width={bayW} height={innerH} fill="#efe3d0" stroke={strokeColor} strokeWidth="0.9" />
                <rect x={frontX + tPx + bayW} y={bayTop} width={divW} height={innerH} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={frontX + tPx} y={bayTop + innerH / 2 - tPx * 0.35} width={bayW} height={Math.max(3, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={frontX + tPx + bayW + divW} y={bayTop + innerH / 2 - tPx * 0.35} width={bayW} height={Math.max(3, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={frontX} y={y0} width={drawW} height={seatT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />

                {/* Side Section View */}
                <rect x={sideX} y={bayTop} width={drawD - 3} height={drawH - seatT} {...partStyle(isRoleActive("leg"), "#f6ede0", strokeColor)} />
                <rect x={sideX} y={bottomY - kickH - tPx * 0.7} width={drawD - 3} height={Math.max(3, tPx * 0.7)} {...partStyle(isRoleActive("panel"), frontColor, strokeColor)} />
                <rect x={sideX + drawD - 10} y={bottomY - kickH} width={Math.max(3, tPx * 0.6)} height={kickH} fill="#a67d50" stroke={strokeColor} strokeWidth="0.8" />
                <rect x={sideX + 3} y={bayTop} width={backTPx} height={Math.max(12, drawH - seatT - kickH)} {...partStyle(isRoleActive("panel"), accentColor, strokeColor)} />
                <rect x={sideX + 3 + backTPx} y={bayTop + innerH / 2 - tPx * 0.35} width={Math.max(12, drawD - 6 - backTPx)} height={Math.max(3, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={sideX} y={y0} width={drawD} height={seatT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
              </g>
            );
          })()}

          {/* === 8. COFFEE TABLE (25mm top + inset aprons + lower shelf) === */}
          {!isOpenBox && modelKind === "coffee-table" && (() => {
            const topT = Math.max(6, Math.min(10, tPx * 1.15));
            const overhang = Math.max(4, drawW * 0.03);
            const legW = Math.max(6, tPx * 1.15);
            const legH = drawH - topT;
            const apronH = Math.max(12, legH * 0.22);
            const shelfYPos = bottomY - legH * 0.28;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX + overhang} y={y0 + topT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + drawW - overhang - legW} y={y0 + topT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={frontX + overhang + legW} y={y0 + topT} width={Math.max(14, drawW - 2 * overhang - 2 * legW)} height={apronH} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={frontX + overhang + 2} y={shelfYPos} width={Math.max(16, drawW - 2 * overhang - 4)} height={Math.max(4, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={frontX} y={y0} width={drawW} height={topT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />

                {/* Side View */}
                <rect x={sideX + 4} y={y0 + topT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideX + drawD - 4 - legW} y={y0 + topT} width={legW} height={legH} rx="1" {...partStyle(isRoleActive("leg"), sideColor, strokeColor)} />
                <rect x={sideX + 4 + legW} y={y0 + topT} width={Math.max(12, drawD - 8 - 2 * legW)} height={apronH} {...partStyle(isRoleActive("frame"), accentColor, strokeColor)} />
                <rect x={sideX + 4 + legW} y={shelfYPos + 3} width={Math.max(12, drawD - 8 - 2 * legW)} height={Math.max(4, tPx * 0.55)} fill="#a67d50" stroke={strokeColor} strokeWidth="0.8" />
                <rect x={sideX + 6} y={shelfYPos} width={Math.max(14, drawD - 12)} height={Math.max(4, tPx * 0.7)} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                <rect x={sideX} y={y0} width={drawD} height={topT} rx="1" {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
              </g>
            );
          })()}

          {/* === 5. TWO-DOOR STORAGE CABINET (detailed reveal gaps + cup hinges) === */}
          {!isOpenBox && modelKind === "sample-cabinet" && (() => {
            const doorT = Math.max(4, Math.min(9, tPx * 0.85));
            const backW = Math.max(3, Math.min(5, backTPx));
            const outerGap = 2.5;
            const centerGap = 4;
            const doorW = Math.max(12, (drawW - outerGap * 2 - centerGap) / 2);
            const hingeY1 = y0 + Math.max(16, drawH * 0.14);
            const hingeY2 = bottomY - Math.max(16, drawH * 0.14);
            const shelfInset = 6;
            return (
              <g>
                {/* Front View */}
                <rect x={frontX} y={y0} width={drawW} height={drawH} rx="1.5" {...partStyle(isRoleActive("panel"), sideColor, strokeColor)} />
                <rect x={frontX + outerGap} y={y0 + outerGap} width={doorW} height={Math.max(14, drawH - outerGap * 2)} rx="1" {...partStyle(isRoleActive("door"), frontColor, strokeColor)} />
                <rect x={frontX + outerGap + doorW + centerGap} y={y0 + outerGap} width={doorW} height={Math.max(14, drawH - outerGap * 2)} rx="1" {...partStyle(isRoleActive("door"), frontColor, strokeColor)} />
                <line x1={frontX + 4} y1={y0 + drawH / 2} x2={frontX + drawW - 4} y2={y0 + drawH / 2} stroke={strokeColor} strokeWidth="1.4" strokeDasharray="4 3" />
                {/* Handles */}
                <rect x={frontX + drawW / 2 - centerGap / 2 - 6} y={y0 + drawH * 0.43} width="3" height={Math.max(10, drawH * 0.14)} rx="1.5" fill={strokeColor} />
                <rect x={frontX + drawW / 2 + centerGap / 2 + 3} y={y0 + drawH * 0.43} width="3" height={Math.max(10, drawH * 0.14)} rx="1.5" fill={strokeColor} />
                {/* 35mm Cup hinge circles (100 mm from top/bottom) */}
                {[hingeY1, hingeY2].map((hy, i) => (
                  <g key={i}>
                    <circle cx={frontX + outerGap + 6} cy={hy} r="3.2" fill="none" stroke="#4b5563" strokeWidth="1.2" strokeDasharray="2 1" />
                    <circle cx={frontX + drawW - outerGap - 6} cy={hy} r="3.2" fill="none" stroke="#4b5563" strokeWidth="1.2" strokeDasharray="2 1" />
                  </g>
                ))}
                {/* Center 4mm reveal gap label */}
                <line x1={frontX + drawW / 2} y1={bottomY + 3} x2={frontX + drawW / 2} y2={bottomY + 10} stroke="#0891b2" strokeWidth="1.2" />
                <text x={frontX + drawW / 2} y={bottomY + 12} textAnchor="middle" fontSize="8" fill="#0e7490" fontWeight="600">
                  4 mm
                </text>

                {/* Side Section View */}
                <rect x={sideX} y={y0} width={drawD - doorT} height={drawH} rx="1" {...partStyle(isRoleActive("panel"), "#f6ede0", strokeColor)} />
                <rect x={sideX} y={y0} width={drawD - doorT} height={doorT} {...partStyle(isRoleActive("panel"), topColor, strokeColor)} />
                <rect x={sideX} y={bottomY - doorT} width={drawD - doorT} height={doorT} {...partStyle(isRoleActive("panel"), frontColor, strokeColor)} />
                {/* 6mm back panel inset 2 mm */}
                <rect x={sideX + 2} y={y0 + doorT} width={backW} height={Math.max(6, drawH - 2 * doorT)} {...partStyle(isRoleActive("panel"), accentColor, strokeColor)} />
                {/* Internal middle shelf recessed for hinge clearance */}
                <rect x={sideX + 2 + backW} y={y0 + drawH / 2 - doorT / 2} width={Math.max(8, drawD - doorT - backW - shelfInset)} height={doorT} {...partStyle(isRoleActive("shelf"), frontColor, strokeColor)} />
                {/* Full-overlay door + handle */}
                <rect x={sideX + drawD - doorT} y={y0 + outerGap} width={doorT} height={Math.max(14, drawH - outerGap * 2)} rx="1" {...partStyle(isRoleActive("door"), sideColor, strokeColor)} />
                <rect x={sideX + drawD} y={y0 + drawH * 0.43} width="4" height={Math.max(10, drawH * 0.14)} rx="1" fill={strokeColor} />
              </g>
            );
          })()}

          {/* === SHARED DIMENSION BARS (ALL FURNITURE) === */}
          <line x1={frontX} y1={y0 - 14} x2={frontX + drawW} y2={y0 - 14} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={frontX} y1={y0 - 19} x2={frontX} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={frontX + drawW} y1={y0 - 19} x2={frontX + drawW} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <text x={frontX + drawW / 2} y={y0 - 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#3b2714">
            W = {wLabel}
          </text>

          <line x1={sideX} y1={y0 - 14} x2={sideX + drawD} y2={y0 - 14} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX} y1={y0 - 19} x2={sideX} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX + drawD} y1={y0 - 19} x2={sideX + drawD} y2={y0 - 9} stroke="#6f5e4d" strokeWidth="1.2" />
          <text x={sideX + drawD / 2} y={y0 - 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#3b2714">
            D = {dLabel}
          </text>

          <line x1={sideX + drawD + 14} y1={y0} x2={sideX + drawD + 14} y2={bottomY} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX + drawD + 9} y1={y0} x2={sideX + drawD + 19} y2={y0} stroke="#6f5e4d" strokeWidth="1.2" />
          <line x1={sideX + drawD + 9} y1={bottomY} x2={sideX + drawD + 19} y2={bottomY} stroke="#6f5e4d" strokeWidth="1.2" />
          <text x={sideX + drawD + 22} y={y0 + drawH / 2 + 4} fontSize="10.5" fontWeight="600" fill="#3b2714">
            H = {hLabel}
          </text>

          <text x={frontX + drawW / 2} y={bottomY + 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#6f5e4d">
            ด้านหน้า
          </text>
          <text x={sideX + drawD / 2} y={bottomY + 22} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#6f5e4d">
            {sideLabelText}
          </text>

          <text x="230" y="262" textAnchor="middle" fontSize="10" fill="#6f5e4d">
            {footerNote}
          </text>
        </svg>

        {activeStep ? (
          <div className="mt-3 rounded-lg border border-wood-accent/35 bg-wood-surface p-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-wood-accent px-2 py-0.5 text-[10px] font-semibold text-white">
                {PHASE_LABELS[activeStep.phase]}
              </span>
              <span className="font-semibold text-wood-text">{activeStep.title}</span>
            </div>
            <p className="mt-1.5 text-wood-muted">{activeStep.detail}</p>
            {highlightedParts.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="text-[11px] font-medium text-wood-accent-dark">ชิ้นส่วนที่เกี่ยวข้อง:</span>
                {highlightedParts.map((part) => (
                  <span
                    key={part.id}
                    className="rounded-md border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-900"
                  >
                    {part.partName}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2 text-center text-xs text-wood-muted">
            เลือกขั้นตอนในแท็บ “ขั้นตอนประกอบ” เพื่อไฮไลต์ชิ้นส่วนในภาพนี้
          </p>
        )}
      </div>
    </div>
  );
}

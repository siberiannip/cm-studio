import type { DisplayUnit, DrillingGuide } from "@cm-studio/shared";
import { formatUnitValue } from "../lib/format";

interface BoardDrillingMapSvgProps {
  guide: DrillingGuide;
  unit: DisplayUnit;
}

export function BoardDrillingMapSvg({ guide, unit }: BoardDrillingMapSvgProps) {
  const bw = guide.boardWidthMm;
  const bl = guide.boardLengthMm;
  const markers = guide.markers ?? [];
  if (!bw || !bl || markers.length === 0) return null;

  const padL = 44;
  const padT = 26;
  const padR = 26;
  const padB = 34;
  const maxW = 360 - padL - padR;
  const maxH = 186 - padT - padB;
  const scale = Math.min(maxW / bw, maxH / bl);
  const drawW = Math.max(48, bw * scale);
  const drawH = Math.max(26, bl * scale);
  const x0 = padL + (maxW - drawW) / 2;
  const y0 = padT + (maxH - drawH) / 2;

  const firstHole = markers.find((m) => m.kind === "hole") ?? markers[0];
  const refX = x0 + firstHole.xMm * scale;
  const refY = y0 + firstHole.yMm * scale;
  const dimXText = `${formatUnitValue(firstHole.xMm, unit)} ${unit}`;
  const dimYText = `${formatUnitValue(firstHole.yMm, unit)} ${unit}`;

  return (
    <div className="mt-2 rounded-lg border border-sky-200/80 bg-white/95 p-2">
      <svg
        viewBox="0 0 360 186"
        className="mx-auto h-auto w-full max-w-[340px]"
        role="img"
        aria-label={`แผนผังระยะเจาะและเซาะร่อง ${guide.boardName}`}
      >
        <defs>
          <pattern
            id={`groove-hatch-${guide.operationKind ?? "dado"}`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="6" stroke="#4b321d" strokeWidth="1.6" />
          </pattern>
        </defs>

        {/* Board body */}
        <rect
          x={x0}
          y={y0}
          width={drawW}
          height={drawH}
          rx="2"
          fill="#f2e1ca"
          stroke="#7b5733"
          strokeWidth="1.5"
        />

        {/* Highlighted Reference Edges (Edge 1 = Left/X, Edge 2 = Top/Y) */}
        <line
          x1={x0}
          y1={y0}
          x2={x0}
          y2={y0 + drawH}
          stroke="#0284c7"
          strokeWidth="2.4"
        />
        <line
          x1={x0}
          y1={y0}
          x2={x0 + drawW}
          y2={y0}
          stroke="#0284c7"
          strokeWidth="2.4"
        />

        {/* Grooves / Rabbets */}
        {markers.map((m, idx) => {
          if (m.kind === "hole") return null;
          const gx = x0 + m.xMm * scale;
          const gy = y0 + m.yMm * scale;
          if (m.kind === "groove_h") {
            const gw = Math.max(8, (m.grooveLengthMm ?? bw) * scale);
            const gh = Math.max(4, (m.grooveWidthMm ?? 6) * scale);
            return (
              <g key={idx}>
                <rect
                  x={gx}
                  y={gy}
                  width={Math.min(gw, x0 + drawW - gx)}
                  height={Math.min(gh, y0 + drawH - gy)}
                  fill="#9e744b"
                  opacity="0.72"
                />
                <rect
                  x={gx}
                  y={gy}
                  width={Math.min(gw, x0 + drawW - gx)}
                  height={Math.min(gh, y0 + drawH - gy)}
                  fill={`url(#groove-hatch-${guide.operationKind ?? "dado"})`}
                  stroke="#4b321d"
                  strokeWidth="1"
                />
              </g>
            );
          }
          const gw = Math.max(4, (m.grooveWidthMm ?? 6) * scale);
          const gh = Math.max(8, (m.grooveLengthMm ?? bl) * scale);
          return (
            <g key={idx}>
              <rect
                x={gx}
                y={gy}
                width={Math.min(gw, x0 + drawW - gx)}
                height={Math.min(gh, y0 + drawH - gy)}
                fill={m.kind === "rabbet_edge" ? "#b45309" : "#9e744b"}
                opacity="0.65"
              />
              <rect
                x={gx}
                y={gy}
                width={Math.min(gw, x0 + drawW - gx)}
                height={Math.min(gh, y0 + drawH - gy)}
                fill={`url(#groove-hatch-${guide.operationKind ?? "dado"})`}
                stroke="#4b321d"
                strokeWidth="1"
              />
            </g>
          );
        })}

        {/* Holes */}
        {markers.map((m, idx) => {
          if (m.kind !== "hole") return null;
          const cx = x0 + m.xMm * scale;
          const cy = y0 + m.yMm * scale;
          const r = Math.max(3.2, Math.min(11, ((m.diameterMm ?? 6) / 2) * scale));
          return (
            <g key={idx}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={guide.operationKind === "dowel" ? "#92400e" : "#0369a1"}
                fillOpacity="0.22"
                stroke={guide.operationKind === "dowel" ? "#78350f" : "#0369a1"}
                strokeWidth="1.5"
              />
              <line x1={cx - r - 2} y1={cy} x2={cx + r + 2} y2={cy} stroke="#0f172a" strokeWidth="0.8" opacity="0.65" />
              <line x1={cx} y1={cy - r - 2} x2={cx} y2={cy + r + 2} stroke="#0f172a" strokeWidth="0.8" opacity="0.65" />
            </g>
          );
        })}

        {/* 2-edge reference callout lines to first marker */}
        <line
          x1={x0}
          y1={refY}
          x2={refX}
          y2={refY}
          stroke="#0284c7"
          strokeWidth="1.2"
          strokeDasharray="3 2"
        />
        <text
          x={x0 + (refX - x0) / 2}
          y={Math.max(12, refY - 5)}
          textAnchor="middle"
          fontSize="9"
          fontWeight="700"
          fill="#0369a1"
        >
          {firstHole.xMm > 0 ? dimXText : ""}
        </text>
        <line
          x1={refX}
          y1={y0}
          x2={refX}
          y2={refY}
          stroke="#0284c7"
          strokeWidth="1.2"
          strokeDasharray="3 2"
        />
        <text
          x={Math.min(350, refX + 4)}
          y={y0 + (refY - y0) / 2 + 3}
          textAnchor="start"
          fontSize="9"
          fontWeight="700"
          fill="#0369a1"
        >
          {firstHole.yMm > 0 ? dimYText : ""}
        </text>

        {/* Outer board dimension labels */}
        <text
          x={x0 + drawW / 2}
          y={y0 + drawH + 15}
          textAnchor="middle"
          fontSize="9.5"
          fontWeight="600"
          fill="#5a4531"
        >
          {guide.axisXLabel ?? `${formatUnitValue(bw, unit)} ${unit}`}
        </text>
        <text
          x={x0 - 10}
          y={y0 + drawH / 2}
          textAnchor="middle"
          fontSize="9"
          fontWeight="600"
          fill="#5a4531"
          transform={`rotate(-90 ${x0 - 10} ${y0 + drawH / 2})`}
        >
          {guide.axisYLabel ?? `${formatUnitValue(bl, unit)} ${unit}`}
        </text>

        {/* Legend badges */}
        <text x={x0} y={13} fontSize="8.8" fontWeight="700" fill="#0369a1">
          เส้นสีน้ำเงิน = ขอบอ้างอิงที่ 1 &amp; 2
        </text>
        {guide.faceSide && (
          <text x={354} y={13} textAnchor="end" fontSize="8.5" fill="#6f5e4d">
            {guide.faceSide}
          </text>
        )}
      </svg>
    </div>
  );
}

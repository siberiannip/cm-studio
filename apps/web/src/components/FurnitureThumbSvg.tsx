import type { FurnitureItem } from "@cm-studio/shared";
import { isParametricOpenCabinet } from "../lib/customizer";
import { resolveMaterialSwatch } from "../lib/materialSwatches";

export function FurnitureThumbSvg({
  item,
  materialCode,
  className = "h-28 w-full rounded-xl bg-wood-bg/80 p-2",
}: {
  item: FurnitureItem;
  materialCode?: string | null;
  className?: string;
}) {
  const isOpenBox = isParametricOpenCabinet(item.tiers.beginner.cutList);
  const category = item.category;
  const slug = item.slug;
  const sw = resolveMaterialSwatch(materialCode);

  return (
    <svg viewBox="0 0 180 110" className={className} aria-hidden="true">
      <ellipse cx="90" cy="96" rx="62" ry="6" fill="#e5d8c6" />
      {slug === "bedside-nightstand" && (
        <g>
          <rect x="58" y="76" width="6" height="18" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="116" y="76" width="6" height="18" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="64" y="80" width="52" height="5" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1" />
          <rect x="54" y="24" width="72" height="52" rx="1.5" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.4" />
          <rect x="58" y="28" width="64" height="18" rx="1" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="82" y="28" width="16" height="3.2" rx="0.6" fill={sw.strokeHex} opacity="0.7" />
          <rect x="58" y="50" width="64" height="22" rx="1" fill="#efe3d0" stroke={sw.strokeHex} strokeWidth="1" strokeDasharray="3 2" opacity="0.85" />
        </g>
      )}
      {slug === "shoe-storage-bench" && (
        <g>
          <rect x="28" y="34" width="124" height="9" rx="1.5" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x="33" y="43" width="114" height="47" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.4" />
          <rect x="38" y="47" width="49" height="17" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x="93" y="47" width="49" height="17" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x="38" y="67" width="49" height="17" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x="93" y="67" width="49" height="17" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" />
          <rect x="38" y="84" width="104" height="6" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1" />
        </g>
      )}
      {slug === "coffee-table" && (
        <g>
          <rect x="30" y="36" width="120" height="9" rx="1.5" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x="40" y="45" width="100" height="12" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="36" y="45" width="8" height="47" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="136" y="45" width="8" height="47" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="44" y="72" width="92" height="6" rx="1" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.1" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "storage" && (
        <g>
          <rect x="36" y="48" width="108" height="10" rx="2" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x="52" y="58" width="7" height="22" rx="1" fill="#4b5563" />
          <rect x="121" y="58" width="7" height="22" rx="1" fill="#4b5563" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "seating" && (
        <g>
          <rect x="30" y="44" width="120" height="10" rx="2" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x="38" y="54" width="104" height="10" rx="1" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="36" y="54" width="9" height="38" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="135" y="54" width="9" height="38" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="45" y="76" width="90" height="6" rx="1" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1" />
        </g>
      )}
      {category === "desk" && (
        <g>
          <rect x="26" y="29" width="128" height="8" rx="1.5" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.4" />
          <rect x="26" y="37" width="128" height="19" rx="1" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="30" y="40" width="58" height="13" rx="1" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="52" y="40" width="14" height="3.2" rx="0.6" fill={sw.strokeHex} opacity="0.7" />
          <rect x="92" y="40" width="58" height="13" rx="1" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="114" y="40" width="14" height="3.2" rx="0.6" fill={sw.strokeHex} opacity="0.7" />
          <rect x="32" y="56" width="7" height="37" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="141" y="56" width="7" height="37" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1.1" />
          <rect x="39" y="80" width="102" height="5" rx="0.8" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="0.9" opacity="0.85" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "cabinet" && isOpenBox && (
        <g>
          <rect x="61" y="24" width="58" height="62" fill="#f3ebe0" stroke={sw.strokeHex} strokeWidth="1" strokeDasharray="3 2" opacity="0.85" />
          <rect x="59" y="18" width="62" height="7" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x="59" y="85" width="62" height="7" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x="59" y="51.5" width="62" height="7" fill={sw.frontHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x="52" y="18" width="7" height="74" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.3" />
          <rect x="121" y="18" width="7" height="74" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.3" />
        </g>
      )}
      {slug !== "bedside-nightstand" && slug !== "shoe-storage-bench" && slug !== "coffee-table" && category === "cabinet" && !isOpenBox && (
        <g>
          <rect x="52" y="20" width="76" height="68" rx="2" fill={sw.sideHex} stroke={sw.strokeHex} strokeWidth="1.5" />
          <rect x="56" y="25" width="32" height="58" rx="1" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="92" y="25" width="32" height="58" rx="1" fill={sw.topHex} stroke={sw.strokeHex} strokeWidth="1.2" />
          <rect x="83" y="49" width="2.5" height="10" rx="1" fill={sw.strokeHex} />
          <rect x="94.5" y="49" width="2.5" height="10" rx="1" fill={sw.strokeHex} />
          <rect x="56" y="88" width="9" height="6" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1" />
          <rect x="115" y="88" width="9" height="6" rx="1" fill={sw.accentHex} stroke={sw.strokeHex} strokeWidth="1" />
        </g>
      )}
    </svg>
  );
}

import type { ManualHardwareKind } from "../lib/flatPackManual";

interface HardwareIconProps {
  kind: ManualHardwareKind;
  className?: string;
}

/** Crisp flat-pack booklet vector icons for fasteners and basic household tools. */
export function HardwareIcon({
  kind,
  className = "h-7 w-7",
}: HardwareIconProps) {
  switch (kind) {
    case "confirmat_screw":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="4" width="24" height="4.5" rx="1.2" fill="#2b2118" />
          <polygon points="14,5 22,5 20.5,7.5 15.5,7.5" fill="#f7f1e8" />
          <rect x="14.5" y="8.5" width="7" height="6" fill="#5c4632" />
          <rect x="15.5" y="14.5" width="5" height="14.5" fill="#5c4632" />
          <path
            d="M12.5 16.5L23.5 18M12.5 20L23.5 21.5M12.5 23.5L23.5 25M13.5 27L22.5 28.5"
            stroke="#2b2118"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <polygon points="15.5,29 20.5,29 18,33" fill="#2b2118" />
        </svg>
      );
    case "back_screw":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M10 8C10 5.8 13.6 4.5 18 4.5C22.4 4.5 26 5.8 26 8V9.5H10V8Z" fill="#2b2118" />
          <rect x="16" y="9.5" width="4" height="17" fill="#6b5642" />
          <path
            d="M13.5 13L22.5 14.5M13.5 17L22.5 18.5M13.5 21L22.5 22.5M14.5 25L21.5 26.2"
            stroke="#2b2118"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <polygon points="16,26.5 20,26.5 18,31" fill="#2b2118" />
        </svg>
      );
    case "short_screw":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="15" stroke="#d97706" strokeWidth="1.5" strokeDasharray="3 2.5" />
          <path d="M11 11.5C11 9.5 14.2 8.5 18 8.5C21.8 8.5 25 9.5 25 11.5V13H11V11.5Z" fill="#b45309" />
          <rect x="16" y="13" width="4" height="10" fill="#92400e" />
          <path
            d="M13.5 16L22.5 17.5M14 20L22 21.5"
            stroke="#78350f"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <polygon points="16,23 20,23 18,27" fill="#78350f" />
        </svg>
      );
    case "l_bracket":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M8 6H15V21H30V28H8V6Z"
            fill="#d6d3d1"
            stroke="#2b2118"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="11.5" cy="12" r="1.8" fill="#2b2118" />
          <circle cx="24" cy="24.5" r="1.8" fill="#2b2118" />
        </svg>
      );
    case "screw_cap":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="15" cy="15" r="8" fill="#e7d6be" stroke="#6c431d" strokeWidth="1.8" />
          <circle cx="23" cy="22" r="7" fill="#f3e7d6" stroke="#6c431d" strokeWidth="1.6" />
          <path d="M12 13C14 11.5 16.5 11.5 18 13" stroke="#b68a5c" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case "hex_key":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M9 11H24C25.5 11 26.5 12 26.5 13.5V29"
            stroke="#2b2118"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M9 11H24C25.5 11 26.5 12 26.5 13.5V29"
            stroke="#a8a29e"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "screwdriver":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="13.5" width="11" height="9" rx="3.5" fill="#b45309" stroke="#2b2118" strokeWidth="1.8" />
          <line x1="17" y1="18" x2="28" y2="18" stroke="#2b2118" strokeWidth="2.4" strokeLinecap="round" />
          <polygon points="27,15.8 32,18 27,20.2" fill="#2b2118" />
        </svg>
      );
    case "floor_mat":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <polygon
            points="4,22 14,12 32,14 22,26"
            fill="#e9d8c0"
            stroke="#6c431d"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <line x1="13" y1="19" x2="23" y2="18" stroke="#9e7f5a" strokeWidth="1.4" strokeDasharray="2.5 2" />
        </svg>
      );
    case "wood_dowel":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="13" width="24" height="10" rx="4" fill="#9c6234" stroke="#2b2118" strokeWidth="1.6" />
          <line x1="12" y1="14" x2="12" y2="22" stroke="#6c3d19" strokeWidth="1.2" />
          <line x1="18" y1="14" x2="18" y2="22" stroke="#6c3d19" strokeWidth="1.2" />
          <line x1="24" y1="14" x2="24" y2="22" stroke="#6c3d19" strokeWidth="1.2" />
        </svg>
      );
    case "drawer_slide":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="12" width="28" height="12" rx="2" fill="#cbd5e1" stroke="#334155" strokeWidth="1.6" />
          <rect x="7" y="15.5" width="22" height="5" rx="1" fill="#64748b" />
          <circle cx="11" cy="18" r="1.4" fill="#ffffff" />
          <circle cx="18" cy="18" r="1.4" fill="#ffffff" />
          <circle cx="25" cy="18" r="1.4" fill="#ffffff" />
        </svg>
      );
    case "wood_glue":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M16 5H20L21 11H15L16 5Z" fill="#ea580c" stroke="#2b2118" strokeWidth="1.4" />
          <rect x="11" y="11" width="14" height="20" rx="3" fill="#ffffff" stroke="#0284c7" strokeWidth="1.8" />
          <rect x="13.5" y="16" width="9" height="8" rx="1.5" fill="#e0f2fe" />
        </svg>
      );
    case "felt_pad":
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="14" cy="15" r="7" fill="#475569" stroke="#1e293b" strokeWidth="1.6" />
          <circle cx="23" cy="22" r="7" fill="#64748b" stroke="#1e293b" strokeWidth="1.6" />
        </svg>
      );
  }
}

interface BoardSilhouetteIconProps {
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
}

/** Proportional miniature board outline so beginners can spot long/short/thick/thin pieces at a glance. */
export function BoardSilhouetteIcon({
  widthMm,
  lengthMm,
  thicknessMm,
}: BoardSilhouetteIconProps) {
  const longSide = Math.max(widthMm, lengthMm, 1);
  const shortSide = Math.min(widthMm, lengthMm, longSide);
  const ratio = Math.max(0.2, Math.min(1, shortSide / longSide));
  const maxW = 40;
  const maxH = 26;
  const w = maxW;
  const h = Math.max(6, Math.round(maxH * ratio));
  const y = Math.round((32 - h) / 2);
  const depth = thicknessMm >= 22 ? 4.5 : thicknessMm <= 10 ? 1.5 : 3;
  const fill = thicknessMm <= 10 ? "#e8dccb" : thicknessMm >= 22 ? "#d7b081" : "#e3c79e";

  return (
    <svg viewBox="0 0 48 36" fill="none" className="h-8 w-11 shrink-0" aria-hidden="true">
      <rect
        x="3"
        y={y}
        width={w}
        height={h}
        rx="1.5"
        fill={fill}
        stroke="#5c4226"
        strokeWidth="1.4"
      />
      <path
        d={`M3 ${y + h} L${3 + depth} ${y + h + depth} H${3 + w + depth} L${3 + w} ${y + h} Z`}
        fill="#bfa077"
        stroke="#5c4226"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

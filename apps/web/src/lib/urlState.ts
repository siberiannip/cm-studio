import type {
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
} from "@cm-studio/shared";
import {
  getEffectiveSizeBounds,
  resolveDefaultMaterialId,
  type CustomizationState,
} from "./customizer";

export type DetailTabKey = "cutlist" | "shopping" | "checklist";

export interface FurnitureQueryParams {
  widthMm?: number;
  depthMm?: number;
  heightMm?: number;
  materialKey?: string;
  finishKey?: string;
  loadDuty?: LoadDuty;
  joineryMode?: JoineryMode;
  tab?: DetailTabKey;
}

export type ParsedHashRoute =
  | { kind: "catalog" }
  | { kind: "admin" }
  | { kind: "detail"; slug: string; query: FurnitureQueryParams }
  | { kind: "order"; slug: string; query: FurnitureQueryParams }
  | { kind: "checkout"; slug: string; query: FurnitureQueryParams }
  | { kind: "packing"; slug: string; query: FurnitureQueryParams }
  | { kind: "spec"; slug: string; query: FurnitureQueryParams }
  | { kind: "manual"; slug: string; query: FurnitureQueryParams };

function parsePositiveInt(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.round(num);
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function parseFurnitureHash(hash: string): ParsedHashRoute {
  const cleaned = hash.replace(/^#/, "");
  if (/^\/?admin(?:\/)?(?:\?.*)?$/i.test(cleaned)) {
    return { kind: "admin" };
  }
  const match = cleaned.match(
    /^\/?(furniture|order|checkout|packing|spec|manual)\/([^/?#]+)(?:\?(.*))?$/
  );
  if (!match) {
    return { kind: "catalog" };
  }

  const routeKind = match[1] as
    | "furniture"
    | "order"
    | "checkout"
    | "packing"
    | "spec"
    | "manual";
  let slug = match[2];
  try {
    slug = decodeURIComponent(match[2]);
  } catch {
    // keep raw segment if malformed
  }

  const params = new URLSearchParams(match[3] ?? "");
  const query: FurnitureQueryParams = {};

  const w = parsePositiveInt(params.get("w"));
  const d = parsePositiveInt(params.get("d"));
  const h = parsePositiveInt(params.get("h"));
  if (w !== undefined) query.widthMm = w;
  if (d !== undefined) query.depthMm = d;
  if (h !== undefined) query.heightMm = h;

  const mat = params.get("mat")?.trim();
  if (mat) query.materialKey = mat;

  const fin = params.get("fin")?.trim();
  if (fin) query.finishKey = fin;

  const duty = params.get("duty");
  if (duty === "normal" || duty === "heavy") query.loadDuty = duty;

  const joinery = params.get("joinery");
  if (joinery === "standard" || joinery === "craft") query.joineryMode = joinery;

  const tab = params.get("tab");
  if (tab === "cutlist" || tab === "shopping" || tab === "checklist") {
    query.tab = tab;
  }

  const kind = routeKind === "furniture" ? "detail" : routeKind;
  return { kind, slug, query };
}

export function resolveInitialCustomization(
  item: FurnitureItem,
  materials: MaterialOption[],
  query?: FurnitureQueryParams
): CustomizationState {
  const bounds = getEffectiveSizeBounds(item.overallSizeMm, item.sizeConstraints);

  const widthMm =
    query?.widthMm !== undefined
      ? clamp(query.widthMm, bounds.minWidthMm, bounds.maxWidthMm)
      : item.overallSizeMm.widthMm;
  const depthMm =
    query?.depthMm !== undefined
      ? clamp(query.depthMm, bounds.minDepthMm, bounds.maxDepthMm)
      : item.overallSizeMm.depthMm;
  const heightMm =
    query?.heightMm !== undefined
      ? clamp(query.heightMm, bounds.minHeightMm, bounds.maxHeightMm)
      : item.overallSizeMm.heightMm;

  let materialId: string | null = item.defaultMaterialId ?? null;
  if (query?.materialKey) {
    const matched = materials.find(
      (m) => m.code === query.materialKey || m.id === query.materialKey
    );
    if (matched) materialId = matched.id;
  }

  const finishId: string | null = query?.finishKey ?? item.defaultFinishId ?? null;
  const loadDuty: LoadDuty = query?.loadDuty ?? "normal";
  const joineryMode: JoineryMode = query?.joineryMode ?? "standard";

  return {
    widthMm,
    depthMm,
    heightMm,
    materialId,
    finishId,
    loadDuty,
    joineryMode,
  };
}

/** Storefront variant: always resolves a real materialId and forces standard joinery. */
export function resolveStorefrontCustomization(
  item: FurnitureItem,
  materials: MaterialOption[],
  query?: FurnitureQueryParams
): CustomizationState {
  const base = resolveInitialCustomization(item, materials, query);
  const materialId = base.materialId ?? resolveDefaultMaterialId(item, materials);
  return {
    ...base,
    materialId: materialId || null,
    joineryMode: "standard",
  };
}

function buildCompactParams(
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[],
  options?: { includeJoinery?: boolean; tab?: DetailTabKey }
): string {
  const params = new URLSearchParams();

  if (Math.round(state.widthMm) !== Math.round(defaults.widthMm)) {
    params.set("w", String(Math.round(state.widthMm)));
  }
  if (Math.round(state.depthMm) !== Math.round(defaults.depthMm)) {
    params.set("d", String(Math.round(state.depthMm)));
  }
  if (Math.round(state.heightMm) !== Math.round(defaults.heightMm)) {
    params.set("h", String(Math.round(state.heightMm)));
  }
  if ((state.materialId ?? null) !== (defaults.materialId ?? null) && state.materialId) {
    const mat = materials.find((m) => m.id === state.materialId);
    params.set("mat", mat?.code ?? state.materialId);
  }
  if ((state.finishId ?? null) !== (defaults.finishId ?? null) && state.finishId) {
    params.set("fin", state.finishId);
  }
  if (state.loadDuty !== defaults.loadDuty) {
    params.set("duty", state.loadDuty);
  }
  if (options?.includeJoinery) {
    const joineryMode = state.joineryMode ?? "standard";
    const defaultJoinery = defaults.joineryMode ?? "standard";
    if (joineryMode !== defaultJoinery) {
      params.set("joinery", joineryMode);
    }
  }
  if (options?.tab && options.tab !== "cutlist") {
    params.set("tab", options.tab);
  }

  return params.toString();
}

export function buildFurnitureHash(
  slug: string,
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[],
  tab?: DetailTabKey
): string {
  const base = `/furniture/${encodeURIComponent(slug)}`;
  const qs = buildCompactParams(state, defaults, materials, { includeJoinery: true, tab });
  return qs ? `${base}?${qs}` : base;
}

export function buildOrderHash(
  slug: string,
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[]
): string {
  const base = `/order/${encodeURIComponent(slug)}`;
  const qs = buildCompactParams(state, defaults, materials);
  return qs ? `${base}?${qs}` : base;
}

export function buildCheckoutHash(
  slug: string,
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[]
): string {
  const base = `/checkout/${encodeURIComponent(slug)}`;
  const qs = buildCompactParams(state, defaults, materials);
  return qs ? `${base}?${qs}` : base;
}

export function buildPackingHash(
  slug: string,
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[]
): string {
  const base = `/packing/${encodeURIComponent(slug)}`;
  const qs = buildCompactParams(state, defaults, materials);
  return qs ? `${base}?${qs}` : base;
}

export function buildSpecHash(
  slug: string,
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[]
): string {
  const base = `/spec/${encodeURIComponent(slug)}`;
  const qs = buildCompactParams(state, defaults, materials);
  return qs ? `${base}?${qs}` : base;
}

export function buildManualHash(
  slug: string,
  state: CustomizationState,
  defaults: CustomizationState,
  materials: MaterialOption[]
): string {
  const base = `/manual/${encodeURIComponent(slug)}`;
  const qs = buildCompactParams(state, defaults, materials);
  return qs ? `${base}?${qs}` : base;
}

export function buildAbsoluteShareUrl(hashPath: string): string {
  const normalized = hashPath.startsWith("#") ? hashPath : `#${hashPath}`;
  if (typeof window !== "undefined") {
    return `${window.location.origin}${window.location.pathname}${normalized}`;
  }
  return normalized;
}

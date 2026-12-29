export type SkillTier = "beginner" | "intermediate" | "pro";
export type WorkshopLevel = "none" | "drill_basic" | "handheld_power" | "full_shop";
export type DisplayUnit = "mm" | "cm";
export type LoadDuty = "normal" | "heavy";
export type JoineryMode = "standard" | "craft";
export type DrillingOperationKind =
  | "screw"
  | "dowel"
  | "dado"
  | "rabbet"
  | "hinge"
  | "wall_anchor"
  | "top_clip";
export type FurnitureCategory = "storage" | "seating" | "desk" | "cabinet" | "table";
export type ComplexityLevel = "low" | "medium" | "high";
export type AssetKind =
  | "cover"
  | "blueprint_2d"
  | "assembly_diagram"
  | "photo"
  | "model_3d";
export type FurnitureStatus = "draft" | "published" | "archived";
export type FinishType =
  | "clear_coat"
  | "wood_stain"
  | "opaque_paint"
  | "melamine"
  | "laminate";

export type Assembly3DStage =
  | "laminate"
  | "glue_frame"
  | "assemble_frame"
  | "drill_wall"
  | "install_legs"
  | "install_slides"
  | "assemble_drawers"
  | "install_shelf"
  | "install_top"
  | "install_back"
  | "install_doors"
  | "reinforce_heavy"
  | "complete";

export interface DrillingMarker {
  kind: "hole" | "groove_h" | "groove_v" | "rabbet_edge";
  xMm: number;
  yMm: number;
  diameterMm?: number;
  grooveWidthMm?: number;
  grooveLengthMm?: number;
  label?: string;
}

export interface DrillingGuide {
  boardName: string;
  operationKind?: DrillingOperationKind;
  faceSide?: string;
  refEdge1Name?: string;
  fromEdgeX: string;
  refEdge2Name?: string;
  fromEdgeY: string;
  depthSpec?: string;
  holeCount?: string;
  drillSpec?: string;
  boardWidthMm?: number;
  boardLengthMm?: number;
  axisXLabel?: string;
  axisYLabel?: string;
  markers?: DrillingMarker[];
}

export interface AssemblyStep3D {
  stage?: Assembly3DStage;
  visibleMeshNames?: string[];
  focusMeshNames?: string[];
  entryOffset?: [number, number, number];
  fastenerMeshNames?: string[];
  fastenerSpec?: string;
  glueMeshNames?: string[];
  glueInstruction?: string;
  drillingGuides?: DrillingGuide[];
}

export interface DimensionsMm {
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

export interface SizeConstraints {
  minWidthMm?: number | null;
  maxWidthMm?: number | null;
  minDepthMm?: number | null;
  maxDepthMm?: number | null;
  minHeightMm?: number | null;
  maxHeightMm?: number | null;
}

export interface SvgColorPalette {
  top: string;
  front: string;
  side: string;
  accent: string;
  stroke: string;
}

export interface MaterialOption {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  thicknessMm: number;
  sheetWidthMm: number;
  sheetHeightMm: number;
  priceMinThb: number;
  priceMaxThb: number;
  priceMultiplier: number;
  supplierNote?: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface ColorFinishOption {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  finishType: FinishType;
  swatchHex: string;
  svgPalette: SvgColorPalette;
  extraCostMinThb: number;
  extraCostMaxThb: number;
  isActive: boolean;
  sortOrder: number;
}

export interface CutListItem {
  id: string;
  partName: string;
  material: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  qty: number;
  role?: "panel" | "frame" | "leg" | "shelf" | "door" | "drawer";
  edgeBanding?: string;
  notes?: string;
}

export interface ShoppingListItem {
  id: string;
  name: string;
  category: "wood" | "hardware" | "adhesive" | "abrasive" | "finish" | "consumable";
  spec: string;
  qty: number;
  unit: string;
  priceMinThb: number;
  priceMaxThb: number;
  whereToBuy?: string;
}

export interface ChecklistStep {
  id: string;
  phase: "prep" | "cut" | "join" | "sand" | "finish";
  title: string;
  detail: string;
  tip?: string;
  requiresCutTool?: boolean;
  highlightPartIds?: string[];
  assembly3d?: AssemblyStep3D;
}

export interface WorkshopAdaptation {
  note: string;
  alternative?: string;
}

export interface TierPlan {
  tier: SkillTier;
  label: string;
  joineryMethod: string;
  finishMethod: string;
  minRecommendedWorkshop: WorkshopLevel;
  estimatedHours: number;
  overview: string;
  cutList: CutListItem[];
  shoppingList: ShoppingListItem[];
  checklist: ChecklistStep[];
  workshopAdaptations: Partial<Record<WorkshopLevel, WorkshopAdaptation>>;
}

export interface FurnitureAsset {
  id: string;
  furnitureId: string;
  finishId?: string | null;
  kind: AssetKind;
  title: string;
  caption?: string | null;
  sortOrder: number;
  tierScope?: SkillTier | null;
  url: string;
  mimeType: string;
  sizeBytes: number;
  widthPx?: number | null;
  heightPx?: number | null;
  createdAt: string;
}

export interface FurnitureItem {
  id: string;
  slug: string;
  nameTh: string;
  nameEn: string;
  category: FurnitureCategory;
  complexity: ComplexityLevel;
  defaultUnit: DisplayUnit;
  overallSizeMm: DimensionsMm;
  sizeConstraints?: SizeConstraints | null;
  defaultMaterialId?: string | null;
  defaultFinishId?: string | null;
  summary: string;
  tags: string[];
  status?: FurnitureStatus;
  source?: {
    kind: "catalog" | "sketchup_demo" | "csv_import" | "json_import";
    originalFileName?: string;
  };
  reviewMeta: {
    status: "draft" | "reviewed";
    priceDisclaimer: string;
    lastReviewedAt?: string;
  };
  tiers: Record<SkillTier, TierPlan>;
  assets?: FurnitureAsset[];
}

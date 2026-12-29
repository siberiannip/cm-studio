import { z } from "zod";

export const skillTierSchema = z.enum(["beginner", "intermediate", "pro"]);
export const workshopLevelSchema = z.enum([
  "none",
  "drill_basic",
  "handheld_power",
  "full_shop",
]);
export const displayUnitSchema = z.enum(["mm", "cm"]);
export const loadDutySchema = z.enum(["normal", "heavy"]);
export const joineryModeSchema = z.enum(["standard", "craft"]);
export const drillingOperationKindSchema = z.enum([
  "screw",
  "dowel",
  "dado",
  "rabbet",
  "hinge",
  "wall_anchor",
  "top_clip",
]);
export const furnitureCategorySchema = z.enum([
  "storage",
  "seating",
  "desk",
  "cabinet",
  "table",
]);
export const complexityLevelSchema = z.enum(["low", "medium", "high"]);
export const assetKindSchema = z.enum([
  "cover",
  "blueprint_2d",
  "assembly_diagram",
  "photo",
  "model_3d",
]);
export const furnitureStatusSchema = z.enum(["draft", "published", "archived"]);
export const finishTypeSchema = z.enum([
  "clear_coat",
  "wood_stain",
  "opaque_paint",
  "melamine",
  "laminate",
]);
export const assembly3dStageSchema = z.enum([
  "laminate",
  "glue_frame",
  "assemble_frame",
  "drill_wall",
  "install_legs",
  "install_slides",
  "assemble_drawers",
  "install_shelf",
  "install_top",
  "install_back",
  "install_doors",
  "reinforce_heavy",
  "complete",
]);
export const drillingMarkerSchema = z.object({
  kind: z.enum(["hole", "groove_h", "groove_v", "rabbet_edge"]),
  xMm: z.number().finite().gte(0),
  yMm: z.number().finite().gte(0),
  diameterMm: z.number().finite().gt(0).optional(),
  grooveWidthMm: z.number().finite().gt(0).optional(),
  grooveLengthMm: z.number().finite().gt(0).optional(),
  label: z.string().optional(),
});
export const drillingGuideSchema = z.object({
  boardName: z.string().trim().min(1, "must be a non-empty string"),
  operationKind: drillingOperationKindSchema.optional(),
  faceSide: z.string().optional(),
  refEdge1Name: z.string().optional(),
  fromEdgeX: z.string().trim().min(1, "must be a non-empty string"),
  refEdge2Name: z.string().optional(),
  fromEdgeY: z.string().trim().min(1, "must be a non-empty string"),
  depthSpec: z.string().optional(),
  holeCount: z.string().optional(),
  drillSpec: z.string().optional(),
  boardWidthMm: z.number().finite().gt(0).optional(),
  boardLengthMm: z.number().finite().gt(0).optional(),
  axisXLabel: z.string().optional(),
  axisYLabel: z.string().optional(),
  markers: z.array(drillingMarkerSchema).optional(),
});
export const assemblyStep3dSchema = z.object({
  stage: assembly3dStageSchema.optional(),
  visibleMeshNames: z.array(z.string()).optional(),
  focusMeshNames: z.array(z.string()).optional(),
  entryOffset: z.tuple([z.number(), z.number(), z.number()]).optional(),
  fastenerMeshNames: z.array(z.string()).optional(),
  fastenerSpec: z.string().optional(),
  glueMeshNames: z.array(z.string()).optional(),
  glueInstruction: z.string().optional(),
  drillingGuides: z.array(drillingGuideSchema).optional(),
});
export const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "must be a 6-digit hex color like #a1b2c3");

const shoppingCategorySchema = z.enum([
  "wood",
  "hardware",
  "adhesive",
  "abrasive",
  "finish",
  "consumable",
]);
const stepPhaseSchema = z.enum(["prep", "cut", "join", "sand", "finish"]);
const partRoleSchema = z.enum(["panel", "frame", "leg", "shelf", "door", "drawer"]);

const nonEmptyString = z.string().trim().min(1, "must be a non-empty string");
const positiveNumber = z.number().finite().gt(0, "must be > 0");
const nonNegativeNumber = z.number().finite().gte(0, "must be >= 0");
const positiveInt = z.number().int().gt(0, "must be > 0");

export const dimensionsMmSchema = z.object({
  widthMm: positiveNumber,
  depthMm: positiveNumber,
  heightMm: positiveNumber,
});

export const sizeConstraintsSchema = z.object({
  minWidthMm: positiveInt.nullable().optional(),
  maxWidthMm: positiveInt.nullable().optional(),
  minDepthMm: positiveInt.nullable().optional(),
  maxDepthMm: positiveInt.nullable().optional(),
  minHeightMm: positiveInt.nullable().optional(),
  maxHeightMm: positiveInt.nullable().optional(),
});

export const svgColorPaletteSchema = z.object({
  top: hexColorSchema,
  front: hexColorSchema,
  side: hexColorSchema,
  accent: hexColorSchema,
  stroke: hexColorSchema,
});

export const cutListItemSchema = z.object({
  id: nonEmptyString,
  partName: nonEmptyString,
  material: nonEmptyString,
  widthMm: positiveNumber,
  lengthMm: positiveNumber,
  thicknessMm: positiveNumber,
  qty: z.number().int("must be an integer").gte(1, "must be >= 1"),
  role: partRoleSchema.optional(),
  edgeBanding: z.string().optional(),
  notes: z.string().optional(),
});

export const shoppingListItemSchema = z
  .object({
    id: nonEmptyString,
    name: nonEmptyString,
    category: shoppingCategorySchema,
    spec: nonEmptyString,
    qty: positiveNumber,
    unit: nonEmptyString,
    priceMinThb: nonNegativeNumber,
    priceMaxThb: nonNegativeNumber,
    whereToBuy: z.string().optional(),
  })
  .superRefine((item, ctx) => {
    if (item.priceMaxThb < item.priceMinThb) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["priceMaxThb"],
        message: "priceMaxThb must be >= priceMinThb",
      });
    }
  });

export const checklistStepSchema = z.object({
  id: nonEmptyString,
  phase: stepPhaseSchema,
  title: nonEmptyString,
  detail: nonEmptyString,
  tip: z.string().optional(),
  requiresCutTool: z.boolean().optional(),
  highlightPartIds: z.array(z.string()).optional(),
  assembly3d: assemblyStep3dSchema.optional(),
});

export const workshopAdaptationSchema = z.object({
  note: z.string(),
  alternative: z.string().optional(),
});

export const workshopAdaptationsSchema = z
  .record(z.string(), workshopAdaptationSchema.optional())
  .superRefine((record, ctx) => {
    const allowed = new Set<string>(workshopLevelSchema.options);
    for (const key of Object.keys(record)) {
      if (!allowed.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key],
          message: `invalid workshopAdaptation key "${key}"`,
        });
      }
    }
  });

export const tierPlanSchema = z
  .object({
    tier: skillTierSchema,
    label: nonEmptyString,
    joineryMethod: nonEmptyString,
    finishMethod: nonEmptyString,
    minRecommendedWorkshop: workshopLevelSchema,
    estimatedHours: positiveNumber,
    overview: nonEmptyString,
    cutList: z.array(cutListItemSchema).min(1, "cutList must be a non-empty array"),
    shoppingList: z
      .array(shoppingListItemSchema)
      .min(1, "shoppingList must be a non-empty array"),
    checklist: z.array(checklistStepSchema).min(1, "checklist must be a non-empty array"),
    workshopAdaptations: workshopAdaptationsSchema,
  })
  .superRefine((tier, ctx) => {
    const partIds = new Set<string>();
    tier.cutList.forEach((item, index) => {
      if (partIds.has(item.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["cutList", index, "id"],
          message: `duplicate cutList id "${item.id}"`,
        });
      } else {
        partIds.add(item.id);
      }
    });

    const shoppingIds = new Set<string>();
    tier.shoppingList.forEach((item, index) => {
      if (shoppingIds.has(item.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["shoppingList", index, "id"],
          message: `duplicate shoppingList id "${item.id}"`,
        });
      } else {
        shoppingIds.add(item.id);
      }
    });

    const stepIds = new Set<string>();
    tier.checklist.forEach((step, index) => {
      if (stepIds.has(step.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["checklist", index, "id"],
          message: `duplicate checklist id "${step.id}"`,
        });
      } else {
        stepIds.add(step.id);
      }

      if (step.highlightPartIds) {
        step.highlightPartIds.forEach((pid, pidIndex) => {
          if (!partIds.has(pid)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ["checklist", index, "highlightPartIds", pidIndex],
              message: `references unknown part "${pid}"`,
            });
          }
        });
      }
    });
  });

export const furnitureAssetSchema = z.object({
  id: nonEmptyString,
  furnitureId: nonEmptyString,
  finishId: z.string().nullable().optional(),
  kind: assetKindSchema,
  title: nonEmptyString,
  caption: z.string().nullable().optional(),
  sortOrder: z.number().int().gte(0),
  tierScope: skillTierSchema.nullable().optional(),
  url: nonEmptyString,
  mimeType: nonEmptyString,
  sizeBytes: z.number().int().gte(0),
  widthPx: z.number().int().gt(0).nullable().optional(),
  heightPx: z.number().int().gt(0).nullable().optional(),
  createdAt: nonEmptyString,
});

const sourceMetaSchema = z.object({
  kind: z.enum(["catalog", "sketchup_demo", "csv_import", "json_import"]),
  originalFileName: z.string().optional(),
});

const reviewMetaSchema = z.object({
  status: z.enum(["draft", "reviewed"]),
  priceDisclaimer: nonEmptyString,
  lastReviewedAt: z.string().optional(),
});

const tiersRecordSchema = z
  .object({
    beginner: tierPlanSchema,
    intermediate: tierPlanSchema,
    pro: tierPlanSchema,
  })
  .superRefine((tiers, ctx) => {
    for (const key of skillTierSchema.options) {
      if (tiers[key].tier !== key) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [key, "tier"],
          message: `tiers.${key}.tier must equal "${key}"`,
        });
      }
    }
  });

const furnitureBaseObject = z.object({
  id: nonEmptyString,
  slug: nonEmptyString,
  nameTh: nonEmptyString,
  nameEn: nonEmptyString,
  category: furnitureCategorySchema,
  complexity: complexityLevelSchema,
  defaultUnit: displayUnitSchema,
  overallSizeMm: dimensionsMmSchema,
  sizeConstraints: sizeConstraintsSchema.nullable().optional(),
  defaultMaterialId: z.string().nullable().optional(),
  defaultFinishId: z.string().nullable().optional(),
  summary: nonEmptyString,
  tags: z.array(z.string()),
  status: furnitureStatusSchema.optional(),
  source: sourceMetaSchema.optional(),
  reviewMeta: reviewMetaSchema,
  tiers: tiersRecordSchema,
  assets: z.array(furnitureAssetSchema).optional(),
});

export const furnitureItemSchema = furnitureBaseObject;

export const createFurnitureInputSchema = furnitureBaseObject.extend({
  id: nonEmptyString.optional(),
});

export const updateFurnitureInputSchema = createFurnitureInputSchema.partial();

export const updateAssetInputSchema = z
  .object({
    title: nonEmptyString,
    caption: z.string().nullable(),
    kind: assetKindSchema,
    sortOrder: z.number().int().gte(0),
    tierScope: skillTierSchema.nullable(),
    finishId: z.string().nullable(),
  })
  .partial();

const materialBaseObject = z.object({
  code: nonEmptyString,
  nameTh: nonEmptyString,
  nameEn: nonEmptyString,
  thicknessMm: positiveInt.default(18),
  sheetWidthMm: positiveInt.default(1220),
  sheetHeightMm: positiveInt.default(2440),
  priceMinThb: z.number().int().gte(0),
  priceMaxThb: z.number().int().gte(0),
  priceMultiplier: positiveNumber.default(1),
  supplierNote: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().gte(0).default(0),
});

export const createMaterialInputSchema = materialBaseObject.superRefine((m, ctx) => {
  if (m.priceMaxThb < m.priceMinThb) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["priceMaxThb"],
      message: "priceMaxThb must be >= priceMinThb",
    });
  }
});

export const updateMaterialInputSchema = materialBaseObject.partial();

const finishBaseObject = z.object({
  code: nonEmptyString,
  nameTh: nonEmptyString,
  nameEn: nonEmptyString,
  finishType: finishTypeSchema,
  swatchHex: hexColorSchema,
  svgPalette: svgColorPaletteSchema,
  extraCostMinThb: z.number().int().gte(0).default(0),
  extraCostMaxThb: z.number().int().gte(0).default(0),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().gte(0).default(0),
});

export const createFinishInputSchema = finishBaseObject.superRefine((f, ctx) => {
  if (f.extraCostMaxThb < f.extraCostMinThb) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["extraCostMaxThb"],
      message: "extraCostMaxThb must be >= extraCostMinThb",
    });
  }
});

export const updateFinishInputSchema = finishBaseObject.partial();

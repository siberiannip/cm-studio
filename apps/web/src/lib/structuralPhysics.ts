import type {
  CutListItem,
  DimensionsMm,
  FurnitureItem,
  LoadDuty,
  MaterialOption,
} from "@cm-studio/shared";
import { resolveModelKind } from "./joineryCraft";

export type LoadDistributionMode = "udl" | "point";
export type PhysicsStatus = "pass" | "caution" | "fail";

export interface WoodMechanics {
  code: string;
  labelTh: string;
  modulusElasticityMpa: number; // E (MPa = N/mm^2)
  morMpa: number; // Modulus of Rupture (MPa)
  densityKgM3: number; // kg/m^3
  screwShearAllowN: number; // Allowable shear per screw (N)
  creepFactor: number; // Long-term deflection multiplier
}

export interface BeamSectionSummary {
  descriptionTh: string;
  spanMm: number;
  widthMm: number;
  thicknessMm: number;
  ribWidthMm: number;
  ribHeightMm: number;
  supportCount: 2 | 3;
  neutralAxisFromBottomMm: number;
  momentInertiaMm4: number; // I (mm^4)
  sectionModulusMm3: number; // S (mm^3)
  isComposite: boolean;
}

export interface DeflectionAnalysis {
  deltaMm: number;
  longTermDeltaMm: number;
  limitL360Mm: number;
  limitL240Mm: number;
  spanOverDelta: number;
  utilizationPct: number;
  status: PhysicsStatus;
}

export interface BendingAnalysis {
  maxMomentNmm: number;
  maxStressMpa: number;
  morMpa: number;
  safetyFactor: number;
  status: PhysicsStatus;
}

export interface FastenerAndSupportAnalysis {
  isWallMounted: boolean;
  supportLabelTh: string;
  fastenerCount: number;
  shearPerFastenerN: number;
  shearAllowN: number;
  shearSF: number;
  pulloutPerTopAnchorN?: number;
  pulloutAllowN?: number;
  pulloutSF?: number;
  bucklingPcrN?: number;
  axialPerLegN?: number;
  bucklingSF?: number;
  legCount?: number;
  overallSF: number;
  status: PhysicsStatus;
}

export interface StabilityAnalysis {
  applicable: boolean;
  slendernessRatio: number;
  cgHeightMm: number;
  tipForceN: number;
  tipForceKgf: number;
  needsWallStrap: boolean;
  noteTh: string;
}

export interface DutyPhysicsSnapshot {
  duty: LoadDuty;
  section: BeamSectionSummary;
  deflection: DeflectionAnalysis;
  bending: BendingAnalysis;
  support: FastenerAndSupportAnalysis;
  stability: StabilityAnalysis;
  physicsSafeLoadKg: number;
  governingModeTh: string;
  overallStatus: PhysicsStatus;
}

export interface StructuralPhysicsReport {
  active: DutyPhysicsSnapshot;
  normal: DutyPhysicsSnapshot;
  heavy: DutyPhysicsSnapshot;
  activeDuty: LoadDuty;
  testLoadKg: number;
  loadMode: LoadDistributionMode;
  mechanics: WoodMechanics;
  selfWeightKg: number;
  deflectionReductionPct: number;
  sfGainPct: number;
}

export const WOOD_MECHANICS: Record<string, WoodMechanics> = {
  plywood_rubber_15: {
    code: "plywood_rubber_15",
    labelTh: "ไม้อัดยาง 15 mm",
    modulusElasticityMpa: 7000,
    morMpa: 42,
    densityKgM3: 580,
    screwShearAllowN: 280,
    creepFactor: 1.25,
  },
  rubberwood_18: {
    code: "rubberwood_18",
    labelTh: "ไม้ยางพาราประสาน 18 mm",
    modulusElasticityMpa: 9200,
    morMpa: 65,
    densityKgM3: 640,
    screwShearAllowN: 360,
    creepFactor: 1.25,
  },
  pine_18: {
    code: "pine_18",
    labelTh: "ไม้สนนอกประสาน 18 mm",
    modulusElasticityMpa: 8500,
    morMpa: 55,
    densityKgM3: 480,
    screwShearAllowN: 300,
    creepFactor: 1.25,
  },
  melamine_mdf_18: {
    code: "melamine_mdf_18",
    labelTh: "ไม้ MDF เคลือบเมลามีน 18 mm",
    modulusElasticityMpa: 3200,
    morMpa: 24,
    densityKgM3: 740,
    screwShearAllowN: 210,
    creepFactor: 1.5,
  },
  teak_20: {
    code: "teak_20",
    labelTh: "ไม้สักประสาน 20 mm",
    modulusElasticityMpa: 11500,
    morMpa: 88,
    densityKgM3: 660,
    screwShearAllowN: 420,
    creepFactor: 1.2,
  },
  laminate_board_18: {
    code: "laminate_board_18",
    labelTh: "ไม้ปิดผิวลามิเนต 18 mm",
    modulusElasticityMpa: 6500,
    morMpa: 40,
    densityKgM3: 680,
    screwShearAllowN: 260,
    creepFactor: 1.35,
  },
  hmr_green_18: {
    code: "hmr_green_18",
    labelTh: "ไม้ HMR ไส้เขียวกันชื้น 18 mm",
    modulusElasticityMpa: 3400,
    morMpa: 32,
    densityKgM3: 760,
    screwShearAllowN: 240,
    creepFactor: 1.55,
  },
  plaswood_18: {
    code: "plaswood_18",
    labelTh: "พลาสวูดเกรดเฟอร์นิเจอร์ 18 mm",
    modulusElasticityMpa: 1550,
    morMpa: 22,
    densityKgM3: 620,
    screwShearAllowN: 185,
    creepFactor: 1.85,
  },
};

const DEFAULT_MECHANICS: WoodMechanics = WOOD_MECHANICS.rubberwood_18;
const G = 9.81;

function isOpenCabinet(item: FurnitureItem, cutList: CutListItem[]): boolean {
  const ids = new Set(cutList.map((c) => c.id));
  return (
    resolveModelKind(item) === "open-cabinet" ||
    (ids.has("part_side") && ids.has("part_shelf"))
  );
}

export function getWoodMechanics(selectedMaterial: MaterialOption | null): WoodMechanics {
  if (!selectedMaterial) return DEFAULT_MECHANICS;
  const code = selectedMaterial.code.toLowerCase();
  if (WOOD_MECHANICS[code]) return WOOD_MECHANICS[code];
  if (code.includes("teak")) return WOOD_MECHANICS.teak_20;
  if (code.includes("hmr")) return WOOD_MECHANICS.hmr_green_18;
  if (code.includes("plaswood")) return WOOD_MECHANICS.plaswood_18;
  if (code.includes("mdf") || code.includes("melamine")) return WOOD_MECHANICS.melamine_mdf_18;
  if (code.includes("pine")) return WOOD_MECHANICS.pine_18;
  if (code.includes("plywood")) return WOOD_MECHANICS.plywood_rubber_15;
  if (code.includes("laminate")) return WOOD_MECHANICS.laminate_board_18;
  return DEFAULT_MECHANICS;
}

/**
 * Computes second moment of area I (mm^4) and section modulus S (mm^3)
 * for a rectangular board or a composite T-section (Parallel Axis Theorem).
 */
export function computeSectionProperties(
  widthMm: number,
  thicknessMm: number,
  ribWidthMm = 0,
  ribHeightMm = 0
): {
  neutralAxisFromBottomMm: number;
  momentInertiaMm4: number;
  sectionModulusMm3: number;
  isComposite: boolean;
} {
  const b = Math.max(10, widthMm);
  const t = Math.max(4, thicknessMm);
  const bRib = Math.max(0, ribWidthMm);
  const hRib = Math.max(0, ribHeightMm);

  if (bRib <= 0 || hRib <= 0) {
    const i = (b * Math.pow(t, 3)) / 12;
    const s = (b * Math.pow(t, 2)) / 6;
    return {
      neutralAxisFromBottomMm: t / 2,
      momentInertiaMm4: i,
      sectionModulusMm3: s,
      isComposite: false,
    };
  }

  // Board sits on top of the reinforcing rib (composite T-section via Parallel Axis Theorem)
  const sRect = (b * Math.pow(t, 2)) / 6;
  const a1 = b * t;
  const y1 = hRib + t / 2;
  const i1 = (b * Math.pow(t, 3)) / 12;

  const a2 = bRib * hRib;
  const y2 = hRib / 2;
  const i2 = (bRib * Math.pow(hRib, 3)) / 12;

  const yBar = (a1 * y1 + a2 * y2) / (a1 + a2);
  const iComp =
    i1 + a1 * Math.pow(y1 - yBar, 2) + (i2 + a2 * Math.pow(y2 - yBar, 2));
  const cMax = Math.max(yBar, hRib + t - yBar);
  // Adding a glued/screwed cleat stiffens the shelf in parallel; effective bending
  // capacity is at least the base board plus rib contribution (never weaker than flat board)
  const sComp = Math.max(sRect + (bRib * Math.pow(hRib, 2)) / 6, iComp / cMax);

  return {
    neutralAxisFromBottomMm: yBar,
    momentInertiaMm4: iComp,
    sectionModulusMm3: sComp,
    isComposite: true,
  };
}

interface ResolvedStructuralModel {
  section: BeamSectionSummary;
  isWallMounted: boolean;
  supportLabelTh: string;
  fastenerCount: number;
  topAnchorCount?: number;
  bracketArmMm?: number;
  anchorShearAllowN?: number;
  anchorPulloutAllowN?: number;
  legCount?: number;
  colWidthMm?: number;
  colThickMm?: number;
  colHeightMm?: number;
}

function estimateBaseThickness(cutList: CutListItem[], selectedMaterial: MaterialOption | null): number {
  if (selectedMaterial) return selectedMaterial.thicknessMm;
  const primary = cutList.find((p) => p.role === "panel");
  return primary?.thicknessMm ?? 18;
}

function resolveStructuralModel(
  item: FurnitureItem,
  cutList: CutListItem[],
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null,
  duty: LoadDuty
): ResolvedStructuralModel {
  const t = estimateBaseThickness(cutList, selectedMaterial);
  const isHeavy = duty === "heavy";
  const kind = resolveModelKind(item);

  // 1. Wall shelf (wall-mounted with L brackets & anchors)
  if (kind === "wall-shelf") {
    const baseSpan = Math.max(200, dims.widthMm - 160);
    const spanMm = isHeavy ? baseSpan / 2 : baseSpan;
    const widthMm = Math.max(100, dims.depthMm);
    const sec = computeSectionProperties(widthMm, t);
    return {
      section: {
        descriptionTh: isHeavy
          ? "แผ่นชั้นรับบนฉากเหล็ก L 3 ตัว (ช่วงพาดลดลงครึ่งหนึ่ง)"
          : "แผ่นชั้นรับบนฉากเหล็ก L 2 ตัว",
        spanMm,
        widthMm,
        thicknessMm: t,
        ribWidthMm: 0,
        ribHeightMm: 0,
        supportCount: isHeavy ? 3 : 2,
        ...sec,
      },
      isWallMounted: true,
      supportLabelTh: isHeavy
        ? "พุกเหล็กขยายตัว Ø8mm (6 ตัว) + ฉาก L 3 ตัว"
        : "พุกพลาสติก Ø6mm (4 ตัว) + ฉาก L 2 ตัว",
      fastenerCount: isHeavy ? 6 : 4,
      topAnchorCount: isHeavy ? 3 : 2,
      bracketArmMm: isHeavy ? 160 : 140,
      anchorShearAllowN: isHeavy ? 450 : 150,
      anchorPulloutAllowN: isHeavy ? 380 : 120,
    };
  }

  // 2. Open cabinet (40x30x54 style)
  if (isOpenCabinet(item, cutList)) {
    const spanMm = Math.max(150, dims.widthMm - 2 * t);
    const widthMm = Math.max(120, dims.depthMm - 19);
    const ribW = isHeavy ? 20 : 0;
    const ribH = isHeavy ? 40 : 0;
    const sec = computeSectionProperties(widthMm, t, ribW, ribH);
    return {
      section: {
        descriptionTh: isHeavy
          ? "หน้าตัดตัว T ร่วม (แผ่นชั้น + คานสัน 2×4 cm)"
          : "แผ่นชั้นตรงสี่เหลี่ยมมาตรฐาน",
        spanMm,
        widthMm,
        thicknessMm: t,
        ribWidthMm: ribW,
        ribHeightMm: ribH,
        supportCount: 2,
        ...sec,
      },
      isWallMounted: false,
      supportLabelTh: isHeavy
        ? "สกรูข้างตู้ + ฉากเหล็กมุม 4×4 cm (8 จุดยึด)"
        : "สกรูยึดขอบข้างตู้ (4 จุดยึด)",
      fastenerCount: isHeavy ? 8 : 4,
      legCount: 2,
      colWidthMm: Math.max(120, dims.depthMm),
      colThickMm: t,
      colHeightMm: Math.max(150, dims.heightMm),
    };
  }

  // 3a. Shoe storage bench (2-span seat supported by left, center divider, and right panels)
  if (kind === "shoe-storage-bench") {
    const spanMm = Math.max(200, (dims.widthMm - 3 * t) / 2);
    const widthMm = Math.max(200, dims.depthMm);
    const ribW = isHeavy ? 25 : 0;
    const ribH = isHeavy ? 40 : 0;
    const sec = computeSectionProperties(widthMm, Math.max(t, 25), ribW, ribH);
    return {
      section: {
        descriptionTh: isHeavy
          ? "แผ่นนั่ง 25 mm พาด 3 จุด (มีแผงกั้นกลาง + คานเสริม 2.5×4 cm)"
          : "แผ่นนั่ง 25 mm พาด 3 จุด (มีแผงกั้นกลางรับน้ำหนัก)",
        spanMm,
        widthMm,
        thicknessMm: Math.max(t, 25),
        ribWidthMm: ribW,
        ribHeightMm: ribH,
        supportCount: 3,
        ...sec,
      },
      isWallMounted: false,
      supportLabelTh: isHeavy
        ? "แผงข้าง + แผงกั้นกลาง + ฉากเหล็ก L 5×5 cm (10 จุดยึด)"
        : "แผงข้าง + แผงกั้นกลาง + ฉากเหล็กใต้ที่นั่ง (6 จุดยึด)",
      fastenerCount: isHeavy ? 10 : 6,
      legCount: 3,
      colWidthMm: Math.max(200, dims.depthMm - 20),
      colThickMm: t,
      colHeightMm: Math.max(200, dims.heightMm - 25),
    };
  }

  // 3b. Coffee table (4 solid legs + inset aprons + lower shelf)
  if (kind === "coffee-table") {
    const spanMm = Math.max(300, dims.widthMm - 150);
    const widthMm = Math.max(250, dims.depthMm);
    const ribW = isHeavy ? 30 : 20;
    const ribH = isHeavy ? 75 : 55;
    const sec = computeSectionProperties(widthMm, Math.max(t, 25), ribW, ribH);
    return {
      section: {
        descriptionTh: isHeavy
          ? "ท็อป 25 mm + คานข้าง + คานกลางเสริม 3×5 cm"
          : "ท็อป 25 mm + คานบนรอบตัวโต๊ะ",
        spanMm,
        widthMm,
        thicknessMm: Math.max(t, 25),
        ribWidthMm: ribW,
        ribHeightMm: ribH,
        supportCount: 2,
        ...sec,
      },
      isWallMounted: false,
      supportLabelTh: isHeavy
        ? "4 ขา 4.5×4.5 cm + ฉากเหล็กมุม 4 ตัว + Z-Clips 8 ตัว"
        : "4 ขา 4.5×4.5 cm + ตัวจับท็อป Z-Clips 6 ตัว",
      fastenerCount: isHeavy ? 12 : 6,
      legCount: 4,
      colWidthMm: 45,
      colThickMm: 45,
      colHeightMm: Math.max(250, dims.heightMm - 25),
    };
  }

  // 3c. Long bench (seating)
  if (kind === "wood-bench") {
    const baseSpan = Math.max(250, dims.widthMm - 2 * t - 60);
    const spanMm = isHeavy ? baseSpan / 2 : baseSpan;
    const widthMm = Math.max(200, dims.depthMm);
    const ribW = 40; // front + rear apron rails (~2×20mm)
    const ribH = 45;
    const sec = computeSectionProperties(widthMm, t, ribW, ribH);
    return {
      section: {
        descriptionTh: isHeavy
          ? "แผ่นนั่ง + โครงคานรอบ พร้อมแผงขาค้ำกลางหนา 25 mm"
          : "แผ่นนั่ง + โครงคานหน้า–หลัง",
        spanMm,
        widthMm,
        thicknessMm: t,
        ribWidthMm: ribW,
        ribHeightMm: ribH,
        supportCount: isHeavy ? 3 : 2,
        ...sec,
      },
      isWallMounted: false,
      supportLabelTh: isHeavy
        ? "สกรูโครง + ฉากเหล็ก L 5×5 cm (14 จุดยึด)"
        : "สกรูยึดโครงขา–คาน (8 จุดยึด)",
      fastenerCount: isHeavy ? 14 : 8,
      legCount: isHeavy ? 3 : 2,
      colWidthMm: Math.max(160, dims.depthMm * 0.85),
      colThickMm: t,
      colHeightMm: Math.max(150, dims.heightMm - t),
    };
  }

  // 4. Desk with 2 drawers
  if (kind === "desk-with-drawer") {
    const spanMm = Math.max(300, dims.widthMm - 120);
    const widthMm = Math.max(300, dims.depthMm);
    const ribW = isHeavy ? 30 : 20;
    const ribH = isHeavy ? 55 : 25;
    const sec = computeSectionProperties(widthMm, t, ribW, ribH);
    return {
      section: {
        descriptionTh: isHeavy
          ? "ท็อปโต๊ะ + โครงช่องลิ้นชัก + คานเสริม 3×3 cm"
          : "ท็อปโต๊ะ + ขอบโครงช่องลิ้นชัก",
        spanMm,
        widthMm,
        thicknessMm: t,
        ribWidthMm: ribW,
        ribHeightMm: ribH,
        supportCount: 2,
        ...sec,
      },
      isWallMounted: false,
      supportLabelTh: isHeavy
        ? "สกรูโครง + ฉากเหล็กมุมขา 4×4 cm (12 จุดยึด)"
        : "สกรูยึดโครงโต๊ะ–ขา U-Frame (8 จุดยึด)",
      fastenerCount: isHeavy ? 12 : 8,
      legCount: 4,
      colWidthMm: 60,
      colThickMm: 25,
      colHeightMm: Math.max(300, dims.heightMm - t),
    };
  }

  // 5. Double-door cabinet / generic cabinet
  const spanMm = Math.max(200, dims.widthMm - 2 * t);
  const widthMm = Math.max(150, dims.depthMm - 24);
  const ribW = isHeavy ? 20 : 0;
  const ribH = isHeavy ? 35 : 0;
  const sec = computeSectionProperties(widthMm, t, ribW, ribH);
  return {
    section: {
      descriptionTh: isHeavy
        ? "หน้าตัดตัว T ร่วม (แผ่นชั้น + คานสัน 2×3.5 cm)"
        : "แผ่นชั้นตรงสี่เหลี่ยมมาตรฐาน",
      spanMm,
      widthMm,
      thicknessMm: t,
      ribWidthMm: ribW,
      ribHeightMm: ribH,
      supportCount: 2,
      ...sec,
    },
    isWallMounted: false,
    supportLabelTh: isHeavy
      ? "สกรูข้างตู้ + ฉากเหล็กมุม 4×4 cm (10 จุดยึด)"
      : "สกรูยึดโครงตู้ (6 จุดยึด)",
    fastenerCount: isHeavy ? 10 : 6,
    legCount: 2,
    colWidthMm: Math.max(150, dims.depthMm),
    colThickMm: t,
    colHeightMm: Math.max(200, dims.heightMm),
  };
}

function estimateSelfWeightKg(cutList: CutListItem[], densityKgM3: number): number {
  const total = cutList.reduce((sum, p) => {
    const volM3 = p.widthMm * p.lengthMm * p.thicknessMm * p.qty * 1e-9;
    return sum + volM3 * densityKgM3;
  }, 0);
  return Math.max(2, Number(total.toFixed(1)));
}

function worstStatus(statuses: PhysicsStatus[]): PhysicsStatus {
  if (statuses.includes("fail")) return "fail";
  if (statuses.includes("caution")) return "caution";
  return "pass";
}

function evaluateDutySnapshot(
  item: FurnitureItem,
  cutList: CutListItem[],
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null,
  mechanics: WoodMechanics,
  selfWeightKg: number,
  duty: LoadDuty,
  testLoadKg: number,
  loadMode: LoadDistributionMode
): DutyPhysicsSnapshot {
  const model = resolveStructuralModel(item, cutList, dims, selectedMaterial, duty);
  const { section } = model;
  const L = section.spanMm;
  const E = mechanics.modulusElasticityMpa;
  const I = section.momentInertiaMm4;
  const S = section.sectionModulusMm3;

  const safeTestKg = Math.max(0.5, testLoadKg);
  const forceN = safeTestKg * G;

  // 1. Euler-Bernoulli Beam Deflection
  const deltaMm =
    loadMode === "udl"
      ? (5 * (forceN / L) * Math.pow(L, 4)) / (384 * E * I)
      : (forceN * Math.pow(L, 3)) / (48 * E * I);
  const longTermDeltaMm = deltaMm * mechanics.creepFactor;
  const limitL360Mm = L / 360;
  const limitL240Mm = L / 240;
  const spanOverDelta = deltaMm > 1e-6 ? L / deltaMm : 99999;
  const deflectionStatus: PhysicsStatus =
    deltaMm <= limitL360Mm ? "pass" : deltaMm <= limitL240Mm ? "caution" : "fail";

  // 2. Bending Stress & Safety Factor
  const maxMomentNmm = loadMode === "udl" ? (forceN * L) / 8 : (forceN * L) / 4;
  const maxStressMpa = maxMomentNmm / S;
  const bendingSF = maxStressMpa > 1e-6 ? mechanics.morMpa / maxStressMpa : 999;
  const bendingStatus: PhysicsStatus =
    bendingSF >= 3.0 ? "pass" : bendingSF >= 1.8 ? "caution" : "fail";

  // 3. Fastener / Anchor Shear, Pull-out & Euler Column Buckling
  const totalWithSelfN = (safeTestKg + selfWeightKg) * G;
  let support: FastenerAndSupportAnalysis;
  let supportMaxKgLimit: number;

  if (model.isWallMounted) {
    const shearAllowN = model.anchorShearAllowN ?? 150;
    const pulloutAllowN = model.anchorPulloutAllowN ?? 120;
    const topAnchors = model.topAnchorCount ?? 2;
    const armMm = model.bracketArmMm ?? 140;

    const shearPerFastenerN = totalWithSelfN / model.fastenerCount;
    const pulloutPerTopAnchorN =
      (totalWithSelfN * (dims.depthMm / 2)) / (armMm * topAnchors);

    const shearSF = shearAllowN / Math.max(0.01, shearPerFastenerN);
    const pulloutSF = pulloutAllowN / Math.max(0.01, pulloutPerTopAnchorN);
    const overallSF = Math.min(shearSF, pulloutSF);
    const status: PhysicsStatus =
      overallSF >= 2.5 ? "pass" : overallSF >= 1.5 ? "caution" : "fail";

    const maxTotalShearN = (shearAllowN / 2.5) * model.fastenerCount;
    const maxTotalPullN =
      (pulloutAllowN / 2.5) * armMm * topAnchors / Math.max(1, dims.depthMm / 2);
    supportMaxKgLimit = Math.max(
      1,
      (Math.min(maxTotalShearN, maxTotalPullN) / G) - selfWeightKg
    );

    support = {
      isWallMounted: true,
      supportLabelTh: model.supportLabelTh,
      fastenerCount: model.fastenerCount,
      shearPerFastenerN,
      shearAllowN,
      shearSF,
      pulloutPerTopAnchorN,
      pulloutAllowN,
      pulloutSF,
      overallSF,
      status,
    };
  } else {
    const legCount = model.legCount ?? 2;
    const bCol = model.colWidthMm ?? dims.depthMm;
    const tCol = model.colThickMm ?? section.thicknessMm;
    const hCol = model.colHeightMm ?? dims.heightMm;

    const shearPerFastenerN = forceN / model.fastenerCount;
    const shearSF = mechanics.screwShearAllowN / Math.max(0.01, shearPerFastenerN);

    const iCol = (bCol * Math.pow(tCol, 3)) / 12;
    const bucklingPcrN = (Math.PI * Math.PI * E * iCol) / Math.pow(Math.max(100, hCol), 2);
    const axialPerLegN = totalWithSelfN / legCount;
    const bucklingSF = bucklingPcrN / Math.max(0.01, axialPerLegN);

    const overallSF = Math.min(shearSF, bucklingSF);
    const status: PhysicsStatus =
      overallSF >= 2.5 ? "pass" : overallSF >= 1.5 ? "caution" : "fail";

    const screwMaxKg = (mechanics.screwShearAllowN / 2.5) * model.fastenerCount / G;
    const buckleMaxKg = Math.max(1, ((bucklingPcrN / 2.5) * legCount) / G - selfWeightKg);
    supportMaxKgLimit = Math.min(screwMaxKg, buckleMaxKg);

    support = {
      isWallMounted: false,
      supportLabelTh: model.supportLabelTh,
      fastenerCount: model.fastenerCount,
      shearPerFastenerN,
      shearAllowN: mechanics.screwShearAllowN,
      shearSF,
      bucklingPcrN,
      axialPerLegN,
      bucklingSF,
      legCount,
      overallSF,
      status,
    };
  }

  // 4. Tip-over Stability
  const slendernessRatio = dims.heightMm / Math.max(1, dims.depthMm);
  const cgHeightMm = dims.heightMm * 0.52;
  const tipForceN =
    (selfWeightKg * G * (dims.depthMm / 2)) / Math.max(1, dims.heightMm);
  const tipForceKgf = tipForceN / G;
  const needsWallStrap = !model.isWallMounted && slendernessRatio > 2.2;
  const stability: StabilityAnalysis = model.isWallMounted
    ? {
        applicable: false,
        slendernessRatio,
        cgHeightMm,
        tipForceN: 0,
        tipForceKgf: 0,
        needsWallStrap: false,
        noteTh: "ติดตั้งบนผนังโดยตรง — ความมั่นคงขึ้นอยู่กับแรงยึดถอนของพุกและสภาพผนัง",
      }
    : {
        applicable: true,
        slendernessRatio,
        cgHeightMm,
        tipForceN,
        tipForceKgf,
        needsWallStrap,
        noteTh: needsWallStrap
          ? "อัตราส่วนสูง/ลึก > 2.2 แนะนำยึดสายกันล้มเข้ากับผนังเพื่อความปลอดภัย"
          : "ฐานตั้งมีความมั่นคงดี ไม่พลิกคว่ำง่ายจากการชนเบาๆ",
      };

  // 5. Analytical Safe Load (meeting L/360, SF_bend >= 3.0, SF_support >= 2.5)
  const deflectCoef = loadMode === "udl" ? 5 / 384 : 1 / 48;
  const maxForceDeflectN = (limitL360Mm * E * I) / (deflectCoef * Math.pow(L, 3));
  const deflectMaxKg = maxForceDeflectN / G;

  const momentCoef = loadMode === "udl" ? 1 / 8 : 1 / 4;
  const maxForceBendN = ((mechanics.morMpa / 3.0) * S) / (momentCoef * L);
  const bendMaxKg = maxForceBendN / G;

  const candidates = [
    { kg: deflectMaxKg, label: "การแอ่นตัว (L/360)" },
    { kg: bendMaxKg, label: "แรงดัดเนื้อไม้ (SF ≥ 3)" },
    {
      kg: supportMaxKgLimit,
      label: model.isWallMounted ? "พุกยึดผนัง (SF ≥ 2.5)" : "สกรู/ขาโครง (SF ≥ 2.5)",
    },
  ].sort((a, b) => a.kg - b.kg);

  const physicsSafeLoadKg = Math.max(1, Math.floor(candidates[0].kg));

  return {
    duty,
    section,
    deflection: {
      deltaMm,
      longTermDeltaMm,
      limitL360Mm,
      limitL240Mm,
      spanOverDelta,
      utilizationPct: Math.min(999, (deltaMm / Math.max(0.001, limitL360Mm)) * 100),
      status: deflectionStatus,
    },
    bending: {
      maxMomentNmm,
      maxStressMpa,
      morMpa: mechanics.morMpa,
      safetyFactor: bendingSF,
      status: bendingStatus,
    },
    support,
    stability,
    physicsSafeLoadKg,
    governingModeTh: candidates[0].label,
    overallStatus: worstStatus([deflectionStatus, bendingStatus, support.status]),
  };
}

export function computeStructuralPhysics(params: {
  item: FurnitureItem;
  cutList: CutListItem[];
  dims: DimensionsMm;
  selectedMaterial: MaterialOption | null;
  duty: LoadDuty;
  testLoadKg: number;
  loadMode: LoadDistributionMode;
}): StructuralPhysicsReport {
  const { item, cutList, dims, selectedMaterial, duty, testLoadKg, loadMode } = params;
  const mechanics = getWoodMechanics(selectedMaterial);
  const selfWeightKg = estimateSelfWeightKg(cutList, mechanics.densityKgM3);

  const normal = evaluateDutySnapshot(
    item,
    cutList,
    dims,
    selectedMaterial,
    mechanics,
    selfWeightKg,
    "normal",
    testLoadKg,
    loadMode
  );
  const heavy = evaluateDutySnapshot(
    item,
    cutList,
    dims,
    selectedMaterial,
    mechanics,
    selfWeightKg,
    "heavy",
    testLoadKg,
    loadMode
  );

  const deflectionReductionPct =
    normal.deflection.deltaMm > 1e-6
      ? Math.max(
          0,
          Math.round(
            ((normal.deflection.deltaMm - heavy.deflection.deltaMm) /
              normal.deflection.deltaMm) *
              100
          )
        )
      : 0;
  const sfGainPct =
    normal.bending.safetyFactor > 1e-6
      ? Math.max(
          0,
          Math.round(
            ((heavy.bending.safetyFactor - normal.bending.safetyFactor) /
              normal.bending.safetyFactor) *
              100
          )
        )
      : 0;

  return {
    active: duty === "heavy" ? heavy : normal,
    normal,
    heavy,
    activeDuty: duty,
    testLoadKg,
    loadMode,
    mechanics,
    selfWeightKg,
    deflectionReductionPct,
    sfGainPct,
  };
}

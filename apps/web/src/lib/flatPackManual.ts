import type {
  CutListItem,
  FurnitureItem,
  LoadDuty,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import { getPartCode } from "./customizer";
import { resolveModelKind } from "./joineryCraft";

export type ManualCameraPreset =
  | "overview_exploded"
  | "front_left"
  | "front_right"
  | "rear_3q"
  | "underside_front"
  | "hero_complete";

export type ManualHardwareKind =
  | "confirmat_screw"
  | "back_screw"
  | "short_screw"
  | "l_bracket"
  | "screw_cap"
  | "hex_key"
  | "screwdriver"
  | "floor_mat"
  | "wood_dowel"
  | "drawer_slide"
  | "wood_glue"
  | "felt_pad";

export interface ManualPartItem {
  code: string;
  partId: string;
  labelTh: string;
  qty: number;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  widthCm: string;
  lengthCm: string;
  visualHintTh: string;
}

export interface ManualHardwareItem {
  kind: ManualHardwareKind;
  labelTh: string;
  qty: number;
  unitTh: string;
  specShort?: string;
  includedInBox: boolean;
}

export interface ManualStepPartRef {
  code: string;
  qty: number;
}

export interface ManualStepHardwareRef {
  kind: ManualHardwareKind;
  labelTh: string;
  qty: number;
  specShort?: string;
}

export interface ManualStep {
  id: string;
  kind: "overview" | "assembly" | "complete";
  /** 1-based step number for assembly steps; 0 for overview; null for complete. */
  stepNumber: number | null;
  visualStage: number;
  cameraPreset: ManualCameraPreset;
  /** Short badge label shown in 3D HUD & 2D cards (e.g. "กล่องลิ้นชัก", "โครงตู้"). */
  scopeShortTh?: string;
  titleTh: string;
  subtitleTh: string;
  activePartCodes: string[];
  partRefs: ManualStepPartRef[];
  hardwareRefs: ManualStepHardwareRef[];
  actionsTh: string[];
  tipTh?: string;
  cautionTh?: string;
}

export interface FlatPackManualDeck {
  slug: string;
  isHeroOptimized: boolean;
  /** True when this model uses a rich sub-assembly 2D/3D craft manual (dowels/grooves/rails). */
  hasSubAssemblyDeck?: boolean;
  estimatedMinutesTh: string;
  recommendedPeople: 1 | 2;
  materialSummaryTh: string;
  parts: ManualPartItem[];
  hardware: ManualHardwareItem[];
  tools: ManualHardwareItem[];
  steps: ManualStep[];
  careTipsTh: string[];
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function getPartById(
  parts: ManualPartItem[],
  id: string
): ManualPartItem | undefined {
  return parts.find((p) => p.partId === id);
}

function mapPartsWithHints(
  cutList: CutListItem[],
  metaMap: Record<string, { labelTh: string; visualHintTh: string }>
): ManualPartItem[] {
  return cutList.map((part, idx) => {
    const meta = metaMap[part.id];
    return {
      code: getPartCode(idx),
      partId: part.id,
      labelTh: meta?.labelTh ?? part.partName,
      qty: part.qty,
      widthMm: part.widthMm,
      lengthMm: part.lengthMm,
      thicknessMm: part.thicknessMm,
      widthCm: fmtCm(part.widthMm),
      lengthCm: fmtCm(part.lengthMm),
      visualHintTh:
        meta?.visualHintTh ??
        `แผ่นหนา ${part.thicknessMm} mm (${fmtCm(part.widthMm)} × ${fmtCm(part.lengthMm)} cm)`,
    };
  });
}

function buildOpenCabinetHeroDeck(
  item: FurnitureItem,
  tierPlan: TierPlan,
  selectedMaterial: MaterialOption | null,
  screwsPerEdge: number,
  loadDuty: LoadDuty
): FlatPackManualDeck {
  const halfHeightCm = fmtCm(item.overallSizeMm.heightMm / 2);
  const frameScrews = screwsPerEdge * 4;
  const shelfSideScrews = screwsPerEdge * 2;
  const backScrews = 4;
  const shelfRearScrews = 2;
  const totalConfirmat = frameScrews + shelfSideScrews;
  const totalBackScrews = backScrews + shelfRearScrews;
  const totalCaps = totalConfirmat + backScrews;
  const isHeavy = loadDuty === "heavy";

  const parts = mapPartsWithHints(tierPlan.cutList, {
    part_side: {
      labelTh: "แผ่นข้างซ้าย–ขวา",
      visualHintTh: "แผ่นสูงที่สุด มีรูเจาะเตรียมไว้ด้านข้างครบทุกจุด",
    },
    part_top_bottom: {
      labelTh: "แผ่นบน–แผ่นล่าง",
      visualHintTh: "สั้นกว่าแผ่นข้าง มีรูนำที่สันขอบซ้าย–ขวา",
    },
    part_shelf: {
      labelTh: "ชั้นวางตรงกลาง",
      visualHintTh: "ลึกน้อยกว่าแผ่นบน–ล่างประมาณ 2 cm (เว้นที่ให้แผ่นหลัง)",
    },
    part_back: {
      labelTh: "แผ่นหลังตู้ (แผ่นบาง)",
      visualHintTh: "แผ่นบางที่สุดในกล่อง (หนา 9 mm)",
    },
    "hv-oc-cleat": {
      labelTh: "คานไม้เสริมรับน้ำหนัก",
      visualHintTh: "แท่งไม้แคบยาว 2 เส้น สำหรับติดใต้แผ่นบนและชั้นกลาง",
    },
  });

  const codeSide = getPartById(parts, "part_side")?.code ?? "A";
  const codeTopBot = getPartById(parts, "part_top_bottom")?.code ?? "B";
  const codeShelf = getPartById(parts, "part_shelf")?.code ?? "C";
  const codeBack = getPartById(parts, "part_back")?.code ?? "D";
  const codeCleat = getPartById(parts, "hv-oc-cleat")?.code ?? "E";

  const hardware: ManualHardwareItem[] = [
    {
      kind: "confirmat_screw",
      labelTh: "สกรูหัวหกเหลี่ยม (ตัวยาว)",
      qty: totalConfirmat,
      unitTh: "ตัว",
      specShort: "ยึดโครงข้างและชั้นกลาง",
      includedInBox: true,
    },
    {
      kind: "back_screw",
      labelTh: "สกรูยึดแผ่นหลัง (ตัวกลาง)",
      qty: totalBackScrews,
      unitTh: "ตัว",
      specShort: "ยึดขอบแผ่นหลังและสันชั้น",
      includedInBox: true,
    },
    ...(isHeavy
      ? [
          {
            kind: "l_bracket" as const,
            labelTh: "ฉากเหล็กตัว L 4×4 cm",
            qty: 4,
            unitTh: "ตัว",
            specShort: "เสริมมุมรับน้ำหนักสูง",
            includedInBox: true,
          },
          {
            kind: "short_screw" as const,
            labelTh: "สกรูตัวสั้นสำหรับฉากเหล็ก",
            qty: 8,
            unitTh: "ตัว",
            specShort: "ยาว 16 mm ไม่ทะลุผิวไม้",
            includedInBox: true,
          },
        ]
      : []),
    {
      kind: "screw_cap",
      labelTh: "สติ๊กเกอร์ปิดหัวสกรู",
      qty: totalCaps,
      unitTh: "ชิ้น",
      specShort: "ปิดเรียบเนียนสีกลมกลืน",
      includedInBox: true,
    },
  ];

  const tools: ManualHardwareItem[] = [
    {
      kind: "hex_key",
      labelTh: "ประแจหกเหลี่ยม",
      qty: 1,
      unitTh: "อัน",
      specShort: "แถมในกล่อง",
      includedInBox: true,
    },
    {
      kind: "screwdriver",
      labelTh: "ไขควงแฉก",
      qty: 1,
      unitTh: "อัน",
      specShort: isHeavy ? "สำหรับสกรูแผ่นหลังและฉาก L" : "สำหรับสกรูแผ่นหลัง",
      includedInBox: false,
    },
    {
      kind: "floor_mat",
      labelTh: "กล่องกระดาษรองพื้น",
      qty: 1,
      unitTh: "แผ่น",
      specShort: "ปูรองชิ้นไม้กันรอยขีดข่วน",
      includedInBox: true,
    },
  ];

  const steps: ManualStep[] = [
    {
      id: "oc-overview",
      kind: "overview",
      stepNumber: 0,
      visualStage: 0,
      cameraPreset: "overview_exploded",
      titleTh: "เปิดกล่องและเช็กชิ้นส่วนให้ครบก่อนเริ่ม",
      subtitleTh: "เทียบตัวอักษร A–D บนสติ๊กเกอร์ชิ้นไม้กับภาพ 3D ด้านบน",
      activePartCodes: parts.map((p) => p.code),
      partRefs: parts.map((p) => ({ code: p.code, qty: p.qty })),
      hardwareRefs: hardware.map((h) => ({
        kind: h.kind,
        labelTh: h.labelTh,
        qty: h.qty,
        specShort: h.specShort,
      })),
      actionsTh: [
        "กางกล่องกระดาษปูรองพื้นก่อนวางชิ้นไม้ เพื่อกันผิวไม้และพื้นบ้านเป็นรอย",
        "วางชิ้นไม้เรียงตามสติ๊กเกอร์ A, B, C, D และแยกถุงสกรูตามความยาว",
      ],
      tipTh: "ทุกแผ่นเจาะรูนำเตรียมไว้ให้เรียบร้อยแล้ว ไม่ต้องใช้สว่านหรือกาวเพิ่มเติม",
    },
    {
      id: "oc-step-1-frame",
      kind: "assembly",
      stepNumber: 1,
      visualStage: 2,
      cameraPreset: "front_left",
      titleTh: "ประกอบกรอบตู้ 4 ด้าน",
      subtitleTh: `ประกบแผ่นข้าง [${codeSide}] ครอบแผ่นบน–ล่าง [${codeTopBot}]`,
      activePartCodes: [codeSide, codeTopBot],
      partRefs: [
        { code: codeSide, qty: 2 },
        { code: codeTopBot, qty: 2 },
      ],
      hardwareRefs: [
        {
          kind: "confirmat_screw",
          labelTh: "สกรูหัวหกเหลี่ยม (ตัวยาว)",
          qty: frameScrews,
          specShort: `มุมละ ${screwsPerEdge} ตัว`,
        },
        {
          kind: "hex_key",
          labelTh: "ประแจหกเหลี่ยม",
          qty: 1,
        },
      ],
      actionsTh: [
        `วางแผ่นบน–ล่าง [${codeTopBot}] ให้อยู่ระหว่างแผ่นข้าง [${codeSide}] โดยหันด้านขอบปิดเรียบออกด้านหน้า`,
        `สอดสกรูตัวยาวเข้าทางรูด้านนอกของแผ่น [${codeSide}] แล้วใช้ประแจหกเหลี่ยมขันพอตึงมือครบทั้ง 4 มุม (${frameScrews} ตัว)`,
      ],
      tipTh: "ขันสกรูให้ตึงมือพอดีแล้วหยุด ไม่ต้องฝืนแรงจนเกลียวหวาน",
    },
    {
      id: "oc-step-2-back",
      kind: "assembly",
      stepNumber: 2,
      visualStage: 3,
      cameraPreset: "rear_3q",
      titleTh: "สวมแผ่นหลังล็อกโครงตู้ให้ตรงฉาก",
      subtitleTh: `หมุนดูด้านหลังตู้ แล้วสวมแผ่นบาง [${codeBack}] ก่อนใส่ชั้นกลาง`,
      activePartCodes: [codeBack],
      partRefs: [{ code: codeBack, qty: 1 }],
      hardwareRefs: [
        {
          kind: "back_screw",
          labelTh: "สกรูตัวกลาง",
          qty: backScrews,
          specShort: "ข้างละ 2 ตัว",
        },
        {
          kind: "screwdriver",
          labelTh: "ไขควงแฉก",
          qty: 1,
        },
      ],
      actionsTh: [
        `วางแผ่นหลัง [${codeBack}] เข้าช่องด้านหลังตู้ โดยร่นลึกเข้ามาจากขอบหลัง 1 cm ให้ตรงแนวรูเจาะด้านข้าง`,
        `ขยับโครงตู้ให้ตั้งฉากแนบสนิทกับแผ่นหลัง แล้วขันสกรูตัวกลางจากด้านข้างซ้าย–ขวาฝั่งละ 2 ตัว (รวม ${backScrews} ตัว)`,
      ],
      tipTh: "การติดแผ่นหลังก่อนใส่ชั้นกลางจะช่วยล็อกตู้ให้ตั้งตรงไม่โยกเยก",
    },
    {
      id: "oc-step-3-shelf",
      kind: "assembly",
      stepNumber: 3,
      visualStage: 4,
      cameraPreset: "front_right",
      titleTh: "สอดชั้นวางกลางและขันยึด",
      subtitleTh: `เลื่อนแผ่น [${codeShelf}] เข้าตรงกึ่งกลางตู้ (สูง ${halfHeightCm} cm)`,
      activePartCodes: [codeShelf],
      partRefs: [{ code: codeShelf, qty: 1 }],
      hardwareRefs: [
        {
          kind: "confirmat_screw",
          labelTh: "สกรูหัวหกเหลี่ยม (ตัวยาว)",
          qty: shelfSideScrews,
          specShort: `ด้านข้างฝั่งละ ${screwsPerEdge} ตัว`,
        },
        {
          kind: "back_screw",
          labelTh: "สกรูตัวกลาง",
          qty: shelfRearScrews,
          specShort: "ยึดจากด้านหลัง 2 ตัว",
        },
      ],
      actionsTh: [
        `เลื่อนชั้นกลาง [${codeShelf}] เข้าจากด้านหน้าตู้ให้ขอบหลังชนชิดแผ่นหลัง [${codeBack}] และตรงกับรูเจาะด้านข้าง`,
        `ขันสกรูตัวยาวจากด้านข้างซ้าย–ขวาด้วยประแจหกเหลี่ยม (${shelfSideScrews} ตัว) แล้วขันสกรูตัวกลางจากด้านหลังอีก ${shelfRearScrews} ตัว`,
      ],
    },
  ];

  if (isHeavy) {
    steps.push({
      id: "oc-step-4-heavy",
      kind: "assembly",
      stepNumber: 4,
      visualStage: 5,
      cameraPreset: "underside_front",
      titleTh: "ติดคานเสริมและฉากเหล็ก 4 มุม (โหมดรับน้ำหนักสูง)",
      subtitleTh: `เสริมคาน [${codeCleat}] ใต้แผ่นบนและชั้นกลางเพื่อลดการแอ่นตัว`,
      activePartCodes: [codeCleat],
      partRefs: [{ code: codeCleat, qty: 2 }],
      hardwareRefs: [
        {
          kind: "l_bracket",
          labelTh: "ฉากเหล็กตัว L",
          qty: 4,
        },
        {
          kind: "short_screw",
          labelTh: "สกรูตัวสั้น",
          qty: 8,
          specShort: "จุดละ 2 ตัว",
        },
      ],
      actionsTh: [
        `แนบคานเสริม [${codeCleat}] ชิดด้านใต้ของแผ่นบนและชั้นกลาง (ห่างขอบหน้าประมาณ 4 cm)`,
        "ติดฉากเหล็กตัว L ทั้ง 4 มุมด้านใน แล้วขันด้วยสกรูตัวสั้นให้แน่นครบทุกจุด",
      ],
      cautionTh: "ใช้สกรูตัวสั้นเท่านั้น ป้องกันปลายสกรูทะลุผิวด้านบนของชั้นวาง",
    });
  }

  steps.push({
    id: "oc-complete",
    kind: "complete",
    stepNumber: null,
    visualStage: 6,
    cameraPreset: "hero_complete",
    titleTh: "แปะสติ๊กเกอร์ปิดหัวสกรู พร้อมใช้งาน!",
    subtitleTh: "เช็กความแน่นอีกรอบแล้วปิดหัวสกรูด้านข้างให้เรียบเนียน",
    activePartCodes: [],
    partRefs: [],
    hardwareRefs: [
      {
        kind: "screw_cap",
        labelTh: "สติ๊กเกอร์ปิดหัวสกรู",
        qty: totalCaps,
      },
    ],
    actionsTh: [
      "ลองขยับโครงตู้เบาๆ ตรวจว่าสกรูทุกตัวขันแน่นสนิทและตู้ตั้งตรงไม่โยก",
      `ลอกสติ๊กเกอร์ปิดหัวสกรู (${totalCaps} ชิ้น) แปะทับหัวสกรูด้านข้างทั้งซ้าย–ขวา`,
      "ยกจัดวางเข้ามุมที่ต้องการ — พร้อมจัดเก็บของได้ทันที",
    ],
  });

  return {
    slug: item.slug,
    isHeroOptimized: true,
    estimatedMinutesTh: isHeavy ? "25–35 นาที" : "15–25 นาที",
    recommendedPeople: 1,
    materialSummaryTh: selectedMaterial
      ? `${selectedMaterial.nameTh} (หนา ${selectedMaterial.thicknessMm} mm)`
      : "แผ่นไม้โครง 18 mm",
    parts,
    hardware,
    tools,
    steps,
    careTipsTh: [
      "เช็ดทำความสะอาดด้วยผ้าแห้งหรือผ้าชุบน้ำหมาดๆ แล้วเช็ดให้แห้งทันที",
      "หลีกเลี่ยงการวางในจุดที่มีน้ำขังหรือโดนแดดจัดโดยตรงเป็นเวลานาน",
    ],
  };
}

function buildShoeBenchHeroDeck(
  item: FurnitureItem,
  tierPlan: TierPlan,
  selectedMaterial: MaterialOption | null,
  screwsPerEdge: number,
  loadDuty: LoadDuty
): FlatPackManualDeck {
  const bottomScrews = screwsPerEdge * 2;
  const toeKickScrews = 2;
  const frameScrews = bottomScrews + toeKickScrews;
  const backScrews = 4;
  const shelfSideScrews = screwsPerEdge * 2;
  const dividerRearScrews = 2;
  const totalConfirmat = frameScrews + shelfSideScrews;
  const totalBackScrews = backScrews + dividerRearScrews;
  const isHeavy = loadDuty === "heavy";
  const totalBrackets = isHeavy ? 10 : 6;
  const totalShortScrews = isHeavy ? 20 : 12;
  const totalCaps = totalConfirmat + backScrews;

  const parts = mapPartsWithHints(tierPlan.cutList, {
    "sb-seat": {
      labelTh: "แผ่นที่นั่ง (แผ่นหนาสุด)",
      visualHintTh: "แผ่นหนาที่สุด (25 mm) ยาวเต็มตัวม้านั่ง",
    },
    "sb-side": {
      labelTh: "แผงข้างซ้าย–ขวา",
      visualHintTh: "แผ่นแนวตั้ง 2 ชิ้น มีรูเจาะเตรียมไว้ด้านข้าง",
    },
    "sb-bottom": {
      labelTh: "แผ่นพื้นล่างโครงตู้",
      visualHintTh: "แผ่นแนวนอนยาวเท่าช่องในตู้ กว้างเท่าแผงข้าง",
    },
    "sb-toekick": {
      labelTh: "ไม้ปิดตีนตู้ด้านหน้า",
      visualHintTh: "แผ่นเรียวยาวสูงเพียง 6 cm สำหรับปิดช่องใต้พื้นล่าง",
    },
    "sb-divider": {
      labelTh: "แผงกั้นกลางรับแรงกด",
      visualHintTh: "แผ่นตั้งตรงกลาง (สั้นกว่าแผงข้างเล็กน้อย)",
    },
    "sb-shelf": {
      labelTh: "ชั้นวางรองเท้าซ้าย–ขวา",
      visualHintTh: "แผ่นสั้นเท่ากัน 2 แผ่น แบ่งชั้นซ้าย–ขวา",
    },
    "sb-back": {
      labelTh: "แผ่นหลังตู้ (แผ่นบาง)",
      visualHintTh: "แผ่นบางที่สุดในกล่อง (หนา 9 mm)",
    },
    "hv-shoe-storage-bench-cleat": {
      labelTh: "คานไม้เสริมใต้ที่นั่ง",
      visualHintTh: "แท่งไม้เสริมแรง 1 เส้น สำหรับติดใต้แผ่นที่นั่ง",
    },
  });

  const codeSeat = getPartById(parts, "sb-seat")?.code ?? "A";
  const codeSide = getPartById(parts, "sb-side")?.code ?? "B";
  const codeBottom = getPartById(parts, "sb-bottom")?.code ?? "C";
  const codeToeKick = getPartById(parts, "sb-toekick")?.code ?? "D";
  const codeDivider = getPartById(parts, "sb-divider")?.code ?? "E";
  const codeShelf = getPartById(parts, "sb-shelf")?.code ?? "F";
  const codeBack = getPartById(parts, "sb-back")?.code ?? "G";
  const codeCleat = getPartById(parts, "hv-shoe-storage-bench-cleat")?.code ?? "H";

  const hardware: ManualHardwareItem[] = [
    {
      kind: "confirmat_screw",
      labelTh: "สกรูหัวหกเหลี่ยม (ตัวยาว)",
      qty: totalConfirmat,
      unitTh: "ตัว",
      specShort: "ยึดแผงข้าง พื้นล่าง ตีนตู้ และชั้นรองเท้า",
      includedInBox: true,
    },
    {
      kind: "back_screw",
      labelTh: "สกรูยึดแผ่นหลัง (ตัวกลาง)",
      qty: totalBackScrews,
      unitTh: "ตัว",
      specShort: "ยึดแผ่นหลังและแผงกั้นกลาง",
      includedInBox: true,
    },
    {
      kind: "l_bracket",
      labelTh: "ฉากเหล็กตัว L 4×4 cm",
      qty: totalBrackets,
      unitTh: "ตัว",
      specShort: isHeavy ? "ยึดใต้ที่นั่ง 6 ตัว + เสริมมุม 4 ตัว" : "ยึดแผ่นที่นั่งจากด้านใต้",
      includedInBox: true,
    },
    {
      kind: "short_screw",
      labelTh: "สกรูตัวสั้นยึดฉาก L (16–20 mm)",
      qty: totalShortScrews,
      unitTh: "ตัว",
      specShort: "ห้ามสลับกับสกรูตัวยาวเด็ดขาด",
      includedInBox: true,
    },
    {
      kind: "screw_cap",
      labelTh: "สติ๊กเกอร์ปิดหัวสกรู",
      qty: totalCaps,
      unitTh: "ชิ้น",
      specShort: "ปิดเรียบเนียนด้านข้างตู้",
      includedInBox: true,
    },
  ];

  const tools: ManualHardwareItem[] = [
    {
      kind: "hex_key",
      labelTh: "ประแจหกเหลี่ยม",
      qty: 1,
      unitTh: "อัน",
      specShort: "แถมในกล่อง",
      includedInBox: true,
    },
    {
      kind: "screwdriver",
      labelTh: "ไขควงแฉก",
      qty: 1,
      unitTh: "อัน",
      specShort: "สำหรับสกรูแผ่นหลังและฉาก L",
      includedInBox: false,
    },
    {
      kind: "floor_mat",
      labelTh: "กล่องกระดาษรองพื้น",
      qty: 1,
      unitTh: "แผ่น",
      specShort: "ปูรองชิ้นไม้กันรอยขีดข่วน",
      includedInBox: true,
    },
  ];

  const steps: ManualStep[] = [
    {
      id: "sb-overview",
      kind: "overview",
      stepNumber: 0,
      visualStage: 0,
      cameraPreset: "overview_exploded",
      titleTh: "เปิดกล่องและเช็กชิ้นส่วนให้ครบก่อนเริ่ม",
      subtitleTh: `เทียบสติ๊กเกอร์ A–${isHeavy ? codeCleat : codeBack} บนชิ้นไม้จริงกับภาพ 3D ด้านบน`,
      activePartCodes: parts.map((p) => p.code),
      partRefs: parts.map((p) => ({ code: p.code, qty: p.qty })),
      hardwareRefs: hardware.map((h) => ({
        kind: h.kind,
        labelTh: h.labelTh,
        qty: h.qty,
        specShort: h.specShort,
      })),
      actionsTh: [
        "กางกล่องกระดาษปูรองพื้นก่อนวางชิ้นไม้ เพื่อกันผิวไม้และพื้นบ้านเป็นรอย",
        "แยกถุงสกรูออกเป็น 3 กองให้ชัดเจน: สกรูตัวยาว (หัวหกเหลี่ยม), สกรูตัวกลาง, และสกรูตัวสั้น (สำหรับฉากเหล็ก)",
      ],
      tipTh: "ทุกจุดเจาะรูนำเตรียมไว้ให้แล้ว ใช้แค่ประแจหกเหลี่ยม (ในกล่อง) กับไขควงแฉก 1 อัน",
    },
    {
      id: "sb-step-1-frame",
      kind: "assembly",
      stepNumber: 1,
      visualStage: 2,
      cameraPreset: "front_left",
      titleTh: "ประกอบฐานล่างและไม้ปิดตีนตู้",
      subtitleTh: `ยึดพื้นล่าง [${codeBottom}] และคิ้วตีนตู้ [${codeToeKick}] เข้ากับแผงข้าง [${codeSide}]`,
      activePartCodes: [codeSide, codeBottom, codeToeKick],
      partRefs: [
        { code: codeSide, qty: 2 },
        { code: codeBottom, qty: 1 },
        { code: codeToeKick, qty: 1 },
      ],
      hardwareRefs: [
        {
          kind: "confirmat_screw",
          labelTh: "สกรูหัวหกเหลี่ยม (ตัวยาว)",
          qty: frameScrews,
          specShort: `พื้นล่าง ${bottomScrews} + ตีนตู้ ${toeKickScrews}`,
        },
        {
          kind: "hex_key",
          labelTh: "ประแจหกเหลี่ยม",
          qty: 1,
        },
      ],
      actionsTh: [
        `วางแผงข้าง [${codeSide}] ซ้าย–ขวา หันด้านที่มีขอบปิดเรียบออกด้านหน้า`,
        `สวมแผ่นพื้นล่าง [${codeBottom}] ให้ตรงรูสูงจากพื้น 6 cm และวางคิ้วตีนตู้ [${codeToeKick}] ด้านใต้ (ร่นเข้าจากขอบหน้า 2 cm)`,
        `ใช้ประแจหกเหลี่ยมขันสกรูตัวยาวจากด้านนอกแผงข้างให้ครบ ${frameScrews} ตัว`,
      ],
      tipTh: "จับแผงข้างให้วางราบบนพื้นเสมอกันก่อนขันแน่น โครงจะตั้งฉากง่ายขึ้นมาก",
    },
    {
      id: "sb-step-2-back",
      kind: "assembly",
      stepNumber: 2,
      visualStage: 3,
      cameraPreset: "rear_3q",
      titleTh: "สวมแผ่นหลังล็อกโครงกันโยก",
      subtitleTh: `หมุนดูด้านหลัง แล้วใส่แผ่นบาง [${codeBack}] ก่อนใส่แผงกั้นกลาง`,
      activePartCodes: [codeBack],
      partRefs: [{ code: codeBack, qty: 1 }],
      hardwareRefs: [
        {
          kind: "back_screw",
          labelTh: "สกรูตัวกลาง",
          qty: backScrews,
          specShort: "ข้างละ 2 ตัว",
        },
        {
          kind: "screwdriver",
          labelTh: "ไขควงแฉก",
          qty: 1,
        },
      ],
      actionsTh: [
        `วางแผ่นหลัง [${codeBack}] ชิดขอบหลังด้านใน (ร่นเข้าจากขอบหลังตู้ 1 cm ให้ตรงแนวรูเจาะ)`,
        `ดันโครงซ้าย–ขวาให้แนบสนิทกับแผ่นหลัง แล้วขันสกรูตัวกลางจากด้านข้างฝั่งละ 2 ตัว (รวม ${backScrews} ตัว)`,
      ],
      tipTh: "แผ่นหลังทำหน้าที่เป็นตัวล็อกฉาก ทำให้ม้านั่งแน่นแข็งแรงไม่โยกเวลานั่ง",
    },
    {
      id: "sb-step-3-shelves",
      kind: "assembly",
      stepNumber: 3,
      visualStage: 4,
      cameraPreset: "front_right",
      titleTh: "ใส่แผงกั้นกลางและชั้นวางรองเท้า 2 ข้าง",
      subtitleTh: `วางแผงกั้นกลาง [${codeDivider}] ก่อน แล้วสอดชั้นรองเท้า [${codeShelf}] ซ้าย–ขวา`,
      activePartCodes: [codeDivider, codeShelf],
      partRefs: [
        { code: codeDivider, qty: 1 },
        { code: codeShelf, qty: 2 },
      ],
      hardwareRefs: [
        {
          kind: "confirmat_screw",
          labelTh: "สกรูหัวหกเหลี่ยม (ตัวยาว)",
          qty: shelfSideScrews,
          specShort: `ด้านข้างฝั่งละ ${screwsPerEdge} ตัว`,
        },
        {
          kind: "back_screw",
          labelTh: "สกรูตัวกลาง",
          qty: dividerRearScrews,
          specShort: "ยึดแผงกั้นกลางจากด้านหลัง",
        },
      ],
      actionsTh: [
        `ตั้งแผงกั้นกลาง [${codeDivider}] ตรงกึ่งกลางตู้ ชิดแผ่นหลัง [${codeBack}] แล้วยึดด้วยสกรูตัวกลาง ${dividerRearScrews} ตัวจากด้านหลัง`,
        `สอดชั้นวางรองเท้า [${codeShelf}] ทั้งฝั่งซ้ายและขวาให้ตรงรูด้านข้าง แล้วขันสกรูตัวยาวด้วยประแจหกเหลี่ยม (${shelfSideScrews} ตัว)`,
      ],
      tipTh: "แผงกั้นกลางช่วยรับน้ำหนักตรงจากแผ่นที่นั่งลงพื้น ทำให้รองรับผู้ใหญ่ 2–3 คนได้สบาย",
    },
    {
      id: "sb-step-4-seat",
      kind: "assembly",
      stepNumber: 4,
      visualStage: 5,
      cameraPreset: "underside_front",
      titleTh: "วางแผ่นที่นั่งหนาและยึดฉากเหล็กจากด้านใต้",
      subtitleTh: `วางแผ่น [${codeSeat}] แล้วก้มขันฉากเหล็ก L 6 ตัวจากด้านใต้ (ไม่โชว์หัวสกรูด้านบน)`,
      activePartCodes: [codeSeat],
      partRefs: [{ code: codeSeat, qty: 1 }],
      hardwareRefs: [
        {
          kind: "l_bracket",
          labelTh: "ฉากเหล็กตัว L 4×4 cm",
          qty: 6,
          specShort: "หน้า 3 ตัว + หลัง 3 ตัว",
        },
        {
          kind: "short_screw",
          labelTh: "สกรูตัวสั้น (16–20 mm)",
          qty: 12,
          specShort: "ฉากละ 2 ตัว",
        },
        {
          kind: "screwdriver",
          labelTh: "ไขควงแฉก",
          qty: 1,
        },
      ],
      actionsTh: [
        `วางแผ่นที่นั่ง [${codeSeat}] ลงบนโครงตู้ จัดให้ขอบหลังเสมอตู้ และให้ชายยื่นด้านหน้า–ซ้าย–ขวาเท่ากันข้างละ 1 cm`,
        "ติดฉากเหล็กตัว L ด้านใต้ที่นั่งตามจุดรูนำ (ซ้าย 2 ตัว, กลาง 2 ตัว, ขวา 2 ตัว รวม 6 ตัว)",
        "ใช้ไขควงแฉกขันสกรูตัวสั้นยึดทั้งฝั่งแผงตั้งและใต้แผ่นที่นั่งให้แน่นครบ 12 ตัว",
      ],
      cautionTh:
        "สำคัญมาก: ใช้สกรูตัวสั้น (16–20 mm) เท่านั้น ห้ามใช้สกรูตัวยาวเพราะปลายสกรูจะทะลุผิวด้านบนของแผ่นที่นั่ง",
    },
  ];

  if (isHeavy) {
    steps.push({
      id: "sb-step-5-heavy",
      kind: "assembly",
      stepNumber: 5,
      visualStage: 6,
      cameraPreset: "underside_front",
      titleTh: "เสริมคานรับแรงใต้ที่นั่ง (โหมดรับน้ำหนักสูง)",
      subtitleTh: `ติดคานเสริม [${codeCleat}] และฉากเหล็กเพิ่ม 4 จุด`,
      activePartCodes: [codeCleat],
      partRefs: [{ code: codeCleat, qty: 1 }],
      hardwareRefs: [
        {
          kind: "l_bracket",
          labelTh: "ฉากเหล็กตัว L เสริมมุม",
          qty: 4,
        },
        {
          kind: "short_screw",
          labelTh: "สกรูตัวสั้น",
          qty: 8,
        },
      ],
      actionsTh: [
        `แนบคานเสริม [${codeCleat}] ชิดด้านใต้แผ่นที่นั่งตามแนวยาว`,
        "ยึดฉากเหล็กเสริมมุมอีก 4 ตัวด้วยสกรูตัวสั้นให้แน่นครบทุกจุด",
      ],
      cautionTh: "ใช้สกรูตัวสั้นเท่านั้น ป้องกันปลายสกรูทะลุผิวด้านบนของแผ่นที่นั่ง",
    });
  }

  steps.push({
    id: "sb-complete",
    kind: "complete",
    stepNumber: null,
    visualStage: 7,
    cameraPreset: "hero_complete",
    titleTh: "แปะสติ๊กเกอร์ปิดหัวสกรู & ทดลองนั่ง!",
    subtitleTh: "ตรวจความแน่นทุกจุด ปิดสติ๊กเกอร์ด้านข้าง แล้วพร้อมใช้งานทันที",
    activePartCodes: [],
    partRefs: [],
    hardwareRefs: [
      {
        kind: "screw_cap",
        labelTh: "สติ๊กเกอร์ปิดหัวสกรู",
        qty: totalCaps,
      },
    ],
    actionsTh: [
      "เช็กสกรูและฉากเหล็กใต้ที่นั่งให้แน่นสนิทครบทุกตัว",
      `แปะสติ๊กเกอร์ปิดหัวสกรู (${totalCaps} ชิ้น) ทับหัวสกรูด้านข้างทั้งซ้าย–ขวา`,
      "ทดลองนั่งลงน้ำหนักเบาๆ ก่อนใช้งานจริง — พร้อมเก็บรองเท้าและนั่งใส่รองเท้าได้ทันที",
    ],
  });

  return {
    slug: item.slug,
    isHeroOptimized: true,
    estimatedMinutesTh: isHeavy ? "35–45 นาที" : "25–35 นาที",
    recommendedPeople: 1,
    materialSummaryTh: selectedMaterial
      ? `${selectedMaterial.nameTh} (หนา ${selectedMaterial.thicknessMm} mm)`
      : "โครง 18 mm · แผ่นที่นั่ง 25 mm",
    parts,
    hardware,
    tools,
    steps,
    careTipsTh: [
      "เช็ดคราบฝุ่นจากรองเท้าด้วยผ้าหมาดแล้วเช็ดแห้งเป็นประจำ",
      "วางรองเท้าที่เปียกชื้นบนถาดรองก่อนเก็บเข้าชั้น เพื่อยืดอายุการใช้งานของเนื้อไม้",
    ],
  };
}

function buildGenericFallbackDeck(
  item: FurnitureItem,
  tierPlan: TierPlan,
  selectedMaterial: MaterialOption | null
): FlatPackManualDeck {
  const parts = mapPartsWithHints(tierPlan.cutList, {});
  const partMap = new Map(parts.map((p) => [p.partId, p]));

  const steps: ManualStep[] = [
    {
      id: `${item.slug}-overview`,
      kind: "overview",
      stepNumber: 0,
      visualStage: 0,
      cameraPreset: "overview_exploded",
      titleTh: "เช็กชิ้นไม้และอุปกรณ์ก่อนเริ่มประกอบ",
      subtitleTh: "เทียบชิ้นส่วนตามรหัส A, B, C... กับภาพ 3D ด้านบน",
      activePartCodes: parts.map((p) => p.code),
      partRefs: parts.map((p) => ({ code: p.code, qty: p.qty })),
      hardwareRefs: [],
      actionsTh: [
        "ปูกล่องกระดาษรองพื้นเพื่อป้องกันผิวไม้เป็นรอย",
        "เรียงชิ้นไม้ตามป้ายรหัสให้ครบทุกชิ้นก่อนเริ่มขั้นที่ 1",
      ],
    },
    ...tierPlan.checklist.map((step, idx): ManualStep => {
      const stage = step.assembly3d?.stage;
      const isComplete = stage === "complete";
      const refs = (step.highlightPartIds ?? [])
        .map((id) => partMap.get(id))
        .filter((p): p is ManualPartItem => Boolean(p));

      const cameraPreset: ManualCameraPreset =
        stage === "install_back"
          ? "rear_3q"
          : stage === "complete"
            ? "hero_complete"
            : idx % 2 === 0
              ? "front_left"
              : "front_right";

      return {
        id: step.id,
        kind: isComplete ? "complete" : "assembly",
        stepNumber: isComplete ? null : idx + 1,
        visualStage: idx + 1,
        cameraPreset,
        titleTh: step.title,
        subtitleTh: step.assembly3d?.fastenerSpec ?? "ทำตามภาพ 3D ด้านบนทีละขั้น",
        activePartCodes: refs.map((r) => r.code),
        partRefs: refs.map((r) => ({ code: r.code, qty: r.qty })),
        hardwareRefs: step.assembly3d?.fastenerSpec
          ? [
              {
                kind: "confirmat_screw",
                labelTh: step.assembly3d.fastenerSpec,
                qty: 1,
              },
            ]
          : [],
        actionsTh: [step.detail],
        tipTh: step.tip,
      };
    }),
  ];

  return {
    slug: item.slug,
    isHeroOptimized: false,
    estimatedMinutesTh: "30–45 นาที",
    recommendedPeople: 1,
    materialSummaryTh: selectedMaterial
      ? `${selectedMaterial.nameTh} (หนา ${selectedMaterial.thicknessMm} mm)`
      : "ชุดไม้พร้อมประกอบ",
    parts,
    hardware: [
      {
        kind: "confirmat_screw",
        labelTh: "ชุดสกรูและฟิตติ้งตามแบบ",
        qty: 1,
        unitTh: "ชุด",
        includedInBox: true,
      },
    ],
    tools: [
      {
        kind: "hex_key",
        labelTh: "ประแจหกเหลี่ยม",
        qty: 1,
        unitTh: "อัน",
        specShort: "แถมในกล่อง",
        includedInBox: true,
      },
      {
        kind: "screwdriver",
        labelTh: "ไขควงแฉก",
        qty: 1,
        unitTh: "อัน",
        includedInBox: false,
      },
    ],
    steps,
    careTipsTh: [
      "เช็ดทำความสะอาดด้วยผ้าแห้งหรือผ้าชุบน้ำหมาดๆ แล้วเช็ดให้แห้งทันที",
    ],
  };
}

function buildBedsideNightstandSubAssemblyDeck(
  item: FurnitureItem,
  tierPlan: TierPlan,
  selectedMaterial: MaterialOption | null
): FlatPackManualDeck {
  const parts = mapPartsWithHints(tierPlan.cutList, {
    "bn-side": { labelTh: "แผ่นข้างซ้าย–ขวา", visualHintTh: "มีรูเดือย ร่อง Dado และรูนำรางลิ้นชัก" },
    "bn-top-bot": { labelTh: "แผ่นบน–ล่าง", visualHintTh: "มีรูเดือยที่สันซ้าย–ขวาและร่องแผ่นหลัง" },
    "bn-divider": { labelTh: "ชั้นแบ่งช่องลิ้นชัก", visualHintTh: "สวมเข้าร่อง Dado ระหว่างแผ่นข้าง" },
    "bn-back": { labelTh: "แผ่นหลังไม้อัด 9 mm", visualHintTh: "สอดเข้าร่องปิด 4 ด้านช่วยล็อกฉาก" },
    "bn-leg": { labelTh: "ขาฐานไม้", visualHintTh: "มีรูเดือยด้านข้างและหัวขา" },
    "bn-rail-fb": { labelTh: "คานฐานหน้า–หลัง", visualHintTh: "เชื่อมระหว่างขาคู่หน้าและคู่หลัง" },
    "bn-rail-side": { labelTh: "คานฐานซ้าย–ขวา", visualHintTh: "เชื่อมระหว่างขาด้านข้าง" },
    "bn-dr-front": { labelTh: "หน้าบานเว้าร่องจับ", visualHintTh: "แผ่นหน้าลิ้นชักเว้าร่องมือจับด้านบน" },
    "bn-dr-side": { labelTh: "ข้างกล่องลิ้นชัก", visualHintTh: "มีร่องบังใบหน้า ร่อง Dado หลัง และร่องพื้น" },
    "bn-dr-inner": { labelTh: "หน้าในและหลังลิ้นชัก", visualHintTh: "สวมบังใบด้านหน้าและร่อง Dado ด้านหลัง" },
    "bn-dr-bot": { labelTh: "พื้นลิ้นชักไม้อัด 6 mm", visualHintTh: "สอดเข้าร่องพื้น 3 ด้าน" },
  });

  const cSide = getPartById(parts, "bn-side")?.code ?? "A";
  const cTopBot = getPartById(parts, "bn-top-bot")?.code ?? "B";
  const cDiv = getPartById(parts, "bn-divider")?.code ?? "C";
  const cBack = getPartById(parts, "bn-back")?.code ?? "D";
  const cLeg = getPartById(parts, "bn-leg")?.code ?? "E";
  const cRailFb = getPartById(parts, "bn-rail-fb")?.code ?? "F";
  const cRailSide = getPartById(parts, "bn-rail-side")?.code ?? "G";
  const cFront = getPartById(parts, "bn-dr-front")?.code ?? "H";
  const cDrSide = getPartById(parts, "bn-dr-side")?.code ?? "I";
  const cDrInner = getPartById(parts, "bn-dr-inner")?.code ?? "J";
  const cDrBot = getPartById(parts, "bn-dr-bot")?.code ?? "K";

  const hardware: ManualHardwareItem[] = [
    { kind: "wood_dowel", labelTh: "เดือยไม้ Ø8×30 mm", qty: 20, unitTh: "ตัว", specShort: "แถมสำรอง 2 ตัว", includedInBox: true },
    { kind: "drawer_slide", labelTh: "รางลูกปืน 3 ตอน", qty: 1, unitTh: "คู่", specShort: "ซ้าย–ขวา", includedInBox: true },
    { kind: "short_screw", labelTh: "สกรูยึดราง M3.5×16", qty: 12, unitTh: "ตัว", specShort: "รางนอก 6 + รางใน 6", includedInBox: true },
    { kind: "back_screw", labelTh: "สกรูหน้าบาน M4×30", qty: 4, unitTh: "ตัว", specShort: "ยิงจากในกล่องเข้าหลังหน้าบาน", includedInBox: true },
    { kind: "wood_glue", labelTh: "กาวลาเท็กซ์", qty: 1, unitTh: "ขวด", includedInBox: true },
    { kind: "felt_pad", labelTh: "แผ่นสักหลาดรองขา", qty: 4, unitTh: "แผ่น", includedInBox: true },
  ];

  const tools: ManualHardwareItem[] = [
    { kind: "screwdriver", labelTh: "ไขควงแฉก", qty: 1, unitTh: "อัน", specShort: "สำหรับรางลูกปืนและหน้าบาน", includedInBox: false },
    { kind: "floor_mat", labelTh: "ผ้าชุบน้ำหมาด", qty: 1, unitTh: "ผืน", specShort: "เช็ดกาวส่วนเกินทันที", includedInBox: false },
  ];

  const steps: ManualStep[] = [
    {
      id: "bn-overview",
      kind: "overview",
      stepNumber: 0,
      visualStage: 0,
      cameraPreset: "overview_exploded",
      scopeShortTh: "เช็กของ",
      titleTh: "เปิดกล่องเช็กชิ้นไม้ เดือยไม้ และรางลูกปืนให้ครบ",
      subtitleTh: "เรียงชิ้นไม้ตามสติ๊กเกอร์รหัสก่อนเริ่มลงกาว",
      activePartCodes: parts.map((p) => p.code),
      partRefs: parts.map((p) => ({ code: p.code, qty: p.qty })),
      hardwareRefs: hardware.map((h) => ({ kind: h.kind, labelTh: h.labelTh, qty: h.qty, specShort: h.specShort })),
      actionsTh: [
        "วางชิ้นไม้เรียงตามสติกเกอร์รหัส เช็กรูเดือย Ø8 mm และร่องเซาะให้ครบก่อนเริ่มลงกาว (ในกล่องมีเดือยสำรองเพิ่มให้ 2 ตัว)",
      ],
      tipTh: "เตรียมผ้าชุบน้ำหมาด 1 ผืน สำหรับเช็ดกาวลาเท็กซ์ที่ปลิ้นออกมาทันทีขณะประกอบ",
    },
    {
      id: "bn-step-1",
      kind: "assembly",
      stepNumber: 1,
      visualStage: 1,
      cameraPreset: "front_left",
      scopeShortTh: "แผ่นบน–ล่าง",
      titleTh: "หยอดกาวลาเท็กซ์และเสียบเดือยไม้ 8 ตัวเข้าสันแผ่นบน–ล่าง",
      subtitleTh: "เตรียมแผ่นบนและแผ่นล่างให้พร้อมก่อนขึ้นโครงตู้",
      activePartCodes: [cTopBot],
      partRefs: [{ code: cTopBot, qty: 2 }],
      hardwareRefs: [
        { kind: "wood_dowel", labelTh: "เดือยไม้ Ø8×30", qty: 8 },
        { kind: "wood_glue", labelTh: "กาวลาเท็กซ์", qty: 1 },
      ],
      actionsTh: [
        "หยอดกาวลาเท็กซ์ลงในรูเดือยสันไม้ซ้าย–ขวาของแผ่นบน B1 (4 รู) และแผ่นล่าง B2 (4 รู)",
        "ดันเดือยไม้ Ø8×30 mm เข้าจนสุดรูทั้ง 8 จุด",
      ],
      tipTh: "สังเกตให้ด้านที่มีร่องแผ่นหลัง 9 mm ของแผ่นบนคว่ำลงด้านใน และของแผ่นล่างหงายขึ้นด้านใน",
    },
    {
      id: "bn-step-2",
      kind: "assembly",
      stepNumber: 2,
      visualStage: 4,
      cameraPreset: "front_right",
      scopeShortTh: "โครงตู้",
      titleTh: "ประกอบโครงตู้ + สอดชั้นแบ่ง C เข้าร่อง Dado + แผ่นหลัง D",
      subtitleTh: "ขึ้นโครงตู้ 4 ด้านพร้อมล็อกฉากด้วยแผ่นหลัง",
      activePartCodes: [cSide, cDiv, cBack],
      partRefs: [
        { code: cSide, qty: 2 },
        { code: cDiv, qty: 1 },
        { code: cBack, qty: 1 },
      ],
      hardwareRefs: [{ kind: "wood_glue", labelTh: "กาวลาเท็กซ์", qty: 1 }],
      actionsTh: [
        "ทากาวในร่อง Dado และรูเดือย 4 รูของแผ่นข้างซ้าย A1 แล้วสวมแผ่นบน B1, แผ่นล่าง B2 และชั้นแบ่ง C เข้าให้สนิท",
        "สอดแผ่นหลังไม้อัด D (9 mm) เข้าร่องเซาะ 3 ด้าน (บน–ล่าง–ซ้าย) ให้สุด",
        "ทากาวร่องและรูเดือยแผ่นข้างขวา A2 แล้วประกบปิดโครงตู้ทั้งหมด",
      ],
      tipTh: "สอดแผ่นหลัง D ก่อนประกบแผ่นข้างขวา A2 เสมอ เพราะร่องหลังเป็นร่องปิด 4 ด้านและช่วยล็อกฉาก 90° อัตโนมัติ",
    },
    {
      id: "bn-step-3",
      kind: "assembly",
      stepNumber: 3,
      visualStage: 5,
      cameraPreset: "front_left",
      scopeShortTh: "ฐานขา",
      titleTh: "ทากาว เสียบเดือย และประกอบกรอบฐานขา 4 ต้น",
      subtitleTh: "แยกประกอบเฉพาะฐานขาก่อนยึดใต้ตู้",
      activePartCodes: [cLeg, cRailFb, cRailSide],
      partRefs: [
        { code: cLeg, qty: 4 },
        { code: cRailFb, qty: 2 },
        { code: cRailSide, qty: 2 },
      ],
      hardwareRefs: [
        { kind: "wood_dowel", labelTh: "เดือยไม้ Ø8×30", qty: 12 },
        { kind: "wood_glue", labelTh: "กาวลาเท็กซ์", qty: 1 },
      ],
      actionsTh: [
        "หยอดกาวรูปลายคานหน้า–หลัง F1–F2 และคานข้าง G1–G2 เสียบเดือยรวม 8 ตัว",
        "ทากาวรูข้างขา E1–E4 แล้วสวมประกอบเป็นกรอบฐานสี่เหลี่ยม",
        "หยอดกาวหัวขาทั้ง 4 ต้นแล้วเสียบเดือยตั้งขึ้น 4 ตัวเตรียมยึดใต้ตู้",
      ],
      tipTh: "วางกรอบฐานขาบนพื้นเรียบแล้วกดให้ขาทั้ง 4 ต้นแตะพื้นเท่ากันไม่กระดกก่อนกาวเซ็ตตัว",
    },
    {
      id: "bn-step-4",
      kind: "assembly",
      stepNumber: 4,
      visualStage: 5,
      cameraPreset: "underside_front",
      scopeShortTh: "ยึดฐานขา",
      titleTh: "ทากาวรูเดือย 4 จุดใต้แผ่นล่าง B2 แล้วสวมฐานขาเข้าใต้ตู้",
      subtitleTh: "รวมฐานขาเข้ากับโครงตู้",
      activePartCodes: [cTopBot, cLeg],
      partRefs: [{ code: cLeg, qty: 4 }],
      hardwareRefs: [{ kind: "wood_glue", labelTh: "กาวลาเท็กซ์", qty: 1 }],
      actionsTh: [
        "หยอดกาวลงในรูเดือยบอด 4 จุดใต้แผ่นล่าง B2",
        "ยกกรอบฐานขาที่เสียบเดือย 4 หัวขาไว้แล้ว สวมประกบขึ้นตรงๆ จนแนบสนิทตามตำแหน่งรูเจาะนำ",
      ],
      tipTh: "คว่ำโครงตู้บนผ้านุ่มตอนสวมฐานขา จะเล็งเดือยทั้ง 4 ต้นลงรูพร้อมกันได้ง่ายมาก",
    },
    {
      id: "bn-step-5",
      kind: "assembly",
      stepNumber: 5,
      visualStage: 6,
      cameraPreset: "front_right",
      scopeShortTh: "รางนอก",
      titleTh: "กดคลิปดำแยกรางลูกปืน และยึดรางตัวนอกเข้าด้านในช่องลิ้นชัก",
      subtitleTh: "วางทาบตรงรูนำที่เจาะไว้แล้ว ไม่ต้องวัดเอง",
      activePartCodes: [cSide],
      partRefs: [{ code: cSide, qty: 2 }],
      hardwareRefs: [
        { kind: "drawer_slide", labelTh: "รางตัวนอก", qty: 2 },
        { kind: "short_screw", labelTh: "สกรู M3.5×16", qty: 6 },
      ],
      actionsTh: [
        "ดึงรางลูกปืนให้สุดแล้วกดคลิปสีดำเพื่อแยกรางตัวในออก",
        "วางรางตัวนอกทาบให้ตรงจุดรูนำด้านในช่องลิ้นชัก (เจาะนำไว้ให้แล้วไม่ต้องวัดเอง) แล้วขันสกรู M3.5×16 mm ข้างละ 3 ตัว (รวม 6 ตัว)",
      ],
      tipTh: "ขันสกรู 2 ตัวแรกที่รูสล็อตแนวนอนก่อน เพื่อขยับปรับระยะหน้า–หลังได้เล็กน้อย",
    },
    {
      id: "bn-step-6",
      kind: "assembly",
      stepNumber: 6,
      visualStage: 7,
      cameraPreset: "front_left",
      scopeShortTh: "กล่องลิ้นชัก",
      titleTh: "ประกอบกล่องลิ้นชัก สวมบังใบหน้า & เสียบหลัง J2 ลงร่อง Dado",
      subtitleTh: "ประกอบกล่องลิ้นชักแยกเดี่ยวพร้อมพื้นไม้อัด 6 mm",
      activePartCodes: [cDrSide, cDrInner, cDrBot],
      partRefs: [
        { code: cDrSide, qty: 2 },
        { code: cDrInner, qty: 2 },
        { code: cDrBot, qty: 1 },
      ],
      hardwareRefs: [{ kind: "wood_glue", labelTh: "กาวลาเท็กซ์", qty: 1 }],
      actionsTh: [
        "ทากาวในร่องบังใบหน้า (Rabbet 15×5 mm) ของข้างลิ้นชัก I1–I2 แล้วสวมหน้าใน J1 ให้ร่องพื้น 6 mm หันเข้าด้านในเสมอกันเป็นรูปตัว U",
        "เลื่อนสอดแผ่นพื้นไม้อัด K (6 mm) จากด้านหลังผ่านใต้ร่อง Dado เข้าร่องพื้นทั้ง 3 ด้านจนชนสุด",
        "ทากาวในร่อง Dado แนวตั้ง (15×5 mm) ทั้ง 2 ข้าง แล้วสวมหลังลิ้นชักตัดสั้น J2 ลงจากด้านบนจนชิดผิวบนแผ่นพื้น",
      ],
      tipTh: "ทากาวเฉพาะร่องบังใบ J1 และร่อง Dado แนวตั้ง J2 (มีไหล่ไม้หลังล็อกกันหลุด) — ไม่ต้องทากาวในร่องพื้น K เพื่อให้ไม้อัดขยับตัวตามความชื้นได้",
    },
    {
      id: "bn-step-7",
      kind: "assembly",
      stepNumber: 7,
      visualStage: 7,
      cameraPreset: "front_right",
      scopeShortTh: "รางในและหน้าบาน",
      titleTh: "ติดรางลูกปืนตัวในที่ข้างลิ้นชัก & ยึดหน้าบานเว้าร่องจับ H",
      subtitleTh: "ยึดรางตัวในตรงรูนำและยิงหน้าบานจากด้านในกล่อง",
      activePartCodes: [cFront, cDrSide],
      partRefs: [{ code: cFront, qty: 1 }],
      hardwareRefs: [
        { kind: "short_screw", labelTh: "สกรู M3.5×16", qty: 6 },
        { kind: "back_screw", labelTh: "สกรู M4×30", qty: 4 },
      ],
      actionsTh: [
        "วางรางตัวในชิดขอบหน้ากล่องลิ้นชักให้ตรงจุดรูนำที่เจาะไว้ให้แล้ว ขันสกรู M3.5×16 mm ข้างละ 3 ตัว (รวม 6 ตัว)",
        "ทากาวบางๆ ด้านหลังหน้าบานเว้าร่องจับ H วางจัดกึ่งกลางหน้าใน J1 แล้วขันสกรู M4×30 mm 4 ตัวจากด้านในกล่องเข้าหลังหน้าบาน",
      ],
      tipTh: "จัดหน้าบาน H ให้ได้กึ่งกลางหน้าใน J1 แล้วค่อยขันสกรูยึดจากด้านในทั้ง 4 จุด เพื่อโชว์ช่องไฟสวยรอบด้าน",
    },
    {
      id: "bn-step-8",
      kind: "assembly",
      stepNumber: 8,
      visualStage: 9,
      cameraPreset: "front_left",
      scopeShortTh: "สวมลิ้นชัก",
      titleTh: "สวมกล่องลิ้นชักเข้ารางลูกปืน 3 ตอนจนล็อกคลิก",
      subtitleTh: "เสียบรางทั้งสองฝั่งพร้อมกันแล้วดันปิดให้ล็อก",
      activePartCodes: [cFront],
      partRefs: [{ code: cFront, qty: 1 }],
      hardwareRefs: [],
      actionsTh: [
        "ดึงตัวลูกปืนในรางตัวนอกมาด้านหน้าสุด นำรางตัวในของลิ้นชักเสียบเข้าตรงๆ ทั้งซ้ายและขวาพร้อมกัน",
        "ดันปิดเข้าไปจนได้ยินเสียงคลิกล็อก แล้วทดลองดึงเข้า–ออก 2–3 ครั้ง",
      ],
      tipTh: "หากต้องการถอดลิ้นชักออกภายหลัง เพียงดึงสุดแล้วกดคลิปสีดำด้านข้างพร้อมกันทั้งสองฝั่ง",
    },
    {
      id: "bn-complete",
      kind: "complete",
      stepNumber: null,
      visualStage: 9,
      cameraPreset: "hero_complete",
      scopeShortTh: "เสร็จสิ้น",
      titleTh: "ติดแผ่นสักหลาดกันรอยใต้ขา 4 ต้น — พร้อมใช้งาน!",
      subtitleTh: "เช็ดคราบกาวส่วนเกินและปล่อยกาวเซ็ตตัวก่อนวางของหนัก",
      activePartCodes: [],
      partRefs: [],
      hardwareRefs: [{ kind: "felt_pad", labelTh: "แผ่นสักหลาดรองขา", qty: 4 }],
      actionsTh: [
        "เช็ดคราบกาวส่วนเกินตามขอบต่อให้เรียบร้อย",
        "ติดแผ่นสักหลาดกันรอยใต้ขาทั้ง 4 ต้น",
        "ปล่อยกาวเซ็ตตัวเต็มที่ 2–4 ชั่วโมงก่อนวางของหนัก",
      ],
      tipTh: "โครงสร้างไร้หัวสกรูโชว์ด้านนอก แข็งแรงด้วยเดือยไม้ 20 จุดและร่อง Dado ลึก 6 mm",
    },
  ];

  return {
    slug: item.slug,
    isHeroOptimized: false,
    hasSubAssemblyDeck: true,
    estimatedMinutesTh: "45–60 นาที",
    recommendedPeople: 1,
    materialSummaryTh: selectedMaterial
      ? `${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)`
      : "โครง 18 mm · เดือยไม้ Ø8",
    parts,
    hardware,
    tools,
    steps,
    careTipsTh: [
      "เช็ดทำความสะอาดด้วยผ้าหมาดแล้วเช็ดแห้งทันที หลีกเลี่ยงการแช่น้ำขังบนผิวไม้",
    ],
  };
}

export function buildFlatPackManualDeck(
  item: FurnitureItem,
  tierPlan: TierPlan,
  selectedMaterial: MaterialOption | null,
  screwsPerEdge: number,
  loadDuty: LoadDuty
): FlatPackManualDeck {
  const kind = resolveModelKind(item);
  if (kind === "open-cabinet") {
    return buildOpenCabinetHeroDeck(
      item,
      tierPlan,
      selectedMaterial,
      screwsPerEdge,
      loadDuty
    );
  }
  if (kind === "shoe-storage-bench") {
    return buildShoeBenchHeroDeck(
      item,
      tierPlan,
      selectedMaterial,
      screwsPerEdge,
      loadDuty
    );
  }
  if (kind === "bedside-nightstand") {
    return buildBedsideNightstandSubAssemblyDeck(
      item,
      tierPlan,
      selectedMaterial
    );
  }
  return buildGenericFallbackDeck(item, tierPlan, selectedMaterial);
}

/** Single-source customer-facing box hardware summary shared between DetailPage and AssemblyManualPage. */
export function summarizeFlatPackBoxHardwareTh(
  item: FurnitureItem,
  tierPlan: TierPlan,
  selectedMaterial: MaterialOption | null,
  screwsPerEdge: number,
  loadDuty: LoadDuty
): string {
  const deck = buildFlatPackManualDeck(
    item,
    tierPlan,
    selectedMaterial,
    screwsPerEdge,
    loadDuty
  );
  if (!deck.isHeroOptimized) {
    return "สกรูยึดโครง ฟิตติ้งครบทุกจุดตามขนาดที่เลือก ประแจหกเหลี่ยม และสติ๊กเกอร์ปิดหัวสกรู";
  }
  const hwText = deck.hardware
    .map((h) => `${h.labelTh} ×${h.qty}`)
    .join(" · ");
  return `${hwText} · ประแจหกเหลี่ยม ×1 (แถมในกล่อง)`;
}

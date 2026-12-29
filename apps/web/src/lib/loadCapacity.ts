import type {
  ChecklistStep,
  CutListItem,
  DimensionsMm,
  FurnitureItem,
  LoadDuty,
  MaterialOption,
  ShoppingListItem,
} from "@cm-studio/shared";
import { resolveModelKind } from "./joineryCraft";

export interface LoadCapacitySummary {
  duty: LoadDuty;
  normalMaxLoadKg: number;
  heavyMaxLoadKg: number;
  activeMaxLoadKg: number;
  breakdownTh: string;
  heavyUpgradeSummaryTh: string;
}

export interface HeavyDutyBundle {
  extraCutList: CutListItem[];
  extraShoppingList: ShoppingListItem[];
  extraStep: ChecklistStep;
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function isOpenCabinetItem(item: FurnitureItem, cutList: CutListItem[]): boolean {
  const ids = new Set(cutList.map((c) => c.id));
  return (
    resolveModelKind(item) === "open-cabinet" ||
    (ids.has("part_side") &&
      ids.has("part_top_bottom") &&
      ids.has("part_shelf") &&
      ids.has("part_back"))
  );
}

function materialStrengthFactor(selectedMaterial: MaterialOption | null): number {
  if (!selectedMaterial) return 1;
  const code = selectedMaterial.code.toLowerCase();
  const baseThick = selectedMaterial.thicknessMm / 18;
  const densityBonus =
    code.includes("teak") || code.includes("rubberwood")
      ? 1.08
      : code.includes("hmr")
        ? 0.95
        : code.includes("plaswood")
          ? 0.78
          : code.includes("pine")
            ? 0.94
            : 1.0;
  return Math.max(0.7, Math.min(1.25, baseThick * densityBonus));
}

function spanFactor(widthMm: number, baseWidthMm: number): number {
  const ratio = widthMm / Math.max(100, baseWidthMm);
  // Wider spans deflect slightly more so distributed capacity scales gently down
  return Math.max(0.75, Math.min(1.15, 1 / Math.pow(ratio, 0.35)));
}

function roundTo5(val: number): number {
  return Math.max(5, Math.round(val / 5) * 5);
}

export function computeLoadCapacity(
  item: FurnitureItem,
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null,
  duty: LoadDuty
): LoadCapacitySummary {
  const cutList = item.tiers.beginner.cutList;
  const kind = resolveModelKind(item);
  const matF = materialStrengthFactor(selectedMaterial);
  const sF = spanFactor(dims.widthMm, item.overallSizeMm.widthMm);
  const scale = matF * sF;

  if (kind === "bedside-nightstand") {
    const normal = roundTo5(35 * scale);
    const heavy = roundTo5(65 * scale);
    const active = duty === "heavy" ? heavy : normal;
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh: `ท็อปตู้ ~${roundTo5(active * 0.5)} kg + ชั้นล่าง ~${roundTo5(active * 0.35)} kg + ลิ้นชัก ~${duty === "heavy" ? 15 : 10} kg`,
      heavyUpgradeSummaryTh: "เพิ่มคานเสริมใต้แผ่นบน 2×4 cm + ฉากเหล็กมุม 4 ตัว + รางรับน้ำหนัก 45 kg",
    };
  }

  if (kind === "shoe-storage-bench") {
    const normal = roundTo5(160 * scale);
    const heavy = roundTo5(260 * scale);
    const active = duty === "heavy" ? heavy : normal;
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh: `รองรับผู้ใหญ่ 2–3 คน (~${active} kg มีแผงกั้นกลางรับแรงลงพื้น)`,
      heavyUpgradeSummaryTh: "เพิ่มคานสันใต้แผ่นที่นั่ง 2.5×4 cm + ฉากเหล็ก L 5×5 cm เพิ่ม 4 ตัว",
    };
  }

  if (kind === "coffee-table") {
    const normal = roundTo5(55 * scale);
    const heavy = roundTo5(100 * scale);
    const active = duty === "heavy" ? heavy : normal;
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh: `ท็อปโต๊ะ ~${roundTo5(active * 0.7)} kg + ชั้นล่าง ~${roundTo5(active * 0.3)} kg`,
      heavyUpgradeSummaryTh: "เพิ่มคานกลางรับใต้ท็อป 3×5 cm + ฉากเหล็กเข้ามุมขา 4 ตัว",
    };
  }

  if (item.category === "storage") {
    const normal = roundTo5(15 * scale);
    const heavy = roundTo5(35 * scale);
    const active = duty === "heavy" ? heavy : normal;
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh:
        duty === "heavy"
          ? `กระจายน้ำหนักทั่วแผ่นชั้น (ฉาก L 3 ตัว + พุกเหล็กขยายตัว Ø8mm)`
          : `กระจายน้ำหนักทั่วแผ่นชั้น (ฉาก L 2 ตัว + พุกพลาสติก Ø6mm)`,
      heavyUpgradeSummaryTh:
        "เพิ่มฉากเหล็กตัว L ตรงกลาง 1 ตัว + อัปเกรดเป็นพุกเหล็กขยายตัว Ø8mm (6 ตัว)",
    };
  }

  if (isOpenCabinetItem(item, cutList)) {
    const normal = roundTo5(35 * scale);
    const heavy = roundTo5(70 * scale);
    const active = duty === "heavy" ? heavy : normal;
    const shelfCap = duty === "heavy" ? roundTo5(30 * scale) : roundTo5(15 * scale);
    const topCap = Math.max(5, active - shelfCap);
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh: `ท็อปตู้ ~${topCap} kg + ชั้นกลาง ~${shelfCap} kg`,
      heavyUpgradeSummaryTh:
        "เพิ่มไม้คานสันรับใต้ชั้นกลาง–แผ่นบน 2 เส้น (2×4 cm) + ฉากเหล็กมุม 4×4 cm (4 ตัว)",
    };
  }

  if (item.category === "seating") {
    const normal = roundTo5(140 * scale);
    const heavy = roundTo5(240 * scale);
    const active = duty === "heavy" ? heavy : normal;
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh:
        duty === "heavy"
          ? `รองรับผู้ใหญ่ 2–3 คน (~${active} kg กระจายน้ำหนัก)`
          : `รองรับผู้ใหญ่ 1–2 คน (~${active} kg กระจายน้ำหนัก)`,
      heavyUpgradeSummaryTh:
        "เพิ่มแผงขาค้ำกลางหนา 25 mm (1 แผ่น) + ฉากเหล็กตัว L 5×5 cm เพิ่ม 4 ตัว",
    };
  }

  if (item.category === "desk") {
    const normal = roundTo5(60 * scale);
    const heavy = roundTo5(110 * scale);
    const active = duty === "heavy" ? heavy : normal;
    const topCap = duty === "heavy" ? roundTo5(85 * scale) : roundTo5(50 * scale);
    const drCap = duty === "heavy" ? 20 : 10;
    return {
      duty,
      normalMaxLoadKg: normal,
      heavyMaxLoadKg: heavy,
      activeMaxLoadKg: active,
      breakdownTh: `ท็อปโต๊ะ ~${topCap} kg + ลิ้นชักรับได้ช่องละ ~${drCap} kg`,
      heavyUpgradeSummaryTh:
        "เพิ่มคานเหล็ก/ไม้เสริมใต้โครงโต๊ะ (3×3 cm) + ฉากเหล็กมุมโครงขา 4 ตัว + อัปเกรดรางลูกปืนรับน้ำหนัก 45 kg (2 คู่)",
    };
  }

  // Double-door storage cabinet
  const normal = roundTo5(50 * scale);
  const heavy = roundTo5(95 * scale);
  const active = duty === "heavy" ? heavy : normal;
  const topCap = duty === "heavy" ? roundTo5(35 * scale) : roundTo5(20 * scale);
  const shelfCap = duty === "heavy" ? roundTo5(30 * scale) : roundTo5(15 * scale);
  const botCap = Math.max(10, active - topCap - shelfCap);
  return {
    duty,
    normalMaxLoadKg: normal,
    heavyMaxLoadKg: heavy,
    activeMaxLoadKg: active,
    breakdownTh: `ท็อป ~${topCap} kg + ชั้นกลาง ~${shelfCap} kg + พื้นล่าง ~${botCap} kg`,
    heavyUpgradeSummaryTh:
      "เพิ่มไม้คานสันรับใต้ชั้นกลาง (2×3.5 cm) + ฉากเหล็กเข้ามุมภายใน 4 ตัว",
  };
}

export function buildHeavyDutyBundle(
  item: FurnitureItem,
  baseCutList: CutListItem[],
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null
): HeavyDutyBundle {
  const matName = selectedMaterial?.nameTh ?? "ไม้ยางพาราประสาน";
  const tMm = selectedMaterial?.thicknessMm ?? 18;
  const wMm = dims.widthMm;
  const dMm = dims.depthMm;
  const hMm = dims.heightMm;
  const kind = resolveModelKind(item);

  if (kind === "bedside-nightstand" || kind === "shoe-storage-bench" || kind === "coffee-table") {
    const cleatLen = Math.max(120, wMm - 100);
    const cleatId = `hv-${kind}-cleat`;
    const extraCutList: CutListItem[] = [
      {
        id: cleatId,
        partName: kind === "coffee-table" ? "คานกลางเสริมใต้ท็อป 3×5 cm" : "คานเสริมรับแรงใต้ท็อป",
        material: matName,
        widthMm: kind === "coffee-table" ? 50 : 40,
        lengthMm: cleatLen,
        thicknessMm: 25,
        qty: 1,
        role: "frame",
        notes: "เสริมความแข็งแรงลดการแอ่นตัวสำหรับโหมดรับน้ำหนักสูง (heavy)",
      },
    ];
    const extraShoppingList: ShoppingListItem[] = [
      {
        id: `hv-${kind}-wood`,
        name: kind === "coffee-table" ? "ไม้คานเสริมใต้ท็อป 3×5 cm" : "ไม้คานเสริมรับแรง 2.5×4 cm",
        category: "wood",
        spec: `ยาว ${fmtCm(cleatLen)} cm จำนวน 1 เส้น`,
        qty: 1,
        unit: "เส้น",
        priceMinThb: 55,
        priceMaxThb: 95,
      },
      {
        id: `hv-${kind}-brackets`,
        name: "ฉากเหล็กเข้ามุมหนาพิเศษ 4×4 cm พร้อมสกรู",
        category: "hardware",
        spec: "เสริมมุมโครงสร้าง 4 จุด",
        qty: 4,
        unit: "ตัว",
        priceMinThb: 20,
        priceMaxThb: 35,
      },
    ];
    const extraStep: ChecklistStep = {
      id: "hv-step-reinforce",
      phase: "join",
      title: `เสริมแรงรับน้ำหนักสูง: คานกลางใต้ท็อปและฉากเหล็ก 4 มุม`,
      detail: `ทากาวและยึดคานเสริมยาว ${fmtCm(cleatLen)} cm ใต้แผ่นบน/แผ่นที่นั่ง พร้อมติดฉากเหล็กเข้ามุม 4 ตัวเพื่อเพิ่มกำลังรับแรงและลดการแอ่นตัวระยะยาว`,
      highlightPartIds: [cleatId],
      assembly3d: {
        stage: "reinforce_heavy",
        glueInstruction: "ทากาวลาเท็กซ์ด้านบนคานเสริมก่อนขันยึด",
        fastenerSpec: "คานเสริมใต้ท็อป (1 เส้น) + ฉากเหล็กเข้ามุม 4×4 cm (4 ตัว)",
        drillingGuides: [
          {
            boardName: "คานเสริมใต้ท็อป (ยึดกึ่งกลาง)",
            operationKind: "screw",
            faceSide: "ผิวด้านใต้แผ่นบน",
            refEdge1Name: "ขอบซ้าย–ขวาโครง",
            fromEdgeX: "เว้นระยะซ้าย–ขวาข้างละ 5 cm",
            refEdge2Name: "ขอบหน้า",
            fromEdgeY: `กึ่งกลางความลึก (${fmtCm(dMm / 2)} cm)`,
            depthSpec: "เจาะนำ Ø3 mm · ขันสกรูสั้นไม่ทะลุผิวบน",
            holeCount: "3–4 จุด",
            drillSpec: "สกรูเกลียวปล่อย M4×35mm",
            boardWidthMm: cleatLen,
            boardLengthMm: 40,
            axisXLabel: `ยาว ${fmtCm(cleatLen)} cm`,
            axisYLabel: "สูง 4 cm",
            markers: [
              { kind: "hole", xMm: 40, yMm: 20, diameterMm: 4 },
              { kind: "hole", xMm: Math.round(cleatLen / 2), yMm: 20, diameterMm: 4 },
              { kind: "hole", xMm: Math.max(80, cleatLen - 40), yMm: 20, diameterMm: 4 },
            ],
          },
        ],
      },
    };
    return { extraCutList, extraShoppingList, extraStep };
  }

  if (item.category === "storage") {
    const midCm = fmtCm(wMm / 2);
    const extraCutList: CutListItem[] = [];
    const extraShoppingList: ShoppingListItem[] = [
      {
        id: "hv-ws-bracket",
        name: "ฉากรับชั้นเหล็กหนาตัวที่ 3 (ค้ำกลาง)",
        category: "hardware",
        spec: "ขนาด 15×20 cm เหล็กหนา 3 mm",
        qty: 1,
        unit: "ชิ้น",
        priceMinThb: 55,
        priceMaxThb: 95,
      },
      {
        id: "hv-ws-anchor",
        name: "พุกเหล็กขยายตัว Ø8mm (อัปเกรดแทนพุกพลาสติก)",
        category: "hardware",
        spec: "ขนาด Ø8×60 mm รับแรงดึงผนังปูนสูง",
        qty: 6,
        unit: "ตัว",
        priceMinThb: 12,
        priceMaxThb: 22,
      },
    ];
    const extraStep: ChecklistStep = {
      id: "hv-step-reinforce",
      phase: "join",
      title: "เสริมแรงรับน้ำหนักสูง: ติดฉากเหล็กตัวที่ 3 ตรงกลางและพุกเหล็ก",
      detail: `เพิ่มฉากรับชั้นตัวที่ 3 ที่กึ่งกลางความยาวแผ่น (${midCm} cm จากขอบซ้าย–ขวา) และเปลี่ยนพุกยึดผนังทั้งหมด 6 จุดเป็นพุกเหล็กขยายตัว Ø8mm เพื่อลดแรงแอ่นของชั้นและเพิ่มกำลังรับน้ำหนักเป็นเท่าตัว`,
      tip: "หากติดตั้งบนผนังอิฐมวลเบา ให้เปลี่ยนเป็นพุกเคมีหรือพุกอิฐมวลเบาโดยเฉพาะ",
      highlightPartIds: baseCutList[0] ? [baseCutList[0].id] : [],
      assembly3d: {
        stage: "reinforce_heavy",
        fastenerSpec: "ฉากเหล็กตัวที่ 3 (กึ่งกลาง) + พุกเหล็กขยายตัว Ø8mm (6 ตัว)",
        drillingGuides: [
          {
            boardName: "ผนังและใต้แผ่นชั้น (ฉากตัวกลาง)",
            fromEdgeX: `ห่างขอบซ้ายและขอบขวา ${midCm} cm (กึ่งกลางแผ่น)`,
            fromEdgeY: "รูบนห่างใต้แผ่นชั้น 4.5 cm · รูล่างห่างใต้แผ่นชั้น 11.5 cm",
            holeCount: "2 รูบนผนัง + 2 รูใต้แผ่นชั้น",
            drillSpec: "ดอกเจาะปูน Ø8 mm ลึก 5.5 cm · สกรูใต้ชั้นไม่เกิน 1.6 cm",
          },
        ],
      },
    };
    return { extraCutList, extraShoppingList, extraStep };
  }

  if (isOpenCabinetItem(item, baseCutList)) {
    const innerW = Math.max(80, wMm - 2 * tMm);
    const cleatLen = innerW;
    const cleatId = "hv-oc-cleat";
    const extraCutList: CutListItem[] = [
      {
        id: cleatId,
        partName: "ไม้คานสันรับใต้ชั้นและแผ่นบน",
        material: matName,
        widthMm: 40,
        lengthMm: cleatLen,
        thicknessMm: 20,
        qty: 2,
        role: "frame",
        notes: "ติดแนบใต้ชั้นกลางและใต้แผ่นบน ถอยจากขอบหน้า 3 cm เพื่อกันไม้แอ่น",
      },
    ];
    const extraShoppingList: ShoppingListItem[] = [
      {
        id: "hv-oc-cleat-wood",
        name: "ไม้คานเสริมกำลังรับน้ำหนัก 2×4 cm",
        category: "wood",
        spec: `ตัดขนาด ${fmtCm(cleatLen)} cm จำนวน 2 เส้น`,
        qty: 2,
        unit: "เส้น",
        priceMinThb: 45,
        priceMaxThb: 85,
      },
      {
        id: "hv-oc-brackets",
        name: "ฉากเหล็กเข้ามุมภายใน 4×4 cm พร้อมสกรู",
        category: "hardware",
        spec: "ยึด 4 มุมด้านใน (บน 2 + ใต้ชั้นกลาง 2)",
        qty: 4,
        unit: "ตัว",
        priceMinThb: 18,
        priceMaxThb: 32,
      },
    ];
    const extraStep: ChecklistStep = {
      id: "hv-step-reinforce",
      phase: "join",
      title: "เสริมแรงรับน้ำหนักสูง: คานรับใต้ชั้น–แผ่นบน และฉากเหล็ก 4 มุม",
      detail: `ทากาวและยิงสกรูติดไม้คานสัน 2×4 cm (ยาว ${fmtCm(cleatLen)} cm) แนบใต้แผ่นบนและใต้ชั้นกลาง โดยถอยจากขอบหน้า 3 cm จากนั้นยึดฉากเหล็กเข้ามุมภายใน 4 จุด (ใต้แผ่นบน 2 มุม และใต้ชั้นกลาง 2 มุม) เพื่อป้องกันการแอ่นและแรงโยก`,
      highlightPartIds: [cleatId, "part_shelf", "part_top_bottom"].filter((id) =>
        id === cleatId || baseCutList.some((p) => p.id === id)
      ),
      assembly3d: {
        stage: "reinforce_heavy",
        glueInstruction: "ทากาวลาเท็กซ์ด้านบนไม้คานเสริม 2×4 cm ก่อนกดแนบใต้แผ่นบน–ชั้นกลาง",
        fastenerSpec: "คานเสริม 2 เส้น + ฉากเหล็กมุม 4×4 cm (4 ตัว) + สกรู M4×30mm",
        drillingGuides: [
          {
            boardName: "ใต้แผ่นบนและใต้ชั้นกลาง (คานเสริม 2×4 cm)",
            fromEdgeX: "วางชิดระหว่างแผ่นข้างซ้าย–ขวา",
            fromEdgeY: "ห่างขอบหน้าตู้ 3 cm",
            holeCount: "เส้นละ 3 จุด (ซ้าย–กลาง–ขวา)",
            drillSpec: "เจาะนำ Ø3 mm · สกรู M4×30mm",
          },
          {
            boardName: "ฉากเหล็กเข้ามุมภายใน 4 มุม",
            fromEdgeX: "แนบชิดแผ่นข้างซ้าย–ขวา",
            fromEdgeY: "ห่างขอบหน้าตู้ 6 cm (หลบแนวคาน)",
            holeCount: "มุมละ 2 รู (รวม 8 รู)",
            drillSpec: "สกรูสั้น M4×16mm (ระวังไม่ให้ทะลุผิว)",
          },
        ],
      },
    };
    return { extraCutList, extraShoppingList, extraStep };
  }

  if (item.category === "seating") {
    const legH = Math.max(200, hMm - 25);
    const legD = Math.round(dMm * 0.88);
    const midCm = fmtCm(wMm / 2);
    const centerLegId = "hv-wb-center-leg";
    const extraCutList: CutListItem[] = [
      {
        id: centerLegId,
        partName: "แผงขาค้ำกลางเสริมรับน้ำหนัก",
        material: matName,
        widthMm: Math.min(legD, legH),
        lengthMm: Math.max(legD, legH),
        thicknessMm: 25,
        qty: 1,
        role: "leg",
        notes: `ตั้งตรงกึ่งกลางความยาวม้านั่ง (${midCm} cm จากปลายซ้าย–ขวา) เชื่อมคานคู่หน้า–หลังและคานล่าง`,
      },
    ];
    const extraShoppingList: ShoppingListItem[] = [
      {
        id: "hv-wb-leg-wood",
        name: "ไม้แผงขาค้ำกลางหนา 25 mm",
        category: "wood",
        spec: `ขนาด ${fmtCm(legD)}×${fmtCm(legH)} cm จำนวน 1 แผ่น`,
        qty: 1,
        unit: "แผ่น",
        priceMinThb: 180,
        priceMaxThb: 290,
      },
      {
        id: "hv-wb-brackets",
        name: "ฉากเหล็กหนา 5×5 cm (เสริมใต้ที่นั่ง)",
        category: "hardware",
        spec: "เพิ่มอีก 4 ตัวบริเวณแผงขาค้ำกลางและปลายคาน",
        qty: 4,
        unit: "ชิ้น",
        priceMinThb: 22,
        priceMaxThb: 38,
      },
    ];
    const extraStep: ChecklistStep = {
      id: "hv-step-reinforce",
      phase: "join",
      title: "เสริมแรงรับน้ำหนักสูง: แผงขาค้ำกลางและฉากเหล็กเพิ่ม 4 ตัว",
      detail: `วางแผงขาค้ำกลางหนา 25 mm ที่กึ่งกลางความยาวม้านั่ง (${midCm} cm จากปลายซ้าย–ขวา) ยึดเชื่อมเข้ากับคานรับใต้ที่นั่งหน้า–หลังและคานขวางล่าง จากนั้นเพิ่มฉากเหล็ก 5×5 cm อีก 4 ตัวใต้แผ่นที่นั่งเพื่อกระจายแรงกดเมื่อนั่งพร้อมกัน 2–3 คน`,
      highlightPartIds: [centerLegId, "wb-b-seat", "wb-b-apron"].filter((id) =>
        id === centerLegId || baseCutList.some((p) => p.id === id)
      ),
      assembly3d: {
        stage: "reinforce_heavy",
        fastenerSpec: "แผงขาค้ำกลาง 1 แผ่น + ฉากเหล็ก 5×5 cm (4 ตัว) + สกรู M4×45mm",
        drillingGuides: [
          {
            boardName: "แผงขาค้ำกลาง (ใต้แผ่นที่นั่ง)",
            fromEdgeX: `ห่างปลายซ้ายและขวาของที่นั่ง ${midCm} cm`,
            fromEdgeY: "ห่างขอบหน้า–หลังที่นั่ง 6 cm",
            holeCount: "ฉากเหล็กซ้าย–ขวาฝั่งละ 2 ตัว",
            drillSpec: "สกรูสั้นไม่เกิน 2 cm (กันทะลุหน้าไม้ 25 mm)",
          },
        ],
      },
    };
    return { extraCutList, extraShoppingList, extraStep };
  }

  if (item.category === "desk") {
    const beamLen = Math.max(200, wMm - 100);
    const beamId = "hv-dk-beam";
    const extraCutList: CutListItem[] = [
      {
        id: beamId,
        partName: "คานเสริมใต้โครงโต๊ะยาวตลอดแนว",
        material: matName,
        widthMm: 30,
        lengthMm: beamLen,
        thicknessMm: 30,
        qty: 1,
        role: "frame",
        notes: "ยึดใต้แผ่นล่างโครงลิ้นชัก ถอยจากขอบหน้า 20 cm เพื่อป้องกันท็อปโต๊ะแอ่นกลาง",
      },
    ];
    const extraShoppingList: ShoppingListItem[] = [
      {
        id: "hv-dk-beam-wood",
        name: "คานไม้/เหล็กเสริมใต้โครงโต๊ะ 3×3 cm",
        category: "wood",
        spec: `ยาว ${fmtCm(beamLen)} cm จำนวน 1 เส้น`,
        qty: 1,
        unit: "เส้น",
        priceMinThb: 95,
        priceMaxThb: 180,
      },
      {
        id: "hv-dk-brackets",
        name: "ฉากเหล็กเข้ามุมโครงขา 4×4 cm",
        category: "hardware",
        spec: "ยึดมุมด้านในโครงขาซ้าย–ขวาเข้าใต้โครงโต๊ะ",
        qty: 4,
        unit: "ตัว",
        priceMinThb: 20,
        priceMaxThb: 35,
      },
      {
        id: "hv-dk-slide-upgrade",
        name: "ส่วนต่างอัปเกรดรางลูกปืนรุ่นหนา (รับ 45 kg)",
        category: "hardware",
        spec: "อัปเกรดรางลิ้นชัก 2 คู่ เป็นเหล็กหนา 1.2 mm",
        qty: 2,
        unit: "คู่",
        priceMinThb: 120,
        priceMaxThb: 210,
      },
    ];
    const extraStep: ChecklistStep = {
      id: "hv-step-reinforce",
      phase: "join",
      title: "เสริมแรงรับน้ำหนักสูง: คานเสริมใต้โครงโต๊ะและฉากเหล็กโครงขา",
      detail: `ติดตั้งคานเสริม 3×3 cm (ยาว ${fmtCm(beamLen)} cm) แนบใต้แผ่นล่างโครงช่องลิ้นชัก ถอยจากขอบหน้า 20 cm แล้วยึดฉากเหล็ก 4×4 cm เพิ่ม 4 จุดบริเวณมุมด้านในของโครงขาซ้าย–ขวา ช่วยกันท็อปโต๊ะแอ่นเมื่อวางจอคู่หรืออุปกรณ์หนัก พร้อมอัปเกรดรางลิ้นชักเป็นรุ่นรับน้ำหนัก 45 kg`,
      highlightPartIds: [beamId, "dk-b-apron-bot", "dk-b-leg"].filter((id) =>
        id === beamId || baseCutList.some((p) => p.id === id)
      ),
      assembly3d: {
        stage: "reinforce_heavy",
        fastenerSpec: "คานเสริม 3×3 cm (1 เส้น) + ฉากเหล็กมุม 4×4 cm (4 ตัว)",
        drillingGuides: [
          {
            boardName: "ใต้แผ่นล่างโครงช่องลิ้นชัก (คานเสริม)",
            fromEdgeX: "เว้นจากขอบซ้าย–ขวา 5 cm",
            fromEdgeY: "ห่างจากขอบหน้าโครงโต๊ะ 20 cm",
            holeCount: "4–5 จุดตลอดแนวคาน",
            drillSpec: "เจาะนำ Ø3 mm · สกรู M4×40mm",
          },
          {
            boardName: "มุมด้านในโครงขาซ้าย–ขวา",
            fromEdgeX: "แนบชิดคานบนโครงขา",
            fromEdgeY: "ห่างขอบหน้า–หลังโครงขา 6 cm",
            holeCount: "ขาละ 2 ตัว (รวม 4 ตัว)",
            drillSpec: "สกรู M4×25mm",
          },
        ],
      },
    };
    return { extraCutList, extraShoppingList, extraStep };
  }

  // Double-door cabinet
  const cabCleatLen = Math.max(100, wMm - 34);
  const cabCleatId = "hv-sc-cleat";
  const extraCutList: CutListItem[] = [
    {
      id: cabCleatId,
      partName: "ไม้คานสันรับใต้ชั้นกลาง",
      material: matName,
      widthMm: 35,
      lengthMm: cabCleatLen,
      thicknessMm: 20,
      qty: 1,
      role: "frame",
      notes: "ติดแนบใต้ชั้นกลาง ถอยจากขอบหน้าตู้ 4 cm เพื่อกันชั้นแอ่น",
    },
  ];
  const extraShoppingList: ShoppingListItem[] = [
    {
      id: "hv-sc-cleat-wood",
      name: "ไม้คานเสริมใต้ชั้นกลาง 2×3.5 cm",
      category: "wood",
      spec: `ยาว ${fmtCm(cabCleatLen)} cm จำนวน 1 เส้น`,
      qty: 1,
      unit: "เส้น",
      priceMinThb: 40,
      priceMaxThb: 75,
    },
    {
      id: "hv-sc-brackets",
      name: "ฉากเหล็กเข้ามุมภายใน 4×4 cm พร้อมสกรู",
      category: "hardware",
      spec: "เสริมความแข็งแรงโครงตู้ 4 มุมด้านใน",
      qty: 4,
      unit: "ตัว",
      priceMinThb: 18,
      priceMaxThb: 32,
    },
  ];
  const extraStep: ChecklistStep = {
    id: "hv-step-reinforce",
    phase: "join",
    title: "เสริมแรงรับน้ำหนักสูง: คานสันรับใต้ชั้นกลางและฉากเหล็ก 4 มุม",
    detail: `ทากาวและขันสกรูยึดไม้คานสัน 2×3.5 cm (ยาว ${fmtCm(cabCleatLen)} cm) ใต้แผ่นชั้นกลาง โดยถอยจากขอบหน้า 4 cm เพื่อหลบฐานบานพับถ้วย จากนั้นยึดฉากเหล็ก 4×4 cm ด้านในตู้ 4 มุม (บน 2 + ล่าง 2) เพื่อรองรับน้ำหนักของใช้มากขึ้น`,
    highlightPartIds: [cabCleatId, "sc-b-shelf", "sc-b-top"].filter((id) =>
      id === cabCleatId || baseCutList.some((p) => p.id === id)
    ),
    assembly3d: {
      stage: "reinforce_heavy",
      glueInstruction: "ทากาวลาเท็กซ์ด้านบนไม้คานสันก่อนยิงยึดใต้แผ่นชั้นกลาง",
      fastenerSpec: "คานสันใต้ชั้น (1 เส้น) + ฉากเหล็กเข้ามุม 4×4 cm (4 ตัว)",
      drillingGuides: [
        {
          boardName: "ใต้แผ่นชั้นกลาง (คานสัน 2×3.5 cm)",
          fromEdgeX: "ชิดขอบซ้าย–ขวาของแผ่นชั้น",
          fromEdgeY: "ห่างขอบหน้าแผ่นชั้น 4 cm (หลบบานพับ)",
          holeCount: "3 จุด (ซ้าย–กลาง–ขวา)",
          drillSpec: "เจาะนำ Ø3 mm · สกรู M4×30mm",
        },
        {
          boardName: "มุมด้านในโครงตู้ 4 มุม",
          fromEdgeX: "แนบชิดแผงข้างซ้าย–ขวา",
          fromEdgeY: "ห่างขอบหน้าตู้ 7 cm",
          holeCount: "มุมละ 2 รู (รวม 8 รู)",
          drillSpec: "สกรูสั้น M4×14mm (ไม่ทะลุไม้อัด 15 mm)",
        },
      ],
    },
  };
  return { extraCutList, extraShoppingList, extraStep };
}

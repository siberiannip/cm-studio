import type {
  ChecklistStep,
  CutListItem,
  DimensionsMm,
  DrillingGuide,
  FurnitureItem,
  MaterialOption,
  ShoppingListItem,
  TierPlan,
} from "@cm-studio/shared";

export interface DowelSpec {
  diameterMm: number;
  lengthMm: number;
  faceDepthMm: number;
  endDepthMm: number;
}

export function getDowelSpec(thicknessMm: number): DowelSpec {
  if (thicknessMm <= 15) {
    return { diameterMm: 6, lengthMm: 30, faceDepthMm: 10, endDepthMm: 22 };
  }
  if (thicknessMm <= 22) {
    return { diameterMm: 8, lengthMm: 30, faceDepthMm: 12, endDepthMm: 20 };
  }
  return { diameterMm: 10, lengthMm: 40, faceDepthMm: 15, endDepthMm: 27 };
}

export function getGrooveDepthMm(thicknessMm: number): number {
  return thicknessMm >= 20 ? 8 : 6;
}

export function resolveModelKind(
  item: Pick<FurnitureItem, "slug" | "category">
):
  | "wall-shelf"
  | "open-cabinet"
  | "wood-bench"
  | "sample-cabinet"
  | "desk-with-drawer"
  | "bedside-nightstand"
  | "shoe-storage-bench"
  | "coffee-table" {
  switch (item.slug) {
    case "wall-shelf":
      return "wall-shelf";
    case "open-cabinet-40x30x54":
      return "open-cabinet";
    case "wood-bench":
      return "wood-bench";
    case "sample-cabinet":
      return "sample-cabinet";
    case "desk-with-drawer":
      return "desk-with-drawer";
    case "bedside-nightstand":
      return "bedside-nightstand";
    case "shoe-storage-bench":
      return "shoe-storage-bench";
    case "coffee-table":
      return "coffee-table";
    default:
      if (item.category === "storage") return "wall-shelf";
      if (item.category === "seating") return "wood-bench";
      if (item.category === "desk") return "desk-with-drawer";
      if (item.category === "table") return "coffee-table";
      return "sample-cabinet";
  }
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(2).replace(/\.?0+$/, "");
}

function fmtCm1(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function getEdgeOffsetsMm(spanMm: number, count: number): number[] {
  const margin = Math.min(60, Math.round(spanMm * 0.2));
  if (count <= 2) return [margin, Math.max(margin + 10, spanMm - margin)];
  return [margin, Math.round(spanMm / 2), Math.max(margin + 10, spanMm - margin)];
}

export function applyParametricStandardPlan(
  item: FurnitureItem,
  tierPlan: TierPlan,
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null,
  screwsPerEdge: number
): { cutList: CutListItem[]; checklist: ChecklistStep[] } {
  const kind = resolveModelKind(item);
  const { widthMm: W, depthMm: D, heightMm: H } = dims;
  const tMat = selectedMaterial?.thicknessMm;

  if (kind === "open-cabinet") {
    const t = tMat ?? 18;
    const tBack = 9;
    const backRecess = 10;
    const innerW = Math.max(50, W - 2 * t);
    const innerH = Math.max(50, H - 2 * t);
    const shelfD = Math.max(50, D - tBack - backRecess);
    const midY = Math.round(H / 2);
    const backOffsetFromRear = backRecess + tBack / 2;
    const frameXs = getEdgeOffsetsMm(D, screwsPerEdge);
    const shelfXs = getEdgeOffsetsMm(shelfD, screwsPerEdge);
    const backYs = [Math.round(H * 0.25), Math.round(H * 0.75)];

    const cutList: CutListItem[] = tierPlan.cutList.map((part) => {
      if (part.id === "part_side") {
        return {
          ...part,
          material: selectedMaterial ? selectedMaterial.nameTh : part.material,
          widthMm: D,
          lengthMm: H,
          thicknessMm: t,
          notes: `ครอบบน–ล่าง · เจาะผ่าน Ø4.5mm ยึดบน–ล่าง และชั้นกลางที่สูง ${fmtCm1(midY)} cm`,
        };
      }
      if (part.id === "part_top_bottom") {
        return {
          ...part,
          material: selectedMaterial ? selectedMaterial.nameTh : part.material,
          widthMm: D,
          lengthMm: innerW,
          thicknessMm: t,
          notes: `W - (2 × ${t}mm) = ${fmtCm1(innerW)} cm`,
        };
      }
      if (part.id === "part_shelf") {
        return {
          ...part,
          material: selectedMaterial ? selectedMaterial.nameTh : part.material,
          widthMm: shelfD,
          lengthMm: innerW,
          thicknessMm: t,
          notes: `D - ${tBack}mm (แผ่นหลัง) - 1 cm (เว้นถอย) = ${fmtCm1(shelfD)} cm`,
        };
      }
      if (part.id === "part_back") {
        return {
          ...part,
          widthMm: innerW,
          lengthMm: innerH,
          thicknessMm: tBack,
          notes: "เว้นถอยจากขอบหลังตู้เข้ามา 1 cm",
        };
      }
      return { ...part };
    });

    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "assemble_frame") {
        const g: DrillingGuide = {
          boardName: "แผ่นข้างซ้าย–ขวา (ยึดบน–ล่าง)",
          operationKind: "screw",
          faceSide: "ผิวด้านนอกแผ่นข้าง",
          refEdge1Name: "ขอบหน้า",
          fromEdgeX: `ห่างขอบหน้า ${frameXs.map(fmtCm1).join(", ")} cm`,
          refEdge2Name: "ขอบบนและขอบล่าง",
          fromEdgeY: `ห่างขอบบนและขอบล่าง ${fmtCm(t / 2)} cm (กึ่งกลางไม้ ${t} mm)`,
          depthSpec: `เจาะผ่านทะลุแผ่นข้าง ${t} mm · เจาะนำสันไม้ลึก 2.5 cm`,
          holeCount: `มุมละ ${screwsPerEdge} จุด (รวม ${screwsPerEdge * 4} จุด)`,
          drillSpec: "เจาะผ่าน Ø4.5 mm + เจาะนำ Ø3 mm · สกรู M4×45mm",
          boardWidthMm: D,
          boardLengthMm: H,
          axisXLabel: `ความลึก ${fmtCm1(D)} cm`,
          axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
          markers: [
            ...frameXs.map((x, i) => ({
              kind: "hole" as const,
              xMm: x,
              yMm: t / 2,
              diameterMm: 4.5,
              label: i === 0 ? `${fmtCm1(x)}×${fmtCm(t / 2)}` : undefined,
            })),
            ...frameXs.map((x) => ({
              kind: "hole" as const,
              xMm: x,
              yMm: H - t / 2,
              diameterMm: 4.5,
            })),
          ],
        };
        return {
          ...step,
          detail: `วางแผ่นซ้าย–ขวาครอบแผ่นบน–ล่างให้ได้มุมฉาก 90° เจาะผ่านแผ่นข้าง Ø4.5 mm และเจาะนำ Ø3 mm ที่สันไม้ ยิงสกรูด้านละ ${screwsPerEdge} ตัว (รวม ${screwsPerEdge * 4} ตัว)`,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `สกรูเกลียวปล่อย M4×45mm — ด้านละ ${screwsPerEdge} ตัว (รวม ${screwsPerEdge * 4} ตัว)`,
            drillingGuides: [g],
          },
        };
      }
      if (step.assembly3d?.stage === "install_back") {
        const g: DrillingGuide = {
          boardName: "แผ่นข้างซ้าย–ขวา (ยึดขอบแผ่นหลัง)",
          operationKind: "screw",
          faceSide: "ผิวด้านนอกแผ่นข้าง",
          refEdge1Name: "ขอบหลังตู้",
          fromEdgeX: `ห่างขอบหลังตู้ ${fmtCm(backOffsetFromRear)} cm (เว้นถอย 1 cm + ครึ่งความหนา 9 mm)`,
          refEdge2Name: "ขอบล่างตู้",
          fromEdgeY: `ห่างขอบล่าง ${backYs.map(fmtCm1).join(" cm และ ")} cm`,
          depthSpec: `เจาะผ่านแผ่นข้าง ${t} mm · ยิงเข้าขอบแผ่นหลัง 1.7 cm`,
          holeCount: "ข้างละ 2 จุด (รวม 4 จุด)",
          drillSpec: "เจาะผ่าน Ø4 mm · สกรู/ตะปูลม M4×35mm",
          boardWidthMm: D,
          boardLengthMm: H,
          axisXLabel: `ความลึก ${fmtCm1(D)} cm`,
          axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
          markers: backYs.map((y, i) => ({
            kind: "hole" as const,
            xMm: D - backOffsetFromRear,
            yMm: y,
            diameterMm: 4,
            label: i === 0 ? `${fmtCm(backOffsetFromRear)} จากหลัง` : undefined,
          })),
        };
        return {
          ...step,
          detail: `จับฉากทแยงมุมให้เท่ากันทั้ง 2 ด้าน แล้วสวมแผ่นหลังไม้อัด 9 mm (${fmtCm1(innerW)}×${fmtCm1(innerH)} cm) เว้นถอยจากขอบหลังตู้เข้ามา 1 cm ยิงยึดล็อกฉากก่อนใส่ชั้นกลาง`,
          assembly3d: { ...step.assembly3d, drillingGuides: [g] },
        };
      }
      if (step.assembly3d?.stage === "install_shelf") {
        const sideGuide: DrillingGuide = {
          boardName: "แผ่นข้างซ้าย–ขวา (ยึดชั้นกลาง)",
          operationKind: "screw",
          faceSide: "ผิวด้านนอกแผ่นข้าง",
          refEdge1Name: "ขอบหน้า",
          fromEdgeX: `ห่างขอบหน้า ${shelfXs.map(fmtCm1).join(", ")} cm`,
          refEdge2Name: "ขอบล่างตู้",
          fromEdgeY: `ห่างขอบล่าง ${fmtCm1(midY)} cm (กึ่งกลางความสูงตู้)`,
          depthSpec: `เจาะผ่าน ${t} mm · เจาะนำสันชั้นกลางลึก 2.5 cm`,
          holeCount: `ฝั่งละ ${screwsPerEdge} จุด (รวม ${screwsPerEdge * 2} จุด)`,
          drillSpec: "เจาะผ่าน Ø4.5 mm + เจาะนำ Ø3 mm · สกรู M4×45mm",
          boardWidthMm: D,
          boardLengthMm: H,
          axisXLabel: `ความลึก ${fmtCm1(D)} cm`,
          axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
          markers: shelfXs.map((x, i) => ({
            kind: "hole" as const,
            xMm: x,
            yMm: midY,
            diameterMm: 4.5,
            label: i === 0 ? `${fmtCm1(x)}×${fmtCm1(midY)}` : undefined,
          })),
        };
        const backX1 = Math.round(innerW * 0.2);
        const backX2 = innerW - backX1;
        const backY = Math.round(innerH / 2);
        const backGuide: DrillingGuide = {
          boardName: "แผ่นหลัง (ยึดเข้าสันชั้นกลาง)",
          operationKind: "screw",
          faceSide: "ผิวด้านหลังตู้",
          refEdge1Name: "ขอบซ้าย–ขวาแผ่นหลัง",
          fromEdgeX: `ห่างขอบซ้ายและขวาข้างละ ${fmtCm1(backX1)} cm (20% ของความกว้างในตู้)`,
          refEdge2Name: "ขอบล่างแผ่นหลัง",
          fromEdgeY: `ห่างขอบล่างแผ่นหลัง ${fmtCm1(backY)} cm (ตรงแนวกึ่งกลางชั้น)`,
          depthSpec: `เจาะผ่านแผ่นหลัง ${tBack} mm · เข้าสันชั้นกลาง 3.1 cm`,
          holeCount: "2 จุด",
          drillSpec: "เจาะนำ Ø3 mm · สกรูเกลียวปล่อย M4×40mm",
          boardWidthMm: innerW,
          boardLengthMm: innerH,
          axisXLabel: `กว้าง ${fmtCm1(innerW)} cm`,
          axisYLabel: `สูง ${fmtCm1(innerH)} cm`,
          markers: [
            { kind: "hole", xMm: backX1, yMm: backY, diameterMm: 4, label: `${fmtCm1(backX1)}×${fmtCm1(backY)}` },
            { kind: "hole", xMm: backX2, yMm: backY, diameterMm: 4 },
          ],
        };
        return {
          ...step,
          title: `ทากาวและยึดชั้นวางตรงกลาง (สูง ${fmtCm1(midY)} cm)`,
          detail: `ทากาวที่สันขอบซ้าย–ขวาของชั้นกลาง วางที่ความสูง ${fmtCm1(midY)} cm อ้างอิงชิดแผ่นหลังที่ล็อกฉากแล้ว ยิงสกรูเจาะผ่านฝั่งละ ${screwsPerEdge} ตัว และยิงจากแผ่นหลังเข้าสันชั้นกลาง 2 ตัว`,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `สกรูเกลียวปล่อย M4×45mm (ข้างละ ${screwsPerEdge} ตัว) + M4×40mm (จากหลัง 2 ตัว)`,
            drillingGuides: [sideGuide, backGuide],
          },
        };
      }
      return step;
    });

    return { cutList, checklist };
  }

  if (kind === "sample-cabinet") {
    const t = tMat ?? 15;
    const tBack = 6;
    const outerGap = 2;
    const centerGap = 4;
    const carcassD = Math.max(120, D - t - 2);
    const innerW = Math.max(80, W - 2 * t);
    const shelfD = Math.max(80, carcassD - 18);
    const doorW = Math.max(60, Math.round((W - outerGap * 2 - centerGap) / 2));
    const doorH = Math.max(120, H - outerGap * 2);
    const backW = Math.max(80, W - 4);
    const backH = Math.max(120, H - 4);
    const frameXs = getEdgeOffsetsMm(carcassD, Math.max(3, screwsPerEdge));
    const hingeY = Math.round(H * 0.12);
    const shelfPinY = Math.round(H / 2 - t / 2 - 4);

    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "sc-b-side") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: carcassD, lengthMm: H, thicknessMm: t };
      }
      if (part.id === "sc-b-top") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: carcassD, lengthMm: innerW, thicknessMm: t, notes: `W - (2 × ${fmtCm(t)} cm) = ${fmtCm1(innerW)} cm` };
      }
      if (part.id === "sc-b-shelf") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: shelfD, lengthMm: Math.max(60, innerW - 2), thicknessMm: t };
      }
      if (part.id === "sc-b-back") {
        return { ...part, widthMm: backW, lengthMm: backH, thicknessMm: tBack };
      }
      if (part.id === "sc-b-door") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: doorW, lengthMm: doorH, thicknessMm: t };
      }
      return { ...part };
    });

    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "assemble_frame") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "แผงข้างซ้าย–ขวา (ยึดแผ่นบน–ล่าง)",
                operationKind: "screw" as const,
                faceSide: "ผิวด้านนอกแผงข้าง",
                refEdge1Name: "ขอบหน้า",
                fromEdgeX: `ห่างขอบหน้า ${frameXs.map(fmtCm1).join(", ")} cm`,
                refEdge2Name: "ขอบบนและขอบล่าง",
                fromEdgeY: `ห่างขอบบนและขอบล่าง ${fmtCm(t / 2)} cm (กึ่งกลางไม้ ${t} mm)`,
                depthSpec: `เจาะผ่านทะลุแผงข้าง ${t} mm · เจาะนำสันไม้ลึก 2.5 cm`,
                holeCount: `มุมละ ${frameXs.length} จุด (รวม ${frameXs.length * 4} จุด)`,
                drillSpec: "เจาะผ่าน Ø4.5 mm + เจาะนำ Ø3 mm · สกรู M4×40mm",
                boardWidthMm: carcassD,
                boardLengthMm: H,
                axisXLabel: `ความลึก ${fmtCm1(carcassD)} cm`,
                axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
                markers: [
                  ...frameXs.map((x, i) => ({
                    kind: "hole" as const,
                    xMm: x,
                    yMm: t / 2,
                    diameterMm: 4.5,
                    label: i === 0 ? `${fmtCm1(x)}×${fmtCm(t / 2)}` : undefined,
                  })),
                  ...frameXs.map((x) => ({
                    kind: "hole" as const,
                    xMm: x,
                    yMm: H - t / 2,
                    diameterMm: 4.5,
                  })),
                ],
              },
            ],
          },
        };
      }
      if (step.assembly3d?.stage === "install_shelf") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "ด้านในแผงข้างซ้าย–ขวา (รูเสียบปุ่มรับชั้น)",
                operationKind: "dowel" as const,
                faceSide: "ผิวด้านในแผงข้าง",
                refEdge1Name: "ขอบหน้า",
                fromEdgeX: `ห่างขอบหน้า 6 cm และ ${fmtCm1(carcassD - 78)} cm`,
                refEdge2Name: "ขอบล่างตู้",
                fromEdgeY: `ห่างขอบล่างตู้ ${fmtCm1(shelfPinY)} cm`,
                depthSpec: `ลึก 1 cm (ระวังไม่ให้ทะลุแผงข้าง ${t} mm)`,
                holeCount: "ข้างละ 2 รู (รวม 4 รู)",
                drillSpec: "ดอกสว่าน Ø5 mm ลึก 1 cm",
                boardWidthMm: carcassD,
                boardLengthMm: H,
                axisXLabel: `ความลึก ${fmtCm1(carcassD)} cm`,
                axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
                markers: [
                  { kind: "hole" as const, xMm: 60, yMm: shelfPinY, diameterMm: 5, label: `6×${fmtCm1(shelfPinY)}` },
                  { kind: "hole" as const, xMm: Math.max(90, carcassD - 78), yMm: shelfPinY, diameterMm: 5 },
                ],
              },
            ],
          },
        };
      }
      if (step.assembly3d?.stage === "install_doors") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "ด้านหลังหน้าบานซ้าย–ขวา (หลุมถ้วย)",
                operationKind: "hinge" as const,
                faceSide: "ผิวด้านหลังหน้าบาน",
                refEdge1Name: "ขอบด้านบานพับ",
                fromEdgeX: "ห่างขอบด้านบานพับ 2.2 cm (ศูนย์กลางหลุมมาตรฐาน 7 หุน)",
                refEdge2Name: "ขอบบนและขอบล่างบาน",
                fromEdgeY: `ห่างขอบบนและขอบล่างบาน ${fmtCm1(hingeY)} cm`,
                depthSpec: `ลึก 1.2 cm (เหลือเนื้อหน้าบาน ${Math.max(2, t - 12)} mm)`,
                holeCount: "บานละ 2 หลุม (รวม 4 หลุม)",
                drillSpec: "ดอก Forstner Ø35 mm ลึก 1.2 cm",
                boardWidthMm: doorW,
                boardLengthMm: doorH,
                axisXLabel: `กว้างบาน ${fmtCm1(doorW)} cm`,
                axisYLabel: `สูงบาน ${fmtCm1(doorH)} cm`,
                markers: [
                  { kind: "hole" as const, xMm: 22, yMm: hingeY, diameterMm: 35, label: `Ø35 (2.2×${fmtCm1(hingeY)})` },
                  { kind: "hole" as const, xMm: 22, yMm: Math.max(hingeY + 60, doorH - hingeY), diameterMm: 35 },
                ],
              },
              {
                boardName: "ด้านในแผงข้าง (ฐานบานพับ)",
                operationKind: "hinge" as const,
                faceSide: "ผิวด้านในแผงข้าง",
                refEdge1Name: "ขอบหน้าแผงข้าง",
                fromEdgeX: "ห่างขอบหน้าแผงข้าง 3.7 cm",
                refEdge2Name: "ขอบบนและขอบล่างตู้",
                fromEdgeY: `ห่างขอบบนและขอบล่างตู้ ${fmtCm1(hingeY)} cm`,
                depthSpec: "สกรูฐานบานพับลึก 1.3 cm",
                holeCount: "ข้างละ 2 ฐาน (รวม 4 ฐาน)",
                drillSpec: "สกรูฐานบานพับ M4×16mm (ยิงนำ 1+1 ตัวก่อนปรับแนว)",
                boardWidthMm: carcassD,
                boardLengthMm: H,
                axisXLabel: `ความลึก ${fmtCm1(carcassD)} cm`,
                axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
                markers: [
                  { kind: "hole" as const, xMm: 37, yMm: hingeY, diameterMm: 5, label: `3.7×${fmtCm1(hingeY)}` },
                  { kind: "hole" as const, xMm: 37, yMm: Math.max(hingeY + 60, H - hingeY), diameterMm: 5 },
                ],
              },
            ],
          },
        };
      }
      return step;
    });

    return { cutList, checklist };
  }

  if (kind === "wall-shelf") {
    const t = tMat ?? 20;
    const arm = Math.min(150, Math.round(D * 0.72));
    const bx = Math.round(W * 0.16);
    const y1 = Math.round(arm * 0.32);
    const y2 = Math.round(arm * 0.78);
    const underY = Math.round(arm * 0.65);

    const cutList = tierPlan.cutList.map((part) => ({
      ...part,
      material: selectedMaterial ? selectedMaterial.nameTh : part.material,
      widthMm: D,
      lengthMm: W,
      thicknessMm: t,
      notes: `ขัดลบคมขอบหน้า · ติดฉากเหล็กห่างขอบซ้าย–ขวาข้างละ ${fmtCm1(bx)} cm`,
    }));

    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "drill_wall") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "ผนัง (ตำแหน่งฉากเหล็กตัว L ซ้าย–ขวา)",
                operationKind: "wall_anchor" as const,
                faceSide: "ผิวผนังหน้างาน",
                refEdge1Name: "ปลายซ้าย–ขวาของแนวชั้น",
                fromEdgeX: `ห่างปลายซ้าย–ขวาข้างละ ${fmtCm1(bx)} cm`,
                refEdge2Name: "ระดับใต้แผ่นชั้นวาง",
                fromEdgeY: `รูบนห่างใต้แผ่นชั้น ${fmtCm1(y1)} cm · รูล่างห่าง ${fmtCm1(y2)} cm`,
                depthSpec: "ลึก 4 cm (ผนังปูน) · พุกร่มเหล็ก Ø8 mm สำหรับผนังเบา",
                holeCount: "ข้างละ 2 รู (รวม 4 รู)",
                drillSpec: "ดอกเจาะปูน Ø6 mm ลึก 4 cm + พุกพลาสติก Ø6mm",
                boardWidthMm: W,
                boardLengthMm: Math.max(150, arm + 20),
                axisXLabel: `แนวชั้น ${fmtCm1(W)} cm`,
                axisYLabel: `ระยะใต้ชั้น ${fmtCm1(Math.max(150, arm + 20))} cm`,
                markers: [
                  { kind: "hole" as const, xMm: bx, yMm: y1, diameterMm: 6, label: `${fmtCm1(bx)}×${fmtCm1(y1)}` },
                  { kind: "hole" as const, xMm: bx, yMm: y2, diameterMm: 6 },
                  { kind: "hole" as const, xMm: W - bx, yMm: y1, diameterMm: 6 },
                  { kind: "hole" as const, xMm: W - bx, yMm: y2, diameterMm: 6 },
                ],
              },
            ],
          },
        };
      }
      if (step.assembly3d?.stage === "install_shelf") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "ใต้แผ่นชั้นวางไม้ (ยึดฉากเหล็ก)",
                operationKind: "screw" as const,
                faceSide: "ผิวด้านใต้แผ่นชั้น",
                refEdge1Name: "ขอบซ้าย–ขวาแผ่นชั้น",
                fromEdgeX: `ห่างขอบซ้ายและขวาข้างละ ${fmtCm1(bx)} cm`,
                refEdge2Name: "ขอบหลังแผ่นชั้น",
                fromEdgeY: `ห่างขอบหลังแผ่นชั้น ${fmtCm1(underY)} cm`,
                depthSpec: `ลึกไม่เกิน ${fmtCm1(Math.max(10, t - 6))} cm (กันทะลุหน้าไม้ ${t} mm)`,
                holeCount: "ฉากละ 2 จุด (รวม 4 จุด)",
                drillSpec: `สกรูสั้นไม่เกิน ${fmtCm1(Math.max(12, t - 4))} cm`,
                boardWidthMm: W,
                boardLengthMm: D,
                axisXLabel: `กว้าง ${fmtCm1(W)} cm`,
                axisYLabel: `ลึก ${fmtCm1(D)} cm`,
                markers: [
                  { kind: "hole" as const, xMm: bx, yMm: underY, diameterMm: 4, label: `${fmtCm1(bx)}×${fmtCm1(underY)}` },
                  { kind: "hole" as const, xMm: W - bx, yMm: underY, diameterMm: 4 },
                ],
              },
            ],
          },
        };
      }
      return step;
    });

    return { cutList, checklist };
  }

  if (kind === "wood-bench") {
    const t = tMat ?? 25;
    const legH = Math.max(180, H - t);
    const legD = Math.round(D * 0.88);
    const legInsetX = Math.round(W * 0.12);
    const spanW = Math.max(150, W - 2 * legInsetX - t);
    const railH = Math.min(80, Math.round(legH * 0.2));
    const apronOffset = Math.round(15 + t / 2);
    const stretcherFromBottom = Math.min(Math.round(120 + railH / 2), Math.round(legH * 0.36));

    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "wb-b-seat") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: D, lengthMm: W, thicknessMm: t };
      }
      if (part.id === "wb-b-leg") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: legD, lengthMm: legH, thicknessMm: t };
      }
      if (part.id === "wb-b-apron" || part.id === "wb-b-stretcher") {
        return { ...part, material: selectedMaterial ? selectedMaterial.nameTh : part.material, widthMm: railH, lengthMm: spanW, thicknessMm: t };
      }
      return { ...part };
    });

    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "glue_frame") {
        const y1 = Math.round(railH * 0.28);
        const y2 = Math.round(railH * 0.72);
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "แผงขาตั้งซ้าย–ขวา (ยึดคานคู่หน้า–หลัง)",
                operationKind: "screw" as const,
                faceSide: "ผิวด้านนอกแผงขา",
                refEdge1Name: "ขอบหน้า–หลังแผงขา",
                fromEdgeX: `ห่างขอบหน้าและขอบหลังแผงขา ${fmtCm(apronOffset)} cm`,
                refEdge2Name: "ขอบบนแผงขา",
                fromEdgeY: `ห่างขอบบนแผงขา ${fmtCm1(y1)} cm และ ${fmtCm1(y2)} cm`,
                depthSpec: `เจาะผ่าน ${t} mm · เจาะนำปลายคานลึก 2.5 cm`,
                holeCount: "มุมละ 2 จุด (รวม 8 จุด)",
                drillSpec: "เจาะผ่าน Ø4.5 mm + เจาะนำ Ø3 mm · สกรู 2 นิ้ว",
                boardWidthMm: legD,
                boardLengthMm: legH,
                axisXLabel: `ลึก ${fmtCm1(legD)} cm`,
                axisYLabel: `สูง ${fmtCm1(legH)} cm`,
                markers: [
                  { kind: "hole" as const, xMm: apronOffset, yMm: y1, diameterMm: 4.5, label: `${fmtCm(apronOffset)}×${fmtCm1(y1)}` },
                  { kind: "hole" as const, xMm: apronOffset, yMm: y2, diameterMm: 4.5 },
                  { kind: "hole" as const, xMm: legD - apronOffset, yMm: y1, diameterMm: 4.5 },
                  { kind: "hole" as const, xMm: legD - apronOffset, yMm: y2, diameterMm: 4.5 },
                ],
              },
            ],
          },
        };
      }
      if (step.assembly3d?.stage === "assemble_frame") {
        const y1 = Math.max(20, legH - stretcherFromBottom - Math.round(railH * 0.22));
        const y2 = Math.max(20, legH - stretcherFromBottom + Math.round(railH * 0.22));
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [
              {
                boardName: "แผงขาตั้งซ้าย–ขวา (ยึดคานขวางล่าง)",
                operationKind: "screw" as const,
                faceSide: "ผิวด้านนอกแผงขา",
                refEdge1Name: "ขอบหน้า–หลังแผงขา",
                fromEdgeX: `ห่างขอบหน้า–หลัง ${fmtCm1(legD / 2)} cm (กึ่งกลางแผงขา)`,
                refEdge2Name: "ขอบล่างแผงขา",
                fromEdgeY: `ห่างขอบล่าง ${fmtCm1(legH - y2)} cm และ ${fmtCm1(legH - y1)} cm`,
                depthSpec: `เจาะผ่าน ${t} mm · เจาะนำปลายคานลึก 2.5 cm`,
                holeCount: "ข้างละ 2 จุด (รวม 4 จุด)",
                drillSpec: "เจาะผ่าน Ø4.5 mm + เจาะนำ Ø3 mm · สกรู 2 นิ้ว",
                boardWidthMm: legD,
                boardLengthMm: legH,
                axisXLabel: `ลึก ${fmtCm1(legD)} cm`,
                axisYLabel: `สูง ${fmtCm1(legH)} cm`,
                markers: [
                  { kind: "hole" as const, xMm: legD / 2, yMm: y1, diameterMm: 4.5 },
                  { kind: "hole" as const, xMm: legD / 2, yMm: y2, diameterMm: 4.5 },
                ],
              },
            ],
          },
        };
      }
      return step;
    });

    return { cutList, checklist };
  }

  if (kind === "bedside-nightstand") {
    const t = tMat ?? 18;
    const tBack = 9;
    const tDr = 15;
    const tBot = 6;
    const backRecess = 10;
    const legH = Math.min(180, Math.max(120, Math.round(H * 0.27)));
    const boxH = Math.max(260, H - legH);
    const innerW = Math.max(160, W - 2 * t);
    const innerH = Math.max(200, boxH - 2 * t);
    const shelfD = Math.max(180, D - tBack - backRecess);
    const slideLen = Math.min(400, Math.max(250, Math.floor((D - 50) / 50) * 50));
    const drBoxW = Math.max(120, innerW - 27);
    const drEndLen = Math.max(90, drBoxW - 2 * tDr);
    const cutList = tierPlan.cutList.map((part) => {
      const matName = selectedMaterial ? selectedMaterial.nameTh : part.material;
      if (part.id === "bn-side") return { ...part, material: matName, widthMm: D, lengthMm: boxH, thicknessMm: t };
      if (part.id === "bn-top-bot") return { ...part, material: matName, widthMm: D, lengthMm: innerW, thicknessMm: t };
      if (part.id === "bn-divider") return { ...part, material: matName, widthMm: shelfD, lengthMm: innerW, thicknessMm: t };
      if (part.id === "bn-back") return { ...part, widthMm: innerW, lengthMm: innerH, thicknessMm: tBack };
      if (part.id === "bn-leg") return { ...part, lengthMm: legH };
      if (part.id === "bn-leg-rail") return { ...part, lengthMm: Math.max(180, W - 116) };
      if (part.id === "bn-leg-side") return { ...part, lengthMm: Math.max(140, D - 118) };
      if (part.id === "bn-dr-front") return { ...part, material: matName, widthMm: 136, lengthMm: Math.max(120, innerW - 4), thicknessMm: t };
      if (part.id === "bn-dr-side") return { ...part, lengthMm: slideLen, thicknessMm: tDr };
      if (part.id === "bn-dr-end") return { ...part, lengthMm: drEndLen, thicknessMm: tDr, notes: `กว้างรวมกล่อง ${fmtCm1(drBoxW)} cm (หักราง 2.7 cm จากช่อง ${fmtCm1(innerW)} cm)` };
      if (part.id === "bn-dr-bot") return { ...part, widthMm: slideLen - 4, lengthMm: drBoxW - 4, thicknessMm: tBot };
      return { ...part };
    });
    return { cutList, checklist: tierPlan.checklist };
  }

  if (kind === "shoe-storage-bench") {
    const t = tMat ?? 18;
    const tSeat = tMat ? Math.max(20, tMat) : 25;
    const tBack = 9;
    const sideH = Math.max(280, H - tSeat);
    const carcassD = Math.max(220, D - 20);
    const innerW = Math.max(300, W - 2 * t - 20);
    const innerH = Math.max(200, sideH - 60 - t);
    const shelfW = Math.max(120, Math.round((innerW - t) / 2));
    const shelfD = Math.max(160, carcassD - tBack - 10);
    const cutList = tierPlan.cutList.map((part) => {
      const matName = selectedMaterial ? selectedMaterial.nameTh : part.material;
      if (part.id === "sb-seat") return { ...part, material: matName, widthMm: D, lengthMm: W, thicknessMm: tSeat };
      if (part.id === "sb-side") return { ...part, material: matName, widthMm: carcassD, lengthMm: sideH, thicknessMm: t };
      if (part.id === "sb-bottom") return { ...part, material: matName, widthMm: carcassD, lengthMm: innerW, thicknessMm: t };
      if (part.id === "sb-toekick") return { ...part, material: matName, lengthMm: innerW, thicknessMm: t };
      if (part.id === "sb-divider") return { ...part, material: matName, widthMm: shelfD, lengthMm: innerH, thicknessMm: t };
      if (part.id === "sb-shelf") return { ...part, material: matName, widthMm: shelfD, lengthMm: shelfW, thicknessMm: t };
      if (part.id === "sb-back") return { ...part, widthMm: innerW, lengthMm: innerH, thicknessMm: tBack };
      return { ...part };
    });
    return { cutList, checklist: tierPlan.checklist };
  }

  if (kind === "coffee-table") {
    const tTop = tMat ? Math.max(20, tMat) : 25;
    const legH = Math.max(280, H - tTop);
    const overhang = 30;
    const apronLong = Math.max(300, W - 2 * overhang - 90);
    const apronShort = Math.max(200, D - 2 * overhang - 90);
    const shelfW = Math.max(200, D - 2 * overhang - 40);
    const shelfL = Math.max(300, W - 2 * overhang - 30);
    const cutList = tierPlan.cutList.map((part) => {
      const matName = selectedMaterial ? selectedMaterial.nameTh : part.material;
      if (part.id === "ct-top") return { ...part, material: matName, widthMm: D, lengthMm: W, thicknessMm: tTop };
      if (part.id === "ct-leg") return { ...part, lengthMm: legH };
      if (part.id === "ct-apron-long") return { ...part, material: matName, lengthMm: apronLong };
      if (part.id === "ct-apron-short" || part.id === "ct-rail-low") return { ...part, material: matName, lengthMm: apronShort };
      if (part.id === "ct-shelf") return { ...part, material: matName, widthMm: shelfW, lengthMm: shelfL, thicknessMm: tMat ?? 18 };
      return { ...part };
    });
    return { cutList, checklist: tierPlan.checklist };
  }

  // desk-with-drawer parametric standard
  const t = tMat ?? 18;
  const tTop = tMat ? Math.max(18, tMat) : 20;
  const tDr = 15;
  const tBot = 6;
  const apronInnerH = Math.min(110, Math.max(85, Math.round(H * 0.147)));
  const apronD = Math.max(320, D - 20);
  const legH = Math.max(300, H - tTop - apronInnerH - t);
  const legFrameD = Math.max(280, apronD - 40);
  const bayW = Math.max(200, Math.round((W - 3 * t) / 2));
  const slideLen = Math.min(450, Math.max(280, apronD - t - 90));
  const slideClearance = 27; // changmaiindy #053: 26-28 mm total clearance for smooth ball-bearing slides
  const drBoxW = Math.max(120, bayW - slideClearance);
  const drEndLen = Math.max(90, drBoxW - 2 * tDr);
  const drBoxH = Math.max(48, apronInnerH - 28);
  const drFrontW = Math.max(140, bayW - 4);
  const drFrontH = Math.max(60, apronInnerH - 4);

  const cutList = tierPlan.cutList.map((part) => {
    const matName = selectedMaterial ? selectedMaterial.nameTh : part.material;
    if (part.id === "dk-b-top") return { ...part, material: matName, widthMm: D, lengthMm: W, thicknessMm: tTop };
    if (part.id === "dk-b-apron-side") return { ...part, material: matName, widthMm: apronInnerH, lengthMm: apronD, thicknessMm: t };
    if (part.id === "dk-b-divider") return { ...part, material: matName, widthMm: apronInnerH, lengthMm: apronD - t, thicknessMm: t };
    if (part.id === "dk-b-apron-back") return { ...part, material: matName, widthMm: apronInnerH, lengthMm: W - 2 * t, thicknessMm: t };
    if (part.id === "dk-b-apron-bot") return { ...part, material: matName, widthMm: apronD, lengthMm: W, thicknessMm: t };
    if (part.id === "dk-b-leg") return { ...part, lengthMm: legH };
    if (part.id === "dk-b-leg-rail") return { ...part, lengthMm: Math.max(160, legFrameD - 80) };
    if (part.id === "dk-b-leg-tie") return { ...part, lengthMm: Math.max(200, W - 140) };
    if (part.id === "dk-b-dr-front") return { ...part, material: matName, widthMm: drFrontH, lengthMm: drFrontW, thicknessMm: t };
    if (part.id === "dk-b-dr-side") return { ...part, widthMm: drBoxH, lengthMm: slideLen, thicknessMm: tDr };
    if (part.id === "dk-b-dr-back") {
      return {
        ...part,
        widthMm: drBoxH,
        lengthMm: drEndLen,
        thicknessMm: tDr,
        notes: `กล่องกว้างรวม ${fmtCm1(drBoxW)} cm · เผื่อรางรวม 2.7 cm ในช่อง ${fmtCm1(bayW)} cm`,
      };
    }
    if (part.id === "dk-b-dr-bot") return { ...part, widthMm: slideLen - 4, lengthMm: drBoxW - 4, thicknessMm: tBot };
    return { ...part };
  });

  const checklist = tierPlan.checklist.map((step) => {
    if (step.assembly3d?.stage === "install_slides") {
      const m1 = 20;
      const m2 = 20 + Math.round(slideLen * 0.5);
      const m3 = 20 + slideLen - 20;
      return {
        ...step,
        assembly3d: {
          ...step.assembly3d,
          drillingGuides: [
            {
              boardName: "ด้านในแผงข้างและแผงกั้นกลาง (รางตัวนอก)",
              operationKind: "screw" as const,
              faceSide: "ผิวด้านในช่องลิ้นชัก",
              refEdge1Name: "ขอบหน้าโครงโต๊ะ",
              fromEdgeX: "ถอยจากขอบหน้าโครงโต๊ะ 2 cm (เผื่อหน้าบานฝังใน 1.8 cm + 2 mm)",
              refEdge2Name: "พื้นช่องลิ้นชัก",
              fromEdgeY: "กึ่งกลางรางสูงจากพื้นช่องลิ้นชัก 2.8 cm",
              depthSpec: "ยึดรูสล็อตแนวนอน 2 จุดก่อนปรับระดับ แล้วค่อยยิงล็อกเพิ่ม",
              holeCount: "เส้นละ 3 จุด หน้า–กลาง–หลัง (รวม 12 จุด)",
              drillSpec: "สกรูหัวกลมแบน M3.5×16mm (หักความกว้างราง 2.7 cm)",
              boardWidthMm: apronD,
              boardLengthMm: apronInnerH,
              axisXLabel: `ลึก ${fmtCm1(apronD)} cm`,
              axisYLabel: `สูง ${fmtCm1(apronInnerH)} cm`,
              markers: [
                { kind: "hole" as const, xMm: m1, yMm: apronInnerH - 28, diameterMm: 4, label: "ถอย 2 cm" },
                { kind: "hole" as const, xMm: m2, yMm: apronInnerH - 28, diameterMm: 4 },
                { kind: "hole" as const, xMm: m3, yMm: apronInnerH - 28, diameterMm: 4 },
              ],
            },
          ],
        },
      };
    }
    return step;
  });

  return { cutList, checklist };
}

export function applyCraftJoinery(
  item: FurnitureItem,
  tierPlan: TierPlan,
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null,
  screwsPerEdge: number
): TierPlan {
  const kind = resolveModelKind(item);
  const { widthMm: W, depthMm: D, heightMm: H } = dims;

  if (kind === "open-cabinet") {
    const t = selectedMaterial?.thicknessMm ?? 18;
    const tBack = 9;
    const backRecess = 10;
    const dowel = getDowelSpec(t);
    const grooveD = getGrooveDepthMm(t);
    const innerW = Math.max(50, W - 2 * t);
    const innerH = Math.max(50, H - 2 * t);
    const shelfD = Math.max(50, D - tBack - backRecess);
    const shelfLenCraft = innerW + 2 * grooveD;
    const backWCraft = innerW + 2 * grooveD;
    const backHCraft = innerH + 2 * grooveD;
    const midY = Math.round(H / 2);
    const dowelXs = getEdgeOffsetsMm(D, Math.max(2, screwsPerEdge));
    const backGrooveX = D - backRecess - tBack;

    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "part_side") {
        return {
          ...part,
          notes: `โหมดประณีต: เจาะเดือย Ø${dowel.diameterMm}mm บน–ล่าง + เซาะร่อง Dado ชั้นกลางลึก ${grooveD}mm + เซาะร่องแผ่นหลัง ${tBack}×${grooveD}mm`,
        };
      }
      if (part.id === "part_top_bottom") {
        return {
          ...part,
          notes: `โหมดประณีต: เจาะเดือย Ø${dowel.diameterMm}mm ที่สันขอบซ้าย–ขวา (ลึก ${dowel.endDepthMm}mm) + เซาะร่องแผ่นหลังลึก ${grooveD}mm`,
        };
      }
      if (part.id === "part_shelf") {
        return {
          ...part,
          widthMm: shelfD,
          lengthMm: shelfLenCraft,
          notes: `โหมดประณีต: เผื่อสอดเข้า Dado 2 ฝั่ง (+2×${grooveD}mm = +${fmtCm(2 * grooveD)} cm) = ${fmtCm1(shelfLenCraft)} cm`,
        };
      }
      if (part.id === "part_back") {
        return {
          ...part,
          widthMm: backWCraft,
          lengthMm: backHCraft,
          notes: `โหมดประณีต: เผื่อสอดเข้าร่องเซาะ 4 ด้าน (+2×${grooveD}mm) = ${fmtCm1(backWCraft)}×${fmtCm1(backHCraft)} cm`,
        };
      }
      return part;
    });

    const shoppingList: ShoppingListItem[] = tierPlan.shoppingList
      .filter((s) => s.id !== "oc-screw")
      .concat([
        {
          id: "craft-oc-dowels",
          name: `เดือยไม้กลมร่องเกลียว Ø${dowel.diameterMm}×${dowel.lengthMm}mm`,
          category: "hardware",
          spec: `สำหรับเข้าโครง 4 มุม (เผื่อเสีย ~20%)`,
          qty: dowelXs.length * 4 + 4,
          unit: "ตัว",
          priceMinThb: 3,
          priceMaxThb: 5,
        },
        {
          id: "craft-oc-glue-extra",
          name: "กาวลาเท็กซ์งานไม้ (เพิ่มสำหรับเดือยและร่อง)",
          category: "adhesive",
          spec: "500g คุณภาพสูงสำหรับเข้าไม้ไร้สกรู",
          qty: 1,
          unit: "ขวด",
          priceMinThb: 95,
          priceMaxThb: 145,
        },
      ]);

    const sideDowelGuide: DrillingGuide = {
      boardName: "แผ่นข้างซ้าย–ขวา (รูเดือยบน–ล่าง)",
      operationKind: "dowel",
      faceSide: "ผิวด้านในแผ่นข้าง",
      refEdge1Name: "ขอบหน้า",
      fromEdgeX: `ห่างขอบหน้า ${dowelXs.map(fmtCm1).join(", ")} cm`,
      refEdge2Name: "ขอบบนและขอบล่าง",
      fromEdgeY: `ห่างขอบบนและขอบล่าง ${fmtCm(t / 2)} cm (กึ่งกลางไม้ ${t} mm)`,
      depthSpec: `ลึก ${fmtCm(dowel.faceDepthMm)} cm (เหลือเนื้อผิวด้านนอก ${t - dowel.faceDepthMm} mm ห้ามทะลุ)`,
      holeCount: `มุมละ ${dowelXs.length} รู (รวม ${dowelXs.length * 4} รู)`,
      drillSpec: `ดอกสว่านไม้ปลายแหลม Ø${dowel.diameterMm} mm + ตัวกั้นความลึก`,
      boardWidthMm: D,
      boardLengthMm: H,
      axisXLabel: `ความลึก ${fmtCm1(D)} cm`,
      axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
      markers: [
        ...dowelXs.map((x, i) => ({
          kind: "hole" as const,
          xMm: x,
          yMm: t / 2,
          diameterMm: dowel.diameterMm,
          label: i === 0 ? `Ø${dowel.diameterMm} (${fmtCm1(x)}×${fmtCm(t / 2)})` : undefined,
        })),
        ...dowelXs.map((x) => ({
          kind: "hole" as const,
          xMm: x,
          yMm: H - t / 2,
          diameterMm: dowel.diameterMm,
        })),
      ],
    };

    const endDowelGuide: DrillingGuide = {
      boardName: "แผ่นบน–แผ่นล่าง (รูเดือยที่สันขอบ)",
      operationKind: "dowel",
      faceSide: "สันขอบซ้ายและขวา",
      refEdge1Name: "ขอบหน้า",
      fromEdgeX: `ห่างขอบหน้า ${dowelXs.map(fmtCm1).join(", ")} cm`,
      refEdge2Name: "ขอบผิวบนแผ่น",
      fromEdgeY: `ห่างผิวบน ${fmtCm(t / 2)} cm (กึ่งกลางความหนาไม้ ${t} mm)`,
      depthSpec: `ลึก ${fmtCm(dowel.endDepthMm)} cm (เผื่อช่องกาว 2 mm กันเดือยยันก้น)`,
      holeCount: `สันละ ${dowelXs.length} รู (รวม ${dowelXs.length * 4} รู)`,
      drillSpec: `ดอกสว่านไม้ Ø${dowel.diameterMm} mm + จิ๊กตั้งฉากเจาะสันไม้`,
      boardWidthMm: D,
      boardLengthMm: t,
      axisXLabel: `ความลึก ${fmtCm1(D)} cm`,
      axisYLabel: `หนา ${t} mm`,
      markers: dowelXs.map((x, i) => ({
        kind: "hole" as const,
        xMm: x,
        yMm: t / 2,
        diameterMm: dowel.diameterMm,
        label: i === 0 ? `Ø${dowel.diameterMm}` : undefined,
      })),
    };

    const dadoGuide: DrillingGuide = {
      boardName: "แผ่นข้างซ้าย–ขวา (ร่อง Dado ชั้นกลางและร่องแผ่นหลัง)",
      operationKind: "dado",
      faceSide: "ผิวด้านในแผ่นข้าง",
      refEdge1Name: "ขอบหน้าและขอบหลัง",
      fromEdgeX: `ร่องชั้นกลางเริ่มจากขอบหน้าถึงหน้าแนวแผ่นหลัง (${fmtCm1(shelfD)} cm) · ร่องแผ่นหลังห่างขอบหลัง ${fmtCm(backRecess)} cm`,
      refEdge2Name: "ขอบล่างตู้",
      fromEdgeY: `ขอบล่างร่องชั้นกลางห่างขอบล่าง ${fmtCm1(midY - t / 2)} cm (กึ่งกลางที่ ${fmtCm1(midY)} cm)`,
      depthSpec: `ร่องชั้นกลางกว้าง ${t} mm ลึก ${grooveD} mm · ร่องแผ่นหลังกว้าง ${tBack} mm ลึก ${grooveD} mm`,
      holeCount: "แผ่นข้างละ 2 ร่อง (รวม 4 ร่อง)",
      drillSpec: `ดอกเราเตอร์ตรง Ø${tBack} mm / Ø${t} mm หรือใบเลื่อยโต๊ะตั้งสูง ${grooveD} mm`,
      boardWidthMm: D,
      boardLengthMm: H,
      axisXLabel: `ความลึก ${fmtCm1(D)} cm`,
      axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
      markers: [
        {
          kind: "groove_h",
          xMm: 0,
          yMm: midY - t / 2,
          grooveWidthMm: t,
          grooveLengthMm: shelfD,
          label: `Dado ชั้นกลาง (${fmtCm1(midY - t / 2)} cm)`,
        },
        {
          kind: "groove_v",
          xMm: backGrooveX,
          yMm: t,
          grooveWidthMm: tBack,
          grooveLengthMm: innerH,
          label: `ร่องหลัง ${fmtCm(backRecess)} cm`,
        },
      ],
    };

    const checklist: ChecklistStep[] = [
      {
        id: "oc-c1-glue-dowels",
        phase: "cut",
        title: `เจาะรูเดือย Ø${dowel.diameterMm}mm และเซาะร่อง Dado / แผ่นหลัง`,
        detail: `ใช้จิ๊กเจาะเดือยไม้ Ø${dowel.diameterMm} mm ที่ผิวด้านในแผ่นข้าง (ลึก ${fmtCm(dowel.faceDepthMm)} cm) และสันแผ่นบน–ล่าง (ลึก ${fmtCm(dowel.endDepthMm)} cm) จากนั้นเซาะร่อง Dado รับชั้นกลางและร่องสอดแผ่นหลังลึก ${grooveD} mm`,
        tip: "ทากาวและทดลองสวมแห้ง (Dry-fit) ทุกแผ่นก่อนลงกาวจริง เพื่อเช็กมุมฉากและระยะบ่าเดือยให้แนบสนิท · ห้ามใช้ตะไบถูแป้นบ่าเดือย",
        highlightPartIds: ["part_side", "part_top_bottom"],
        assembly3d: {
          stage: "glue_frame",
          glueInstruction: `ทากาวลาเท็กซ์ในรูเดือย Ø${dowel.diameterMm}mm และตลอดแนวร่อง Dado / ร่องแผ่นหลัง`,
          fastenerSpec: `เดือยไม้กลม Ø${dowel.diameterMm}×${dowel.lengthMm}mm (${dowelXs.length * 4} ตัว) — ไร้สกรูโชว์`,
          drillingGuides: [sideDowelGuide, endDowelGuide, dadoGuide],
        },
      },
      {
        id: "oc-c2-assemble-carcass",
        phase: "join",
        title: "ทากาวสวมโครงบน–ล่างด้วยเดือยไม้ (หนีบแคลมป์ตึงมือ)",
        detail: `ทากาวในรูเดือยและบ่าไม้ สอดเดือย Ø${dowel.diameterMm} mm ประกบแผ่นข้างซ้าย–ขวาเข้ากับแผ่นบน–ล่าง จับฉากทแยงมุมให้เท่ากัน (อย่ายังหนีบแน่นจนดัดไม้โก่ง)`,
        tip: "หนีบแคลมป์แค่ตึงมือให้กาวปลิ้นเล็กน้อย แล้วเช็ดกาวส่วนเกินด้วยผ้าหมาดทันที",
        highlightPartIds: ["part_side", "part_top_bottom"],
        assembly3d: {
          stage: "assemble_frame",
          fastenerSpec: `เดือยไม้กลม Ø${dowel.diameterMm}×${dowel.lengthMm}mm — ไม่มีสกรูโผล่ด้านนอก`,
          drillingGuides: [sideDowelGuide, endDowelGuide],
        },
      },
      {
        id: "oc-c3-slot-back",
        phase: "join",
        title: "สอดแผ่นหลัง 9 mm เข้าร่องเซาะเพื่อล็อกฉาก",
        detail: `สไลด์แผ่นหลัง (${fmtCm1(backWCraft)}×${fmtCm1(backHCraft)} cm) เข้าตามร่องเซาะ 9×${grooveD} mm เว้นถอย 1 cm จากขอบหลังตู้ ทากาวบางๆ ที่ก้นร่องเพื่อล็อกฉากทั้ง 4 ด้านก่อนใส่ชั้นกลาง`,
        highlightPartIds: ["part_back"],
        assembly3d: {
          stage: "install_back",
          glueInstruction: "ทากาวบางๆ ในร่องสอดแผ่นหลัง 9 mm รอบด้าน",
          fastenerSpec: `เข้าลิ้นร่องเซาะ ${tBack}×${grooveD} mm — ไม่ต้องยิงสกรูขอบข้าง`,
          drillingGuides: [dadoGuide],
        },
      },
      {
        id: "oc-c4-slot-shelf",
        phase: "join",
        title: `สไลด์ชั้นกลางเข้าร่อง Dado (สูง ${fmtCm1(midY)} cm)`,
        detail: `ทากาวบางๆ ในร่อง Dado ด้านซ้าย–ขวา แล้วสไลด์ชั้นกลาง (${fmtCm1(shelfLenCraft)}×${fmtCm1(shelfD)} cm) เข้าจากด้านหน้าจนชิดแนวแผ่นหลัง หนีบแคลมป์ประคองจนกาวเซ็ตตัว`,
        highlightPartIds: ["part_shelf"],
        assembly3d: {
          stage: "install_shelf",
          glueInstruction: `ทากาวในร่อง Dado กว้าง ${t} mm ลึก ${grooveD} mm`,
          fastenerSpec: `ร่อง Dado รับน้ำหนักเต็มความลึก (${grooveD} mm ต่อข้าง) — ไร้สกรู`,
          drillingGuides: [dadoGuide],
        },
      },
      {
        id: "oc-c5-finish",
        phase: "finish",
        title: "เช็ดกาว ขัดลบคม และเคลือบผิว",
        detail: "ปล่อยกาวเซ็ตตัวอย่างน้อย 6–8 ชม. (รับแรงเต็มที่ 24 ชม.) จากนั้นขัด #180 → #240 ลบคมสันขอบและเคลือบผิวตามต้องการ",
        highlightPartIds: ["part_side", "part_top_bottom", "part_shelf", "part_back"],
        assembly3d: { stage: "complete" },
      },
    ];

    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: `โหมดประณีต: เดือยไม้กลม Ø${dowel.diameterMm}mm + ร่อง Dado/เซาะหลังลึก ${grooveD}mm (ไร้สกรูโชว์)`,
      minRecommendedWorkshop: "full_shop",
      estimatedHours: Number((tierPlan.estimatedHours + 2).toFixed(1)),
      overview: `ยกระดับงานประกอบตู้ 5 ด้านแบบไร้สกรูโชว์ ใช้เดือยไม้กลม Ø${dowel.diameterMm} mm ยึดโครงบน–ล่าง และเซาะร่อง Dado/แผ่นหลังลึก ${grooveD} mm`,
      cutList,
      shoppingList,
      checklist,
    };
  }

  if (kind === "sample-cabinet") {
    const t = selectedMaterial?.thicknessMm ?? 15;
    const tBack = 6;
    const dowel = getDowelSpec(t);
    const rabbetD = 6;
    const carcassD = Math.max(120, D - t - 2);
    const innerW = Math.max(80, W - 2 * t);
    const backW = innerW + 2 * rabbetD;
    const backH = Math.max(80, H - 2 * t) + 2 * rabbetD;
    const dowelXs = getEdgeOffsetsMm(carcassD, Math.max(3, screwsPerEdge));
    const midPinY = Math.round(H / 2 - t / 2 - 4);
    const pinYs = [midPinY - 32, midPinY, midPinY + 32];

    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "sc-b-side") {
        return { ...part, notes: `โหมดประณีต: เจาะเดือย Ø${dowel.diameterMm}mm บน–ล่าง + บังใบ Rabbet แผ่นหลัง ${tBack}×${rabbetD}mm` };
      }
      if (part.id === "sc-b-top") {
        return { ...part, notes: `โหมดประณีต: เจาะเดือย Ø${dowel.diameterMm}mm สันซ้าย–ขวา + บังใบ Rabbet หลัง ${tBack}×${rabbetD}mm` };
      }
      if (part.id === "sc-b-back") {
        return {
          ...part,
          widthMm: backW,
          lengthMm: backH,
          notes: `โหมดประณีต: ฝังเข้าร่องบังใบ Rabbet ลึก ${rabbetD}mm รอบด้าน = ${fmtCm1(backW)}×${fmtCm1(backH)} cm`,
        };
      }
      return part;
    });

    const shoppingList = tierPlan.shoppingList.concat([
      {
        id: "craft-sc-dowels",
        name: `เดือยไม้กลม Ø${dowel.diameterMm}×${dowel.lengthMm}mm`,
        category: "hardware",
        spec: "สำหรับเข้าโครง 4 ด้านแบบซ่อนหัวสกรู",
        qty: dowelXs.length * 4 + 4,
        unit: "ตัว",
        priceMinThb: 3,
        priceMaxThb: 5,
      },
      {
        id: "craft-sc-glue",
        name: "กาวลาเท็กซ์งานไม้คุณภาพสูง",
        category: "adhesive",
        spec: "500g สำหรับงานเดือยและร่องบังใบ",
        qty: 1,
        unit: "ขวด",
        priceMinThb: 95,
        priceMaxThb: 145,
      },
    ]);

    const sideDowelGuide: DrillingGuide = {
      boardName: "แผงข้างซ้าย–ขวา (รูเดือยบน–ล่าง)",
      operationKind: "dowel",
      faceSide: "ผิวด้านในแผงข้าง",
      refEdge1Name: "ขอบหน้า",
      fromEdgeX: `ห่างขอบหน้า ${dowelXs.map(fmtCm1).join(", ")} cm`,
      refEdge2Name: "ขอบบนและขอบล่าง",
      fromEdgeY: `ห่างขอบบนและขอบล่าง ${fmtCm(t / 2)} cm (กึ่งกลางไม้ ${t} mm)`,
      depthSpec: `ลึก ${fmtCm(dowel.faceDepthMm)} cm (เหลือเนื้อผิวด้านนอก ${t - dowel.faceDepthMm} mm)`,
      holeCount: `มุมละ ${dowelXs.length} รู (รวม ${dowelXs.length * 4} รู)`,
      drillSpec: `ดอกสว่านไม้ Ø${dowel.diameterMm} mm + ตัวกั้นความลึก`,
      boardWidthMm: carcassD,
      boardLengthMm: H,
      axisXLabel: `ความลึก ${fmtCm1(carcassD)} cm`,
      axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
      markers: [
        ...dowelXs.map((x, i) => ({
          kind: "hole" as const,
          xMm: x,
          yMm: t / 2,
          diameterMm: dowel.diameterMm,
          label: i === 0 ? `Ø${dowel.diameterMm}` : undefined,
        })),
        ...dowelXs.map((x) => ({
          kind: "hole" as const,
          xMm: x,
          yMm: H - t / 2,
          diameterMm: dowel.diameterMm,
        })),
      ],
    };

    const rabbetGuide: DrillingGuide = {
      boardName: "แผงข้างซ้าย–ขวา (ร่องบังใบ Rabbet แผ่นหลัง)",
      operationKind: "rabbet",
      faceSide: "ผิวด้านในชิดขอบหลัง",
      refEdge1Name: "ขอบหลังแผงข้าง",
      fromEdgeX: "ชิดขอบหลัง (0 cm) กินเข้ามาลึก 6 mm",
      refEdge2Name: "ขอบบนถึงขอบล่าง",
      fromEdgeY: "ตลอดแนวความสูงจากขอบบนถึงขอบล่าง",
      depthSpec: `กว้าง ${tBack} mm × ลึก ${rabbetD} mm (ฝังแผ่นหลังเสมอขอบหลัง)`,
      holeCount: "รอบขอบหลัง 4 ด้าน",
      drillSpec: `ดอกเราเตอร์บังใบ (Rabbet bit) หรือโต๊ะเลื่อย`,
      boardWidthMm: carcassD,
      boardLengthMm: H,
      axisXLabel: `ความลึก ${fmtCm1(carcassD)} cm`,
      axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
      markers: [
        {
          kind: "rabbet_edge",
          xMm: carcassD - rabbetD,
          yMm: 0,
          grooveWidthMm: rabbetD,
          grooveLengthMm: H,
          label: `Rabbet 6×6 mm`,
        },
      ],
    };

    const pinGuide: DrillingGuide = {
      boardName: "ด้านในแผงข้างซ้าย–ขวา (รูชั้นปรับได้ 3 ระดับ)",
      operationKind: "dowel",
      faceSide: "ผิวด้านในแผงข้าง",
      refEdge1Name: "ขอบหน้า",
      fromEdgeX: `ห่างขอบหน้า 6 cm และ ${fmtCm1(carcassD - 78)} cm`,
      refEdge2Name: "ขอบล่างตู้",
      fromEdgeY: `ห่างขอบล่าง ${pinYs.map(fmtCm1).join(", ")} cm (ระยะห่างขั้นละ 3.2 cm)`,
      depthSpec: `ลึก 1 cm (ห้ามทะลุแผงข้าง ${t} mm)`,
      holeCount: "ข้างละ 6 รู (ปรับสูง–ต่ำได้ 3 ระดับ)",
      drillSpec: "ดอกสว่าน Ø5 mm + แผ่นจิ๊กรูชั้น 32 mm",
      boardWidthMm: carcassD,
      boardLengthMm: H,
      axisXLabel: `ความลึก ${fmtCm1(carcassD)} cm`,
      axisYLabel: `ความสูง ${fmtCm1(H)} cm`,
      markers: pinYs.flatMap((y) => [
        { kind: "hole" as const, xMm: 60, yMm: y, diameterMm: 5 },
        { kind: "hole" as const, xMm: Math.max(90, carcassD - 78), yMm: y, diameterMm: 5 },
      ]),
    };

    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "glue_frame") {
        return {
          ...step,
          title: `เจาะรูเดือย Ø${dowel.diameterMm}mm และเซาะบังใบ Rabbet รอบขอบหลัง`,
          detail: `เจาะเดือย Ø${dowel.diameterMm} mm ที่ผิวด้านในแผงข้าง (ลึก ${fmtCm(dowel.faceDepthMm)} cm) และสันบน–ล่าง (ลึก ${fmtCm(dowel.endDepthMm)} cm) พร้อมเซาะบังใบ Rabbet 6×6 mm ชิดขอบหลัง`,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `เดือยไม้ Ø${dowel.diameterMm}×${dowel.lengthMm}mm + ร่องบังใบ Rabbet 6×6mm`,
            drillingGuides: [sideDowelGuide, rabbetGuide],
          },
        };
      }
      if (step.assembly3d?.stage === "assemble_frame") {
        return {
          ...step,
          title: "ทากาวสวมโครงกล่องตู้ด้วยเดือยไม้ (ไร้สกรูโชว์)",
          detail: `ทากาวและสอดเดือยไม้ Ø${dowel.diameterMm} mm ประกบโครง 4 ด้าน เช็กเส้นทแยงมุมให้เท่ากันและหนีบแคลมป์ประคอง`,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `เดือยไม้กลม Ø${dowel.diameterMm}×${dowel.lengthMm}mm (${dowelXs.length * 4} ตัว)`,
            drillingGuides: [sideDowelGuide],
          },
        };
      }
      if (step.assembly3d?.stage === "install_back") {
        return {
          ...step,
          title: "วางแผ่นหลัง 6 mm ฝังในร่องบังใบ Rabbet ล็อกฉาก",
          detail: `ทากาวบางๆ ในร่องบังใบ 6×6 mm วางแผ่นหลัง (${fmtCm1(backW)}×${fmtCm1(backH)} cm) ให้จมเสมอขอบหลังตู้ ยึดด้วยตะปูลม F15 หรือสกรูสั้นในแนวบังใบ`,
          assembly3d: {
            ...step.assembly3d,
            glueInstruction: "ทากาวบางๆ ในร่องบังใบ 6×6 mm รอบขอบหลัง",
            drillingGuides: [rabbetGuide],
          },
        };
      }
      if (step.assembly3d?.stage === "install_shelf") {
        return {
          ...step,
          title: "เจาะรูชั้นปรับระดับ 3 ระดับ (ระบบ 32 mm) และวางแผ่นชั้น",
          assembly3d: {
            ...step.assembly3d,
            drillingGuides: [pinGuide],
          },
        };
      }
      return step;
    });

    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: `โหมดประณีต: เดือยไม้กลม Ø${dowel.diameterMm}mm + บังใบ Rabbet แผ่นหลัง 6×6mm + รูชั้นปรับ 3 ระดับ`,
      minRecommendedWorkshop: "full_shop",
      estimatedHours: Number((tierPlan.estimatedHours + 2.5).toFixed(1)),
      overview: `โครงตู้บานคู่ไร้สกรูโชว์ด้านข้าง ใช้เดือยไม้ Ø${dowel.diameterMm} mm ฝังแผ่นหลังเข้าร่องบังใบ Rabbet เสมอขอบ และเจาะรูชั้นปรับได้ 3 ระดับ`,
      cutList,
      shoppingList,
      checklist,
    };
  }

  if (kind === "wall-shelf") {
    const t = selectedMaterial?.thicknessMm ?? 20;
    const rodCount = W > 1000 ? 3 : 2;
    const rodInset = Math.round(W * 0.16);
    const rodXs =
      rodCount === 3
        ? [rodInset, Math.round(W / 2), W - rodInset]
        : [rodInset, W - rodInset];

    const cutList = tierPlan.cutList.map((part) => ({
      ...part,
      notes: `โหมดประณีต: เจาะสันหลัง Ø10mm ลึก 10 cm จำนวน ${rodCount} รู (ซ่อนแกนเหล็กแขวนลอย ไร้ฉากเหล็ก)`,
    }));

    const shoppingList = tierPlan.shoppingList
      .filter((s) => s.id !== "ws-b-bracket")
      .concat([
        {
          id: "craft-ws-rods",
          name: "แกนเหล็กแขวนชั้นลอยซ่อน Ø10×140mm พร้อมพุก",
          category: "hardware",
          spec: "สอดลึกในสันไม้ 10 cm + ยึดผนัง 4–6 cm",
          qty: rodCount,
          unit: "ชุด",
          priceMinThb: 95,
          priceMaxThb: 145,
        },
      ]);

    const shelfEdgeGuide: DrillingGuide = {
      boardName: "สันหลังแผ่นชั้นวางไม้ (รูสอดแกนเหล็ก)",
      operationKind: "dowel",
      faceSide: "สันขอบด้านหลังแผ่นชั้น",
      refEdge1Name: "ขอบซ้าย–ขวาแผ่นชั้น",
      fromEdgeX: `ห่างขอบซ้าย ${rodXs.map(fmtCm1).join(", ")} cm`,
      refEdge2Name: "ผิวบนแผ่นชั้น",
      fromEdgeY: `ห่างผิวบน ${fmtCm(t / 2)} cm (กึ่งกลางความหนาไม้ ${t} mm)`,
      depthSpec: "ลึก 10 cm (ใช้จิ๊กตั้งฉาก กันดอกสว่านเอียงทะลุผิว)",
      holeCount: `${rodCount} รู`,
      drillSpec: "ดอกสว่านไม้ Ø10 mm แบบยาว (>12 cm)",
      boardWidthMm: W,
      boardLengthMm: Math.max(20, t),
      axisXLabel: `ยาว ${fmtCm1(W)} cm`,
      axisYLabel: `หนา ${t} mm`,
      markers: rodXs.map((x, i) => ({
        kind: "hole" as const,
        xMm: x,
        yMm: t / 2,
        diameterMm: 10,
        label: i === 0 ? `Ø10 (${fmtCm1(x)} cm)` : undefined,
      })),
    };

    const wallGuide: DrillingGuide = {
      boardName: "ผนัง (รูแกนเหล็กแขวนลอย)",
      operationKind: "wall_anchor",
      faceSide: "ผิวผนังหน้างาน",
      refEdge1Name: "ปลายซ้ายแนวชั้น",
      fromEdgeX: `ห่างปลายซ้ายแนวชั้น ${rodXs.map(fmtCm1).join(", ")} cm`,
      refEdge2Name: "เส้นกึ่งกลางระดับชั้นวาง",
      fromEdgeY: "ตรงเส้นระดับน้ำแนวกึ่งกลางความหนาแผ่นชั้น (0 cm จากเส้นกลาง)",
      depthSpec: "ผนังปูนเจาะ Ø10 mm ลึก 6 cm · ผนังเบาต้องยึดเข้าโครงคร่าว/เสาเท่านั้น",
      holeCount: `${rodCount} รู`,
      drillSpec: "ดอกเจาะปูน Ø10 mm + ระดับน้ำจริง",
      boardWidthMm: W,
      boardLengthMm: 120,
      axisXLabel: `แนวชั้น ${fmtCm1(W)} cm`,
      axisYLabel: "แนวระดับกลาง",
      markers: rodXs.map((x, i) => ({
        kind: "hole" as const,
        xMm: x,
        yMm: 60,
        diameterMm: 10,
        label: i === 0 ? `${fmtCm1(x)} cm` : undefined,
      })),
    };

    const checklist: ChecklistStep[] = [
      {
        id: "ws-c1-prep",
        phase: "cut",
        title: "เจาะรูสันหลังแผ่นชั้น Ø10mm (สำหรับแกนเหล็กแขวนลอย)",
        detail: `ใช้จิ๊กตั้งฉากเจาะสันหลังแผ่นชั้น Ø10 mm ลึก 10 cm จำนวน ${rodCount} รู ให้ตรงแนวกึ่งกลางความหนาไม้ (${fmtCm(t / 2)} cm) ขัดลบคมและเคลือบผิวให้เสร็จ`,
        tip: "ต้องเจาะให้ได้ฉาก 90° ทั้งแนวนอนและแนวดิ่ง มิฉะนั้นชั้นจะเอียงหรือสวมแกนเหล็กไม่เข้า",
        highlightPartIds: ["ws-b-shelf"],
        assembly3d: {
          stage: "glue_frame",
          fastenerSpec: `แกนเหล็กแขวนลอยซ่อน Ø10×140mm (${rodCount} ตัว)`,
          drillingGuides: [shelfEdgeGuide],
        },
      },
      {
        id: "ws-c2-wall",
        phase: "prep",
        title: "วัดระดับ เจาะผนัง และขันแกนเหล็กแขวนลอย",
        detail: `ตีเส้นระดับน้ำจริงบนผนัง เจาะรู ${rodCount} จุดตรงระยะเดียวกับสันหลังแผ่นชั้น (${rodXs.map(fmtCm1).join(", ")} cm) ใส่พุกและขันแกนเหล็กให้ยื่นออกมา 9.5–10 cm`,
        tip: "ชั้นแขวนลอยรับแรงงัดสูงมาก แนะนำติดตั้งบนผนังปูน/อิฐหรือยึดตรงเสาผนังเท่านั้น",
        assembly3d: {
          stage: "drill_wall",
          fastenerSpec: `แกนเหล็ก Ø10mm (${rodCount} ชุด) — ไม่มีฉากเหล็กโชว์`,
          drillingGuides: [wallGuide],
        },
      },
      {
        id: "ws-c3-slide",
        phase: "join",
        title: "สวมแผ่นชั้นเข้าแกนเหล็กซ่อนและเช็กแนบผนัง",
        detail: "ค่อยๆ เลื่อนแผ่นชั้นไม้สวมเข้ากับแกนเหล็กจนหลังแผ่นแนบสนิทผนัง หยอดซิลิโคนหรือกาว PU เล็กน้อยในรูเพื่อกันชั้นเลื่อนหลุด",
        highlightPartIds: ["ws-b-shelf"],
        assembly3d: {
          stage: "install_shelf",
          fastenerSpec: `สวมแกนเหล็กซ่อน ${rodCount} จุด`,
          drillingGuides: [shelfEdgeGuide],
        },
      },
    ];

    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: `โหมดประณีต: แกนเหล็กแขวนลอยซ่อนในเนื้อไม้ Ø10mm (${rodCount} ชุด ไร้ฉากเหล็ก)`,
      minRecommendedWorkshop: "handheld_power",
      estimatedHours: Number((tierPlan.estimatedHours + 1.5).toFixed(1)),
      overview: `เปลี่ยนจากฉากเหล็กโชว์ด้านล่างเป็นชั้นแขวนลอยสไตล์มินิมอล ซ่อนแกนเหล็ก Ø10 mm ลึก 10 cm เข้าสันหลังแผ่นชั้น`,
      cutList,
      shoppingList,
      checklist,
    };
  }

  if (kind === "wood-bench") {
    const t = selectedMaterial?.thicknessMm ?? 25;
    const dowel = getDowelSpec(t);
    const housingD = 6;
    const legH = Math.max(180, H - t);
    const legD = Math.round(D * 0.88);
    const legInsetX = Math.round(W * 0.12);
    const spanWCraft = Math.max(150, W - 2 * legInsetX - t) + 2 * housingD;
    const railH = Math.min(80, Math.round(legH * 0.2));
    const apronOffset = Math.round(15 + t / 2);
    const stretcherFromBottom = Math.min(Math.round(120 + railH / 2), Math.round(legH * 0.36));
    const yTop1 = Math.round(railH * 0.28);
    const yTop2 = Math.round(railH * 0.72);
    const stY1 = Math.max(20, legH - stretcherFromBottom - Math.round(railH * 0.22));
    const stY2 = Math.max(20, legH - stretcherFromBottom + Math.round(railH * 0.22));

    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "wb-b-leg") {
        return { ...part, notes: `โหมดประณีต: บ่าเซาะร่อง Housing Dado ลึก ${housingD}mm + เดือยไม้ Ø${dowel.diameterMm}mm ด้านในขา` };
      }
      if (part.id === "wb-b-apron") {
        return {
          ...part,
          lengthMm: spanWCraft,
          notes: `โหมดประณีต: เผื่อสอดบ่า Dado (+2×${housingD}mm) = ${fmtCm1(spanWCraft)} cm + ร่อง Z-Clip ด้านในห่างขอบบน 1 cm`,
        };
      }
      if (part.id === "wb-b-stretcher") {
        return {
          ...part,
          lengthMm: spanWCraft,
          notes: `โหมดประณีต: เผื่อสอดบ่า Dado (+2×${housingD}mm) = ${fmtCm1(spanWCraft)} cm`,
        };
      }
      return part;
    });

    const shoppingList = tierPlan.shoppingList
      .filter((s) => s.id !== "wb-b-bracket" && s.id !== "wb-b-screw")
      .concat([
        {
          id: "craft-wb-dowels",
          name: `เดือยไม้กลมร่องเกลียว Ø${dowel.diameterMm}×${dowel.lengthMm}mm`,
          category: "hardware",
          spec: "เดือยคู่ 12 จุด + เผื่อเสีย",
          qty: 16,
          unit: "ตัว",
          priceMinThb: 4,
          priceMaxThb: 7,
        },
        {
          id: "craft-wb-zclips",
          name: "ตัวจับท็อปไม้จริง Z-Clips พร้อมสกรู",
          category: "hardware",
          spec: "ยึดแผ่นที่นั่งให้ยืด–หดตัวได้ตามความชื้น",
          qty: 6,
          unit: "ตัว",
          priceMinThb: 12,
          priceMaxThb: 20,
        },
      ]);

    const legGuide: DrillingGuide = {
      boardName: "แผงขาตั้งซ้าย–ขวา (บ่า Dado + รูเดือยคู่)",
      operationKind: "dado",
      faceSide: "ผิวด้านในแผงขา",
      refEdge1Name: "ขอบหน้า–หลังแผงขา",
      fromEdgeX: `คานบนห่างขอบหน้า–หลัง ${fmtCm(apronOffset)} cm · คานล่างกึ่งกลาง ${fmtCm1(legD / 2)} cm`,
      refEdge2Name: "ขอบบนและขอบล่างแผงขา",
      fromEdgeY: `คานบนห่างขอบบน 0–${fmtCm1(railH)} cm · คานล่างกึ่งกลางสูงจากพื้น ${fmtCm1(stretcherFromBottom)} cm`,
      depthSpec: `บ่าเซาะลึก ${housingD} mm · รูเดือย Ø${dowel.diameterMm} mm ลึก ${fmtCm(dowel.faceDepthMm)} cm`,
      holeCount: "ข้างละ 3 บ่า + 6 รูเดือย",
      drillSpec: `เราเตอร์เซาะบ่า ${t}×${housingD} mm + ดอก Ø${dowel.diameterMm} mm`,
      boardWidthMm: legD,
      boardLengthMm: legH,
      axisXLabel: `ลึก ${fmtCm1(legD)} cm`,
      axisYLabel: `สูง ${fmtCm1(legH)} cm`,
      markers: [
        { kind: "groove_v", xMm: apronOffset - t / 2, yMm: 0, grooveWidthMm: t, grooveLengthMm: railH, label: `บ่า ${housingD}mm` },
        { kind: "groove_v", xMm: legD - apronOffset - t / 2, yMm: 0, grooveWidthMm: t, grooveLengthMm: railH },
        { kind: "hole", xMm: apronOffset, yMm: yTop1, diameterMm: dowel.diameterMm },
        { kind: "hole", xMm: apronOffset, yMm: yTop2, diameterMm: dowel.diameterMm },
        { kind: "hole", xMm: legD - apronOffset, yMm: yTop1, diameterMm: dowel.diameterMm },
        { kind: "hole", xMm: legD - apronOffset, yMm: yTop2, diameterMm: dowel.diameterMm },
        { kind: "groove_h", xMm: legD / 2 - railH / 2, yMm: legH - stretcherFromBottom - t / 2, grooveWidthMm: t, grooveLengthMm: railH },
        { kind: "hole", xMm: legD / 2, yMm: stY1, diameterMm: dowel.diameterMm },
        { kind: "hole", xMm: legD / 2, yMm: stY2, diameterMm: dowel.diameterMm },
      ],
    };

    const zClipGuide: DrillingGuide = {
      boardName: "ด้านในคานรับใต้ที่นั่งหน้า–หลัง (ร่องใส่ Z-Clips)",
      operationKind: "top_clip",
      faceSide: "ผิวด้านในคานหน้า–หลัง",
      refEdge1Name: "ปลายซ้าย–ขวาคาน",
      fromEdgeX: `ห่างปลายซ้าย–ขวา 12 cm และกึ่งกลาง ${fmtCm1(spanWCraft / 2)} cm`,
      refEdge2Name: "ขอบบนคาน",
      fromEdgeY: "ห่างขอบบนคาน 1 cm (ให้ขาลิ้น Z-Clip ล็อกใต้แผ่นที่นั่งพอดี)",
      depthSpec: "ร่องสูง 4 mm ลึก 1 cm",
      holeCount: "คานละ 3 ร่อง (รวม 6 ตัว)",
      drillSpec: "ดอกเราเตอร์ตรง Ø4 mm (หรือใบเลื่อยโต๊ะ)",
      boardWidthMm: spanWCraft,
      boardLengthMm: railH,
      axisXLabel: `ยาว ${fmtCm1(spanWCraft)} cm`,
      axisYLabel: `สูง ${fmtCm1(railH)} cm`,
      markers: [
        { kind: "groove_h", xMm: 100, yMm: 10, grooveWidthMm: 4, grooveLengthMm: 40, label: "ร่อง Z-Clip" },
        { kind: "groove_h", xMm: spanWCraft / 2 - 20, yMm: 10, grooveWidthMm: 4, grooveLengthMm: 40 },
        { kind: "groove_h", xMm: spanWCraft - 140, yMm: 10, grooveWidthMm: 4, grooveLengthMm: 40 },
      ],
    };

    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "glue_frame") {
        return {
          ...step,
          title: `เซาะบ่า Housing Dado และเข้าเดือยคู่ Ø${dowel.diameterMm}mm คานคู่หน้า–หลัง`,
          detail: `เซาะบ่าด้านในแผงขาลึก ${housingD} mm เจาะเดือยคู่ Ø${dowel.diameterMm} mm ทั้งแผงขาและปลายคาน ทากาวสวมประกอบแบบไร้สกรูโชว์ด้านนอก`,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `เดือยไม้กลมคู่ Ø${dowel.diameterMm}×${dowel.lengthMm}mm + บ่า Dado ${housingD}mm`,
            drillingGuides: [legGuide],
          },
        };
      }
      if (step.assembly3d?.stage === "assemble_frame") {
        return {
          ...step,
          title: "สวมคานขวางล่างเข้าบ่า Dado และเดือยไม้คู่",
          detail: `ทากาวในบ่าและรูเดือยที่ความสูง ${fmtCm1(stretcherFromBottom)} cm จากพื้น สวมคานล่างและหนีบแคลมป์เช็กฉาก`,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `เดือยไม้คู่ Ø${dowel.diameterMm}mm + บ่า Dado ${housingD}mm (ไร้สกรูโชว์)`,
            drillingGuides: [legGuide],
          },
        };
      }
      if (step.assembly3d?.stage === "install_shelf") {
        return {
          ...step,
          title: "ยึดแผ่นที่นั่งด้วยตัวจับท็อป Z-Clips (เผื่อไม้ยืด–หดตัว)",
          detail: "เสียบตัวจับท็อป Z-Clips เข้าในร่องด้านในคานหน้า–หลัง (6 จุด) เจาะนำใต้แผ่นที่นั่งแล้วขันสกรูสั้นยึด ช่วยให้แผ่นที่นั่งไม้จริงขยายตัวได้ตามฤดูกาลโดยไม่แตกร้าว",
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: "ตัวจับท็อป Z-Clips 6 ตัว (ไร้ฉากเหล็กโชว์)",
            drillingGuides: [zClipGuide],
          },
        };
      }
      return step;
    });

    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: `โหมดประณีต: บ่า Dado ${housingD}mm + เดือยไม้คู่ Ø${dowel.diameterMm}mm + ตัวจับท็อป Z-Clips`,
      minRecommendedWorkshop: "full_shop",
      estimatedHours: Number((tierPlan.estimatedHours + 2.5).toFixed(1)),
      overview: `ม้านั่งไร้สกรูและไร้ฉากเหล็กโชว์ เข้าโครงด้วยบ่าเซาะร่อง+เดือยคู่ และยึดแผ่นที่นั่งไม้จริงด้วย Z-Clips กันไม้แตกบิด`,
      cutList,
      shoppingList,
      checklist,
    };
  }

  if (kind === "bedside-nightstand") {
    const t = selectedMaterial?.thicknessMm ?? 18;
    const dowel = getDowelSpec(t);
    const grooveD = getGrooveDepthMm(t);
    const legH = Math.min(180, Math.max(120, Math.round(H * 0.27)));
    const boxH = Math.max(260, H - legH);
    const innerW = Math.max(160, W - 2 * t);
    const innerH = Math.max(200, boxH - 2 * t);
    const shelfD = Math.max(180, D - 19);
    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "bn-divider") {
        return { ...part, lengthMm: innerW + 2 * grooveD, notes: `โหมดประณีต: เผื่อสอดร่อง Dado (+2×${grooveD}mm) = ${fmtCm1(innerW + 2 * grooveD)} cm` };
      }
      if (part.id === "bn-back") {
        return { ...part, widthMm: innerW + 2 * grooveD, lengthMm: innerH + 2 * grooveD, notes: `โหมดประณีต: สอดร่องเซาะ 4 ด้าน (+2×${grooveD}mm)` };
      }
      if (part.id === "bn-dr-end") {
        return { ...part, widthMm: Math.max(70, part.widthMm - 8), notes: `โหมดประณีต: แผ่นหลังตัดสั้นเพื่อสอดพื้น 6mm เข้าร่อง Dado 3 ด้าน` };
      }
      return part;
    });
    const shoppingList = tierPlan.shoppingList
      .filter((s) => s.id !== "bn-screw")
      .concat([
        { id: "craft-bn-dowels", name: `เดือยไม้กลม Ø${dowel.diameterMm}×${dowel.lengthMm}mm และ Ø10mm`, category: "hardware", spec: "เข้าโครงตู้และฐานขาแบบซ่อนหัวสกรู", qty: 24, unit: "ตัว", priceMinThb: 4, priceMaxThb: 6 },
      ]);
    const dadoGuide: DrillingGuide = {
      boardName: "แผ่นข้างซ้าย–ขวา (เดือย + ร่อง Dado ชั้นแบ่งและแผ่นหลัง)",
      operationKind: "dado",
      faceSide: "ผิวด้านในแผ่นข้าง",
      refEdge1Name: "ขอบหน้าและขอบหลัง",
      fromEdgeX: `ร่องชั้นแบ่งยาว ${fmtCm1(shelfD)} cm จากขอบหน้า · ร่องหลังห่างขอบหลัง 1 cm`,
      refEdge2Name: "ขอบบนโครงตู้",
      fromEdgeY: `ขอบบนร่องชั้นแบ่งห่างขอบบน ${fmtCm1(158)} cm`,
      depthSpec: `ร่อง Dado ลึก ${grooveD} mm · รูเดือย Ø${dowel.diameterMm} mm ลึก ${fmtCm(dowel.faceDepthMm)} cm`,
      holeCount: "ข้างละ 2 ร่อง + 4 รูเดือย",
      drillSpec: `เราเตอร์ดอกตรง Ø${t} mm / Ø9 mm + ดอก Ø${dowel.diameterMm} mm`,
      boardWidthMm: D,
      boardLengthMm: boxH,
      axisXLabel: `ลึก ${fmtCm1(D)} cm`,
      axisYLabel: `สูงโครง ${fmtCm1(boxH)} cm`,
      markers: [
        { kind: "groove_h", xMm: 0, yMm: 158, grooveWidthMm: t, grooveLengthMm: shelfD, label: `Dado ${grooveD}mm` },
        { kind: "groove_v", xMm: D - 19, yMm: t, grooveWidthMm: 9, grooveLengthMm: innerH, label: "ร่องหลัง 1 cm" },
        { kind: "hole", xMm: 60, yMm: t / 2, diameterMm: dowel.diameterMm },
        { kind: "hole", xMm: D - 60, yMm: t / 2, diameterMm: dowel.diameterMm },
      ],
    };
    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "assemble_frame" || step.assembly3d?.stage === "install_shelf" || step.assembly3d?.stage === "install_back") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: `โหมดประณีต: เดือยไม้ Ø${dowel.diameterMm}mm + ร่อง Dado/เซาะหลังลึก ${grooveD}mm`,
            drillingGuides: [dadoGuide],
          },
        };
      }
      return step;
    });
    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: `โหมดประณีต: เดือยไม้ Ø${dowel.diameterMm}mm + ร่อง Dado ชั้นแบ่ง/แผ่นหลัง + พื้นลิ้นชักสอดร่อง`,
      minRecommendedWorkshop: "full_shop",
      estimatedHours: Number((tierPlan.estimatedHours + 2.5).toFixed(1)),
      overview: `โต๊ะข้างเตียงไร้สกรูโชว์ด้านนอก เข้าโครงและฐานขาด้วยเดือยไม้ เซาะร่อง Dado ชั้นแบ่ง แผ่นหลัง และพื้นลิ้นชัก 3 ด้าน`,
      cutList,
      shoppingList,
      checklist,
    };
  }

  if (kind === "shoe-storage-bench") {
    const t = selectedMaterial?.thicknessMm ?? 18;
    const dowel = getDowelSpec(t);
    const grooveD = getGrooveDepthMm(t);
    const carcassD = Math.max(220, D - 20);
    const sideH = Math.max(280, H - 25);
    const innerW = Math.max(300, W - 2 * t - 20);
    const innerH = Math.max(200, sideH - 60 - t);
    const shelfW = Math.max(120, Math.round((innerW - t) / 2)) + 2 * grooveD;
    const shelfD = Math.max(160, carcassD - 19);
    const cutList = tierPlan.cutList.map((part) => {
      if (part.id === "sb-shelf") {
        return { ...part, lengthMm: shelfW, notes: `โหมดประณีต: เผื่อสอดร่อง Dado 2 ฝั่ง (+2×${grooveD}mm) = ${fmtCm1(shelfW)} cm` };
      }
      if (part.id === "sb-back") {
        return { ...part, widthMm: innerW + 2 * grooveD, lengthMm: innerH + 2 * grooveD, notes: `โหมดประณีต: สอดร่องหลัง 4 ด้าน (+2×${grooveD}mm)` };
      }
      return part;
    });
    const shoppingList = tierPlan.shoppingList
      .filter((s) => s.id !== "sb-brackets" && s.id !== "sb-screw")
      .concat([
        { id: "craft-sb-dowels", name: `เดือยไม้กลม Ø${dowel.diameterMm}×${dowel.lengthMm}mm`, category: "hardware", spec: "เข้าโครงแผงข้าง–พื้นล่าง–แผงกั้นกลาง", qty: 20, unit: "ตัว", priceMinThb: 4, priceMaxThb: 6 },
        { id: "craft-sb-zclips", name: "ตัวจับท็อป Z-Clips สำหรับยึดแผ่นที่นั่ง", category: "hardware", spec: "เผื่อแผ่นที่นั่งไม้จริง 25mm ยืด–หดตัว", qty: 6, unit: "ตัว", priceMinThb: 12, priceMaxThb: 20 },
      ]);
    const dadoGuide: DrillingGuide = {
      boardName: "แผงข้างและแผงกั้นกลาง (ร่อง Dado ชั้นรองเท้า + ร่องหลัง)",
      operationKind: "dado",
      faceSide: "ผิวด้านในแผงข้างและแผงกั้นกลาง",
      refEdge1Name: "ขอบหน้าและขอบหลัง",
      fromEdgeX: `ร่องชั้นยาว ${fmtCm1(shelfD)} cm จากขอบหน้า · ร่องหลังห่างขอบหลัง 1 cm`,
      refEdge2Name: "ขอบล่างแผงข้าง",
      fromEdgeY: `กึ่งกลางร่องชั้นรองเท้าสูงจากพื้น 26.7 cm`,
      depthSpec: `ร่อง Dado กว้าง ${t} mm ลึก ${grooveD} mm · รูเดือย Ø${dowel.diameterMm} mm`,
      holeCount: "แผงข้างละ 2 ร่อง + แผงกั้นกลาง 2 ฝั่ง",
      drillSpec: `เราเตอร์ดอกตรง Ø${t} mm + ดอกสว่านไม้ Ø${dowel.diameterMm} mm`,
      boardWidthMm: carcassD,
      boardLengthMm: sideH,
      axisXLabel: `ลึก ${fmtCm1(carcassD)} cm`,
      axisYLabel: `สูงแผงข้าง ${fmtCm1(sideH)} cm`,
      markers: [
        { kind: "groove_h", xMm: 0, yMm: Math.round(sideH - 267 - t / 2), grooveWidthMm: t, grooveLengthMm: shelfD, label: `Dado ${grooveD}mm` },
        { kind: "groove_v", xMm: carcassD - 19, yMm: 0, grooveWidthMm: 9, grooveLengthMm: innerH, label: "ร่องหลัง 1 cm" },
      ],
    };
    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "assemble_frame" || step.assembly3d?.stage === "install_shelf" || step.assembly3d?.stage === "install_back") {
        return { ...step, assembly3d: { ...step.assembly3d, fastenerSpec: `โหมดประณีต: เดือยไม้ Ø${dowel.diameterMm}mm + ร่อง Dado ${grooveD}mm`, drillingGuides: [dadoGuide] } };
      }
      if (step.assembly3d?.stage === "install_top") {
        return { ...step, title: "ยึดแผ่นที่นั่ง 25 mm ด้วยตัวจับท็อป Z-Clips (เผื่อไม้ยืด–หดตัว)", assembly3d: { ...step.assembly3d, fastenerSpec: "ตัวจับท็อป Z-Clips 6 ตัว (ไร้ฉากเหล็กโชว์)" } };
      }
      return step;
    });
    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: `โหมดประณีต: เดือยไม้ Ø${dowel.diameterMm}mm + ร่อง Dado ชั้นรองเท้า ${grooveD}mm + Z-Clips`,
      minRecommendedWorkshop: "full_shop",
      estimatedHours: Number((tierPlan.estimatedHours + 2.5).toFixed(1)),
      overview: `ม้านั่งเก็บรองเท้าแบบไร้สกรูโชว์ ใช้ร่อง Dado รับชั้นรองเท้าทั้ง 2 ช่อง แผ่นหลังเข้าลิ้น และตัวจับท็อป Z-Clips`,
      cutList,
      shoppingList,
      checklist,
    };
  }

  if (kind === "coffee-table") {
    const legDowel = getDowelSpec(45);
    const shoppingList = tierPlan.shoppingList
      .filter((s) => s.id !== "ct-screw")
      .concat([
        { id: "craft-ct-dowels", name: `เดือยไม้กลมคู่ Ø${legDowel.diameterMm}×${legDowel.lengthMm}mm`, category: "hardware", spec: "เข้าเสาขา 4.5×4.5 cm กับคานบน–ล่างไร้สกรู", qty: 24, unit: "ตัว", priceMinThb: 5, priceMaxThb: 8 },
      ]);
    const legDowelGuide: DrillingGuide = {
      boardName: "เสาขาโต๊ะ 4.5×4.5 cm (รูเดือยคู่รับคานบน–ล่าง)",
      operationKind: "dowel",
      faceSide: "ผิวด้านในเสาขาทั้ง 2 ด้าน",
      refEdge1Name: "ขอบนอกเสาขา",
      fromEdgeX: "ห่างขอบนอก 1.5 cm (คานร่น 5 mm + กึ่งกลางคาน 10 mm)",
      refEdge2Name: "ขอบบนเสาขา",
      fromEdgeY: "คานบนห่าง 2 cm และ 5.5 cm · คานล่างสูงจากพื้น 12 cm",
      depthSpec: "ลึก 2.2 cm (สลับระดับคานยาว–คานสั้นไม่ให้รูชนกัน)",
      holeCount: "เสาละ 6 รู (รวม 24 รู)",
      drillSpec: "ดอกสว่านไม้ Ø10 mm + จิ๊กตั้งฉากเจาะเดือย",
      boardWidthMm: 45,
      boardLengthMm: Math.max(280, H - 25),
      axisXLabel: "กว้างขา 4.5 cm",
      axisYLabel: `สูงขา ${fmtCm1(Math.max(280, H - 25))} cm`,
      markers: [
        { kind: "hole", xMm: 15, yMm: 20, diameterMm: 10, label: "Ø10 (1.5×2)" },
        { kind: "hole", xMm: 15, yMm: 55, diameterMm: 10 },
        { kind: "hole", xMm: 15, yMm: Math.max(180, H - 145), diameterMm: 10 },
      ],
    };
    const checklist = tierPlan.checklist.map((step) => {
      if (step.assembly3d?.stage === "glue_frame" || step.assembly3d?.stage === "assemble_frame") {
        return {
          ...step,
          assembly3d: {
            ...step.assembly3d,
            fastenerSpec: "โหมดประณีต: เดือยไม้กลมคู่ Ø10×40mm (ไร้สกรูโชว์)",
            drillingGuides: [legDowelGuide],
          },
        };
      }
      return step;
    });
    return {
      ...tierPlan,
      label: `${tierPlan.label} · ประณีต`,
      joineryMethod: "โหมดประณีต: เดือยไม้กลมคู่ Ø10×40mm + ตัวจับท็อป Z-Clips (ไร้สกรูโชว์)",
      minRecommendedWorkshop: "full_shop",
      estimatedHours: Number((tierPlan.estimatedHours + 2.5).toFixed(1)),
      overview: "โต๊ะกลางรับแขกงานช่างไม้แท้ เข้าโครงขา–คานด้วยเดือยคู่ Ø10 mm ไร้หัวสกรู และยึดท็อปด้วย Z-Clips เผื่อไม้ขยับ",
      cutList: tierPlan.cutList,
      shoppingList,
      checklist,
    };
  }

  // desk-with-drawer craft mode
  const t = selectedMaterial?.thicknessMm ?? 18;
  const dowel = getDowelSpec(t);
  const tBot = 6;
  const tDr = 15;
  const grooveD = 6;
  const apronInnerH = Math.min(110, Math.max(85, Math.round(H * 0.147)));
  const apronD = Math.max(320, D - 20);
  const bayW = Math.max(200, Math.round((W - 3 * t) / 2));
  const slideLen = Math.min(450, Math.max(280, apronD - t - 90));
  const drBoxW = Math.max(120, bayW - 27);
  const drBoxH = Math.max(48, apronInnerH - 28);
  const drBackCraftH = Math.max(30, drBoxH - 16);

  const cutList = tierPlan.cutList.map((part) => {
    if (part.id === "dk-b-apron-side" || part.id === "dk-b-divider") {
      return { ...part, notes: `${part.notes ?? ""} · โหมดประณีต: เข้าเดือย Ø${dowel.diameterMm}mm ไร้สกรูโชว์ข้าง` };
    }
    if (part.id === "dk-b-dr-side") {
      return { ...part, notes: `โหมดประณีต: เซาะร่อง Dado ${tBot}×${grooveD}mm สูงจากขอบล่าง 1 cm สำหรับสอดพื้น` };
    }
    if (part.id === "dk-b-dr-back") {
      return {
        ...part,
        widthMm: drBackCraftH,
        notes: `โหมดประณีต: แผ่นหลังสั้นลง ${fmtCm1(16)} cm (สูง ${fmtCm1(drBackCraftH)} cm) เพื่อให้สอดพื้นไม้อัด 6mm เข้าทางด้านหลังได้`,
      };
    }
    if (part.id === "dk-b-dr-bot") {
      return {
        ...part,
        widthMm: slideLen - grooveD,
        lengthMm: drBoxW - 2 * tDr + 2 * grooveD,
        notes: `โหมดประณีต: สอดเข้าร่อง Dado 3 ด้าน (บวกเข้าลิ้นข้างละ ${grooveD}mm) = ${fmtCm1(drBoxW - 2 * tDr + 2 * grooveD)} cm`,
      };
    }
    return part;
  });

  const shoppingList = tierPlan.shoppingList.concat([
    {
      id: "craft-dk-zclips",
      name: "ตัวจับท็อป Z-Clips สำหรับยึดท็อปโต๊ะไม้จริง",
      category: "hardware",
      spec: "เผื่อท็อปไม้จริงยืด–หดตัวตามความชื้น",
      qty: 6,
      unit: "ตัว",
      priceMinThb: 12,
      priceMaxThb: 20,
    },
    {
      id: "craft-dk-dowels",
      name: `เดือยไม้กลม Ø${dowel.diameterMm}mm และ Ø10mm`,
      category: "hardware",
      spec: "เข้าโครงกล่องลิ้นชักและโครงขาไร้สกรูโชว์",
      qty: 24,
      unit: "ตัว",
      priceMinThb: 4,
      priceMaxThb: 6,
    },
  ]);

  const drawerDadoGuide: DrillingGuide = {
    boardName: "ข้างลิ้นชักซ้าย–ขวา (ร่อง Dado พื้น 3 ด้าน)",
    operationKind: "dado",
    faceSide: "ผิวด้านในข้างลิ้นชัก",
    refEdge1Name: "ขอบหน้าถึงขอบหลัง",
    fromEdgeX: `ตลอดแนวจากขอบหน้าถึงขอบหลัง (${fmtCm1(slideLen)} cm)`,
    refEdge2Name: "ขอบล่างข้างลิ้นชัก",
    fromEdgeY: "ขอบล่างร่องสูงจากขอบล่างข้างลิ้นชัก 1 cm",
    depthSpec: `กว้าง ${tBot} mm × ลึก ${grooveD} mm (สอดพื้นจากหลังและขันสกรูล็อกท้าย)`,
    holeCount: "2 ข้าง + 1 แผ่นหน้าใน (รวม 3 ด้านต่อใบ)",
    drillSpec: "ใบเลื่อยโต๊ะเดิน 2 เที่ยว หรือดอกเราเตอร์ตรง Ø6 mm",
    boardWidthMm: slideLen,
    boardLengthMm: drBoxH,
    axisXLabel: `ยาว ${fmtCm1(slideLen)} cm`,
    axisYLabel: `สูง ${fmtCm1(drBoxH)} cm`,
    markers: [
      {
        kind: "groove_h",
        xMm: 0,
        yMm: Math.max(8, drBoxH - 16),
        grooveWidthMm: tBot,
        grooveLengthMm: slideLen,
        label: `Dado 6×6mm (1 cm จากล่าง)`,
      },
    ],
  };

  const legDowelGuide: DrillingGuide = {
    boardName: "ขาโต๊ะ 4×4 cm (รูเดือยคู่เชื่อมคาน)",
    operationKind: "dowel",
    faceSide: "ผิวด้านในเสาขาโต๊ะ",
    refEdge1Name: "ขอบหน้าขา",
    fromEdgeX: "ห่างขอบหน้าขา 2 cm (กึ่งกลางเสา 4×4 cm)",
    refEdge2Name: "ขอบบนและขอบล่างขา",
    fromEdgeY: "คานบนชิดขอบบน (ห่าง 1 cm และ 3 cm) · คานล่างสูง 18 cm",
    depthSpec: "ลึก 2 cm (ใช้เดือย Ø10×40 mm)",
    holeCount: "ข้อต่อละ 2 รู",
    drillSpec: "ดอกสว่านไม้ Ø10 mm + จิ๊กตั้งฉาก",
    boardWidthMm: 40,
    boardLengthMm: 120,
    axisXLabel: "หนาขา 4 cm",
    axisYLabel: "ช่วงคานบน",
    markers: [
      { kind: "hole", xMm: 20, yMm: 12, diameterMm: 10, label: "Ø10 (2×1.2)" },
      { kind: "hole", xMm: 20, yMm: 28, diameterMm: 10 },
    ],
  };

  const checklist = tierPlan.checklist.map((step) => {
    if (step.assembly3d?.stage === "install_legs") {
      return {
        ...step,
        title: "เข้าเดือยคู่ Ø10mm ประกอบโครงขาคู่ซ้าย–ขวา",
        detail: "ประกอบโครงขาโต๊ะ 4 ต้นกับคานบน–ล่างด้วยเดือยไม้ Ø10×40 mm (ไร้สกรูโชว์ด้านข้าง) และยึดใต้โครงด้วย Z-Clips/สกรูซ่อน",
        assembly3d: {
          ...step.assembly3d,
          fastenerSpec: "เดือยไม้คู่ Ø10×40mm + คานขวางหลังเข้าเดือยซ่อน",
          drillingGuides: [legDowelGuide, ...(step.assembly3d.drillingGuides ?? [])],
        },
      };
    }
    if (step.assembly3d?.stage === "assemble_drawers") {
      return {
        ...step,
        title: "ประกอบกล่องลิ้นชักแบบสอดพื้นร่อง Dado 3 ด้าน (ถอดเปลี่ยนพื้นได้)",
        detail: `เซาะร่อง Dado 6×6 mm สูงจากขอบล่างข้างลิ้นชัก 1 cm ทั้งข้างซ้าย–ขวาและหน้าใน ประกอบกรอบด้วยเดือย Ø6 mm แล้วสอดแผ่นพื้น 6 mm เข้าทางด้านหลังใต้แผ่นหลังที่ตัดสั้นกว่า (${fmtCm1(drBackCraftH)} cm) ขันสกรูล็อกท้าย 2 ตัว`,
        assembly3d: {
          ...step.assembly3d,
          fastenerSpec: `ร่อง Dado พื้น 6×6 mm (3 ด้าน) + เดือยไม้ Ø6 mm + รางลูกปืน`,
          drillingGuides: [drawerDadoGuide, ...(step.assembly3d.drillingGuides ?? [])],
        },
      };
    }
    return step;
  });

  return {
    ...tierPlan,
    label: `${tierPlan.label} · ประณีต`,
    joineryMethod: `โหมดประณีต: เดือยไม้ Ø${dowel.diameterMm}/Ø10mm + พื้นลิ้นชักร่อง Dado 3 ด้าน + Z-Clips ยึดท็อป`,
    minRecommendedWorkshop: "full_shop",
    estimatedHours: Number((tierPlan.estimatedHours + 3).toFixed(1)),
    overview: `อัปเกรดโต๊ะ 2 ลิ้นชักให้ซ่อนจุดยึดทุกมุมด้วยเดือยไม้กลม เซาะร่องพื้นลิ้นชัก 3 ด้านแบบสอดเปลี่ยนได้ และเผื่อการขยับท็อปด้วย Z-Clips`,
    cutList,
    shoppingList,
    checklist,
  };
}

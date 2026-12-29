import type {
  DimensionsMm,
  FurnitureItem,
  JoineryMode,
  LoadDuty,
  MaterialOption,
} from "@cm-studio/shared";
import { resolveModelKind } from "./joineryCraft";

export interface WoodworkingWarning {
  id: string;
  severity: "info" | "caution";
  title: string;
  detail: string;
}

export function evaluateWoodworkingWarnings(
  item: FurnitureItem,
  dims: DimensionsMm,
  selectedMaterial: MaterialOption | null,
  joineryMode: JoineryMode,
  loadDuty: LoadDuty
): WoodworkingWarning[] {
  const warnings: WoodworkingWarning[] = [];
  const kind = resolveModelKind(item);
  const code = (selectedMaterial?.code ?? "").toLowerCase();
  const thicknessMm = selectedMaterial?.thicknessMm ?? 18;

  if (code.includes("melamine") || code.includes("mdf")) {
    if (kind === "wall-shelf" || dims.widthMm >= 1000) {
      warnings.push({
        id: "warn-mdf-span",
        severity: "caution",
        title: "ไม้ MDF/เมลามีน หนักและไม่ทนความชื้น",
        detail:
          "ไม่เหมาะกับชั้นแขวนผนังช่วงกว้างหรือจุดใกล้ความชื้น แนะนำเปลี่ยนเป็นไม้อัดยาง ไม้ยางพาราประสาน หรือ HMR ไส้เขียวแทน และปิดขอบสันทุกด้าน",
      });
    } else {
      warnings.push({
        id: "warn-mdf-moisture",
        severity: "info",
        title: "คำแนะนำสำหรับไม้ MDF เคลือบเมลามีน",
        detail:
          "ปิดผิว/ขอบสันให้ครบทุกด้านเพื่อกันความชื้นบวมและลดกลิ่นสารฟอร์มาลดีไฮด์",
      });
    }
  }

  if (code.includes("pine")) {
    warnings.push({
      id: "warn-pine-stain",
      severity: "info",
      title: "ไม้สนควรลง Pre-Stain Conditioner ก่อนย้อมสี",
      detail:
        "เนื้อไม้สนดูดสีย้อมไม่สม่ำเสมอ แนะนำทา Pre-Stain ทิ้งไว้ 15–45 นาทีก่อนลงสีย้อม และตั้งคลัตช์สว่านต่ำเพื่อกันหัวสกรูฉีกเนื้อไม้",
    });
  }

  if (code.includes("rubberwood")) {
    warnings.push({
      id: "warn-rubberwood-seal",
      severity: "info",
      title: "ไม้ยางพาราประสานควรเคลือบซีลครบทั้ง 6 ด้าน",
      detail:
        "ไม้ยางพารามีแป้งในเนื้อไม้สูง ทำให้รา/มอดขึ้นง่ายหากปล่อยเปลือย แนะนำลงรองพื้นและเคลือบผิวปิดทั้งด้านหน้า หลัง และขอบสัน",
    });
  }

  if (code.includes("laminate")) {
    warnings.push({
      id: "warn-laminate-trim",
      severity: "caution",
      title: "ข้อควรระวังงานปิดผิวลามิเนต",
      detail:
        "ทากาวยางบนแผ่นลามิเนตก่อนแล้วค่อยทาไม้ รอแห้งหมาด 10–15 นาที ห้ามใช้ดอกทริมเมอร์ลูกปืนวิ่งบนผิวที่แปะแล้ว และเผื่อความหนารวมเพิ่ม ~1–1.2 mm",
    });
  }

  if (code.includes("hmr")) {
    warnings.push({
      id: "warn-hmr-seal",
      severity: "info",
      title: "HMR ไส้เขียวกันชื้นได้ แต่ไม่กันน้ำ 100%",
      detail:
        "เหมาะกับงานครัว/บิลท์อินภายใน ต้องปิดสีหรือขอบสันให้ครบทุกด้าน หากเป็นโซนเปียกชื้นตลอดเวลาแนะนำเปลี่ยนเป็นพลาสวูด",
    });
  }

  if (code.includes("plaswood")) {
    warnings.push({
      id: "warn-plaswood-fastener",
      severity: "caution",
      title: "พลาสวูดกันน้ำ 100% แต่เนื้อนิ่มกว่าไม้จริง",
      detail:
        "ยิงตะปูไม่ค่อยอยู่ ต้องใช้สกรูเกลียวหยาบร่วมกับกาว และหากใช้งานรับน้ำหนักสูงหรือช่วงพาดยาวควรเสริมคานรับ (โหมด heavy)",
    });
  }

  if (joineryMode === "craft" && thicknessMm <= 15) {
    warnings.push({
      id: "warn-craft-thin",
      severity: "caution",
      title: "โหมดประณีตบนไม้หนา 15 mm",
      detail:
        "เจาะรูเดือย Ø6 mm บนผิวหน้าไม้ 15 mm ให้ลึกไม่เกิน 1 cm และเซาะร่อง Dado ลึกไม่เกิน 5–6 mm เพื่อกันดอกสว่านทะลุผิวโชว์ด้านนอก",
    });
  }

  if (loadDuty === "normal" && kind === "wall-shelf" && dims.widthMm >= 1100) {
    warnings.push({
      id: "warn-shelf-span",
      severity: "info",
      title: "ชั้นแขวนช่วงกว้างเกิน 110 cm",
      detail:
        "แนะนำสลับเป็นระดับรับน้ำหนักสูง (heavy) เพื่อเพิ่มฉากเหล็กตัว L ตรงกลาง ลดการแอ่นตัวระยะยาว",
    });
  }

  return warnings;
}

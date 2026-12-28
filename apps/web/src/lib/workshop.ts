import type { SkillTier, TierPlan, WorkshopLevel } from "@cm-studio/shared";

export interface WorkshopOption {
  value: WorkshopLevel;
  label: string;
  shortLabel: string;
  description: string;
  examples: string;
  rank: number;
}

export const WORKSHOP_OPTIONS: WorkshopOption[] = [
  {
    value: "none",
    label: "ไม่มีเครื่องมือไฟฟ้า (สั่งตัดสำเร็จ)",
    shortLabel: "ไม่มีเครื่องมือไฟฟ้า",
    description: "ประกอบงานไม้แบบง่ายด้วยเครื่องมือมือได้ แต่ยังไม่มีสว่านและเลื่อยไฟฟ้า (ต้องสั่งตัดไม้จากร้านก่อน)",
    examples: "ไขควงมือ, ค้อนยาง, กาวไม้, กระดาษทราย",
    rank: 0,
  },
  {
    value: "drill_basic",
    label: "มีสว่านและเครื่องมือพื้นฐาน",
    shortLabel: "สว่านและเครื่องมือพื้นฐาน",
    description: "เจาะและขันสกรูประกอบเองได้ แต่ยังไม่มีเลื่อยไฟฟ้าสำหรับตัดแผ่นไม้ (ต้องสั่งตัดไม้จากร้านก่อน)",
    examples: "สว่านไร้สาย, ตลับเมตร, ฉากเหล็ก, แคลมป์, กาวไม้",
    rank: 1,
  },
  {
    value: "handheld_power",
    label: "มีเครื่องมือไฟฟ้าพกพา",
    shortLabel: "เครื่องมือไฟฟ้าพกพา",
    description: "ตัด เจาะ ขัด และประกอบเองได้ครบ รองรับงานไม้ทั่วไปถึงระดับกลาง",
    examples: "เลื่อยวงเดือน/จิ๊กซอว์, เราเตอร์เล็ก, เครื่องขัดกระดาษทราย, จิ๊กเจาะเอียง",
    rank: 2,
  },
  {
    value: "full_shop",
    label: "มีเครื่องมือช่างไม้ครบชุด",
    shortLabel: "เครื่องมือช่างไม้ครบชุด",
    description: "ตัด เจาะ ขัด เซาะร่อง และเข้าเดือยเองได้ครบ รองรับงานไม้ละเอียดที่ต้องการความแม่นยำสูง",
    examples: "โต๊ะเลื่อย, เลื่อยองศา, เครื่องไส, โต๊ะเราเตอร์, แคลมป์ยาว",
    rank: 3,
  },
];

export const SKILL_TIER_LABELS: Record<SkillTier, { label: string; badge: string; description: string }> = {
  beginner: {
    label: "Beginner",
    badge: "มือใหม่ / เรียบง่าย",
    description: "เน้นประกอบเร็ว ใช้อุปกรณ์น้อย และเข้าไม้ตรงไปตรงมา",
  },
  intermediate: {
    label: "Intermediate",
    badge: "ระดับกลาง / แข็งแรง",
    description: "ซ่อนสกรูหรือใช้เดือยไม้ งานเรียบร้อยและทนทานขึ้น",
  },
  pro: {
    label: "Pro",
    badge: "งานช่าง / ประณีต",
    description: "เข้าไม้แบบช่างไม้ เซาะร่องหรือเดือยจริง เคลือบผิวเต็มระบบ",
  },
};

export function getWorkshopOption(level: WorkshopLevel): WorkshopOption {
  return WORKSHOP_OPTIONS.find((opt) => opt.value === level) ?? WORKSHOP_OPTIONS[0];
}

export function getWorkshopRank(level: WorkshopLevel): number {
  return getWorkshopOption(level).rank;
}

export interface WorkshopCompatibility {
  status: "ok" | "adapt" | "gap";
  title: string;
  message: string;
  adaptationNote?: string;
  alternative?: string;
  requiresCutService: boolean;
}

function mergeAdaptationNote(baseNote: string, itemNote?: string): string {
  if (!itemNote) return baseNote;
  if (itemNote.includes("ตัด")) return itemNote;
  return `${baseNote} · เพิ่มเติมสำหรับแบบนี้: ${itemNote}`;
}

export function evaluateWorkshopCompatibility(
  tierPlan: TierPlan,
  selectedWorkshop: WorkshopLevel
): WorkshopCompatibility {
  const userRank = getWorkshopRank(selectedWorkshop);
  const reqRank = getWorkshopRank(tierPlan.minRecommendedWorkshop);
  const reqOption = getWorkshopOption(tierPlan.minRecommendedWorkshop);
  const adaptation = tierPlan.workshopAdaptations[selectedWorkshop];
  const gap = reqRank - userRank;
  const reqSuffix =
    userRank < reqRank ? ` (แผนนี้แนะนำขั้นต่ำ: ${reqOption.shortLabel})` : "";

  if (selectedWorkshop === "none") {
    const status: WorkshopCompatibility["status"] = gap >= 2 ? "gap" : "adapt";
    return {
      status,
      title:
        status === "gap"
          ? "เครื่องมืออาจยังไม่เพียงพอสำหรับระดับนี้โดยตรง"
          : "ต้องเตรียมชิ้นงานก่อนประกอบ (สั่งตัดไม้จากร้าน + ใช้เครื่องมือมือ)",
      message: `ไม่มีเครื่องมือไฟฟ้า — ยังไม่มีเลื่อยวงเดือน/โต๊ะเลื่อยสำหรับตัดแผ่นไม้เอง และยังไม่มีสว่านไฟฟ้าสำหรับเจาะรูหรือขันสกรู${reqSuffix}`,
      adaptationNote: mergeAdaptationNote(
        "นำรายการตัดไม้หรือไฟล์ BOQ ส่งให้ร้านไม้ตัดซอยตามขนาดให้ครบทุกชิ้นก่อนรับของ และควรให้ร้านช่วยเจาะรูนำร่องในจุดสำคัญเพราะยังไม่มีสว่านไฟฟ้า",
        adaptation?.note
      ),
      alternative:
        adaptation?.alternative ??
        "สั่งตัดและเจาะนำจากร้านไม้ตามรายการตัดไม้ แล้วนำกลับมาประกอบด้วยไขควงมือ กาวไม้ หรือยืมสว่านไร้สายมาช่วยขันยึด",
      requiresCutService: true,
    };
  }

  if (selectedWorkshop === "drill_basic") {
    const status: WorkshopCompatibility["status"] = gap >= 2 ? "gap" : "adapt";
    return {
      status,
      title:
        status === "gap"
          ? "เครื่องมืออาจยังไม่เพียงพอสำหรับระดับนี้โดยตรง"
          : "ต้องเตรียมชิ้นงานก่อนประกอบ (สั่งตัดไม้จากร้านก่อน)",
      message: `สว่านและเครื่องมือพื้นฐาน — เจาะและขันสกรูประกอบเองได้แล้ว แต่ยังไม่มีเลื่อยวงเดือน/โต๊ะเลื่อยสำหรับตัดแผ่นไม้เอง${reqSuffix}`,
      adaptationNote: mergeAdaptationNote(
        "นำรายการตัดไม้หรือไฟล์ BOQ ส่งให้ร้านไม้ตัดซอยตามขนาดให้ครบทุกชิ้นก่อนรับของ",
        adaptation?.note
      ),
      alternative:
        adaptation?.alternative ??
        "สั่งตัดชิ้นไม้ตามรายการตัดไม้หรือไฟล์ BOQ จากร้านไม้ให้ได้ฉาก แล้วนำกลับมาเจาะนำและประกอบเองด้วยสว่านไร้สาย",
      requiresCutService: true,
    };
  }

  if (selectedWorkshop === "handheld_power") {
    if (userRank >= reqRank) {
      return {
        status: "ok",
        title: "พร้อมลงมือทำได้เองครบทุกขั้นตอน",
        message: `เครื่องมือไฟฟ้าพกพา — ตัด เจาะ ขัด และประกอบเองได้ครบทุกขั้นตอน (แนะนำขั้นต่ำ: ${reqOption.shortLabel})`,
        adaptationNote: adaptation?.note,
        alternative: adaptation?.alternative,
        requiresCutService: false,
      };
    }

    return {
      status: "adapt",
      title: "สามารถทำได้ โดยปรับขั้นตอนบางจุด",
      message: `เครื่องมือไฟฟ้าพกพา — ตัดและประกอบเองได้ แต่ยังไม่มีโต๊ะเลื่อย/โต๊ะเราเตอร์สำหรับงานเซาะร่องละเอียด (แผนนี้แนะนำขั้นต่ำ: ${reqOption.shortLabel})`,
      adaptationNote: adaptation?.note,
      alternative:
        adaptation?.alternative ??
        "สั่งตัดหรือเซาะร่องชิ้นไม้จากร้านค้าไม้ในจุดที่ต้องการความแม่นยำสูง",
      requiresCutService: false,
    };
  }

  return {
    status: "ok",
    title: "พร้อมลงมือทำได้เองครบทุกขั้นตอน",
    message: `เครื่องมือช่างไม้ครบชุด — ตัด ซอย เจาะ ขัด เซาะร่อง และประกอบเองได้ครบทุกขั้นตอน (แนะนำขั้นต่ำ: ${reqOption.shortLabel})`,
    adaptationNote: adaptation?.note,
    alternative: adaptation?.alternative,
    requiresCutService: false,
  };
}

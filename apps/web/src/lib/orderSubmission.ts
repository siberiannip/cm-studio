import type { CutListItem, LoadDuty } from "@cm-studio/shared";
import { formatOverallSize } from "./format";

export const ORDER_LEADS_STORAGE_KEY = "cm_studio_order_leads_v1";

/** All 77 provinces of Thailand (Bangkok & metro first for quick selection, rest sorted alphabetically). */
export const THAI_PROVINCES: readonly string[] = [
  "กรุงเทพมหานคร",
  "นนทบุรี",
  "ปทุมธานี",
  "สมุทรปราการ",
  "สมุทรสาคร",
  "นครปฐม",
  "กระบี่",
  "กาญจนบุรี",
  "กาฬสินธุ์",
  "กำแพงเพชร",
  "ขอนแก่น",
  "จันทบุรี",
  "ฉะเชิงเทรา",
  "ชลบุรี",
  "ชัยนาท",
  "ชัยภูมิ",
  "ชุมพร",
  "เชียงราย",
  "เชียงใหม่",
  "ตรัง",
  "ตราด",
  "ตาก",
  "นครนายก",
  "นครพนม",
  "นครราชสีมา",
  "นครศรีธรรมราช",
  "นครสวรรค์",
  "นราธิวาส",
  "น่าน",
  "บึงกาฬ",
  "บุรีรัมย์",
  "ประจวบคีรีขันธ์",
  "ปราจีนบุรี",
  "ปัตตานี",
  "พระนครศรีอยุธยา",
  "พะเยา",
  "พังงา",
  "พัทลุง",
  "พิจิตร",
  "พิษณุโลก",
  "เพชรบุรี",
  "เพชรบูรณ์",
  "แพร่",
  "ภูเก็ต",
  "มหาสารคาม",
  "มุกดาหาร",
  "แม่ฮ่องสอน",
  "ยโสธร",
  "ยะลา",
  "ร้อยเอ็ด",
  "ระนอง",
  "ระยอง",
  "ราชบุรี",
  "ลพบุรี",
  "ลำปาง",
  "ลำพูน",
  "เลย",
  "ศรีสะเกษ",
  "สกลนคร",
  "สงขลา",
  "สตูล",
  "สมุทรสงคราม",
  "สระแก้ว",
  "สระบุรี",
  "สิงห์บุรี",
  "สุโขทัย",
  "สุพรรณบุรี",
  "สุราษฎร์ธานี",
  "สุรินทร์",
  "หนองคาย",
  "หนองบัวลำภู",
  "อ่างทอง",
  "อำนาจเจริญ",
  "อุดรธานี",
  "อุตรดิตถ์",
  "อุทัยธานี",
  "อุบลราชธานี",
];

export interface OrderLeadRecord {
  id: string;
  createdAt: string;
  customerName: string;
  email: string;
  province: string;
  contactNote?: string;
  itemSlug: string;
  itemNameTh: string;
  dimensionsMm: {
    widthMm: number;
    depthMm: number;
    heightMm: number;
  };
  materialCode: string;
  materialNameTh: string;
  loadDuty: LoadDuty;
  usedAreaM2: number;
  estimatedPriceThb: number;
  totalEdgeMeters: number;
  cutList: CutListItem[];
  status: "new" | "batched" | "completed";
}

export interface SubmitOrderLeadResult {
  record: OrderLeadRecord;
  delivery: "google_sheet" | "local_only";
  webhookError?: string;
}

export function generateOrderLeadId(now = new Date()): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `CM-${yy}${mm}${dd}-${rand}`;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadOrderLeads(): OrderLeadRecord[] {
  const storage = getSafeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(ORDER_LEADS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is OrderLeadRecord =>
        Boolean(r && typeof r === "object" && typeof r.id === "string" && Array.isArray(r.cutList))
    );
  } catch {
    return [];
  }
}

export function persistOrderLeads(records: OrderLeadRecord[]): void {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(ORDER_LEADS_STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function saveOrderLeadLocally(record: OrderLeadRecord): OrderLeadRecord[] {
  const existing = loadOrderLeads();
  const next = [record, ...existing.filter((r) => r.id !== record.id)];
  persistOrderLeads(next);
  return next;
}

export function deleteOrderLeadLocally(id: string): OrderLeadRecord[] {
  const next = loadOrderLeads().filter((r) => r.id !== id);
  persistOrderLeads(next);
  return next;
}

export function buildGoogleSheetPayload(record: OrderLeadRecord) {
  const sizeLabel = formatOverallSize(
    record.dimensionsMm.widthMm,
    record.dimensionsMm.depthMm,
    record.dimensionsMm.heightMm,
    "cm"
  );
  return {
    orderId: record.id,
    createdAt: record.createdAt,
    email: record.email,
    customerName: record.customerName,
    province: record.province,
    contactNote: record.contactNote ?? "",
    itemSlug: record.itemSlug,
    itemNameTh: record.itemNameTh,
    sizeCm: sizeLabel,
    materialCode: record.materialCode,
    materialNameTh: record.materialNameTh,
    loadDuty: record.loadDuty,
    usedAreaM2: record.usedAreaM2,
    totalEdgeMeters: record.totalEdgeMeters,
    estimatedPriceThb: record.estimatedPriceThb,
    specJson: JSON.stringify(record),
  };
}

/**
 * Save lead locally (for immediate Admin Batch Nesting preview) and POST to Google Sheets
 * via Apps Script Web App if VITE_ORDER_SHEET_WEBHOOK_URL is configured.
 */
export async function submitOrderLead(
  record: OrderLeadRecord,
  webhookUrl: string
): Promise<SubmitOrderLeadResult> {
  saveOrderLeadLocally(record);

  const trimmedUrl = webhookUrl.trim();
  if (!trimmedUrl) {
    return { record, delivery: "local_only" };
  }

  try {
    const res = await fetch(trimmedUrl, {
      method: "POST",
      // text/plain avoids CORS preflight on Google Apps Script Web Apps
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(buildGoogleSheetPayload(record)),
    });
    if (!res.ok) {
      return {
        record,
        delivery: "local_only",
        webhookError: `HTTP ${res.status}`,
      };
    }
    return { record, delivery: "google_sheet" };
  } catch (err) {
    return {
      record,
      delivery: "local_only",
      webhookError: err instanceof Error ? err.message : "Network error",
    };
  }
}

/** Parse JSON pasted from Google Sheet SpecJSON column or exported OrderLeadRecord array. */
export function parseImportedOrderLeads(rawText: string): OrderLeadRecord[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  const parsed = JSON.parse(trimmed);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  const results: OrderLeadRecord[] = [];
  for (const entry of items) {
    const candidate =
      entry && typeof entry === "object" && typeof entry.specJson === "string"
        ? JSON.parse(entry.specJson)
        : entry;
    if (
      candidate &&
      typeof candidate === "object" &&
      typeof candidate.id === "string" &&
      typeof candidate.itemSlug === "string" &&
      Array.isArray(candidate.cutList)
    ) {
      results.push(candidate as OrderLeadRecord);
    }
  }
  return results;
}

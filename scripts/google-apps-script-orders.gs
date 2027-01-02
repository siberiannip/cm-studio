/**
 * CM Studio — Google Apps Script Web App สำหรับเก็บคำขอประเมินราคาลง Google Sheet (ฟรี $0/เดือน)
 *
 * วิธีตั้งค่า (ใช้เวลา ~2 นาที):
 * 1. สร้าง Google Sheet ใหม่ แล้วเปิดเมนู Extensions -> Apps Script
 * 2. ลบโค้ดเดิมออกแล้ววางโค้ดไฟล์นี้ทั้งหมดลงไป กด Save
 * 3. กด Deploy -> New deployment -> เลือกชนิดเป็น "Web app"
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. กด Deploy แล้วคัดลอก Web App URL (ลงท้ายด้วย /exec)
 * 5. นำ URL ไปตั้งค่าใน GitHub Secrets หรือ .env.local เป็น:
 *    VITE_ORDER_SHEET_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
 */

var SHEET_NAME = "Orders";
var SITE_BASE_URL = "https://siberiannip.github.io/cm-studio/";

var HEADERS = [
  "Timestamp",
  "OrderID",
  "Email",
  "CustomerName",
  "Province",
  "ContactNote",
  "ItemSlug",
  "ItemNameTh",
  "SizeCm",
  "MaterialCode",
  "MaterialNameTh",
  "LoadDuty",
  "UsedAreaM2",
  "TotalEdgeMeters",
  "EstimatedPriceThb",
  "SpecJSON",
  "PackingURL",
  "Status",
];

function buildPackingUrl_(data) {
  var slug = encodeURIComponent(data.itemSlug || "");
  if (!slug) return "";
  var params = [];
  try {
    var spec = data.specJson ? JSON.parse(data.specJson) : null;
    if (spec && spec.dimensionsMm) {
      if (spec.dimensionsMm.widthMm) params.push("w=" + Math.round(spec.dimensionsMm.widthMm));
      if (spec.dimensionsMm.depthMm) params.push("d=" + Math.round(spec.dimensionsMm.depthMm));
      if (spec.dimensionsMm.heightMm) params.push("h=" + Math.round(spec.dimensionsMm.heightMm));
    }
  } catch (_ignore) {
    // fallback to slug-only link
  }
  if (data.materialCode) params.push("mat=" + encodeURIComponent(data.materialCode));
  if (data.loadDuty && data.loadDuty !== "normal") params.push("duty=" + encodeURIComponent(data.loadDuty));
  return SITE_BASE_URL + "#/packing/" + slug + (params.length ? "?" + params.join("&") : "");
}

function getOrCreateSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sheet;
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : "{}";
    var data = JSON.parse(raw);
    var sheet = getOrCreateSheet_();

    sheet.appendRow([
      data.createdAt || new Date().toISOString(),
      data.orderId || "",
      data.email || "",
      data.customerName || "",
      data.province || "",
      data.contactNote || "",
      data.itemSlug || "",
      data.itemNameTh || "",
      data.sizeCm || "",
      data.materialCode || "",
      data.materialNameTh || "",
      data.loadDuty || "normal",
      Number(data.usedAreaM2 || 0),
      Number(data.totalEdgeMeters || 0),
      Number(data.estimatedPriceThb || 0),
      data.specJson || raw,
      buildPackingUrl_(data),
      "รอเสนอราคา",
    ]);

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, orderId: data.orderId || "" })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

/** Optional GET endpoint to export all SpecJSON rows for pasting into #/admin batch nesting. */
function doGet() {
  var sheet = getOrCreateSheet_();
  var rows = sheet.getDataRange().getValues();
  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var specRaw = rows[i][15];
    if (specRaw) {
      try {
        out.push(JSON.parse(specRaw));
      } catch (_ignore) {
        // skip malformed row
      }
    }
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(
    ContentService.MimeType.JSON
  );
}

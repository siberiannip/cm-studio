import type {
  CutListItem,
  FurnitureItem,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import { getPartCode } from "./customizer";
import type { EdgeBandingSummary } from "./edgeBanding";
import type { FlatPackPriceEstimate } from "./flatPackPricing";
import { formatOverallSize, formatThb } from "./format";

export interface WoodPartDetailRow {
  code: string;
  partId: string;
  partName: string;
  qty: number;
  widthCm: string;
  lengthCm: string;
  thicknessMm: number;
  woodTypeTh: string;
  surfaceFinishTh: string;
  edgeBandingTh: string;
}

function fmtCm(mm: number): string {
  return (mm / 10).toFixed(1).replace(/\.0$/, "");
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Infers per-piece wood type and laminate/melamine surface finish so factory
 * workers and shop owners can read every board spec at a glance.
 */
export function resolvePartWoodAndSurface(
  part: CutListItem,
  selectedMaterial: MaterialOption | null
): { woodTypeTh: string; surfaceFinishTh: string } {
  const matName = selectedMaterial?.nameTh ?? "ไม้แผ่นโครงสร้าง";
  const matCode = (selectedMaterial?.code ?? "").toLowerCase();

  if (part.thicknessMm <= 9 && /แผ่นหลัง|พื้นลิ้นชัก|back|dr-bot/i.test(`${part.id} ${part.partName}`)) {
    return {
      woodTypeTh: `ไม้อัดยาง ${part.thicknessMm} mm`,
      surfaceFinishTh: "ไม่ติดลามิเนต (ผิวไม้ธรรมชาติ)",
    };
  }

  if (matCode.includes("melamine") || /เมลามีน/.test(matName)) {
    return {
      woodTypeTh: `${matName} (${part.thicknessMm} mm)`,
      surfaceFinishTh: "เคลือบผิวเมลามีนสำเร็จรูป",
    };
  }

  if (matCode.includes("hmr")) {
    return {
      woodTypeTh: `${matName} (${part.thicknessMm} mm)`,
      surfaceFinishTh: "ปิดผิวเมลามีน/ลามิเนตตามสีออเดอร์",
    };
  }

  if (matCode.includes("plaswood")) {
    return {
      woodTypeTh: `${matName} (${part.thicknessMm} mm)`,
      surfaceFinishTh: "ผิวพลาสวูดสีขาวสำเร็จ (ไม่ติดลามิเนต)",
    };
  }

  return {
    woodTypeTh: `${matName} (${part.thicknessMm} mm)`,
    surfaceFinishTh: "ผิวไม้จริงขัดเรียบ (ไม่ติดลามิเนต)",
  };
}

export function buildWoodPartDetailRows(
  cutList: CutListItem[],
  selectedMaterial: MaterialOption | null,
  edgeSummary: EdgeBandingSummary
): WoodPartDetailRow[] {
  return cutList.map((part, idx) => {
    const { woodTypeTh, surfaceFinishTh } = resolvePartWoodAndSurface(
      part,
      selectedMaterial
    );
    const edge = edgeSummary.byPartId[part.id];
    return {
      code: getPartCode(idx),
      partId: part.id,
      partName: part.partName,
      qty: part.qty,
      widthCm: fmtCm(part.widthMm),
      lengthCm: fmtCm(part.lengthMm),
      thicknessMm: part.thicknessMm,
      woodTypeTh,
      surfaceFinishTh,
      edgeBandingTh: edge?.labelTh ?? "ไม่ต้องปิดขอบ",
    };
  });
}

export interface ProductSpecCopyInput {
  item: FurnitureItem;
  selectedMaterial: MaterialOption | null;
  partRows: WoodPartDetailRow[];
  totalPieces: number;
  totalSheets: number;
  totalEdgeMeters: number;
}

export function buildProductSpecCopyText(input: ProductSpecCopyInput): string {
  const { item, selectedMaterial, partRows, totalPieces, totalSheets, totalEdgeMeters } =
    input;
  const wCm = fmtCm(item.overallSizeMm.widthMm);
  const dCm = fmtCm(item.overallSizeMm.depthMm);
  const hCm = fmtCm(item.overallSizeMm.heightMm);
  const mainMat = selectedMaterial
    ? `${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)`
    : "ไม้ตามแบบมาตรฐาน";

  const lines = [
    `ข้อมูลสินค้า — ${item.nameTh} (CM Studio)`,
    `ขนาดรวม: กว้าง ${wCm} × ลึก ${dCm} × สูง ${hCm} cm`,
    `วัสดุหลัก: ${mainMat}`,
    `สรุปรวม: ${totalPieces} ชิ้นไม้ · แผ่น 122×244 cm (${totalSheets} แผ่น) · ปิดขอบ PVC รวม ${totalEdgeMeters.toFixed(1)} เมตร`,
    "",
    "รายการชิ้นไม้ ผิวลามิเนต และการปิดขอบ:",
    ...partRows.map(
      (r) =>
        `- [${r.code}] ${r.partName}: ${r.widthCm} × ${r.lengthCm} cm (×${r.qty} ชิ้น) | ${r.woodTypeTh} | ${r.surfaceFinishTh} | ${r.edgeBandingTh}`
    ),
  ];

  return lines.join("\n");
}

export interface BoqPdfInput {
  item: FurnitureItem;
  tierPlan: TierPlan;
  selectedMaterial: MaterialOption | null;
  partRows: WoodPartDetailRow[];
  totalPieces: number;
  totalSheets: number;
  totalEdgeMeters: number;
  budget: { minThb: number; maxThb: number };
  pricing: FlatPackPriceEstimate;
}

export function buildBoqPdfHtml(input: BoqPdfInput): string {
  const {
    item,
    tierPlan,
    selectedMaterial,
    partRows,
    totalPieces,
    totalSheets,
    totalEdgeMeters,
    budget,
    pricing,
  } = input;

  const sizeLabel = formatOverallSize(
    item.overallSizeMm.widthMm,
    item.overallSizeMm.depthMm,
    item.overallSizeMm.heightMm,
    "cm"
  );
  const mainMat = selectedMaterial
    ? `${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)`
    : "ไม้ตามแบบมาตรฐาน";

  const partTableRows = partRows
    .map(
      (r) => `
      <tr>
        <td class="c"><strong>${escapeHtml(r.code)}</strong></td>
        <td>${escapeHtml(r.partName)}</td>
        <td>${escapeHtml(r.woodTypeTh)}</td>
        <td class="c num">${escapeHtml(r.widthCm)} × ${escapeHtml(r.lengthCm)} cm</td>
        <td class="c num">${r.qty}</td>
        <td>${escapeHtml(r.surfaceFinishTh)}</td>
        <td>${escapeHtml(r.edgeBandingTh)}</td>
      </tr>`
    )
    .join("");

  const hardwareItems = tierPlan.shoppingList.filter(
    (s) => s.category === "hardware"
  );
  const hardwareRows =
    hardwareItems.length > 0
      ? hardwareItems
          .map(
            (h, idx) => `
          <tr>
            <td class="c">${idx + 1}</td>
            <td>${escapeHtml(h.name)}</td>
            <td class="c num">${h.qty} ${escapeHtml(h.unit)}</td>
            <td class="r num">${escapeHtml(formatThb(h.priceMinThb * h.qty))} – ${escapeHtml(formatThb(h.priceMaxThb * h.qty))}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="4" class="c muted">ไม่มีรายการฮาร์ดแวร์เพิ่มเติม</td></tr>`;

  const todayTh = new Date().toLocaleDateString("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>BOQ — ${escapeHtml(item.nameTh)} (${escapeHtml(sizeLabel)}) | CM Studio</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700;800&display=swap');
    :root {
      --ink: #241b14;
      --muted: #6b5e52;
      --border: #dfd6cb;
      --soft: #f7f3ed;
      --accent: #9a5b24;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Noto Sans Thai", "Segoe UI", Tahoma, sans-serif;
      color: var(--ink);
      background: #f5f1eb;
      font-size: 12px;
      line-height: 1.45;
    }
    .toolbar {
      position: sticky; top: 0; z-index: 10;
      background: var(--ink); color: #fff;
      padding: 10px 20px;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .toolbar button {
      background: #d97706; color: #fff; border: none; border-radius: 8px;
      padding: 7px 14px; font-family: inherit; font-size: 12.5px; font-weight: 700; cursor: pointer;
    }
    .sheet {
      max-width: 210mm;
      margin: 16px auto;
      background: #fff;
      padding: 12mm 13mm;
      border-radius: 10px;
      box-shadow: 0 4px 18px rgba(36, 27, 20, 0.08);
    }
    .head {
      display: flex; justify-content: space-between; align-items: flex-end; gap: 12px;
      border-bottom: 2px solid var(--ink); padding-bottom: 8px; margin-bottom: 12px;
    }
    .brand { font-size: 11px; font-weight: 800; letter-spacing: 0.14em; color: var(--accent); }
    h1 { margin: 2px 0 0; font-size: 19px; line-height: 1.25; }
    .meta { font-size: 11px; color: var(--muted); text-align: right; }
    .kpi-grid {
      display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px;
    }
    .kpi {
      border: 1px solid var(--border); border-radius: 8px; background: var(--soft); padding: 7px 9px;
    }
    .kpi .k { font-size: 10px; color: var(--muted); }
    .kpi .v { font-size: 13.5px; font-weight: 800; margin-top: 2px; }
    h2 {
      margin: 14px 0 6px; font-size: 13.5px; font-weight: 800;
      border-left: 4px solid var(--accent); padding-left: 8px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 10px; }
    th, td { border: 1px solid var(--border); padding: 5px 6.5px; vertical-align: top; }
    th { background: var(--soft); font-weight: 700; text-align: left; }
    td.c, th.c { text-align: center; }
    td.r, th.r { text-align: right; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .muted { color: var(--muted); }
    .summary-row {
      display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px;
    }
    .sum-box {
      border: 1px solid var(--border); border-radius: 8px; padding: 8px 11px; background: #fcfaf7;
    }
    .sum-box .k { font-size: 10.5px; color: var(--muted); }
    .sum-box .v { font-size: 15px; font-weight: 800; color: var(--ink); margin-top: 2px; }
    @page {
      size: A4 portrait;
      margin: 9mm;
    }
    @media print {
      * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { background: #fff; font-size: 10.5px; }
      .toolbar { display: none !important; }
      .sheet { max-width: none; margin: 0; padding: 0; border-radius: 0; box-shadow: none; }
      table { font-size: 9.8px; }
      th, td { padding: 3.5px 5px; }
      tr { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>CM STUDIO · BOQ &amp; รายการตัดไม้ (A4 PDF)</strong> — ${escapeHtml(item.nameTh)}</div>
    <button type="button" onclick="window.print()">พิมพ์ / บันทึกเป็น PDF (A4)</button>
  </div>
  <main class="sheet">
    <div class="head">
      <div>
        <div class="brand">CM STUDIO · BILL OF QUANTITIES (BOQ)</div>
        <h1>${escapeHtml(item.nameTh)}</h1>
        <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">วัสดุหลัก: ${escapeHtml(mainMat)}</div>
      </div>
      <div class="meta">
        <div><strong>วันที่ออกเอกสาร:</strong> ${escapeHtml(todayTh)}</div>
        <div><strong>รหัสแบบ:</strong> ${escapeHtml(item.slug)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="k">ขนาดรวม (ก×ล×ส)</div>
        <div class="v num">${escapeHtml(sizeLabel)}</div>
      </div>
      <div class="kpi">
        <div class="k">จำนวนชิ้นไม้</div>
        <div class="v num">${totalPieces} ชิ้น</div>
      </div>
      <div class="kpi">
        <div class="k">แผ่นไม้ 122×244 cm</div>
        <div class="v num">${totalSheets} แผ่น (~${pricing.usedAreaM2.toFixed(2)} ตร.ม.)</div>
      </div>
      <div class="kpi">
        <div class="k">ปิดขอบ PVC รวม</div>
        <div class="v num">${totalEdgeMeters.toFixed(1)} เมตร</div>
      </div>
    </div>

    <h2>1. รายการชิ้นไม้ ผิวลามิเนต และการปิดขอบ PVC</h2>
    <table>
      <thead>
        <tr>
          <th class="c" style="width:36px;">รหัส</th>
          <th>ชื่อชิ้นส่วน</th>
          <th>ประเภทไม้ / ความหนา</th>
          <th class="c">ขนาด (ก×ย)</th>
          <th class="c" style="width:44px;">จำนวน</th>
          <th>ผิวเมลามีน / ลามิเนต</th>
          <th>การปิดขอบ PVC</th>
        </tr>
      </thead>
      <tbody>
        ${partTableRows}
      </tbody>
    </table>

    <h2>2. รายการฮาร์ดแวร์และอุปกรณ์ประกอบ</h2>
    <table>
      <thead>
        <tr>
          <th class="c" style="width:36px;">#</th>
          <th>รายการอุปกรณ์</th>
          <th class="c" style="width:90px;">จำนวน</th>
          <th class="r" style="width:140px;">งบประมาณการ</th>
        </tr>
      </thead>
      <tbody>
        ${hardwareRows}
      </tbody>
    </table>

    <div class="summary-row">
      <div class="sum-box">
        <div class="k">ต้นทุนวัสดุประมาณการ (ไม้ + ฮาร์ดแวร์)</div>
        <div class="v num">${escapeHtml(formatThb(budget.minThb))} – ${escapeHtml(formatThb(budget.maxThb))}</div>
      </div>
      <div class="sum-box">
        <div class="k">ราคาขายประเมิน (ชุดพร้อมประกอบ)</div>
        <div class="v num" style="color:var(--accent);">${escapeHtml(formatThb(pricing.netPriceThb))}</div>
      </div>
    </div>
  </main>
</body>
</html>`;
}

/**
 * Opens an A4 print-ready BOQ view in a new tab and triggers the browser's
 * Save-as-PDF / Print dialog (zero extra bundle weight, crisp Thai Noto Sans rendering).
 */
export function exportBoqPdf(input: BoqPdfInput): boolean {
  const html = buildBoqPdfHtml(input);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, "_blank");
  if (!win) {
    URL.revokeObjectURL(blobUrl);
    return false;
  }
  win.addEventListener("load", () => {
    window.setTimeout(() => {
      win.focus();
      win.print();
    }, 350);
  });
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  return true;
}

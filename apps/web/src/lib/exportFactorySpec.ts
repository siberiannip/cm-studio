import type {
  CutListItem,
  DrillingGuide,
  FurnitureItem,
  MaterialOption,
  TierPlan,
} from "@cm-studio/shared";
import type { CutLayoutResult, SheetLayout } from "./cutLayout";
import { getPartCode } from "./customizer";
import type { EdgeBandingSummary } from "./edgeBanding";
import { resolvePartWoodAndSurface } from "./exportBoqPdf";

export interface FactorySpecRow {
  code: string;
  partId: string;
  partName: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  qty: number;
  woodTypeTh: string;
  grainTh: string;
  grainCsv: "Length" | "Width" | "None";
  edgeCode: string;
  edgeShortTh: string;
  machiningTag: string;
}

export function collectDrillingGuides(tierPlan: TierPlan): DrillingGuide[] {
  return tierPlan.checklist.flatMap((step) => step.assembly3d?.drillingGuides ?? []);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function csvCell(val: string | number): string {
  const str = String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function inferGrain(part: CutListItem): {
  grainTh: string;
  grainCsv: "Length" | "Width" | "None";
} {
  const hay = `${part.id} ${part.partName}`.toLowerCase();
  if (part.thicknessMm <= 9 || /แผ่นหลัง|พื้นลิ้นชัก|back|dr-bot/i.test(hay)) {
    return { grainTh: "ไม่จำกัด", grainCsv: "None" };
  }
  if (part.role === "leg" || /ข้าง|side/.test(hay)) {
    return { grainTh: "ลายตั้ง", grainCsv: "Length" };
  }
  if (part.role === "shelf" || part.role === "door" || /บน|ล่าง|ท็อป|ที่นั่ง|หน้าบาน|top|seat/.test(hay)) {
    return { grainTh: "ลายขวาง", grainCsv: "Length" };
  }
  return { grainTh: "ลายยาว", grainCsv: "Length" };
}

function inferMachiningTag(
  part: CutListItem,
  drillingGuides: DrillingGuide[]
): string {
  const hay = `${part.id} ${part.partName}`.toLowerCase();
  const isSide = /ข้าง|side/.test(hay);
  const isTop = /บน|ท็อป|top|ที่นั่ง/.test(hay);

  const matched = drillingGuides.filter((g) => {
    const gName = g.boardName.toLowerCase();
    return (
      gName.includes(part.partName.toLowerCase().slice(0, 6)) ||
      (isSide && /ข้าง|side/.test(gName)) ||
      (isTop && /บน|ท็อป|top|ที่นั่ง/.test(gName)) ||
      (part.role === "door" && /บาน|door/.test(gName))
    );
  });

  const ops = new Set<string>();
  for (const g of matched) {
    const kind = String(g.operationKind ?? "");
    const spec = `${g.drillSpec ?? ""} ${g.depthSpec ?? ""}`;
    if (kind === "dado" || kind === "rabbet" || /ร่อง|dado|rabbet/i.test(spec)) ops.add("G");
    else if (kind === "hinge" || /Ø35|บานพับ/.test(spec)) ops.add("H35");
    else if (kind === "dowel" || /เดือย/.test(spec)) ops.add("D");
    else ops.add("P");
  }

  if (ops.size === 0) {
    if (/หน้าบาน|dr-front/.test(hay)) return "ร่องจับ";
    if (/ข้างลิ้นชัก|dr-side/.test(hay)) return "Rabbet+Dado";
    if (part.thicknessMm <= 9) return "ตัดตรง";
    return "P";
  }

  return Array.from(ops).join(" + ");
}

export function buildFactorySpecRows(
  cutList: CutListItem[],
  selectedMaterial: MaterialOption | null,
  edgeSummary: EdgeBandingSummary,
  drillingGuides: DrillingGuide[] = []
): FactorySpecRow[] {
  return cutList.map((part, idx) => {
    const { woodTypeTh } = resolvePartWoodAndSurface(part, selectedMaterial);
    const { grainTh, grainCsv } = inferGrain(part);
    const edge = edgeSummary.byPartId[part.id];
    const edgeCode = !edge || edge.code === "NONE" ? "—" : edge.code;
    const edgeShortTh =
      !edge || edge.code === "NONE" ? "ไม่ปิดขอบ" : `PVC ${edge.code}`;

    return {
      code: getPartCode(idx),
      partId: part.id,
      partName: part.partName,
      lengthMm: Math.round(Math.max(part.widthMm, part.lengthMm)),
      widthMm: Math.round(Math.min(part.widthMm, part.lengthMm)),
      thicknessMm: Math.round(part.thicknessMm),
      qty: part.qty,
      woodTypeTh,
      grainTh,
      grainCsv,
      edgeCode,
      edgeShortTh,
      machiningTag: inferMachiningTag(part, drillingGuides),
    };
  });
}

export interface FactorySpecExportInput {
  item: FurnitureItem;
  tierPlan: TierPlan;
  selectedMaterial: MaterialOption | null;
  cutLayout: CutLayoutResult;
  rows: FactorySpecRow[];
  totalEdgeMeters: number;
}

/**
 * Generates standard Panel Saw / CutList Optimizer CSV (UTF-8 with BOM for Thai Excel).
 */
export function buildFactoryCutListCsv(input: FactorySpecExportInput): string {
  const header = [
    "Part Code",
    "Part Name",
    "Length (mm)",
    "Width (mm)",
    "Thickness (mm)",
    "Qty",
    "Material",
    "Grain",
    "Edge Banding",
    "Machining",
  ];
  const lines = [
    header.map(csvCell).join(","),
    ...input.rows.map((r) =>
      [
        r.code,
        r.partName,
        r.lengthMm,
        r.widthMm,
        r.thicknessMm,
        r.qty,
        r.woodTypeTh,
        r.grainCsv,
        r.edgeCode,
        r.machiningTag,
      ]
        .map(csvCell)
        .join(",")
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function exportFactoryCutListCsv(input: FactorySpecExportInput): void {
  const csv = buildFactoryCutListCsv(input);
  const { widthMm, depthMm, heightMm } = input.item.overallSizeMm;
  const sizeTag = `${Math.round(widthMm)}x${Math.round(depthMm)}x${Math.round(heightMm)}mm`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${input.item.slug}-${sizeTag}-factory-cutlist.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function renderSheetSvgString(sheet: SheetLayout): string {
  const scale = 0.22;
  const pad = 24;
  const boardW = sheet.heightMm * scale;
  const boardH = sheet.widthMm * scale;
  const svgW = Math.round(boardW + pad * 2);
  const svgH = Math.round(boardH + pad * 2);

  const rects = sheet.parts
    .map((p) => {
      const rx = (pad + p.yMm * scale).toFixed(1);
      const ry = (pad + p.xMm * scale).toFixed(1);
      const rw = Math.max(2, p.lengthMm * scale).toFixed(1);
      const rh = Math.max(2, p.widthMm * scale).toFixed(1);
      const cx = (Number(rx) + Number(rw) / 2).toFixed(1);
      const cy = (Number(ry) + Number(rh) / 2).toFixed(1);
      const showLbl = Number(rw) >= 38 && Number(rh) >= 18;
      return `
        <rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="#e6cfa9" stroke="#241b14" stroke-width="1"/>
        ${
          showLbl
            ? `<text x="${cx}" y="${Number(cy) - 2}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#241b14">${escapeHtml(p.partName.slice(0, 12))}</text>
               <text x="${cx}" y="${Number(cy) + 8}" text-anchor="middle" font-size="7.5" fill="#4b3a2b">${Math.round(p.lengthMm)}×${Math.round(p.widthMm)}</text>`
            : ""
        }`;
    })
    .join("");

  return `<svg viewBox="0 0 ${svgW} ${svgH}" style="width:100%;height:auto;border:1px solid #d6ccc2;border-radius:6px;background:#faf7f2;" xmlns="http://www.w3.org/2000/svg">
    <rect x="${pad}" y="${pad}" width="${boardW.toFixed(1)}" height="${boardH.toFixed(1)}" fill="#efe9df" stroke="#241b14" stroke-width="1.3"/>
    ${rects}
    <text x="${(pad + boardW / 2).toFixed(1)}" y="${pad - 7}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5c5147">2440 mm (ลายไม้ →)</text>
    <text x="${pad - 7}" y="${(pad + boardH / 2).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#5c5147" transform="rotate(-90 ${pad - 7} ${(pad + boardH / 2).toFixed(1)})">1220 mm</text>
  </svg>`;
}

/**
 * Generates an industry-standard Thai woodshop A4 Shop Drawing & Cut Ticket HTML
 * (100mm scale bar, 1220x2440mm cutting diagrams, mm cut+edge+machining schedule, datum drilling coordinates).
 */
export function buildFactorySpecPdfHtml(input: FactorySpecExportInput): string {
  const { item, tierPlan, selectedMaterial, cutLayout, rows, totalEdgeMeters } = input;
  const wMm = Math.round(item.overallSizeMm.widthMm);
  const dMm = Math.round(item.overallSizeMm.depthMm);
  const hMm = Math.round(item.overallSizeMm.heightMm);
  const mainMat = selectedMaterial
    ? `${selectedMaterial.nameTh} (${selectedMaterial.thicknessMm} mm)`
    : "ไม้โครงสร้างตามแบบ";

  const todayTh = new Date().toLocaleDateString("th-TH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const sheetBlocks = cutLayout.sheets
    .map(
      (s) => `
      <div class="sheet-fig">
        <div class="sheet-cap">
          <strong>แผ่นที่ ${s.sheetIndex + 1} · ${escapeHtml(s.materialGroup)}</strong>
          <span>ใช้พื้นที่ ${s.utilizationPct.toFixed(0)}% · เศษ ${s.wastePct.toFixed(0)}% · Kerf ${s.kerfMm} mm</span>
        </div>
        ${renderSheetSvgString(s)}
      </div>`
    )
    .join("");

  const tableRows = rows
    .map(
      (r) => `
      <tr>
        <td class="c"><strong>${escapeHtml(r.code)}</strong></td>
        <td>${escapeHtml(r.partName)}</td>
        <td>${escapeHtml(r.woodTypeTh)}</td>
        <td class="c num"><strong>${r.lengthMm} × ${r.widthMm} × ${r.thicknessMm}</strong></td>
        <td class="c num">${r.qty}</td>
        <td class="c">${escapeHtml(r.grainTh)}</td>
        <td class="c">${escapeHtml(r.edgeCode)}</td>
        <td class="c"><strong>${escapeHtml(r.machiningTag)}</strong></td>
      </tr>`
    )
    .join("");

  const guides = collectDrillingGuides(tierPlan);
  const guideRows =
    guides.length > 0
      ? guides
          .map(
            (g, i) => `
          <tr>
            <td class="c">${i + 1}</td>
            <td><strong>${escapeHtml(g.boardName)}</strong></td>
            <td>${escapeHtml(g.refEdge1Name ?? "ขอบอ้างอิง X")} / ${escapeHtml(g.refEdge2Name ?? "ขอบอ้างอิง Y")}</td>
            <td class="num">${escapeHtml(g.fromEdgeX)} · ${escapeHtml(g.fromEdgeY)}</td>
            <td>${escapeHtml(g.drillSpec ?? "-")}</td>
            <td>${escapeHtml(g.depthSpec ?? g.holeCount ?? "-")}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="6" class="c muted">งานตัดตรงมาตรฐาน (ไม่มีระยะเจาะพิเศษ)</td></tr>`;

  return `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>แบบสเปกโรงไม้ — ${escapeHtml(item.nameTh)} (${wMm}×${dMm}×${hMm} mm) | CM Studio</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;600;700;800&display=swap');
    :root { --ink:#241b14; --muted:#5c5147; --border:#d6ccc2; --soft:#f7f3ed; --accent:#9a3412; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:"Noto Sans Thai","Segoe UI",Tahoma,sans-serif; color:var(--ink); background:#f5f1eb; font-size:11.5px; line-height:1.4; }
    .toolbar { position:sticky; top:0; z-index:10; background:var(--ink); color:#fff; padding:10px 20px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .toolbar button { background:#d97706; color:#fff; border:none; border-radius:8px; padding:7px 14px; font-family:inherit; font-size:12px; font-weight:700; cursor:pointer; }
    .page { max-width:210mm; margin:14px auto; background:#fff; padding:11mm 12mm; border-radius:8px; box-shadow:0 4px 16px rgba(36,27,20,.08); }
    .head { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid var(--ink); padding-bottom:7px; margin-bottom:10px; }
    .brand { font-size:10.5px; font-weight:800; letter-spacing:.14em; color:var(--accent); }
    h1 { margin:2px 0 0; font-size:18px; }
    .meta { text-align:right; font-size:10.5px; color:var(--muted); }
    .kpi-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:7px; margin-bottom:10px; }
    .kpi { border:1px solid var(--border); border-radius:7px; background:var(--soft); padding:6px 8px; }
    .kpi .k { font-size:9.5px; color:var(--muted); }
    .kpi .v { font-size:13px; font-weight:800; margin-top:1px; }
    .ruler-box { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:6px 10px; border:1px dashed #64748b; border-radius:6px; background:#f8fafc; margin-bottom:10px; }
    .ruler-bar { width:100mm; height:6mm; border:1px solid #0f172a; background:repeating-linear-gradient(90deg,#0f172a 0 10mm,#fff 10mm 20mm); }
    h2 { margin:12px 0 6px; font-size:13px; font-weight:800; border-left:4px solid var(--accent); padding-left:7px; }
    table { width:100%; border-collapse:collapse; font-size:10.5px; margin-bottom:8px; }
    th, td { border:1px solid var(--border); padding:4.5px 6px; vertical-align:top; }
    th { background:var(--soft); font-weight:700; text-align:left; }
    td.c, th.c { text-align:center; }
    .num { font-variant-numeric:tabular-nums; white-space:nowrap; }
    .muted { color:var(--muted); }
    .sheet-fig { margin-bottom:8px; break-inside:avoid; page-break-inside:avoid; }
    .sheet-cap { display:flex; justify-content:space-between; font-size:10.5px; margin-bottom:4px; color:var(--muted); }
    .sheet-cap strong { color:var(--ink); }
    @page { size:A4 portrait; margin:8mm; }
    @media print {
      * { -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; }
      body { background:#fff; font-size:10px; }
      .toolbar { display:none !important; }
      .page { max-width:none; margin:0; padding:0; border-radius:0; box-shadow:none; }
      table { font-size:9.2px; }
      th, td { padding:3px 4.5px; }
      tr { break-inside:avoid; page-break-inside:avoid; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div><strong>CM STUDIO · แบบสเปกโรงไม้ (Shop Drawing A4)</strong> — ${escapeHtml(item.nameTh)}</div>
    <button type="button" onclick="window.print()">พิมพ์ / บันทึก PDF (A4 100%)</button>
  </div>
  <main class="page">
    <div class="head">
      <div>
        <div class="brand">CM STUDIO · SHOP DRAWING &amp; CUT TICKET (MM)</div>
        <h1>${escapeHtml(item.nameTh)}</h1>
        <div style="font-size:11px;color:var(--muted);margin-top:2px;">วัสดุ: ${escapeHtml(mainMat)} · ปิดขอบ PVC รวม ${totalEdgeMeters.toFixed(1)} ม.</div>
      </div>
      <div class="meta">
        <div><strong>วันที่:</strong> ${escapeHtml(todayTh)}</div>
        <div><strong>รหัส:</strong> ${escapeHtml(item.slug)}</div>
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi"><div class="k">ขนาดประกอบ (mm)</div><div class="v num">${wMm} × ${dMm} × ${hMm}</div></div>
      <div class="kpi"><div class="k">ระยะใบเลื่อย (Kerf)</div><div class="v num">3 mm</div></div>
      <div class="kpi"><div class="k">แผ่น 1220×2440 mm</div><div class="v num">${cutLayout.totalSheets} แผ่น (${cutLayout.averageUtilizationPct.toFixed(0)}%)</div></div>
      <div class="kpi"><div class="k">จำนวนชิ้นตัด</div><div class="v num">${rows.reduce((s, r) => s + r.qty, 0)} ชิ้น</div></div>
    </div>

    <div class="ruler-box">
      <div class="ruler-bar"></div>
      <div style="font-size:10px;color:#334155;">แถบเทียบสเกล <strong>100 mm</strong> (ช่องละ 10 mm) · เลือก Scale 100%</div>
    </div>

    <h2>1. แผนผังตัดแผ่นมาตรฐาน (1220 × 2440 mm)</h2>
    ${sheetBlocks}

    <h2>2. ตารางตัดไม้ ปิดขอบ PVC และรหัสงานเจาะ (mm)</h2>
    <div style="font-size:9.8px;color:var(--muted);margin-bottom:4px;">รหัสงาน: G = เซาะร่อง Dado/Rabbet · D = เดือยไม้ · P = เจาะรูนำ · H35 = ถ้วยบานพับ Ø35</div>
    <table>
      <thead>
        <tr>
          <th class="c" style="width:34px;">รหัส</th>
          <th>ชื่อชิ้นส่วน</th>
          <th>วัสดุ</th>
          <th class="c">ยาว × กว้าง × หนา (mm)</th>
          <th class="c" style="width:38px;">จำนวน</th>
          <th class="c" style="width:54px;">ลายไม้</th>
          <th class="c" style="width:58px;">PVC</th>
          <th class="c" style="width:68px;">งานเจาะ</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>

    <h2>3. ระยะเจาะรูและเซาะร่อง (Datum อ้างอิงขอบ)</h2>
    <table>
      <thead>
        <tr>
          <th class="c" style="width:28px;">#</th>
          <th>ชิ้นไม้</th>
          <th>ขอบอ้างอิง (Datum)</th>
          <th>ระยะจากขอบ</th>
          <th>สเปกรู / ร่อง</th>
          <th>ความลึก / จำนวน</th>
        </tr>
      </thead>
      <tbody>
        ${guideRows}
      </tbody>
    </table>
  </main>
</body>
</html>`;
}

export function exportFactorySpecPdf(input: FactorySpecExportInput): boolean {
  const html = buildFactorySpecPdfHtml(input);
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

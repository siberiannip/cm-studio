import { describe, expect, it } from "vitest";
import { DEFAULT_MATERIALS } from "@cm-studio/shared";
import { CATALOG_ITEMS, HERO_CATALOG_ITEMS } from "../src/data";
import { applyCustomization, resolveDefaultMaterialId } from "../src/lib/customizer";
import { computeCutLayout } from "../src/lib/cutLayout";
import { inferEdgeBanding, summarizeEdgeBanding } from "../src/lib/edgeBanding";
import { buildBoqWorkbookData } from "../src/lib/exportBoqExcel";
import {
  buildFlatPackOrderMessage,
  estimateFlatPackKitPrice,
  FLOOR_MARGIN_THB,
  RECOMMENDED_MIN_TICKET_THB,
} from "../src/lib/flatPackPricing";
import { calculateBudget, getTotalCutPieces } from "../src/lib/format";
import { buildPromptPayPayload, crc16CcittFalse } from "../src/lib/promptpay";
import { formatThaiFullAddress, loadThaiAddressIndex } from "../src/lib/thaiAddress";
import {
  buildCheckoutHash,
  buildFurnitureHash,
  buildManualHash,
  buildOrderHash,
  buildPackingHash,
  parseFurnitureHash,
  resolveInitialCustomization,
  resolveStorefrontCustomization,
} from "../src/lib/urlState";

describe("URL state deep-linking", () => {
  const shoeBench = CATALOG_ITEMS.find((i) => i.slug === "shoe-storage-bench")!;

  it("round-trips non-default customization and omits defaults", () => {
    const defaults = resolveInitialCustomization(shoeBench, DEFAULT_MATERIALS);
    const defaultHash = buildFurnitureHash(
      shoeBench.slug,
      defaults,
      defaults,
      DEFAULT_MATERIALS,
      "cutlist"
    );
    expect(defaultHash).toBe("/furniture/shoe-storage-bench");

    const custom = {
      ...defaults,
      widthMm: 1000,
      heightMm: 500,
      materialId: "mat-hmr-green-18",
      loadDuty: "heavy" as const,
      joineryMode: "craft" as const,
    };
    const hash = buildFurnitureHash(
      shoeBench.slug,
      custom,
      defaults,
      DEFAULT_MATERIALS,
      "checklist"
    );
    expect(hash).toContain("w=1000");
    expect(hash).toContain("h=500");
    expect(hash).toContain("mat=hmr_green_18");
    expect(hash).toContain("duty=heavy");
    expect(hash).toContain("joinery=craft");
    expect(hash).toContain("tab=checklist");
    expect(hash).not.toContain("d=");

    const parsed = parseFurnitureHash(`#${hash}`);
    expect(parsed.kind).toBe("detail");
    if (parsed.kind === "detail") {
      expect(parsed.slug).toBe("shoe-storage-bench");
      expect(parsed.query.tab).toBe("checklist");
      const resolved = resolveInitialCustomization(
        shoeBench,
        DEFAULT_MATERIALS,
        parsed.query
      );
      expect(resolved.widthMm).toBe(1000);
      expect(resolved.heightMm).toBe(500);
      expect(resolved.materialId).toBe("mat-hmr-green-18");
      expect(resolved.loadDuty).toBe("heavy");
      expect(resolved.joineryMode).toBe("craft");
    }
  });

  it("clamps out-of-range dimensions and ignores malformed params safely", () => {
    const parsed = parseFurnitureHash(
      "#/furniture/shoe-storage-bench?w=99999&d=-10&h=abc&duty=invalid&tab=nope"
    );
    expect(parsed.kind).toBe("detail");
    if (parsed.kind === "detail") {
      expect(parsed.query.depthMm).toBeUndefined();
      expect(parsed.query.heightMm).toBeUndefined();
      expect(parsed.query.loadDuty).toBeUndefined();
      expect(parsed.query.tab).toBeUndefined();

      const resolved = resolveInitialCustomization(
        shoeBench,
        DEFAULT_MATERIALS,
        parsed.query
      );
      expect(resolved.widthMm).toBeLessThanOrEqual(2400);
      expect(resolved.depthMm).toBe(shoeBench.overallSizeMm.depthMm);
      expect(resolved.loadDuty).toBe("normal");
    }
  });

  it("parses and builds unlisted #/manual/<slug> URLs for box QR codes", () => {
    const defaults = resolveInitialCustomization(shoeBench, DEFAULT_MATERIALS);
    const custom = {
      ...defaults,
      widthMm: 1050,
      materialId: "mat-hmr-green-18",
      loadDuty: "heavy" as const,
      joineryMode: "craft" as const,
    };
    const manualHash = buildManualHash(
      shoeBench.slug,
      custom,
      defaults,
      DEFAULT_MATERIALS
    );
    expect(manualHash).toMatch(/^\/manual\/shoe-storage-bench\?/);
    expect(manualHash).toContain("w=1050");
    expect(manualHash).toContain("mat=hmr_green_18");
    expect(manualHash).toContain("duty=heavy");
    expect(manualHash).not.toContain("joinery=");
    expect(manualHash).not.toContain("tab=");

    const parsed = parseFurnitureHash(`#${manualHash}`);
    expect(parsed.kind).toBe("manual");
    if (parsed.kind === "manual") {
      expect(parsed.slug).toBe("shoe-storage-bench");
      expect(parsed.query.widthMm).toBe(1050);
      expect(parsed.query.materialKey).toBe("hmr_green_18");
      expect(parsed.query.loadDuty).toBe("heavy");
    }
  });

  it("preserves default wood material when manual QR omits mat= param", () => {
    for (const item of CATALOG_ITEMS) {
      const defaults = resolveStorefrontCustomization(item, DEFAULT_MATERIALS);
      const manualHash = buildManualHash(
        item.slug,
        defaults,
        defaults,
        DEFAULT_MATERIALS
      );
      expect(manualHash).toBe(`/manual/${item.slug}`);

      const parsed = parseFurnitureHash(`#${manualHash}`);
      expect(parsed.kind).toBe("manual");
      if (parsed.kind === "manual") {
        const resolved = resolveStorefrontCustomization(
          item,
          DEFAULT_MATERIALS,
          parsed.query
        );
        expect(resolved.materialId).toBe(resolveDefaultMaterialId(item, DEFAULT_MATERIALS));
        expect(resolved.materialId).not.toBeNull();
      }
    }
  });
});

describe("PVC edge banding inference", () => {
  it("computes positive edge banding across all 8 catalog models and respects part roles", () => {
    for (const item of CATALOG_ITEMS) {
      const summary = summarizeEdgeBanding(item.tiers.beginner.cutList, item.slug);
      expect(summary.totalMeters).toBeGreaterThan(0);
    }

    const wallShelf = CATALOG_ITEMS.find((i) => i.slug === "wall-shelf")!;
    const wsShelf = wallShelf.tiers.beginner.cutList.find((p) => p.id === "ws-b-shelf")!;
    expect(inferEdgeBanding(wsShelf, wallShelf.slug).code).toBe("1L+2W");

    const sampleCab = CATALOG_ITEMS.find((i) => i.slug === "sample-cabinet")!;
    const door = sampleCab.tiers.beginner.cutList.find((p) => p.id === "sc-b-door")!;
    const back = sampleCab.tiers.beginner.cutList.find((p) => p.id === "sc-b-back")!;
    expect(inferEdgeBanding(door, sampleCab.slug).code).toBe("2L+2W");
    expect(inferEdgeBanding(back, sampleCab.slug).code).toBe("NONE");

    const nightstand = CATALOG_ITEMS.find((i) => i.slug === "bedside-nightstand")!;
    const leg = nightstand.tiers.beginner.cutList.find((p) => p.id === "bn-leg")!;
    expect(inferEdgeBanding(leg, nightstand.slug).code).toBe("NONE");

    const customOverride = inferEdgeBanding({
      ...door,
      edgeBanding: "ปิดขอบ PVC 2 mm 4 ด้าน",
    });
    expect(customOverride.labelTh).toBe("ปิดขอบ PVC 2 mm 4 ด้าน");
  });
});

describe("Flat-pack kit pricing and order message", () => {
  it("applies floor margin and flags small pieces under recommended ticket", () => {
    const wallShelf = CATALOG_ITEMS.find((i) => i.slug === "wall-shelf")!;
    const wsBudget = calculateBudget(wallShelf.tiers.beginner.shoppingList);
    const wsLayout = computeCutLayout(wallShelf.tiers.beginner.cutList);
    const wsEdge = summarizeEdgeBanding(wallShelf.tiers.beginner.cutList, wallShelf.slug);
    const wsPrice = estimateFlatPackKitPrice({
      materialMinThb: wsBudget.minThb,
      materialMaxThb: wsBudget.maxThb,
      totalSheets: wsLayout.totalSheets,
      totalEdgeMeters: wsEdge.totalMeters,
      totalPieces: getTotalCutPieces(wallShelf.tiers.beginner.cutList),
    });

    expect(wsPrice.totalMinThb - wsPrice.materialMinThb).toBeGreaterThanOrEqual(
      FLOOR_MARGIN_THB
    );
    expect(wsPrice.totalMaxThb).toBeLessThan(RECOMMENDED_MIN_TICKET_THB);
    expect(wsPrice.isBelowRecommendedTicket).toBe(true);

    const desk = CATALOG_ITEMS.find((i) => i.slug === "desk-with-drawer")!;
    const dkCustom = applyCustomization(
      desk,
      desk.tiers.beginner,
      {
        widthMm: desk.overallSizeMm.widthMm,
        depthMm: desk.overallSizeMm.depthMm,
        heightMm: desk.overallSizeMm.heightMm,
        materialId: "mat-hmr-green-18",
        finishId: null,
        loadDuty: "normal",
        joineryMode: "standard",
      },
      DEFAULT_MATERIALS,
      []
    );
    const dkBudget = calculateBudget(dkCustom.tierPlan.shoppingList);
    const dkLayout = computeCutLayout(dkCustom.tierPlan.cutList);
    const dkEdge = summarizeEdgeBanding(dkCustom.tierPlan.cutList, desk.slug);
    const dkPrice = estimateFlatPackKitPrice({
      materialMinThb: dkBudget.minThb,
      materialMaxThb: dkBudget.maxThb,
      totalSheets: dkLayout.totalSheets,
      totalEdgeMeters: dkEdge.totalMeters,
      totalPieces: getTotalCutPieces(dkCustom.tierPlan.cutList),
    });

    expect(dkPrice.totalMaxThb).toBeGreaterThanOrEqual(RECOMMENDED_MIN_TICKET_THB);
    expect(dkPrice.netPriceThb).toBe(dkPrice.totalMaxThb);
    expect(dkPrice.isBelowRecommendedTicket).toBe(false);

    const msg = buildFlatPackOrderMessage({
      item: dkCustom.item,
      selectedMaterial: dkCustom.selectedMaterial,
      loadDuty: "normal",
      joineryMode: "standard",
      totalSheets: dkLayout.totalSheets,
      totalPieces: getTotalCutPieces(dkCustom.tierPlan.cutList),
      totalEdgeMeters: dkEdge.totalMeters,
      pricing: dkPrice,
      customerName: "สมชาย ใจดี",
      customerPhone: "081-234-5678",
      customerEmail: "somchai@example.com",
      shippingAddress: "123 ถนนสุขุมวิท กรุงเทพฯ",
      paymentMethod: "โอนชำระผ่านธนาคาร / พร้อมเพย์",
    });
    expect(msg).toContain("cm");
    expect(msg).toContain("122×244 cm");
    expect(msg).toContain("ราคาประเมินเบื้องต้น:");
    expect(msg).toContain("สมชาย ใจดี");
    expect(msg).toContain("somchai@example.com");
    expect(msg).toContain("123 ถนนสุขุมวิท กรุงเทพฯ");
    expect(msg).toContain("โอนชำระผ่านธนาคาร / พร้อมเพย์");
    expect(msg).not.toContain("#/manual/");
    expect(msg).not.toContain("#/packing/");
    expect(msg).not.toMatch(/ikea|shopee|apple|tylko|opendesk|lalamove/i);

    const confirmedOrderMsg = buildFlatPackOrderMessage({
      item: dkCustom.item,
      selectedMaterial: dkCustom.selectedMaterial,
      loadDuty: "normal",
      joineryMode: "standard",
      totalSheets: dkLayout.totalSheets,
      totalPieces: getTotalCutPieces(dkCustom.tierPlan.cutList),
      totalEdgeMeters: dkEdge.totalMeters,
      pricing: dkPrice,
      pricingMode: "order",
    });
    expect(confirmedOrderMsg).toContain("คำสั่งซื้อเฟอร์นิเจอร์พร้อมประกอบ");
    expect(confirmedOrderMsg).toContain("ยอดชำระสุทธิ:");
    expect(confirmedOrderMsg).not.toContain("รอโรงไม้ยืนยันราคาตัดจริงก่อนโอน");
  });
});

describe("Excel BOQ PVC edge banding column", () => {
  it("adds ปิดขอบ PVC column while preserving 3 sheets and Cordia New 14pt", () => {
    const sampleCab = CATALOG_ITEMS.find((i) => i.slug === "sample-cabinet")!;
    const wb = buildBoqWorkbookData(sampleCab, sampleCab.tiers.beginner, "cm");
    expect(wb.sheets.map((s) => s.sheet)).toEqual([
      "BOQ",
      "Cut List",
      "ระยะเจาะและเซาะร่อง",
    ]);
    expect(wb.fontFamily).toBe("Cordia New");
    expect(wb.fontSize).toBe(14);

    const headerRow = wb.cutListRows[2];
    const headerValues = headerRow.map((cell) =>
      cell && typeof cell === "object" && "value" in cell ? cell.value : null
    );
    expect(headerValues).toContain("ปิดขอบ PVC");
  });
});

describe("Phase 0 Hero catalog focus", () => {
  it("exposes the 2 Phase 0 Hero products while preserving all 8 items in CATALOG_ITEMS", () => {
    expect(CATALOG_ITEMS).toHaveLength(8);
    expect(HERO_CATALOG_ITEMS.map((i) => i.slug)).toEqual([
      "shoe-storage-bench",
      "open-cabinet-40x30x54",
    ]);
  });
});

describe("Default wood material resolution", () => {
  it("resolves sample-cabinet to plywood_rubber_15 and other models to rubberwood_18", () => {
    for (const item of CATALOG_ITEMS) {
      const matId = resolveDefaultMaterialId(item, DEFAULT_MATERIALS);
      if (item.slug === "sample-cabinet") {
        expect(matId).toBe("mat-plywood-rubber-15");
      } else {
        expect(matId).toBe("mat-rubberwood-18");
      }
    }
  });
});

describe("Order, checkout, and owner packing routes", () => {
  it("builds and parses #/order, #/checkout, and unlisted #/packing hashes", () => {
    const desk = CATALOG_ITEMS.find((i) => i.slug === "desk-with-drawer")!;
    const defaults = resolveInitialCustomization(desk, DEFAULT_MATERIALS);
    const custom = { ...defaults, widthMm: 1400, materialId: "mat-hmr-green-18" };

    const orderHash = buildOrderHash(desk.slug, custom, defaults, DEFAULT_MATERIALS);
    const checkoutHash = buildCheckoutHash(desk.slug, custom, defaults, DEFAULT_MATERIALS);
    const packingHash = buildPackingHash(desk.slug, custom, defaults, DEFAULT_MATERIALS);

    const parsedOrder = parseFurnitureHash(`#${orderHash}`);
    expect(parsedOrder.kind).toBe("order");
    if (parsedOrder.kind === "order") {
      expect(parsedOrder.slug).toBe("desk-with-drawer");
      expect(parsedOrder.query.widthMm).toBe(1400);
      expect(parsedOrder.query.materialKey).toBe("hmr_green_18");
    }

    const parsedCheckout = parseFurnitureHash(`#${checkoutHash}`);
    expect(parsedCheckout.kind).toBe("checkout");
    if (parsedCheckout.kind === "checkout") {
      expect(parsedCheckout.slug).toBe("desk-with-drawer");
    }

    const parsedPacking = parseFurnitureHash(`#${packingHash}`);
    expect(parsedPacking.kind).toBe("packing");
    if (parsedPacking.kind === "packing") {
      expect(parsedPacking.slug).toBe("desk-with-drawer");
      expect(parsedPacking.query.widthMm).toBe(1400);
      expect(parsedPacking.query.materialKey).toBe("hmr_green_18");
    }
  });
});

describe("PromptPay EMVCo QR payload", () => {
  it("builds valid dynamic PromptPay payload with CRC16 checksum", () => {
    const payload = buildPromptPayPayload("0812345678", 3500);
    expect(payload.startsWith("000201")).toBe(true);
    expect(payload).toContain("010212");
    expect(payload).toContain("A000000677010111");
    expect(payload).toContain("5303764");
    expect(payload).toContain("54073500.00");
    expect(payload).toContain("5802TH");
    const body = payload.slice(0, -4);
    const crc = payload.slice(-4);
    expect(crc).toMatch(/^[0-9A-F]{4}$/);
    expect(crc16CcittFalse(body)).toBe(crc);
  });
});

describe("Thailand cascading address index", () => {
  it("loads all 77 provinces, cascades districts/subdistricts, and formats Bangkok vs province", async () => {
    const index = await loadThaiAddressIndex();
    expect(index.provinces.length).toBe(77);
    expect(index.provinces).toContain("กรุงเทพมหานคร");

    const bkkDistricts = index.getDistricts("กรุงเทพมหานคร");
    expect(bkkDistricts.length).toBeGreaterThan(30);
    const firstDistrict = bkkDistricts[0];
    const subs = index.getSubdistricts("กรุงเทพมหานคร", firstDistrict);
    expect(subs.length).toBeGreaterThan(0);
    expect(subs[0].postalCode).toMatch(/^\d{5}$/);

    const bkkText = formatThaiFullAddress({
      houseNo: "99/1",
      soi: "สุขุมวิท 11",
      road: "สุขุมวิท",
      subdistrict: "คลองเตยเหนือ",
      district: "วัฒนา",
      province: "กรุงเทพมหานคร",
      postalCode: "10110",
    });
    expect(bkkText).toContain("แขวงคลองเตยเหนือ");
    expect(bkkText).toContain("เขตวัฒนา");

    const cmText = formatThaiFullAddress({
      houseNo: "12",
      subdistrict: "สุเทพ",
      district: "เมืองเชียงใหม่",
      province: "เชียงใหม่",
      postalCode: "50200",
    });
    expect(cmText).toContain("ต.สุเทพ");
    expect(cmText).toContain("อ.เมืองเชียงใหม่");
    expect(cmText).toContain("จ.เชียงใหม่");
  });
});

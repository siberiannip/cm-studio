import { describe, expect, it } from "vitest";
import { DEFAULT_MATERIALS } from "@cm-studio/shared";
import { CATALOG_ITEMS } from "../src/data";
import {
  computeBatchCutLayout,
  createDemoOrderLeads,
} from "../src/lib/batchCutLayout";
import {
  buildGoogleSheetPayload,
  isValidEmail,
  parseImportedOrderLeads,
  THAI_PROVINCES,
} from "../src/lib/orderSubmission";

describe("Multi-order batch sheet nesting (122x244 cm)", () => {
  it("combines 3 Melamine MDF orders onto fewer sheets and increases utilization", () => {
    const demos = createDemoOrderLeads(CATALOG_ITEMS, DEFAULT_MATERIALS);
    expect(demos).toHaveLength(3);

    const result = computeBatchCutLayout(demos);
    expect(result.orderCount).toBe(3);
    expect(result.batchedSheetsTotal).toBeLessThan(result.separateSheetsTotal);
    expect(result.sheetsSaved).toBeGreaterThanOrEqual(2);
    expect(result.batchedAvgUtilizationPct).toBeGreaterThan(
      result.separateAvgUtilizationPct
    );

    // Every sheet must only contain parts matching its materialGroup thickness
    for (const sheet of result.sheets) {
      expect(sheet.parts.length).toBeGreaterThan(0);
      const groups = new Set(
        sheet.parts.map((p) => `${p.material} (${p.thicknessMm}mm)`)
      );
      expect(groups.size).toBe(1);
    }

    // Main 18mm Melamine sheet should share parts from multiple orders
    const shared18mmSheet = result.sheets.find(
      (s) => s.materialGroup.includes("18mm") && s.orderIdsOnSheet.length >= 2
    );
    expect(shared18mmSheet).toBeDefined();
  });

  it("handles empty order list cleanly", () => {
    const empty = computeBatchCutLayout([]);
    expect(empty.batchedSheetsTotal).toBe(0);
    expect(empty.sheetsSaved).toBe(0);
    expect(empty.sheets).toHaveLength(0);
  });
});

describe("Google Sheet lead payload & import helpers", () => {
  it("lists all 77 Thai provinces, validates email, and round-trips SpecJSON", () => {
    expect(THAI_PROVINCES).toHaveLength(77);
    expect(THAI_PROVINCES[0]).toBe("กรุงเทพมหานคร");
    expect(isValidEmail("student@uni.ac.th")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);

    const demos = createDemoOrderLeads(CATALOG_ITEMS, DEFAULT_MATERIALS);
    const payload = buildGoogleSheetPayload(demos[0]);
    expect(payload.email).toBe(demos[0].email);
    expect(payload.province).toBe("กรุงเทพมหานคร");
    expect(payload.usedAreaM2).toBeGreaterThan(0);

    const roundTripped = parseImportedOrderLeads(JSON.stringify([payload]));
    expect(roundTripped).toHaveLength(1);
    expect(roundTripped[0].id).toBe(demos[0].id);
    expect(roundTripped[0].cutList.length).toBe(demos[0].cutList.length);
  });
});

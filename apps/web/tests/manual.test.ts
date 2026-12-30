import { describe, expect, it } from "vitest";
import { DEFAULT_MATERIALS, type LoadDuty } from "@cm-studio/shared";
import { CATALOG_ITEMS, HERO_CATALOG_ITEMS } from "../src/data";
import { applyCustomization, getPartCode } from "../src/lib/customizer";
import {
  buildFlatPackManualDeck,
  summarizeFlatPackBoxHardwareTh,
  type FlatPackManualDeck,
  type ManualHardwareKind,
} from "../src/lib/flatPackManual";
import { computeFlatPackSummary } from "../src/lib/flatPackPricing";
import { resolveMaterialSwatch } from "../src/lib/materialSwatches";
import { resolveStorefrontCustomization } from "../src/lib/urlState";

function sumHardwareAcrossAssemblyAndComplete(
  deck: FlatPackManualDeck,
  kind: ManualHardwareKind
): number {
  return deck.steps
    .filter((s) => s.kind !== "overview")
    .flatMap((s) => s.hardwareRefs)
    .filter((h) => h.kind === kind)
    .reduce((sum, h) => sum + h.qty, 0);
}

describe("Flat-pack 3D assembly manual engine", () => {
  const openCabinet = CATALOG_ITEMS.find(
    (i) => i.slug === "open-cabinet-40x30x54"
  )!;
  const shoeBench = CATALOG_ITEMS.find(
    (i) => i.slug === "shoe-storage-bench"
  )!;

  it("aligns A/B/C part codes 1:1 with cutList getPartCode() for both Hero products", () => {
    for (const hero of HERO_CATALOG_ITEMS) {
      for (const loadDuty of ["normal", "heavy"] as LoadDuty[]) {
        const base = resolveStorefrontCustomization(hero, DEFAULT_MATERIALS);
        const customized = applyCustomization(
          hero,
          hero.tiers.beginner,
          { ...base, loadDuty },
          DEFAULT_MATERIALS,
          []
        );
        const deck = buildFlatPackManualDeck(
          customized.item,
          customized.tierPlan,
          customized.selectedMaterial,
          customized.screwsPerEdge,
          customized.loadDuty
        );

        expect(deck.isHeroOptimized).toBe(true);
        expect(deck.parts).toHaveLength(customized.tierPlan.cutList.length);
        deck.parts.forEach((part, idx) => {
          expect(part.code).toBe(getPartCode(idx));
          expect(part.partId).toBe(customized.tierPlan.cutList[idx].id);
          expect(part.qty).toBe(customized.tierPlan.cutList[idx].qty);
        });
      }
    }
  });

  it("keeps overview hardware counts equal to exact sum of assembly + complete steps across depth and duty variations", () => {
    const scenarios = [
      { item: openCabinet, depthMm: 300, loadDuty: "normal" as LoadDuty },
      { item: openCabinet, depthMm: 550, loadDuty: "normal" as LoadDuty },
      { item: openCabinet, depthMm: 550, loadDuty: "heavy" as LoadDuty },
      { item: shoeBench, depthMm: 350, loadDuty: "normal" as LoadDuty },
      { item: shoeBench, depthMm: 450, loadDuty: "heavy" as LoadDuty },
    ];

    for (const sc of scenarios) {
      const base = resolveStorefrontCustomization(sc.item, DEFAULT_MATERIALS);
      const customized = applyCustomization(
        sc.item,
        sc.item.tiers.beginner,
        { ...base, depthMm: sc.depthMm, loadDuty: sc.loadDuty },
        DEFAULT_MATERIALS,
        []
      );
      const deck = buildFlatPackManualDeck(
        customized.item,
        customized.tierPlan,
        customized.selectedMaterial,
        customized.screwsPerEdge,
        customized.loadDuty
      );

      for (const hw of deck.hardware) {
        const summed = sumHardwareAcrossAssemblyAndComplete(deck, hw.kind);
        expect(summed).toBe(hw.qty);
      }
    }
  });

  it("scales open-cabinet screws automatically when depth exceeds 50 cm", () => {
    const base = resolveStorefrontCustomization(openCabinet, DEFAULT_MATERIALS);
    const std = applyCustomization(
      openCabinet,
      openCabinet.tiers.beginner,
      { ...base, depthMm: 300 },
      DEFAULT_MATERIALS,
      []
    );
    const deep = applyCustomization(
      openCabinet,
      openCabinet.tiers.beginner,
      { ...base, depthMm: 550 },
      DEFAULT_MATERIALS,
      []
    );

    const stdDeck = buildFlatPackManualDeck(
      std.item,
      std.tierPlan,
      std.selectedMaterial,
      std.screwsPerEdge,
      "normal"
    );
    const deepDeck = buildFlatPackManualDeck(
      deep.item,
      deep.tierPlan,
      deep.selectedMaterial,
      deep.screwsPerEdge,
      "normal"
    );

    const stdConfirmat = stdDeck.hardware.find(
      (h) => h.kind === "confirmat_screw"
    )!.qty;
    const deepConfirmat = deepDeck.hardware.find(
      (h) => h.kind === "confirmat_screw"
    )!.qty;
    expect(stdConfirmat).toBe(12);
    expect(deepConfirmat).toBe(18);
  });

  it("auto-focuses camera angles for rear panel, under-seat brackets, overview, and complete steps", () => {
    const base = resolveStorefrontCustomization(shoeBench, DEFAULT_MATERIALS);
    const customized = applyCustomization(
      shoeBench,
      shoeBench.tiers.beginner,
      { ...base, loadDuty: "heavy" },
      DEFAULT_MATERIALS,
      []
    );
    const deck = buildFlatPackManualDeck(
      customized.item,
      customized.tierPlan,
      customized.selectedMaterial,
      customized.screwsPerEdge,
      "heavy"
    );

    expect(deck.steps[0].cameraPreset).toBe("overview_exploded");
    expect(deck.steps[0].visualStage).toBe(0);

    const backStep = deck.steps.find((s) => s.id === "sb-step-2-back")!;
    expect(backStep.cameraPreset).toBe("rear_3q");
    expect(backStep.activePartCodes).toEqual(["G"]);

    const seatStep = deck.steps.find((s) => s.id === "sb-step-4-seat")!;
    expect(seatStep.cameraPreset).toBe("underside_front");
    expect(seatStep.activePartCodes).toEqual(["A"]);
    expect(seatStep.cautionTh).toContain("สกรูตัวสั้น");

    const heavyStep = deck.steps.find((s) => s.id === "sb-step-5-heavy")!;
    expect(heavyStep.cameraPreset).toBe("underside_front");
    expect(heavyStep.activePartCodes).toEqual(["H"]);

    const completeStep = deck.steps[deck.steps.length - 1];
    expect(completeStep.kind).toBe("complete");
    expect(completeStep.cameraPreset).toBe("hero_complete");
  });

  it("keeps Hero manual copy beginner-friendly, free of DIY drilling/sanding jargon and external brands", () => {
    for (const hero of HERO_CATALOG_ITEMS) {
      const base = resolveStorefrontCustomization(hero, DEFAULT_MATERIALS);
      const customized = applyCustomization(
        hero,
        hero.tiers.beginner,
        base,
        DEFAULT_MATERIALS,
        []
      );
      const deck = buildFlatPackManualDeck(
        customized.item,
        customized.tierPlan,
        customized.selectedMaterial,
        customized.screwsPerEdge,
        "normal"
      );

      const serialized = JSON.stringify(deck);
      expect(serialized).not.toMatch(/ikea|shopee|apple|tylko|opendesk|lalamove/i);
      expect(serialized).not.toMatch(/กระดาษทราย|Clearance|เจาะผ่าน|น้ำมันเคลือบ/i);
    }
  });

  it("provides a clean fallback manual deck for all remaining catalog models", () => {
    const heroSlugs = new Set(HERO_CATALOG_ITEMS.map((i) => i.slug));
    const others = CATALOG_ITEMS.filter((i) => !heroSlugs.has(i.slug));
    expect(others.length).toBeGreaterThan(0);

    for (const item of others) {
      const base = resolveStorefrontCustomization(item, DEFAULT_MATERIALS);
      const customized = applyCustomization(
        item,
        item.tiers.beginner,
        base,
        DEFAULT_MATERIALS,
        []
      );
      const deck = buildFlatPackManualDeck(
        customized.item,
        customized.tierPlan,
        customized.selectedMaterial,
        customized.screwsPerEdge,
        "normal"
      );

      expect(deck.isHeroOptimized).toBe(false);
      expect(deck.steps[0].kind).toBe("overview");
      expect(deck.steps.length).toBeGreaterThan(1);
      expect(deck.parts.length).toBe(customized.tierPlan.cutList.length);
    }
  });

  it("shares consistent single-price summary and box hardware copy between storefront DetailPage and 3D Manual", () => {
    for (const hero of HERO_CATALOG_ITEMS) {
      for (const loadDuty of ["normal", "heavy"] as LoadDuty[]) {
        const base = resolveStorefrontCustomization(hero, DEFAULT_MATERIALS);
        const customized = applyCustomization(
          hero,
          hero.tiers.beginner,
          { ...base, loadDuty },
          DEFAULT_MATERIALS,
          []
        );
        const summary = computeFlatPackSummary(
          customized.item,
          customized.tierPlan,
          customized.selectedMaterial
        );
        expect(summary.pricing.netPriceThb).toBe(summary.pricing.totalMaxThb);
        expect(summary.pricing.netPriceThb).toBeGreaterThan(
          summary.pricing.materialMaxThb
        );

        const boxHw = summarizeFlatPackBoxHardwareTh(
          customized.item,
          customized.tierPlan,
          customized.selectedMaterial,
          customized.screwsPerEdge,
          loadDuty
        );
        expect(boxHw).toContain("ประแจหกเหลี่ยม");
        expect(boxHw).toContain("สกรูหัวหกเหลี่ยม");
        expect(boxHw).not.toMatch(/กล่องเล็ก|เกลียวปล่อย|แหล่งซื้อ|ไทวัสดุ/);
      }
    }
  });

  it("provides valid material swatches for all DEFAULT_MATERIALS and keeps notes free of DIY glue instructions", () => {
    for (const mat of DEFAULT_MATERIALS) {
      const sw = resolveMaterialSwatch(mat.code);
      expect(sw.frontHex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(sw.topHex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(sw.strokeHex).toMatch(/^#[0-9a-f]{6}$/i);
      expect(mat.supplierNote ?? "").not.toMatch(/กาวยางก่อนเริ่มประกอบ/);
    }
  });
});

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_FINISHES,
  DEFAULT_MATERIALS,
  type FurnitureItem,
} from "@cm-studio/shared";
import { ALL_SEEDED_ITEMS, CATALOG_ITEMS } from "../src/data";
import { applyCustomization, getEffectiveSizeBounds, getPartCode } from "../src/lib/customizer";
import { buildBoqWorkbookData } from "../src/lib/exportBoqExcel";
import { evaluateWoodworkingWarnings } from "../src/lib/woodworkingWarnings";
import { evaluateWorkshopCompatibility } from "../src/lib/workshop";
import { sortFurnitureByComplexity } from "../src/pages/CatalogPage";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WALL_SHELF_PATH = path.resolve(
  __dirname,
  "../src/data/furniture/wall-shelf.json"
);
const OPEN_CABINET_PATH = path.resolve(
  __dirname,
  "../src/data/furniture/open-cabinet-40x30x54.json"
);
const baseItem = JSON.parse(readFileSync(WALL_SHELF_PATH, "utf8")) as FurnitureItem;
const openCabinetItem = JSON.parse(readFileSync(OPEN_CABINET_PATH, "utf8")) as FurnitureItem;

describe("Furniture customizer", () => {
  it("returns base values unchanged when customization matches defaults", () => {
    const result = applyCustomization(
      baseItem,
      baseItem.tiers.beginner,
      {
        widthMm: baseItem.overallSizeMm.widthMm,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: null,
        finishId: null,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.isCustomized).toBe(false);
    expect(result.palette).toBeUndefined();
    expect(result.item.overallSizeMm).toEqual(baseItem.overallSizeMm);
  });

  it("respects sizeConstraints overrides and clamps dimensions", () => {
    const bounds = getEffectiveSizeBounds(baseItem.overallSizeMm, {
      minWidthMm: 500,
      maxWidthMm: 1200,
    });
    expect(bounds.minWidthMm).toBe(500);
    expect(bounds.maxWidthMm).toBe(1200);

    const clamped = applyCustomization(
      { ...baseItem, sizeConstraints: { minWidthMm: 500, maxWidthMm: 1200 } },
      baseItem.tiers.beginner,
      {
        widthMm: 9999,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: null,
        finishId: null,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );
    expect(clamped.item.overallSizeMm.widthMm).toBe(1200);
    expect(clamped.isCustomized).toBe(true);
  });

  it("updates cutList material, thickness, and scales wood budget when switching material", () => {
    const teak = DEFAULT_MATERIALS.find((m) => m.code === "teak_20")!;
    const baseWood = baseItem.tiers.beginner.shoppingList.find((s) => s.category === "wood")!;

    const result = applyCustomization(
      baseItem,
      baseItem.tiers.beginner,
      {
        widthMm: baseItem.overallSizeMm.widthMm,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: teak.id,
        finishId: null,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.tierPlan.cutList.every((c) => c.material === teak.nameTh)).toBe(true);
    expect(result.tierPlan.cutList.every((c) => c.thicknessMm === teak.thicknessMm)).toBe(true);
    const nextWood = result.tierPlan.shoppingList.find((s) => s.category === "wood")!;
    expect(nextWood.priceMinThb).toBeGreaterThan(baseWood.priceMinThb);
  });

  it("returns matching SVG palette and adds finish cost when selecting a color finish", () => {
    const walnut = DEFAULT_FINISHES.find((f) => f.code === "walnut")!;
    const result = applyCustomization(
      baseItem,
      baseItem.tiers.beginner,
      {
        widthMm: baseItem.overallSizeMm.widthMm,
        depthMm: baseItem.overallSizeMm.depthMm,
        heightMm: baseItem.overallSizeMm.heightMm,
        materialId: null,
        finishId: walnut.id,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.palette).toEqual(walnut.svgPalette);
    expect(result.tierPlan.finishMethod).toContain(walnut.nameTh);
    expect(
      result.tierPlan.shoppingList.some((s) => s.id === `custom-finish-${walnut.code}`)
    ).toBe(true);
  });

  it("computes exact parametric cuts and screw rule for 5-sided open cabinet", () => {
    const resized = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      {
        widthMm: 600,
        depthMm: 550,
        heightMm: 800,
        materialId: null,
        finishId: null,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(resized.screwsPerEdge).toBe(3); // depth > 500mm
    const side = resized.tierPlan.cutList.find((c) => c.id === "part_side")!;
    const tb = resized.tierPlan.cutList.find((c) => c.id === "part_top_bottom")!;
    const shelf = resized.tierPlan.cutList.find((c) => c.id === "part_shelf")!;
    const back = resized.tierPlan.cutList.find((c) => c.id === "part_back")!;

    expect(side.widthMm).toBe(550);
    expect(side.lengthMm).toBe(800);
    expect(tb.lengthMm).toBe(564); // 600 - 36
    expect(shelf.widthMm).toBe(531); // 550 - 9 - 10
    expect(back.widthMm).toBe(564); // 600 - 36
    expect(back.lengthMm).toBe(764); // 800 - 36
    expect(back.thicknessMm).toBe(9);
    expect(side.notes).toContain("40 cm");
    expect(tb.notes).toContain("56.4 cm");
    expect(shelf.notes).toContain("53.1 cm");
  });

  it("prepends laminate pre-assembly step when woodgrain laminate finish is selected", () => {
    const lam = DEFAULT_FINISHES.find((f) => f.code === "laminate_oak")!;
    const result = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      {
        widthMm: 400,
        depthMm: 300,
        heightMm: 540,
        materialId: null,
        finishId: lam.id,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.tierPlan.checklist[0].id).toBe("step-laminate-pre");
    expect(result.tierPlan.checklist[0].assembly3d?.stage).toBe("laminate");
    expect(
      result.tierPlan.shoppingList.some((s) => s.id === "custom-laminate-wrap")
    ).toBe(true);
  });

  it("prepends laminate step when selecting laminate_board_18 wood material", () => {
    const lamMat = DEFAULT_MATERIALS.find((m) => m.code === "laminate_board_18")!;
    const result = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      {
        widthMm: 400,
        depthMm: 300,
        heightMm: 540,
        materialId: lamMat.id,
        finishId: null,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );

    expect(result.tierPlan.checklist[0].id).toBe("step-laminate-pre");
    expect(
      result.tierPlan.shoppingList.some((s) => s.id === "custom-laminate-wrap")
    ).toBe(true);
  });

  it("builds 2-sheet BOQ Excel workbook data with Part Codes A/B/C/D", () => {
    const wb = buildBoqWorkbookData(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      "cm"
    );

    expect(wb.sheets.map((s) => s.sheet)).toEqual(["BOQ", "Cut List", "ระยะเจาะและเซาะร่อง"]);
    expect(wb.fontFamily).toBe("Cordia New");
    expect(wb.fontSize).toBe(14);
    expect(wb.fileName).toMatch(/^open-cabinet-40x30x54-400x300x540mm-BOQ\.xlsx$/);
    expect(wb.totalMaxThb).toBeGreaterThanOrEqual(wb.totalMinThb);
    expect(getPartCode(0)).toBe("A");
    expect(getPartCode(3)).toBe("D");
  });

  it("keeps furniture names free of parentheses across catalog JSON files", () => {
    const dir = path.resolve(__dirname, "../src/data/furniture");
    const files = readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const file of files) {
      const data = JSON.parse(readFileSync(path.join(dir, file), "utf8")) as FurnitureItem;
      expect(data.nameTh).not.toMatch(/[()]/);
      expect(data.nameEn).not.toMatch(/[()]/);
    }
  });

  it("defines full-width 2-drawer desk with 6 assembly stages, lower-side slides, and no brand mentions", () => {
    const deskPath = path.resolve(__dirname, "../src/data/furniture/desk-with-drawer.json");
    const raw = readFileSync(deskPath, "utf8");
    const desk = JSON.parse(raw) as FurnitureItem;
    const beginner = desk.tiers.beginner;
    const drFront = beginner.cutList.find((c) => c.id === "dk-b-dr-front");
    const slideItem = beginner.shoppingList.find((s) => s.id === "dk-b-slide");
    const step4 = beginner.checklist.find((s) => s.id === "dk-b-s4");
    const step5 = beginner.checklist.find((s) => s.id === "dk-b-s5");

    expect(raw).not.toMatch(/ikea/i);
    expect(drFront?.qty).toBe(2);
    expect(slideItem?.qty).toBe(2);
    expect(step4?.detail).toContain("ส่วนล่าง");
    expect(step5?.detail).toContain("ส่วนล่าง");
    expect(beginner.checklist.map((s) => s.assembly3d?.stage)).toEqual([
      "glue_frame",
      "assemble_frame",
      "install_legs",
      "install_slides",
      "assemble_drawers",
      "complete",
    ]);
  });

  it("includes every furniture JSON (including sample-cabinet) in static CATALOG_ITEMS with no duplicates", () => {
    const dir = path.resolve(__dirname, "../src/data/furniture");
    const fileSlugs = readdirSync(dir)
      .filter((f) => f.endsWith(".json"))
      .map((f) => (JSON.parse(readFileSync(path.join(dir, f), "utf8")) as FurnitureItem).slug)
      .sort();

    const catalogSlugs = CATALOG_ITEMS.map((i) => i.slug);
    expect(catalogSlugs).toContain("sample-cabinet");
    expect([...new Set(catalogSlugs)].length).toBe(catalogSlugs.length);
    expect([...catalogSlugs].sort()).toEqual(fileSlugs);
    expect(ALL_SEEDED_ITEMS.length).toBe(CATALOG_ITEMS.length);
  });

  it("sorts catalog furniture from easy to hard complexity and beginner estimated hours", () => {
    const reversed = [...CATALOG_ITEMS].reverse();
    const sorted = sortFurnitureByComplexity(reversed);

    expect(sorted.map((i) => i.complexity)).toEqual([
      "low",
      "low",
      "medium",
      "medium",
      "medium",
      "medium",
      "medium",
      "high",
    ]);
    expect(sorted.map((i) => i.slug)).toEqual([
      "wall-shelf",
      "open-cabinet-40x30x54",
      "wood-bench",
      "bedside-nightstand",
      "shoe-storage-bench",
      "sample-cabinet",
      "coffee-table",
      "desk-with-drawer",
    ]);
  });

  it("uses unified workshop templates with amber pre-cut alerts for none and drill_basic", () => {
    const drill = evaluateWorkshopCompatibility(openCabinetItem.tiers.beginner, "drill_basic");
    const noneOpen = evaluateWorkshopCompatibility(openCabinetItem.tiers.beginner, "none");
    const noneShelf = evaluateWorkshopCompatibility(baseItem.tiers.beginner, "none");
    const handheld = evaluateWorkshopCompatibility(openCabinetItem.tiers.beginner, "handheld_power");
    const fullShop = evaluateWorkshopCompatibility(openCabinetItem.tiers.beginner, "full_shop");

    expect(drill.status).toBe("adapt");
    expect(drill.title).toContain("ต้องเตรียมชิ้นงานก่อนประกอบ");
    expect(drill.message).toMatch(/^สว่านและเครื่องมือพื้นฐาน — /);
    expect(drill.requiresCutService).toBe(true);
    expect(drill.adaptationNote).toContain("ตัด");
    expect(drill.alternative).toBeTruthy();

    expect(noneOpen.status).toBe("adapt");
    expect(noneOpen.title).toContain("ต้องเตรียมชิ้นงานก่อนประกอบ");
    expect(noneOpen.message).toMatch(/^ไม่มีเครื่องมือไฟฟ้า — /);
    expect(noneOpen.message).toContain("สว่านไฟฟ้า");
    expect(noneOpen.message).not.toContain("สว่านและเครื่องมือพื้นฐาน —");
    expect(noneOpen.requiresCutService).toBe(true);
    expect(noneOpen.adaptationNote).toBeTruthy();
    expect(noneOpen.alternative).toBeTruthy();

    expect(noneShelf.status).toBe("adapt");
    expect(noneShelf.title).toContain("ต้องเตรียมชิ้นงานก่อนประกอบ");
    expect(noneShelf.message).toMatch(/^ไม่มีเครื่องมือไฟฟ้า — /);
    expect(noneShelf.message).toContain("สว่านไฟฟ้า");
    expect(noneShelf.adaptationNote).toBeTruthy();
    expect(noneShelf.alternative).toBeTruthy();

    expect(handheld.status).toBe("ok");
    expect(handheld.title).toBe("พร้อมลงมือทำได้เองครบทุกขั้นตอน");
    expect(handheld.message).toMatch(/^เครื่องมือไฟฟ้าพกพา — /);
    expect(handheld.requiresCutService).toBe(false);
    expect(handheld.adaptationNote).toBeUndefined();
    expect(handheld.alternative).toBeUndefined();

    expect(fullShop.status).toBe("ok");
    expect(fullShop.title).toBe("พร้อมลงมือทำได้เองครบทุกขั้นตอน");
    expect(fullShop.message).toMatch(/^เครื่องมือช่างไม้ครบชุด — /);
    expect(fullShop.requiresCutService).toBe(false);
    expect(fullShop.adaptationNote).toBeUndefined();
    expect(fullShop.alternative).toBeUndefined();
  });

  it("aligns double-door cabinet step 1 parts and uses cm units in descriptions", () => {
    const cabPath = path.resolve(__dirname, "../src/data/furniture/sample-cabinet.json");
    const cab = JSON.parse(readFileSync(cabPath, "utf8")) as FurnitureItem;
    const beginner = cab.tiers.beginner;
    const step1 = beginner.checklist.find((s) => s.id === "sc-b-s1");

    expect(step1?.highlightPartIds).toEqual(["sc-b-top"]);
    const beginnerText = JSON.stringify({
      notes: beginner.cutList.map((c) => c.notes),
      checklist: beginner.checklist,
    });
    for (const staleMm of ["770 mm", "900 mm", "450 mm", "100 mm", "37 mm", "60 mm"]) {
      expect(beginnerText).not.toContain(staleMm);
    }
  });

  it("supports normal vs heavy load duty with reinforcement steps and BOQ updates", () => {
    for (const item of CATALOG_ITEMS) {
      const normal = applyCustomization(
        item,
        item.tiers.beginner,
        {
          widthMm: item.overallSizeMm.widthMm,
          depthMm: item.overallSizeMm.depthMm,
          heightMm: item.overallSizeMm.heightMm,
          materialId: null,
          finishId: null,
          loadDuty: "normal",
        },
        DEFAULT_MATERIALS,
        DEFAULT_FINISHES
      );
      const heavy = applyCustomization(
        item,
        item.tiers.beginner,
        {
          widthMm: item.overallSizeMm.widthMm,
          depthMm: item.overallSizeMm.depthMm,
          heightMm: item.overallSizeMm.heightMm,
          materialId: null,
          finishId: null,
          loadDuty: "heavy",
        },
        DEFAULT_MATERIALS,
        DEFAULT_FINISHES
      );

      expect(heavy.isCustomized).toBe(true);
      expect(heavy.loadCapacity.activeMaxLoadKg).toBeGreaterThan(
        normal.loadCapacity.activeMaxLoadKg
      );
      expect(heavy.tierPlan.shoppingList.length).toBeGreaterThan(
        normal.tierPlan.shoppingList.length
      );
      expect(
        heavy.tierPlan.checklist.some((s) => s.assembly3d?.stage === "reinforce_heavy")
      ).toBe(true);

      const wbNormal = buildBoqWorkbookData(normal.item, normal.tierPlan, "cm", normal.loadCapacity);
      const wbHeavy = buildBoqWorkbookData(heavy.item, heavy.tierPlan, "cm", heavy.loadCapacity);
      expect(wbHeavy.totalMaxThb).toBeGreaterThan(wbNormal.totalMaxThb);
    }
  });

  it("provides edge-based drillingGuides across all 5 furniture items and updates on resize", () => {
    for (const item of CATALOG_ITEMS) {
      const withGuides = item.tiers.beginner.checklist.filter(
        (s) => (s.assembly3d?.drillingGuides?.length ?? 0) > 0
      );
      expect(withGuides.length).toBeGreaterThan(0);
    }

    const resized = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      {
        widthMm: 600,
        depthMm: 550,
        heightMm: 800,
        materialId: null,
        finishId: null,
        loadDuty: "normal",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );
    const shelfStep = resized.tierPlan.checklist.find(
      (s) => s.assembly3d?.stage === "install_shelf"
    );
    expect(shelfStep?.assembly3d?.drillingGuides?.[0]?.fromEdgeY).toContain("40 cm");
  });

  it("places install_back before install_shelf for open-cabinet (square lock order)", () => {
    const steps = openCabinetItem.tiers.beginner.checklist;
    const backIdx = steps.findIndex((s) => s.assembly3d?.stage === "install_back");
    const shelfIdx = steps.findIndex((s) => s.assembly3d?.stage === "install_shelf");
    expect(backIdx).toBeGreaterThanOrEqual(0);
    expect(shelfIdx).toBeGreaterThan(backIdx);
  });

  it("supports craft joinery mode with Dado/Rabbet extensions, 2-ref guides, and workshop escalation", () => {
    for (const item of CATALOG_ITEMS) {
      const craft = applyCustomization(
        item,
        item.tiers.beginner,
        {
          widthMm: item.overallSizeMm.widthMm,
          depthMm: item.overallSizeMm.depthMm,
          heightMm: item.overallSizeMm.heightMm,
          materialId: null,
          finishId: null,
          loadDuty: "normal",
          joineryMode: "craft",
        },
        DEFAULT_MATERIALS,
        DEFAULT_FINISHES
      );

      expect(craft.isCustomized).toBe(true);
      expect(craft.joineryMode).toBe("craft");
      expect(craft.tierPlan.joineryMethod).toContain("โหมดประณีต");
      expect(["handheld_power", "full_shop"]).toContain(craft.tierPlan.minRecommendedWorkshop);

      const guides = craft.tierPlan.checklist.flatMap((s) => s.assembly3d?.drillingGuides ?? []);
      expect(guides.length).toBeGreaterThan(0);
      for (const g of guides) {
        expect(g.fromEdgeX.length).toBeGreaterThan(0);
        expect(g.fromEdgeY.length).toBeGreaterThan(0);
        expect(g.refEdge1Name).toBeTruthy();
        expect(g.refEdge2Name).toBeTruthy();
        expect(g.faceSide).toBeTruthy();
        expect((g.markers ?? []).length).toBeGreaterThan(0);
      }

      const wb = buildBoqWorkbookData(craft.item, craft.tierPlan, "cm", craft.loadCapacity, "craft");
      expect(wb.sheets.length).toBe(3);
      expect(wb.sheets[2].sheet).toBe("ระยะเจาะและเซาะร่อง");
      expect(wb.drillingRows.length).toBeGreaterThan(3);
      expect(wb.fontFamily).toBe("Cordia New");
      expect(wb.fontSize).toBe(14);
    }

    // Open cabinet craft mode extends shelf & back panel by +2 * grooveDepth (12 mm for 18 mm board)
    const ocCraft = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      {
        widthMm: 400,
        depthMm: 300,
        heightMm: 540,
        materialId: null,
        finishId: null,
        loadDuty: "normal",
        joineryMode: "craft",
      },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );
    const stdShelf = openCabinetItem.tiers.beginner.cutList.find((p) => p.id === "part_shelf")!;
    const craftShelf = ocCraft.tierPlan.cutList.find((p) => p.id === "part_shelf")!;
    expect(craftShelf.lengthMm).toBe(stdShelf.lengthMm + 12);

    // Switching material thickness updates dowel diameter (15 mm -> Ø6, 20 mm -> Ø8)
    const ply15 = DEFAULT_MATERIALS.find((m) => m.code === "plywood_rubber_15")!;
    const teak20 = DEFAULT_MATERIALS.find((m) => m.code === "teak_20")!;
    const oc15 = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      { widthMm: 400, depthMm: 300, heightMm: 540, materialId: ply15.id, finishId: null, loadDuty: "normal", joineryMode: "craft" },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );
    const oc20 = applyCustomization(
      openCabinetItem,
      openCabinetItem.tiers.beginner,
      { widthMm: 400, depthMm: 300, heightMm: 540, materialId: teak20.id, finishId: null, loadDuty: "normal", joineryMode: "craft" },
      DEFAULT_MATERIALS,
      DEFAULT_FINISHES
    );
    expect(oc15.tierPlan.joineryMethod).toContain("Ø6mm");
    expect(oc20.tierPlan.joineryMethod).toContain("Ø8mm");
  });

  it("enforces naming and branding rules across all furniture JSON files", () => {
    const bannedBrands = /\b(IKEA|Shopee|Kreg|DeWalt|Bosch|Makita|Stanley)\b/i;
    expect(CATALOG_ITEMS.length).toBe(8);
    for (const item of CATALOG_ITEMS) {
      expect(item.nameTh).not.toMatch(/[()]/);
      expect(item.nameEn).not.toMatch(/[()]/);
      expect(JSON.stringify(item)).not.toMatch(bannedBrands);
    }
  });

  it("includes HMR green and Plaswood materials and emits Smart Woodworking Warnings", () => {
    const hmr = DEFAULT_MATERIALS.find((m) => m.code === "hmr_green_18")!;
    const plaswood = DEFAULT_MATERIALS.find((m) => m.code === "plaswood_18")!;
    const pine = DEFAULT_MATERIALS.find((m) => m.code === "pine_18")!;
    const mdf = DEFAULT_MATERIALS.find((m) => m.code === "melamine_mdf_18")!;
    const lam = DEFAULT_MATERIALS.find((m) => m.code === "laminate_board_18")!;
    const ply15 = DEFAULT_MATERIALS.find((m) => m.code === "plywood_rubber_15")!;
    expect(hmr).toBeTruthy();
    expect(plaswood).toBeTruthy();

    expect(
      evaluateWoodworkingWarnings(baseItem, baseItem.overallSizeMm, mdf, "standard", "normal").some(
        (w) => w.id === "warn-mdf-span" && w.severity === "caution"
      )
    ).toBe(true);
    expect(
      evaluateWoodworkingWarnings(baseItem, baseItem.overallSizeMm, pine, "standard", "normal").some(
        (w) => w.id === "warn-pine-stain"
      )
    ).toBe(true);
    expect(
      evaluateWoodworkingWarnings(baseItem, baseItem.overallSizeMm, lam, "standard", "normal").some(
        (w) => w.id === "warn-laminate-trim"
      )
    ).toBe(true);
    expect(
      evaluateWoodworkingWarnings(baseItem, baseItem.overallSizeMm, hmr, "standard", "normal").some(
        (w) => w.id === "warn-hmr-seal"
      )
    ).toBe(true);
    expect(
      evaluateWoodworkingWarnings(baseItem, baseItem.overallSizeMm, plaswood, "standard", "normal").some(
        (w) => w.id === "warn-plaswood-fastener"
      )
    ).toBe(true);
    expect(
      evaluateWoodworkingWarnings(baseItem, baseItem.overallSizeMm, ply15, "craft", "normal").some(
        (w) => w.id === "warn-craft-thin"
      )
    ).toBe(true);
  });
});

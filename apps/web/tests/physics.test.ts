import { describe, expect, it } from "vitest";
import { DEFAULT_MATERIALS } from "@cm-studio/shared";
import { CATALOG_ITEMS } from "../src/data";
import {
  computeSectionProperties,
  computeStructuralPhysics,
} from "../src/lib/structuralPhysics";

const rubberwood = DEFAULT_MATERIALS.find((m) => m.code === "rubberwood_18")!;
const mdf = DEFAULT_MATERIALS.find((m) => m.code === "melamine_mdf_18")!;
const teak = DEFAULT_MATERIALS.find((m) => m.code === "teak_20")!;

describe("Structural physics engine", () => {
  it("computes finite positive values across all 5 catalog items for normal and heavy duties", () => {
    for (const item of CATALOG_ITEMS) {
      const report = computeStructuralPhysics({
        item,
        cutList: item.tiers.beginner.cutList,
        dims: item.overallSizeMm,
        selectedMaterial: rubberwood,
        duty: "normal",
        testLoadKg: 25,
        loadMode: "udl",
      });

      for (const snap of [report.normal, report.heavy]) {
        expect(Number.isFinite(snap.deflection.deltaMm)).toBe(true);
        expect(snap.deflection.deltaMm).toBeGreaterThan(0);
        expect(Number.isFinite(snap.bending.maxStressMpa)).toBe(true);
        expect(snap.bending.maxStressMpa).toBeGreaterThan(0);
        expect(Number.isFinite(snap.bending.safetyFactor)).toBe(true);
        expect(snap.bending.safetyFactor).toBeGreaterThan(0);
        expect(Number.isFinite(snap.physicsSafeLoadKg)).toBe(true);
        expect(snap.physicsSafeLoadKg).toBeGreaterThanOrEqual(1);
      }
      expect(report.selfWeightKg).toBeGreaterThan(0);
    }
  });

  it("shows teak_20 deflects significantly less than melamine_mdf_18 at identical dimensions and load", () => {
    const desk = CATALOG_ITEMS.find((i) => i.slug === "desk-with-drawer")!;
    const mdfReport = computeStructuralPhysics({
      item: desk,
      cutList: desk.tiers.beginner.cutList,
      dims: desk.overallSizeMm,
      selectedMaterial: mdf,
      duty: "normal",
      testLoadKg: 50,
      loadMode: "udl",
    });
    const teakReport = computeStructuralPhysics({
      item: desk,
      cutList: desk.tiers.beginner.cutList,
      dims: desk.overallSizeMm,
      selectedMaterial: teak,
      duty: "normal",
      testLoadKg: 50,
      loadMode: "udl",
    });

    expect(teakReport.active.deflection.deltaMm).toBeLessThan(
      mdfReport.active.deflection.deltaMm * 0.3
    );
    expect(teakReport.active.bending.safetyFactor).toBeGreaterThan(
      mdfReport.active.bending.safetyFactor
    );
  });

  it("reduces deflection and improves safety factor in heavy duty mode across all items", () => {
    for (const item of CATALOG_ITEMS) {
      const report = computeStructuralPhysics({
        item,
        cutList: item.tiers.beginner.cutList,
        dims: item.overallSizeMm,
        selectedMaterial: rubberwood,
        duty: "heavy",
        testLoadKg: 35,
        loadMode: "udl",
      });

      expect(report.heavy.deflection.deltaMm).toBeLessThan(
        report.normal.deflection.deltaMm
      );
      expect(report.heavy.bending.safetyFactor).toBeGreaterThan(
        report.normal.bending.safetyFactor
      );
      expect(report.deflectionReductionPct).toBeGreaterThan(0);
    }
  });

  it("matches theoretical 1.6x deflection ratio between point load and UDL", () => {
    const openCab = CATALOG_ITEMS.find((i) => i.slug === "open-cabinet-40x30x54")!;
    const udlReport = computeStructuralPhysics({
      item: openCab,
      cutList: openCab.tiers.beginner.cutList,
      dims: openCab.overallSizeMm,
      selectedMaterial: rubberwood,
      duty: "normal",
      testLoadKg: 20,
      loadMode: "udl",
    });
    const pointReport = computeStructuralPhysics({
      item: openCab,
      cutList: openCab.tiers.beginner.cutList,
      dims: openCab.overallSizeMm,
      selectedMaterial: rubberwood,
      duty: "normal",
      testLoadKg: 20,
      loadMode: "point",
    });

    const ratio =
      pointReport.active.deflection.deltaMm / udlReport.active.deflection.deltaMm;
    expect(ratio).toBeCloseTo(1.6, 5);
  });

  it("scales deflection steeply when span increases", () => {
    const openCab = CATALOG_ITEMS.find((i) => i.slug === "open-cabinet-40x30x54")!;
    const narrow = computeStructuralPhysics({
      item: openCab,
      cutList: openCab.tiers.beginner.cutList,
      dims: { ...openCab.overallSizeMm, widthMm: 500 },
      selectedMaterial: rubberwood,
      duty: "normal",
      testLoadKg: 20,
      loadMode: "udl",
    });
    const wide = computeStructuralPhysics({
      item: openCab,
      cutList: openCab.tiers.beginner.cutList,
      dims: { ...openCab.overallSizeMm, widthMm: 900 },
      selectedMaterial: rubberwood,
      duty: "normal",
      testLoadKg: 20,
      loadMode: "udl",
    });

    expect(wide.active.deflection.deltaMm).toBeGreaterThan(
      narrow.active.deflection.deltaMm * 5
    );
  });

  it("computes wall anchor pullout for wall-shelf and tip-over/buckling for standing items", () => {
    const shelf = CATALOG_ITEMS.find((i) => i.slug === "wall-shelf")!;
    const shelfReport = computeStructuralPhysics({
      item: shelf,
      cutList: shelf.tiers.beginner.cutList,
      dims: shelf.overallSizeMm,
      selectedMaterial: rubberwood,
      duty: "normal",
      testLoadKg: 15,
      loadMode: "udl",
    });
    expect(shelfReport.active.support.isWallMounted).toBe(true);
    expect(shelfReport.active.support.pulloutPerTopAnchorN).toBeGreaterThan(0);
    expect(shelfReport.active.stability.applicable).toBe(false);

    const bench = CATALOG_ITEMS.find((i) => i.slug === "wood-bench")!;
    const benchReport = computeStructuralPhysics({
      item: bench,
      cutList: bench.tiers.beginner.cutList,
      dims: bench.overallSizeMm,
      selectedMaterial: rubberwood,
      duty: "normal",
      testLoadKg: 140,
      loadMode: "udl",
    });
    expect(benchReport.active.support.isWallMounted).toBe(false);
    expect(benchReport.active.support.bucklingSF).toBeGreaterThan(1);
    expect(benchReport.active.stability.applicable).toBe(true);
    expect(benchReport.active.stability.tipForceKgf).toBeGreaterThan(0);
  });

  it("increases moment of inertia significantly for composite T-section", () => {
    const rect = computeSectionProperties(280, 18, 0, 0);
    const tSec = computeSectionProperties(280, 18, 20, 40);
    expect(rect.isComposite).toBe(false);
    expect(tSec.isComposite).toBe(true);
    expect(tSec.momentInertiaMm4).toBeGreaterThan(rect.momentInertiaMm4 * 4);
  });

  it("supports HMR green and Plaswood mechanical properties in physics engine", () => {
    const hmr = DEFAULT_MATERIALS.find((m) => m.code === "hmr_green_18")!;
    const plaswood = DEFAULT_MATERIALS.find((m) => m.code === "plaswood_18")!;
    const coffee = CATALOG_ITEMS.find((i) => i.slug === "coffee-table")!;
    const hmrRep = computeStructuralPhysics({
      item: coffee,
      cutList: coffee.tiers.beginner.cutList,
      dims: coffee.overallSizeMm,
      selectedMaterial: hmr,
      duty: "normal",
      testLoadKg: 30,
      loadMode: "udl",
    });
    const pwRep = computeStructuralPhysics({
      item: coffee,
      cutList: coffee.tiers.beginner.cutList,
      dims: coffee.overallSizeMm,
      selectedMaterial: plaswood,
      duty: "normal",
      testLoadKg: 30,
      loadMode: "udl",
    });
    expect(pwRep.active.deflection.deltaMm).toBeGreaterThan(hmrRep.active.deflection.deltaMm);
    expect(hmrRep.mechanics.modulusElasticityMpa).toBe(3400);
    expect(pwRep.mechanics.modulusElasticityMpa).toBe(1550);
  });
});

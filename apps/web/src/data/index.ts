import type { FurnitureItem } from "@cm-studio/shared";
import openCabinet from "./furniture/open-cabinet-40x30x54.json";
import wallShelf from "./furniture/wall-shelf.json";
import woodBench from "./furniture/wood-bench.json";
import deskWithDrawer from "./furniture/desk-with-drawer.json";
import sampleCabinet from "./furniture/sample-cabinet.json";

export const CATALOG_ITEMS: FurnitureItem[] = [
  wallShelf as FurnitureItem,
  openCabinet as FurnitureItem,
  woodBench as FurnitureItem,
  sampleCabinet as FurnitureItem,
  deskWithDrawer as FurnitureItem,
];

export const ALL_SEEDED_ITEMS: FurnitureItem[] = CATALOG_ITEMS;

export function findSeededItemBySlug(slug: string): FurnitureItem | undefined {
  return ALL_SEEDED_ITEMS.find((item) => item.slug === slug);
}

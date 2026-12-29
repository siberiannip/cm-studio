import type { FurnitureItem } from "@cm-studio/shared";
import openCabinet from "./furniture/open-cabinet-40x30x54.json";
import wallShelf from "./furniture/wall-shelf.json";
import woodBench from "./furniture/wood-bench.json";
import deskWithDrawer from "./furniture/desk-with-drawer.json";
import sampleCabinet from "./furniture/sample-cabinet.json";
import bedsideNightstand from "./furniture/bedside-nightstand.json";
import shoeStorageBench from "./furniture/shoe-storage-bench.json";
import coffeeTable from "./furniture/coffee-table.json";

export const CATALOG_ITEMS: FurnitureItem[] = [
  wallShelf as FurnitureItem,
  openCabinet as FurnitureItem,
  woodBench as FurnitureItem,
  bedsideNightstand as FurnitureItem,
  shoeStorageBench as FurnitureItem,
  sampleCabinet as FurnitureItem,
  coffeeTable as FurnitureItem,
  deskWithDrawer as FurnitureItem,
];

export const PHASE0_HERO_SLUGS = [
  "shoe-storage-bench",
  "open-cabinet-40x30x54",
] as const;

export const HERO_CATALOG_ITEMS: FurnitureItem[] = PHASE0_HERO_SLUGS.map((slug) =>
  CATALOG_ITEMS.find((item) => item.slug === slug)
).filter((item): item is FurnitureItem => Boolean(item));

export const ALL_SEEDED_ITEMS: FurnitureItem[] = CATALOG_ITEMS;

export function findSeededItemBySlug(slug: string): FurnitureItem | undefined {
  return ALL_SEEDED_ITEMS.find((item) => item.slug === slug);
}

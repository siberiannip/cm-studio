import { useEffect, useMemo, useState } from "react";
import { Hammer, Home } from "lucide-react";
import {
  DEFAULT_MATERIALS,
  type FurnitureItem,
  type WorkshopLevel,
} from "@cm-studio/shared";
import { CATALOG_ITEMS, findSeededItemBySlug } from "./data";
import { parseFurnitureHash, type ParsedHashRoute } from "./lib/urlState";
import { CatalogPage } from "./pages/CatalogPage";
import { DetailPage } from "./pages/DetailPage";

const WORKSHOP_STORAGE_KEY = "cm-studio:workshop-level";

function parseHashRoute(): ParsedHashRoute {
  return parseFurnitureHash(window.location.hash);
}

function navigate(path: string) {
  window.location.hash = path;
}

function loadStoredWorkshop(): WorkshopLevel {
  try {
    const raw = window.localStorage.getItem(WORKSHOP_STORAGE_KEY);
    if (
      raw === "none" ||
      raw === "drill_basic" ||
      raw === "handheld_power" ||
      raw === "full_shop"
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return "drill_basic";
}

export function App() {
  const [route, setRoute] = useState<ParsedHashRoute>(() => parseHashRoute());
  const [workshop, setWorkshop] = useState<WorkshopLevel>(() => loadStoredWorkshop());

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setRoute((prev) => {
        const sameView =
          prev.kind === next.kind &&
          (prev.kind === "catalog" ||
            (next.kind === "detail" && prev.slug === next.slug));
        if (!sameView) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return next;
      });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSHOP_STORAGE_KEY, workshop);
    } catch {
      // ignore storage errors
    }
  }, [workshop]);

  const activeItem: FurnitureItem | undefined = useMemo(() => {
    if (route.kind !== "detail") return undefined;
    return findSeededItemBySlug(route.slug);
  }, [route]);

  return (
    <div className="min-h-screen bg-wood-bg text-wood-text">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-20 border-b border-wood-border bg-wood-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-2 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-wood-accent text-white">
              <Hammer className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold text-wood-text">CM Studio</span>
              <span className="block text-[11px] text-wood-muted">
                แบบเฟอร์นิเจอร์ไม้
              </span>
            </span>
          </button>

          <nav className="flex items-center gap-2" aria-label="เมนูหลัก">
            <button
              type="button"
              onClick={() => navigate("/")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                route.kind === "catalog"
                  ? "bg-wood-soft text-wood-accent-dark"
                  : "text-wood-muted hover:bg-wood-bg hover:text-wood-text"
              }`}
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>คลังแบบ</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {route.kind === "catalog" && (
          <CatalogPage
            catalogItems={CATALOG_ITEMS}
            onOpenItem={(slug) => navigate(`/furniture/${encodeURIComponent(slug)}`)}
          />
        )}

        {route.kind === "detail" && activeItem && (
          <DetailPage
            item={activeItem}
            materials={DEFAULT_MATERIALS}
            workshop={workshop}
            onWorkshopChange={setWorkshop}
            initialQuery={route.query}
            onBack={() => navigate("/")}
          />
        )}

        {route.kind === "detail" && !activeItem && (
          <section className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center">
            <h1 className="text-xl font-bold text-wood-text">ไม่พบแบบเฟอร์นิเจอร์ที่ต้องการ</h1>
            <p className="mt-2 text-sm text-wood-muted">
              รายการนี้อาจถูกย้ายหรือปิดการเผยแพร่แล้ว
            </p>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-wood-accent px-4 py-2 text-sm font-semibold text-white hover:bg-wood-accent-dark"
            >
              กลับหน้าแคตตาล็อก
            </button>
          </section>
        )}
      </main>

      <footer className="no-print border-t border-wood-border bg-wood-surface/70 py-5 text-center text-xs text-wood-muted">
        CM Studio · หน่วย cm/mm · แผ่นไม้มาตรฐาน 122×244 cm · ราคาวัสดุเป็นค่าประมาณการ (บาท)
      </footer>
    </div>
  );
}

export default App;

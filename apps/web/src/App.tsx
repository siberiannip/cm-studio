import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Hammer, Home } from "lucide-react";
import { DEFAULT_MATERIALS, type FurnitureItem } from "@cm-studio/shared";
import { CATALOG_ITEMS, findSeededItemBySlug, HERO_CATALOG_ITEMS } from "./data";
import { ENABLE_CHECKOUT, SHOW_ALL_CATALOG } from "./lib/featureFlags";
import { parseFurnitureHash, type ParsedHashRoute } from "./lib/urlState";
import { CatalogPage } from "./pages/CatalogPage";
import { DetailPage } from "./pages/DetailPage";
import { OrderSummaryPage } from "./pages/OrderSummaryPage";

const AdminBatchPage = lazy(() =>
  import("./pages/AdminBatchPage").then((m) => ({
    default: m.AdminBatchPage,
  }))
);
const AssemblyManualPage = lazy(() =>
  import("./pages/AssemblyManualPage").then((m) => ({
    default: m.AssemblyManualPage,
  }))
);
const CheckoutPage = lazy(() =>
  import("./pages/CheckoutPage").then((m) => ({ default: m.CheckoutPage }))
);
const PackingToolsPage = lazy(() =>
  import("./pages/PackingToolsPage").then((m) => ({ default: m.PackingToolsPage }))
);

function parseHashRoute(): ParsedHashRoute {
  return parseFurnitureHash(window.location.hash);
}

function navigate(path: string) {
  window.location.hash = path;
}

export function App() {
  const [route, setRoute] = useState<ParsedHashRoute>(() => parseHashRoute());

  useEffect(() => {
    const onHashChange = () => {
      const next = parseHashRoute();
      setRoute((prev) => {
        const sameView =
          prev.kind === next.kind &&
          (prev.kind === "catalog" ||
            prev.kind === "admin" ||
            (next.kind !== "catalog" &&
              next.kind !== "admin" &&
              prev.slug === next.slug));
        if (!sameView) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return next;
      });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const activeItem: FurnitureItem | undefined = useMemo(() => {
    if (route.kind === "catalog" || route.kind === "admin") return undefined;
    return findSeededItemBySlug(route.slug);
  }, [route]);

  useEffect(() => {
    if (route.kind === "catalog") {
      document.title = "CM Studio — เฟอร์นิเจอร์ไม้พร้อมประกอบ";
      return;
    }
    if (route.kind === "admin") {
      document.title = "Admin จัดรอบตัดรวมแผ่น — CM Studio";
      return;
    }
    if (!activeItem) {
      document.title = "ไม่พบสินค้า — CM Studio";
      return;
    }
    if (route.kind === "manual") {
      document.title = `คู่มือประกอบ 3D ${activeItem.nameTh} — CM Studio`;
    } else if (route.kind === "order") {
      document.title = `สรุปสเปก ${activeItem.nameTh} — CM Studio`;
    } else if (route.kind === "checkout") {
      document.title = `ชำระเงิน ${activeItem.nameTh} — CM Studio`;
    } else if (route.kind === "packing") {
      document.title = `เครื่องมือเจ้าของร้าน ${activeItem.nameTh} — CM Studio`;
    } else {
      document.title = `${activeItem.nameTh} — CM Studio`;
    }
  }, [route.kind, activeItem]);

  const isManual = route.kind === "manual";
  const isPacking = route.kind === "packing";
  const isAdmin = route.kind === "admin";
  const isUnlistedTool = isManual || isPacking || isAdmin;

  return (
    <div className="min-h-screen bg-wood-bg text-wood-text">
      {/* Top Bar */}
      <header className="no-print sticky top-0 z-20 border-b border-wood-border bg-wood-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          {isUnlistedTool ? (
            <div className="flex items-center gap-2 text-left">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-wood-accent text-white">
                <Hammer className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="leading-tight">
                <span className="block text-sm font-bold text-wood-text">CM Studio</span>
                <span className="block text-[11px] text-wood-muted">
                  {isManual
                    ? "คู่มือประกอบสำหรับลูกค้า"
                    : isAdmin
                      ? "Admin จัดรอบตัดรวมแผ่น & Demand"
                      : "เครื่องมือเจ้าของร้าน (BOQ & QR)"}
                </span>
              </span>
            </div>
          ) : (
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
                  เฟอร์นิเจอร์ไม้พร้อมประกอบ
                </span>
              </span>
            </button>
          )}

          {!isUnlistedTool && (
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
                <span>หน้าร้าน</span>
              </button>
            </nav>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {route.kind === "catalog" && (
          <CatalogPage
            catalogItems={SHOW_ALL_CATALOG ? CATALOG_ITEMS : HERO_CATALOG_ITEMS}
            onOpenItem={(slug) => navigate(`/furniture/${encodeURIComponent(slug)}`)}
          />
        )}

        {route.kind === "detail" && activeItem && (
          <DetailPage
            item={activeItem}
            materials={DEFAULT_MATERIALS}
            initialQuery={route.query}
            onBack={() => navigate("/")}
            onProceedToOrder={(hash) => navigate(hash)}
          />
        )}

        {(route.kind === "order" || (route.kind === "checkout" && !ENABLE_CHECKOUT)) &&
          activeItem && (
            <OrderSummaryPage
              item={activeItem}
              materials={DEFAULT_MATERIALS}
              initialQuery={route.query}
              onBackToDetail={(hash) => navigate(hash)}
              onProceedToCheckout={(hash) => navigate(hash)}
            />
          )}

        {route.kind === "checkout" && ENABLE_CHECKOUT && activeItem && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
                กำลังโหลดหน้าชำระเงิน...
              </div>
            }
          >
            <CheckoutPage
              item={activeItem}
              materials={DEFAULT_MATERIALS}
              initialQuery={route.query}
              onBackToOrder={(hash) => navigate(hash)}
              onBackToStore={() => navigate("/")}
            />
          </Suspense>
        )}

        {route.kind === "packing" && activeItem && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
                กำลังโหลดเครื่องมือส่งโรงไม้และแพ็กกล่อง...
              </div>
            }
          >
            <PackingToolsPage
              item={activeItem}
              materials={DEFAULT_MATERIALS}
              initialQuery={route.query}
              onOpenManual={(hash) => navigate(hash)}
              onSwitchItem={(slug) => navigate(`/packing/${encodeURIComponent(slug)}`)}
            />
          </Suspense>
        )}

        {route.kind === "manual" && activeItem && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
                กำลังโหลดคู่มือประกอบ 3D...
              </div>
            }
          >
            <AssemblyManualPage
              item={activeItem}
              materials={DEFAULT_MATERIALS}
              initialQuery={route.query}
            />
          </Suspense>
        )}

        {route.kind === "admin" && (
          <Suspense
            fallback={
              <div className="rounded-2xl border border-wood-border bg-wood-surface p-8 text-center text-sm text-wood-muted">
                กำลังโหลดหน้าจัดรอบตัดรวมแผ่น...
              </div>
            }
          >
            <AdminBatchPage
              catalogItems={CATALOG_ITEMS}
              materials={DEFAULT_MATERIALS}
              onNavigateHash={(hash) => navigate(hash)}
            />
          </Suspense>
        )}

        {route.kind !== "catalog" && route.kind !== "admin" && !activeItem && (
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
              กลับหน้าร้าน
            </button>
          </section>
        )}
      </main>

      <footer className="no-print border-t border-wood-border bg-wood-surface/70 py-5 text-center text-xs text-wood-muted">
        CM Studio · เฟอร์นิเจอร์ไม้พร้อมประกอบตามขนาดจริง · ตัด ปิดขอบ และเจาะรูนำครบชุด
      </footer>
    </div>
  );
}

export default App;

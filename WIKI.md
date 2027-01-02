# CM Studio — Project WIKI (Living Diary)

> **Prune Policy (9arm Single-File Memory):** ไฟล์นี้คือสมุดบันทึกกลางไฟล์เดียวของโปรเจกต์ อัปเดตหัวข้อ **Decisions & Pitfalls** และ **Active Status** ก่อนเปิด PR ทุกครั้ง และคอย **ลบข้อมูลที่ล้าสมัยหรือผิดพลาดออก** ให้กระชับเสมอ (ไม่เกิน ~200 บรรทัด) — ไม่ใช้ Indexing MCP หรือไฟล์ memory ซ้อนหลายชั้น

---

## 1. Architecture & Stack

Monorepo แบบ **Static Frontend-Only** (`npm workspaces`: `packages/*`, `apps/*`) — ไม่ใช้ Backend, Database หรือ Object Storage (โหลดทันที ไม่มี cold-start, ค่าใช้จ่าย $0/เดือน):

| Workspace | Stack | Role |
| :--- | :--- | :--- |
| `packages/shared` (`@cm-studio/shared`) | TypeScript, Zod | Shared types & validation schemas (`furnitureItemSchema`, `LoadDuty`, `JoineryMode`, `DrillingGuide`, `Assembly3DStage`) + `DEFAULT_MATERIALS` (`hmr_green_18`, `plaswood_18` ฯลฯ) / `DEFAULT_FINISHES` |
| `apps/web` (`@cm-studio/web`) | React 19, Vite 6, Tailwind CSS v4, Lucide, Three.js (lazy), `write-excel-file`, Vitest | Catalog, customizer, `normal`/`heavy` load capacity, `standard`/`craft` joinery, `BoardDrillingMapSvg`, `woodworkingWarnings.ts`, on-demand physics modal, 2D Front+Side & cut layout SVGs (`122×244 cm`), lazy 3D assembly viewer, 3-sheet Excel BOQ export |

- **Deploy:** **GitHub Pages** อย่างเดียว ผ่าน [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) (ดูขั้นตอนที่ [`docs/DEPLOY.md`](docs/DEPLOY.md))
- **Data Source:** Static JSON ใน `apps/web/src/data/furniture/*.json` (validate ด้วย Zod ใน `scripts/verify.mjs`)

---

## 2. Catalog & Furniture Specs (Easy → Hard)

Catalog เรียงลำดับจากง่าย → ยาก (`low → medium → high` และชั่วโมงทำระดับเริ่มต้น) ทุกแบบรองรับ `normal`/`heavy` (`reinforce_heavy`) และมี `drillingGuides` วัดจากฉากขอบไม้:

| # | File / Slug | Category | Complexity | Key Spec & Assembly Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `wall-shelf.json` (`wall-shelf`) | `storage` | `low` | ชั้นวางของติดผนังแบบเดี่ยว + `heavy` เพิ่มฉาก L กลาง & พุกเหล็ก Ø8mm + `craft` แกนลอยซ่อน Ø10mm |
| 2 | `open-cabinet-40x30x54.json` (`open-cabinet-40x30x54`) | `cabinet` | `low` | ตู้เก็บของแบบเปิด 5 ด้าน (`40×30×54 cm`) ติดแผ่นหลังล็อกฉากก่อนใส่ชั้นกลาง |
| 3 | `wood-bench.json` (`wood-bench`) | `seating` | `medium` | ม้านั่งแบบยาว + `heavy` เพิ่มแผงขาค้ำกลางหนา 25 mm + `craft` บ่า Dado/Z-Clips |
| 4 | `bedside-nightstand.json` (`bedside-nightstand`) | `cabinet` | `medium` | โต๊ะข้างเตียง 1 ลิ้นชัก (`45×40×55 cm`) รางลูกปืน 35 cm + ขาฐาน 4×4 cm |
| 5 | `shoe-storage-bench.json` (`shoe-storage-bench`) | `seating` | `medium` | ม้านั่งเก็บรองเท้า (`90×35×48 cm`) ที่นั่ง 25 mm + แผงกั้นกลางรับแรง + ตีนตู้ 6 cm |
| 6 | `sample-cabinet.json` (`sample-cabinet`) | `cabinet` | `medium` | ตู้เก็บของบานคู่ บานพับถ้วย Ø35mm (2.2 cm) + `craft` บังใบ Rabbet & รูชั้น 3 ระดับ |
| 7 | `coffee-table.json` (`coffee-table`) | `table` | `medium` | โต๊ะกลางรับแขก (`100×55×45 cm`) ขา 4.5×4.5 cm + คานร่น 5 mm + Z-Clips |
| 8 | `desk-with-drawer.json` (`desk-with-drawer`) | `desk` | `high` | โต๊ะ 2 ลิ้นชักเต็มหน้า (`120×60×75 cm`) รางลูกปืน 3 ตอน (หักราง 2.7 cm) |

---

## 3. Hard Rules & Conventions

- **Units (`cm` default):**
  - ข้อความคำอธิบายผู้ใช้, โน้ต และป้าย 3D ใช้ **`cm`** สำหรับความกว้าง ลึก สูง ระยะ และขนาดแผ่นไม้ (`122×244 cm`)
  - ใช้ **`mm`** เฉพาะความหนาไม้ (`6/9/15/18/20/25 mm`), ค่าแอ่นตัว/ช่องไฟเล็ก (`2/4 mm`), ระยะใบเลื่อย (`kerf 3 mm`), และสเปกสกรู/ดอกสว่าน (`M4×40mm`, `M3.5×16mm`, `Ø6mm`, `Ø35mm`)
- **Naming & Branding:**
  - ห้ามใส่วงเล็บ `()` ในชื่อเฟอร์นิเจอร์ (`nameTh` / `nameEn`)
  - ห้ามเอ่ยชื่อแบรนด์ภายนอก (`IKEA`, `Shopee` ฯลฯ) ใน UI copy, JSON และคอมเมนต์โค้ด
- **Static Fallback (`CATALOG_ITEMS`):**
  - `apps/web/src/data/index.ts` ต้อง include ไฟล์ JSON เฟอร์นิเจอร์ครบทุกชิ้นใน `CATALOG_ITEMS` เสมอ (มี Vitest กันตกหล่น)
- **3D Viewer Architecture:**
  - `textures3d.ts` และ `sceneBuilders3d.ts` ถูก import ได้เฉพาะใน `AssemblyViewer3D.tsx` (lazy-loaded chunk) เพื่อไม่ให้ bundle หลักบวม
  - ชิ้นส่วนย่อย กาว และสกรูของลิ้นชักต้อง parent ไว้ใต้ `drawerGroup` เพื่อให้ `closeAtStage` เลื่อนปิดพร้อมกันเรียบร้อย (และปรับ stage index รองรับ `reinforce_heavy`)
- **Load Capacity vs Physics Modal:**
  - ตัวเลขประมาณการ `รับน้ำหนักสูงสุด ~XX kg` บนหน้าหลักมาจาก `loadCapacity.ts` (คงไว้ไม่ให้กระโดด)
  - การคำนวณฟิสิกส์จริงอยู่ใน `structuralPhysics.ts` และแสดงเฉพาะใน `PhysicsCalculatorModal.tsx` (on-demand popup, ไม่โชว์เป็นค่าเริ่มต้น)
- **Workshop Filter:**
  - แสดงตัวเลือกเครื่องมือใน `DetailPage` เท่านั้น (หน้าแรกเป็น catalog-only รวมช่องค้นหา/ตัวกรอง/กริดในกล่องเดียว)
  - ทั้ง 4 ระดับ (`none`, `drill_basic`, `handheld_power`, `full_shop`) ใช้ template กรอบแจ้งเตือนสีเหลืองรูปแบบเดียวกันใน `apps/web/src/lib/workshop.ts`
- **DetailPage & Craft Mode:**
  - ลบหัวข้อ `ระดับงาน (เริ่มต้น)` ออกจาก `DetailPage.tsx` แล้ว (ไม่นำกลับมา)
  - โหมดประณีต (`craft`) ใช้กฎเดือยไม้ `1/3` ความหนา (`≤15→Ø6`, `16–22→Ø8`, `≥23→Ø10`) ร่อง Dado/Rabbet บวกความยาว `+2×grooveDepth` และ **ไม่แสดงสกรูภายนอก** (2D/3D/Cut List)
  - การ dispatch ลอจิก 2D/3D/LoadCapacity/Physics ใช้ `slug`-first (`resolveModelKind`) แทน `category`
- **Knowledge Base & Git Remotes:**
  - คลังความรู้อยู่ที่ `docs/knowledge/README.md` (`docs/knowledge/sources/<slug>/SUMMARY.md`) — **แยก PR โค้ดออกจาก PR `docs/knowledge/`** เสมอ (ห้าม stage `docs/knowledge/` ปนกับ code commit)
  - ห้ามแต่ง/เดาเนื้อหาคลิปที่ไม่มีซับ ให้ระบุตามจริงว่าไม่มีซับ
  - Remote: `origin` (`siberiannip/cm-studio`) เป็นหลัก, ห้ามแตะ remote `personal` (`wongsatornn/cm-studio`) เว้นแต่ผู้ใช้สั่ง
- **Excel BOQ Export:**
  - 3 ชีต (`BOQ`, `Cut List`, `ระยะเจาะและเซาะร่อง`) ใช้ฟอนต์ไทย `Cordia New` ขนาด 14pt (`apps/web/src/lib/exportBoqExcel.ts`)

---

## 4. Commands & Verification (Windows PowerShell 5.1)

> ใช้ `;` แทน `&&` และเรียก `npm.cmd` / `npx.cmd` บน PowerShell 5.1 เสมอ

| Task | Command |
| :--- | :--- |
| Full verify loop (แนะนำก่อนเปิด PR) | `npm.cmd run verify` |
| ตรวจเฉพาะ JSON schema (`@cm-studio/shared`) | `npm.cmd run verify:data` |
| Dev frontend | `npm.cmd run dev` |
| Build (`@cm-studio/shared` + `@cm-studio/web`) | `npm.cmd run build` |
| Preview production build | `npm.cmd run preview` |
| Typecheck ทั้ง 2 workspaces | `npm.cmd run typecheck` |
| Unit tests (`@cm-studio/web` Vitest) | `npm.cmd run test` |
| Parallel experiment (Git Worktree) | `git worktree add ../cm-studio-<topic> -b feat/<topic>` |

`npm.cmd run verify` ทำครบวงจร: build `@cm-studio/shared` → validate `apps/web/src/data/furniture/*.json` → typecheck/build/Vitest `@cm-studio/web`

---

## 5. Decisions & Pitfalls Log ("What Worked / What Broke")

- **Git Flow A + Squash Merge (PR #1):** ใช้ `main` เป็น branch หลักเดียว ไม่ commit/push ตรงเข้า `main` (กันเพิ่มด้วย `.agents/hooks.json` + `scripts/safety-guard.mjs`)
- **Thai UI & Excel Font (PR #7):** ลบวงเล็บในชื่อเฟอร์นิเจอร์, ใช้ 2D SVG Front+Side เป็นหน้าหลัก, ย้าย 3D Viewer ไปไว้ในแท็บขั้นตอนประกอบแบบ slide, เปลี่ยนฟอนต์ Excel BOQ เป็น `Cordia New`
- **3D Realism & Desk Redesign (PR #8):** สร้าง procedural wood texture, beveled boards, spinning helical screws, รางลูกปืน 3 ตอน, และเปลี่ยนหน่วยเริ่มต้นเป็น `cm`
  - *Pitfall:* ย้ายรางลิ้นชักจากกลางไปด้านข้างส่วนล่างเพื่อรับน้ำหนักจริง และขยาย `openPullDist` ไม่ให้ท็อปโต๊ะบังตอนประกอบลิ้นชัก 6 จังหวะ
- **Catalog Sync & Alignment Fixes (PR #9):**
  - *Pitfall:* `sample-cabinet` เคยหายเพราะตกหล่นจาก `CATALOG_ITEMS` → ใส่กลับและเพิ่ม Vitest ตรวจครบทุก slug
  - *Pitfall:* ตู้เก็บของบานคู่ Step 1 เคยไฮไลต์แผงข้างติดมา และ Stage 3 สกรูหลังลอยไม่ตรงขอบ → จำกัด `highlightPartIds` เป็น `["sc-b-top"]` และวางสกรูหลัง 12 จุดตรงกึ่งกลางขอบโครงตู้
  - *Pitfall:* `evaluateWorkshopCompatibility` เคยแสดงข้อความของ `drill_basic` ให้ `none` → แยก branch ครบทั้ง 4 ระดับ
- **Load Capacity, Physics Modal & Static Frontend-Only (PR #10, `17f935e`):**
  - เพิ่มตัวเลือก `normal`/`heavy` (`loadCapacity.ts`), ชิ้นเสริม 3D (`reinforce_heavy`), `drillingGuides` + ปุ่ม `ระยะเจาะ` ใน 3D, และ Popup คำนวณฟิสิกส์จริง (`structuralPhysics.ts` + `PhysicsCalculatorModal.tsx`)
  - ถอดหน้า Admin (`จัดการแบบ`), `apps/api`, `Dockerfile`, `render.yaml`, `docker-compose.yml` และย้ายมา deploy **GitHub Pages อย่างเดียว** ($0/เดือน, ไม่มี cold-start)
  - *Pitfall:* หลังลบ `apps/api` ต้องย้าย `vitest` เข้า `apps/web/package.json` และรัน `npm.cmd install` เพื่อให้อัปเดต `package-lock.json` ให้ CI `npm ci` ผ่าน
  - *Pitfall:* ใน `structuralPhysics.ts` (Composite T-section สำหรับคานเสริมใต้ชั้นกว้างอย่าง `sample-cabinet`), การใช้ `I / cMax` ตรงๆ ทำให้ `S` ลดลงกว่าแผ่นเรียบได้ → ใช้ค่าไม่ต่ำกว่า `sRect + sRib` เพื่อให้การเสริมไม้คานสะท้อนกำลังรับแรงที่เพิ่มขึ้นจริง
  - *Pitfall:* ใน `packages/shared/src/schemas/furniture.ts` เคยเกิด TS2448/TS2454 เพราะอ้าง `nonEmptyString` ก่อนประกาศ
- **No Indexing MCP / Extra Memory Files:** ให้อ่านโค้ดจริง + ใช้ `WIKI.md` ไฟล์เดียว (และ `GEMINI.md` แบบย่อ) เพื่อลด token และกันข้อมูลขัดแย้ง
- **Rename to `cm-studio` (`chore/rename-cm-studio`, merged PR #1 `40a21c8`):** เปลี่ยนชื่อโฟลเดอร์, ชื่อแบรนด์ (`CM Studio`), และ npm workspaces (`@chang-mai/*` → `@cm-studio/*`)
- **Craft Mode & 5-Model Knowledge Upgrades (`feat/craft-mode-and-model-upgrades` — Phase 1):**
  - เพิ่ม `JoineryMode` (`standard` | `craft`), ขยาย `DrillingGuide` (อ้างอิง 2 ขอบ + `faceSide` + `markers` สำหรับผัง 2D SVG) และเพิ่ม `joineryCraft.ts` (เดือยไม้ `1/3` ความหนา, ร่อง Dado/Rabbet บวกความยาว `+2×grooveDepth`, Z-Clips, แกนลอยซ่อน)
  - ปรับ `open-cabinet` ให้ติดแผ่นหลังล็อกฉากก่อนใส่ชั้น, `sample-cabinet` บานพับ `2.2 cm`, `desk-with-drawer` หักราง `2.7 cm`, และเปลี่ยน dispatch 2D/3D/Physics เป็น `slug`-first
  - เพิ่ม `BoardDrillingMapSvg.tsx` และชีตที่ 3 ใน BOQ Excel (`ระยะเจาะและเซาะร่อง`)
- **New Models, Smart Warnings & Thai Materials (`feat/new-models-and-woodworking-ux` — Phase 2):**
  - เพิ่ม 3 โมเดล (`bedside-nightstand`, `shoe-storage-bench`, `coffee-table`), หมวด `table`, stage `install_top`, Smart Warnings (`apps/web/src/lib/woodworkingWarnings.ts` แสดงใน `FurnitureCustomizer.tsx`), และวัสดุใหม่ `hmr_green_18` (`E=3400 / MOR=32`) + `plaswood_18` (`E=1550 / MOR=22`) พร้อม texture `"hmr"`/`"plaswood"` ใน `textures3d.ts`
  - *Pitfall:* ทุกครั้งที่เพิ่มโมเดลใน catalog หรือเปลี่ยนจำนวนชีต Excel BOQ ต้องอัปเดต assertion ใน `apps/web/tests/customizer.test.ts` ให้ตรงกัน และระวัง `edit_file` target ซ้ำกันใน `CatalogPage.tsx` (`CategoryIcon` vs `FurnitureThumb`)
- **Flat-Pack Kit MVP & Business Positioning (`feat/restructure-flatpack-mvp`):**
  - Positioning หลัก: ทดสอบโมเดล **Zero-Machine Custom Flat-Pack Kit** (Pre-order → ส่งโรงตัดพาร์ทเนอร์ตัด/ปิดขอบ/เจาะ → แปะ QR 3D เฉพาะชิ้น); **ห้ามสร้าง DXF/Minifix/Backend ก่อนผ่าน Phase 0** (หาโรงตัดพาร์ทเนอร์ + ตัดต้นแบบจริง 1 ชิ้น) และปิดยอดทดลองจริง
  - เพิ่ม `urlState.ts` (hash deep-link `?w&d&h&mat&duty&joinery&tab` + unlisted `#/manual/<slug>` สำหรับ QR ในกล่อง), `edgeBanding.ts` (สเปกปิดขอบ PVC รายชิ้นใน UI และคอลัมน์ `ปิดขอบ PVC` ในชีต `Cut List` ของ Excel BOQ), `flatPackPricing.ts` (Floor margin 1,200 บ. + เตือนชิ้น `< 3,500 บ.`), `FlatPackOrderModal.tsx` (คัดลอกสเปกสั่งตัด + ดาวน์โหลด BOQ + lazy `qrcode` SVG ชี้ไป `#/manual/<slug>` ชั่วคราว), และรวม Workspace skill `.agents/skills/production-business-advisor/SKILL.md`
- **Storefront Restructure & Phase 0 Freeze (`feat/restructure-flatpack-mvp` PR #6 → `chore/phase0-freeze-rework`):**
  - หน้าร้าน (`CatalogPage.tsx`): หัวข้อ `เฟอร์นิเจอร์ไม้พร้อมประกอบ` + สไลด์การ์ดหลายมุม + ราคาประมาณการเดียว (`netPriceThb = totalMaxThb`); แยก `FurnitureThumbSvg.tsx` ใช้ร่วมกับหน้าสรุปสเปก
  - หน้าสินค้า (`DetailPage.tsx`): Header เหลือเฉพาะชื่อไทย/อังกฤษ/คำอธิบาย; **ตัด `"ตามแบบมาตรฐาน"` ออก** และตั้งไม้จริงตามแบบผ่าน `resolveDefaultMaterialId`; ปุ่ม **`แสดงตัวอย่างสินค้า`** เปิด `ProductPreviewModal.tsx` (2 มุมมอง: 3D โต้ตอบ + ภาพเทียบคนไร้ป้ายข้อความ); หน่วย `cm` อย่างเดียว
  - **Phase 0 Freeze & Hero Focus (`featureFlags.ts`, `data/index.ts`):** Freeze หน้าชำระเงิน `#/checkout/<slug>` (`CheckoutPage.tsx`, `promptpay.ts`, `thaiAddress.ts`) ไว้หลัง `VITE_ENABLE_CHECKOUT=true` (default `false`, lazy-loaded), กันไม่ให้สร้าง QR/เลขบัญชีตัวอย่างเมื่อ `isPlaceholder === true`, และโฟกัสหน้าร้านเฉพาะ **2 Hero Products** (`shoe-storage-bench`, `open-cabinet-40x30x54` ผ่าน `HERO_CATALOG_ITEMS`; เปิดครบ 8 แบบได้ด้วย `VITE_SHOW_ALL_CATALOG=true`)
  - **Owner vs Buyer Split:** ย้าย **`ดาวน์โหลด BOQ (.xlsx)`** และ **`QR คู่มือประกอบ 3D`** ออกจากหน้าลูกค้า (`OrderSummaryPage.tsx` เหลือเฉพาะราคาประเมินเบื้องต้น + ปุ่มคัดลอกสเปกขอใบยืนยันราคา) ไปไว้ในหน้าลับเจ้าของร้าน `#/packing/<slug>` (`PackingToolsPage.tsx`, lazy-loaded) เพื่อให้ `#/manual/<slug>` ไม่หลุดก่อนซื้อ
  - **Phase 0–1 Production & Sheet Economics:** สั่งโรงไม้เฉพาะ **ตัด + ปิดขอบ PVC** บน **HMR เมลามีน 18mm (ล็อก 1–2 สี: ขาว/โอ๊ค ไม่ต้องทำสี)** → เจ้าของร้านเจาะรูนำเองด้วย **Edge Drilling Jig + สกรู Confirmat** (ไม่ใช้แผ่นทาบ 1:1 และยังไม่ใช้ Minifix) + ส่งตรง กทม./ปริมณฑล; ลดเศษแผ่น `122×244 cm` ด้วย Hero SKU ที่กินเกือบเต็มแผ่น + Batch สีเดียว / แปลงเศษไม้เป็นชั้นวางแถม (Zero-Waste Bonus)
  - *Pitfall:* `AssemblyManualPage.tsx` ต้องใช้ `resolveStorefrontCustomization` (ไม่ใช่ `resolveInitialCustomization`) เพื่อไม่ให้ไม้เริ่มต้นหายเมื่อ QR ละ `mat=`; `CatalogPage` ต้องคำนวณราคาผ่าน `applyCustomization` ให้ตรงกับ `#/order`; `copyText` ต้องตรวจผลสำเร็จของ `navigator.clipboard.writeText` จริงก่อนแสดง `"คัดลอกแล้ว"`
- **Beginner 3D Visual Flat-Pack Manual (`feat/hero-3d-assembly-manual`):**
  - ยกเครื่อง `#/manual/<slug>` สำหรับ 2 Hero Products (`shoe-storage-bench`, `open-cabinet-40x30x54`) แยกเป็น pure data engine `flatPackManual.ts` + เวกเตอร์ไอคอน `ManualIcons.tsx` + โหมด `mode="manual"` ใน `AssemblyViewer3D.tsx` โดยไม่กระทบ `exportBoqExcel.ts` (ชีต `ระยะเจาะและเซาะร่อง`) หรือ `mode="showcase"`
  - เพิ่มหน้าเปิดกล่องเช็กอุปกรณ์ (3D exploded + ติ๊กเช็กแผ่นไม้ `A`–`H` และถุงสกรู), ป้ายรหัส `A/B/C` ลอยติดชิ้นไม้ 3D (`createPartBadgeSprite`), ลูกศรทิศทาง 3D, กล้องหันโฟกัสอัตโนมัติตามขั้น (`rear_3q` สำหรับแผ่นหลัง, `underside_front` สำหรับฉาก L ใต้ที่นั่ง), ปุ่ม `แยกชิ้นดู`, และแถบนำทางด้านล่างสำหรับมือถือ
  - เติมสกรูตีนตู้/แผ่นหลัง/ชั้นรองเท้า/แผงกั้นกลาง และฉากเหล็ก L ครบ 6 ตัว + สกรูสั้น 12 ตัวใน `buildShoeStorageBench3D` ให้ตรงกับคู่มือ 1:1 และแยก `AssemblyManualPage` เป็น lazy chunk ใน `App.tsx`
  - **Single-Price Storefront Consistency (`DetailPage` / `ActionableTabs`):** ถอดตารางต้นทุนวัสดุรายชิ้น (และแหล่งซื้อ DIY) ออกจากหน้าสินค้าลูกค้า เปลี่ยนเป็นแท็บ `สิ่งที่จะได้รับในกล่อง` + แสดงราคาประเมินชุดพร้อมประกอบตัวเลขเดียว (`estimateFlatPackKitPrice().netPriceThb`) ให้ตรงกัน 100% ทั้ง `CatalogPage` = `DetailPage` = `OrderSummaryPage` (ต้นทุนวัสดุ/BOQ ละเอียดดูได้เฉพาะใน `#/packing/<slug>`)
  - *Pitfall:* `makeLBracket` มีขาตั้งอยู่ที่แกน `-Z` เมื่อหมุน `+Math.PI/2` ขาตั้งจะชนฝั่ง `-X` — ฉากที่แผงกั้นกลาง (`x = +t/2`) ต้องวางที่ `t/2 + 0.02` พร้อมหมุน `+Math.PI/2` เพื่อไม่ให้ลอยกลางอากาศ
- **UX/UI Storefront & Mobile Polish (`feat/ux-ui-polish`):**
  - เพิ่ม `materialSwatches.ts` (zero Three.js) ใช้ซิงก์สีไม้จริงทั้งใน `FurnitureCustomizer`, `FurnitureThumbSvg` และ `ProductPreviewModal` (`HumanScaleIllustrationSvg`)
  - หน้าร้าน (`CatalogPage`): ซ่อน Search/Category filter เมื่อมี ≤ 3 แบบ, เพิ่ม 3-Step Value Strip, คลิกได้ทั้งใบการ์ด
  - หน้าสินค้า (`DetailPage` / `FurnitureCustomizer`): ถอดกล่อง 3D ซ้ำข้าง Header ออก (เหลือปุ่มเปิดตัวอย่างจุดเดียว), เปลี่ยน Slider เป็นแถบ Scale Bar อ่านอย่างเดียว + ปุ่ม `-`/`+` (5 cm), ตั้ง `ไม้ MDF เคลือบเมลามีน (18 mm)` เป็นค่าเริ่มต้น, Swatch สีไม้ + ราคาส่วนต่างสุทธิ (ตัดราคาไม้ดิบ/แผ่น + `1.85×` และ `(normal)/(heavy)` ออก), Sticky Bottom Price+CTA Bar บนมือถือ, ตัดคอลัมน์สูตรเจาะช่างออกจากตารางชิ้นไม้
  - **Area-Based Pricing, Google Sheet Leads & Admin Batch Nesting (`flatPackPricing.ts`, `orderSubmission.ts`, `batchCutLayout.ts`, `AdminBatchPage.tsx`):**
    - เปลี่ยนสูตรราคาเป็นคิดตามพื้นที่ไม้ใช้จริง (`ตร.ม.` + waste 18% รอบตัดรวมแผ่น, floor margin 450 บ.) เพื่อตีตลาดคอนโด/หอพัก (`open-cabinet` ~1,300 บ., `shoe-storage-bench` ~2,050–2,250 บ.; ไม้พิเศษเช่นสัก/พลาสวูดขั้นต่ำ 0.5 แผ่นกันขาดทุนเศษไม้)
    - หน้าสรุป (`OrderSummaryPage`): เปลี่ยนปุ่มคัดลอกสเปกเป็นฟอร์มไม่ต้อง Login (`ชื่อ–นามสกุล`, `อีเมล`, `จังหวัด` 77 จังหวัด, ช่องติดต่อเสริม) ส่งเข้า Google Sheet ผ่าน `VITE_ORDER_SHEET_WEBHOOK_URL` (`scripts/google-apps-script-orders.gs`) + สำเนาใน `localStorage`
    - หน้าลับ `#/admin` (`AdminBatchPage`, lazy-loaded): ดูสรุป Demand แยกรายจังหวัด, นำเข้า SpecJSON จาก Google Sheet, และจำลองวางตัดหลายออเดอร์บนแผ่น `122×244 cm` แผ่นเดียวกันด้วย 2D SVG (`computeBatchCutLayout`) พร้อมเทียบจำนวนแผ่นที่ประหยัดได้จริง
    - ปรับ `AssemblyManualPage` (ยุบ Header มือถือในขั้น 1..N + ปุ่มข้ามหน้าเช็กของ), เพิ่ม Quick Spec Editor ใน `PackingToolsPage`, และ dynamic `document.title` ใน `App.tsx`
- **Editorial Storefront & Buyer-First UX Redesign (`feat/ux-ui-redesign`):**
  - ยกเครื่องหน้าร้าน (`CatalogPage.tsx`) เป็นแนว Editorial Full-Bleed Hero พร้อมภาพสตูดิโอ 3 ภาพใน `apps/web/public/images/` (`hero-entryway.jpg`, `shoe-storage-bench.jpg`, `open-cabinet.jpg` บีบอัดรวม ~244 KB, อ้างผ่าน `import.meta.env.BASE_URL` ให้ทำงานบน GitHub Pages เสมอ) — เตรียมเปลี่ยนเป็นรูปถ่ายของจริงเมื่อทำต้นแบบ Phase 0 เสร็จ
  - ปรับ `App.tsx` ให้ Header หน้าแรกเหลือเฉพาะ wordmark `CM STUDIO`, ปลดกรอบ `max-w-6xl` เฉพาะหน้า `catalog` เพื่อให้ Hero เต็มจอ, และตัดศัพท์โรงไม้ (`ตัด ปิดขอบ เจาะรู`) ออกจากหน้าลูกค้าทั้งหมด
  - ปรับ `DetailPage.tsx` + `FurnitureCustomizer.tsx` + `ActionableTabs.tsx` + `OrderSummaryPage.tsx` ให้เชื่อมโทน Espresso (`--color-wood-ink: #241b14`), ปรับขนาดแบบ 2 ทางสะอาดตา (พิมพ์เลขตรงๆ + สไลเดอร์ `1 cm` ไม่มีปุ่ม `±5 cm` / spinner ซ้ำซ้อน), เลือกวัสดุแบบ **สี + ผลลัพธ์ขึ้นต้น** (แสดง 3 ตัวหลักก่อนพร้อมปุ่มขยายดูครบ 8 แบบใน `DEFAULT_MATERIALS`), ย้ายปุ่ม `ดูตัวอย่าง 3D & เทียบขนาดคน` ไว้ท้าย Customizer ตามลำดับสายตาจากบนลงล่าง, และปรับแท็บ `สรุปชิ้นไม้` เป็นรายการ `ไม้สี... · ขนาด ก × ย cm · N แผ่น` ที่ลูกค้าอ่านเข้าใจทันที
- **Standalone 2D/3D Manual, Admin Option A & Product Doc Registry (`feat/nightstand-manual-and-admin-blueprints` → `feat/restructure-admin-packing-manual`):**
  - แยก registry เอกสารรายสินค้าไว้กลางที่ `apps/web/src/lib/standaloneDocs.ts` และตัดคำว่า `"ประณีต"` ออกจากคู่มือ/แบบสเปกทั้งหมด (ทุกชิ้นใช้มาตรฐานเดียวกัน)
  - ปรับ `#/admin` (`AdminBatchPage.tsx`): ลบกรอบ Header `"เครื่องมือเจ้าของร้าน"` และกราฟ/KPI 4 ช่องออกให้ตรง Figma `07` 1:1, ยุบกล่องบนเป็น **`คลังข้อมูลสินค้า & คู่มือ`** (dropdown + ปุ่มเดียว **`เปิดข้อมูลสินค้า & คู่มือ →`** ไป `#/packing/:slug`), เปลี่ยนคิวออเดอร์เป็นการ์ดแนวตั้งไร้ horizontal scroll (คลิกทั้งใบหรือ `BOQ →` ไป `#/packing/:slug`), ย้ายปุ่ม **`+ นำเข้า JSON`** เข้าแถบหัวข้อคิว, และสรุปผลตัดรวมเป็น KPI 2 ช่อง
  - ปรับ `#/packing/:slug` (`PackingToolsPage.tsx`): ลบ Quick Spec Editor (อ่านสเปกแบบ read-only อัตโนมัติจากออเดอร์/ค่าเริ่มต้น), ปรับกล่อง 1 เป็น **`1. ข้อมูลสินค้า`** (จัดกึ่งกลาง + ปุ่ม **`คัดลอก`** มุมขวาบน + ช่องขนาด read-only + รายการไม้/ลามิเนต/ปิดขอบ PVC + ปุ่ม **`ดาวน์โหลด BOQ (.pdf)`** ผ่าน `exportBoqPdf.ts` และปุ่ม **`แบบสเปกโรงไม้`**), ปรับกล่อง 2 เป็น **`2. QR คู่มือประกอบ`** (ตัด `3D` และดาวน์โหลด QR, แยก 2 ปุ่ม: **`เปิดคู่มือประกอบ`** + **`คัดลอกลิงก์คู่มือ`**)
  - ปรับ `#/manual/:slug` (`AssemblyManualPage.tsx` + `AssemblyViewer3D.tsx` + `bedside-nightstand-user-manual.html`): ปรับ UI ให้ตรง Figma `05` 1:1 (หัวข้อ+ปุ่ม `เช็กของ`, แถบสลับ `3D อนิเมชั่นทีละขั้น` / `คู่มือ 2D (พิมพ์ A4)`, Progress Bar สี Espresso, 3D Stage Card พร้อมปุ่ม `เล่นอนิเมชั่น`/`แยกชิ้นดู`/`รีเซ็ตมุม`, การ์ดชิปชิ้นส่วน, แถบผัง 2D อ้างอิง + กล่องข้อควรระวัง, ปุ่มล่าง 2 ช่องเท่ากัน) และถอดตัวเลขขนาดตายตัวออกจากข้อความขั้นตอนขณะคง 3D ปรับสัดส่วนตามสเปกออเดอร์อัตโนมัติ

---

## 6. Active Status & Backlog

- **Active Scope (Phase 0 Validation Only):** หน้าร้านโฟกัส **2 Hero Products** (`shoe-storage-bench`, `open-cabinet-40x30x54`) + ปรับขนาด/วัสดุ + 3D โต้ตอบ + สรุปสเปกขอใบยืนยันราคา (`#/order/<slug>`) + หน้าลับเจ้าของร้านส่งโรงไม้/สร้าง QR (`#/packing/<slug>`) + คู่มือประกอบ 3D สไตล์คู่มือภาพทีละขั้นสำหรับมือใหม่ (`#/manual/<slug>`, lazy-loaded) — **Freeze `CheckoutPage` ไว้จนผ่าน Phase 0**
- **Phase 0 Field Validation & Kill Criteria (ก่อนเปิด `VITE_ENABLE_CHECKOUT=true` หรือทำ DXF/Minifix):**
  1. ทักโรงตัด+ปิดขอบ HMR 10 แห่งใน 7 วัน — ต้องได้ ≥ 2 เจ้าที่ต้นทุนรวม (ไม้+ตัด+ปิดขอบ+Confirmat+หุ้มมุม) ≤ 2,800 บ. และเหลือกำไร ≥ 1,200 บ./ชุด แล้วอัปเดตตัวเลขจริงลง `flatPackPricing.ts`
  2. ตัดและเจาะต้นแบบจริง `shoe-storage-bench` 1 ชิ้นด้วย Edge Jig + Confirmat — ต้องใช้เวลาเจาะ ≤ 45 นาที/ตัว, ขอบเมลามีนไม่แตก, ประกอบแน่นไม่โยก
  3. ถ่ายรูป/คลิปของจริงทดสอบตลาด 14 วัน + ตั้งค่า GitHub Secret `VITE_ORDER_SHEET_WEBHOOK_URL` (ผูกไว้ใน `.github/workflows/deploy-pages.yml` แล้ว, เทสในเครื่องใส่ที่ `apps/web/.env.local`) — ต้องปิดมัดจำได้อย่างน้อย 1–2 ออเดอร์ (หากไม่ผ่านเกณฑ์ข้อใดข้อหนึ่งให้ปรับโมเดลหรือหยุด)
- **Separate Docs PR:** แตก branch แยก (`docs/woodworking-knowledge-base`) และเปิด PR สำหรับ `README.md`, `docs/README.md`, `docs/knowledge/` (`changmaiindy` 300 คลิป + `731woodworks` 40 คลิป)

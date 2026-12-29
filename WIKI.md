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
- **Storefront Restructure & Bag → Checkout Flow (`feat/restructure-flatpack-mvp`):**
  - หน้าร้าน (`CatalogPage.tsx`): หัวข้อ `เฟอร์นิเจอร์ไม้พร้อมประกอบ` + สไลด์การ์ดหลายมุม + ราคาประมาณการเดียว (`netPriceThb = totalMaxThb`); แยก `FurnitureThumbSvg.tsx` ใช้ร่วมกับหน้า Bag
  - หน้าสินค้า (`DetailPage.tsx`): Header เหลือเฉพาะชื่อไทย/อังกฤษ/คำอธิบาย; **ตัด `"ตามแบบมาตรฐาน"` ออก** และตั้งไม้จริงตามแบบผ่าน `resolveDefaultMaterialId`; ปุ่ม **`แสดงตัวอย่างสินค้า`** เปิด `ProductPreviewModal.tsx` (2 มุมมอง: 3D โต้ตอบ + ภาพเทียบคนไร้ป้ายข้อความ); หน่วย `cm` อย่างเดียว และใช้ราคาสูงสุดเป็นยอดสุทธิเดียว
  - **Multi-Page Order Flow:** กด `สั่งซื้อ` → `#/order/<slug>` (`OrderSummaryPage.tsx` สไตล์ Bag มีปุ่ม `ชำระเงิน`, `คัดลอกสเปก`, `ดาวน์โหลด BOQ (.xlsx)`, และ `QR คู่มือประกอบ 3D`) → `#/checkout/<slug>` (`CheckoutPage.tsx` กรอกชื่อ/เบอร์/อีเมล + ที่อยู่แบบ cascading `จังหวัด→อำเภอ/เขต→ตำบล/แขวง→รหัสไปรษณีย์อัตโนมัติ` ด้วย lazy `thai-address-database` + ชำระเงิน `QR พร้อมเพย์` EMVCo หรือ `เลขบัญชีธนาคาร` + แนบสลิปก่อนกด `เสร็จสิ้น`)
  - *Pitfall:* ใช้ `thai-address-database/database/db.json` แบบ dynamic import + pure TS decoder เพื่อกันปัญหา CJS และแยกเป็น lazy chunk; ตั้งค่าบัญชีรับเงินจริงผ่าน `VITE_PROMPTPAY_ID`, `VITE_PROMPTPAY_NAME`, `VITE_BANK_NAME`, `VITE_BANK_ACCOUNT_NO`, `VITE_BANK_ACCOUNT_NAME`

---

## 6. Active Status & Backlog

- **`feat/restructure-flatpack-mvp`:** Storefront UX เต็มรูปแบบ (`CatalogPage` → `DetailPage` ไม้จริงเริ่มต้น + `ProductPreviewModal` → `OrderSummaryPage` `#/order` → `CheckoutPage` `#/checkout` พร้อมที่อยู่ไทย cascading + PromptPay QR/โอนบัญชี + แนบสลิป → หน้าลับคู่มือ `#/manual/<slug>`)
- **Next / Backlog:**
  - **Phase 0 Validation:** ติดต่อโรงตัด HMR/CNC 5–10 แห่ง + ตัดต้นแบบจริง 1 ชิ้น เพื่อยืนยันต้นทุน/tolerance ก่อนทำ DXF หรือ Minifix
  - แยกหน้า QR ออกจาก Modal สั่งซื้อเป็นหน้าลับเจ้าของร้านเมื่อเริ่มรับออเดอร์จริง
  - แตก branch แยก (`docs/woodworking-knowledge-base`) และเปิด PR สำหรับ `README.md`, `docs/README.md`, `docs/knowledge/` (`changmaiindy` 300 คลิป + `731woodworks` 40 คลิป)

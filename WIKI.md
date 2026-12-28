# CM Studio — Project WIKI (Living Diary)

> **Prune Policy (9arm Single-File Memory):** ไฟล์นี้คือสมุดบันทึกกลางไฟล์เดียวของโปรเจกต์ อัปเดตหัวข้อ **Decisions & Pitfalls** และ **Active Status** ก่อนเปิด PR ทุกครั้ง และคอย **ลบข้อมูลที่ล้าสมัยหรือผิดพลาดออก** ให้กระชับเสมอ (ไม่เกิน ~200 บรรทัด) — ไม่ใช้ Indexing MCP หรือไฟล์ memory ซ้อนหลายชั้น

---

## 1. Architecture & Stack

Monorepo แบบ **Static Frontend-Only** (`npm workspaces`: `packages/*`, `apps/*`) — ไม่ใช้ Backend, Database หรือ Object Storage (โหลดทันที ไม่มี cold-start, ค่าใช้จ่าย $0/เดือน):

| Workspace | Stack | Role |
| :--- | :--- | :--- |
| `packages/shared` (`@cm-studio/shared`) | TypeScript, Zod | Shared types & validation schemas (`furnitureItemSchema`, `LoadDuty`, `DrillingGuide`, `Assembly3DStage`) + `DEFAULT_MATERIALS` / `DEFAULT_FINISHES` |
| `apps/web` (`@cm-studio/web`) | React 19, Vite 6, Tailwind CSS v4, Lucide, Three.js (lazy), `write-excel-file`, Vitest | Catalog, customizer, `normal`/`heavy` load capacity, on-demand physics modal, 2D Front+Side & cut layout SVGs (`122×244 cm`), lazy 3D assembly viewer, Excel BOQ export |

- **Deploy:** **GitHub Pages** อย่างเดียว ผ่าน [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) (ดูขั้นตอนที่ [`docs/DEPLOY.md`](docs/DEPLOY.md))
- **Data Source:** Static JSON ใน `apps/web/src/data/furniture/*.json` (validate ด้วย Zod ใน `scripts/verify.mjs`)

---

## 2. Catalog & Furniture Specs (Easy → Hard)

Catalog เรียงลำดับจากง่าย → ยาก (`low → medium → high` และชั่วโมงทำระดับเริ่มต้น) ทุกแบบรองรับ `normal`/`heavy` (`reinforce_heavy`) และมี `drillingGuides` วัดจากฉากขอบไม้:

| # | File / Slug | Category | Complexity | Key Spec & Assembly Notes |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `wall-shelf.json` (`wall-shelf`) | `storage` | `low` | ชั้นวางของติดผนังแบบเดี่ยว (2D & 3D มีชิ้นเดียว) + `heavy` เพิ่มฉาก L กลาง & พุกเหล็ก Ø8mm |
| 2 | `open-cabinet-40x30x54.json` (`open-cabinet-40x30x54`) | `cabinet` | `low` | ตู้เก็บของแบบเปิด 5 ด้าน (`40×30×54 cm`, ไม้ 18mm, หลัง 9mm) ไม่เซาะร่อง ใช้กาว + สกรู |
| 3 | `wood-bench.json` (`wood-bench`) | `seating` | `medium` | ม้านั่งแบบยาว โครงขาเสริมความแข็งแรง + `heavy` เพิ่มแผงขาค้ำกลางหนา 25 mm |
| 4 | `sample-cabinet.json` (`sample-cabinet`) | `cabinet` | `medium` | ตู้เก็บของบานคู่ บานพับถ้วย Ø35mm (Step 1 ไฮไลต์ `sc-b-top`, Stage 3 สกรูหลัง 12 จุดตรงขอบโครงตู้) |
| 5 | `desk-with-drawer.json` (`desk-with-drawer`) | `desk` | `high` | โต๊ะ 2 ลิ้นชักเต็มหน้า (`120×60×75 cm`) รางลูกปืน 3 ตอนติดด้านข้างส่วนล่าง + animation ประกอบลิ้นชัก 6 จังหวะ |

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
- **Excel BOQ Export:**
  - 2 ชีต (`สรุปรายการวัสดุ`, `รายการตัดไม้`) ใช้ฟอนต์ไทย `Cordia New` ขนาด 14pt (`apps/web/src/lib/exportBoqExcel.ts`)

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

---

## 6. Active Status & Backlog

- **`main` (`40a21c8`):** รวมงานถึง PR #1 (`chore/rename-cm-studio`) เรียบร้อย
- **Active branch (`feat/craft-mode-and-model-upgrades`):** Phase 1 (โหมดประณีต 2 จุดอ้างอิง + อัปเกรด 5 โมเดลเดิม + ผังเจาะ 2D SVG + BOQ ชีต 3)
- **Next / Backlog (Phase 2):**
  - เพิ่มโมเดลใหม่ 3 แบบ (`bedside-nightstand`, `shoe-storage-bench`, `coffee-table`) + ฟีเจอร์เสริม **A** (Smart Warnings) & **B** (`HMR ไส้เขียว`, `พลาสวูด`)
  - คลังความรู้ `docs/knowledge/` (`changmaiindy` 300 คลิป + `731woodworks` 40 คลิป) ยังรอแตก branch/PR เข้า `main`

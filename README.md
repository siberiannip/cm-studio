# CM Studio — คลังแบบเฟอร์นิเจอร์ไม้

เว็บแอปพลิเคชันแบบ **Static Frontend-Only** สำหรับเลือกแบบเฟอร์นิเจอร์ไม้ ปรับขนาดและเลือกชนิดไม้ได้ตามต้องการ พร้อมคำนวณรายการตัดไม้ แผนผังตัดแผ่นมาตรฐาน (`122×244 cm`) คู่มือประกอบ 3D แบบมี animation, Popup คำนวณฟิสิกส์โครงสร้าง และส่งออกใบประมาณราคา (BOQ Excel) — Deploy ฟรีบน **GitHub Pages ($0/เดือน)** โดยไม่ต้องมี Backend หรือ Database

## ฟีเจอร์หลัก

- **แคตตาล็อกแบบเฟอร์นิเจอร์ (เรียงง่าย → ยาก)**
  - รวม 5 แบบมาตรฐาน: `wall-shelf` (ชั้นวางของ), `open-cabinet-40x30x54` (ตู้เก็บของแบบเปิด), `wood-bench` (ม้านั่งแบบยาว), `sample-cabinet` (ตู้เก็บของบานคู่), และ `desk-with-drawer` (โต๊ะทำงาน 2 ลิ้นชัก)
  - ค้นหาและกรองตามหมวดหมู่/ระดับความยากรวมอยู่ในกล่องเดียว โหลดทันทีไม่ต้องรอเซิร์ฟเวอร์
- **ปรับขนาด ชนิดไม้ และระดับการรับน้ำหนัก (`normal` / `heavy`)**
  - กรอกขนาด กว้าง × ลึก × สูง (หน่วยเริ่มต้น `cm`) เลือกชนิดไม้ 6 แบบ (รวมไม้ปิดผิวลามิเนต)
  - เลือกระดับการรับน้ำหนัก **`normal`** หรือ **`heavy`** — ระบบจะเพิ่มชิ้นส่วนเสริมแรง รายการซื้อ ขั้นตอนประกอบ และชิ้นส่วน 3D ให้อัตโนมัติ
- **คำนวณฟิสิกส์โครงสร้าง (On-Demand Popup)**
  - กดปุ่ม **"คำนวณฟิสิกส์โครงสร้าง"** เพื่อเปิด Modal วิเคราะห์กลศาสตร์ไม้จริง (ไม่รกหน้าหลักเป็น default)
  - รองรับการเลื่อนปรับน้ำหนักทดสอบ (kg) และสลับ **กระจายสม่ำเสมอ (UDL)** / **กดจุดกึ่งกลาง (Point Load)**
  - แสดงกราฟ SVG การแอ่นตัวเทียบเกณฑ์ `L/360` และ `L/240`, ค่า creep ระยะยาว, แรงดัด & Safety Factor (`MOR / σ_max`), Composite T-section (Parallel Axis Theorem), แรงเฉือน/ดึงถอนพุก, Euler Column Buckling, แรงพลิกคว่ำ (`F_tip`, `H/D`) และตารางเทียบ `normal` vs `heavy`
- **แบบร่าง 2D & แผนผังตัดแผ่นไม้ (`122×244 cm`)**
  - ภาพร่าง 2D ด้านหน้าและด้านข้างปรับสัดส่วนตามขนาดจริง
  - จัดวางชิ้นไม้แบบ Shelf Packing แยกตามชนิดและความหนา (เผื่อ kerf `3 mm`, หมุนชิ้นไม้ 90°, ไฮไลต์ข้ามกับตาราง Cut List)
- **คู่มือประกอบแบบ Slide & 3D Assembly Viewer**
  - Lazy-loaded Three.js (`AssemblyViewer3D.tsx`) พร้อมลายไม้ procedural, ขอบ beveled, สกรูเกลียว, รางลูกปืน 3 ตอน และ animation ประกอบทีละขั้นตอน
  - ปุ่ม **`ระยะเจาะ`** แสดงเส้นวัดระยะเจาะ/ขันสกรูจากฉากขอบไม้ (หน่วย `cm`) ทั้งในคำอธิบายและในโมเดล 3D
- **ตัวกรองเครื่องมือช่าง 4 ระดับ (ในหน้ารายละเอียดแบบ)**
  - แยกอิสระจากระดับงาน: `none`, `drill_basic`, `handheld_power`, `full_shop` พร้อมคำแนะนำปรับใช้และทางเลือกทดแทน (เช่น แจ้งสั่งตัดจากร้านไม้)
- **ส่งออก BOQ Excel (`.xlsx`)**
  - แยก 2 ชีต (`สรุปรายการวัสดุ`, `รายการตัดไม้`) ใช้ฟอนต์ไทย `Cordia New`

## Tech Stack

- **Monorepo:** npm workspaces (`packages/shared`, `apps/web`)
- **Frontend:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Lucide React
- **3D & Export:** Three.js (lazy chunk), `write-excel-file`
- **Schema & Testing:** Zod, Vitest (`23` unit tests)
- **Deploy:** GitHub Pages via GitHub Actions

## คำสั่งใช้งาน

```powershell
npm.cmd install
```

| คำสั่ง | คำอธิบาย |
| :--- | :--- |
| `npm.cmd run dev` | เปิด Vite dev server สำหรับพัฒนาและทดสอบ |
| `npm.cmd run verify` | Build `@cm-studio/shared` + ตรวจ JSON schema + typecheck + `vite build` + Vitest |
| `npm.cmd run verify:data` | ตรวจ Zod schema ของ `apps/web/src/data/furniture/*.json` อย่างเดียว |
| `npm.cmd run test` | รัน Vitest unit tests (`customizer.test.ts`, `physics.test.ts`) |
| `npm.cmd run build` | Build ทั้ง `@cm-studio/shared` และ `@cm-studio/web` |
| `npm.cmd run preview` | ทดลองเปิดผลลัพธ์จาก `apps/web/dist/` |

> **หมายเหตุสำหรับ Windows PowerShell 5.1:** ใช้ `;` แทน `&&` และเรียกใช้ `npm.cmd` / `npx.cmd`

## โครงสร้างโปรเจกต์

```text
cm-studio/
├── .agents/hooks.json                # PreToolUse command safety guardrail
├── .github/workflows/                # CI (PR) & Deploy to GitHub Pages (main)
├── docs/
│   ├── README.md                     # สารบัญเอกสารโปรเจกต์
│   ├── DEPLOY.md                     # คู่มือ Deploy บน GitHub Pages ($0/เดือน)
│   └── knowledge/                    # คลังความรู้งานไม้ (รองรับหลายแหล่งความรู้)
├── packages/shared/                  # Shared TS types, Zod schemas, default materials
├── scripts/
│   ├── safety-guard.mjs              # บล็อกคำสั่งอันตราย (push main, force push, wipe)
│   └── verify.mjs                    # ตัวตรวจ schema, typecheck, build และ tests
├── apps/web/
│   ├── src/
│   │   ├── components/               # 2D/3D viewers, customizer, physics modal, tabs
│   │   ├── data/furniture/           # แบบเฟอร์นิเจอร์ต้นแบบ 5 ไฟล์ (JSON)
│   │   ├── lib/                      # customizer, cutLayout, loadCapacity, structuralPhysics, 3D, BOQ
│   │   └── pages/                    # CatalogPage, DetailPage
│   └── tests/                        # customizer.test.ts, physics.test.ts
├── GEMINI.md                         # Entry rules สำหรับ AI Agent (Hybrid Boris × 9arm)
└── WIKI.md                           # สมุดบันทึกสถานะโปรเจกต์ไฟล์เดียว (Living Diary)
```

## เอกสารเพิ่มเติม & ข้อจำกัด

- **การ Deploy:** ดูรายละเอียดที่ [docs/DEPLOY.md](docs/DEPLOY.md) (GitHub Pages Static Deploy)
- **คลังความรู้งานไม้:** ดูแหล่งความรู้และคู่มือสังเคราะห์ที่ [docs/knowledge/README.md](docs/knowledge/README.md)
- **บันทึกโปรเจกต์ / กติกา:** ดูรายละเอียดที่ [WIKI.md](WIKI.md)
- **ราคาวัสดุ (THB):** เป็นค่าประมาณการเบื้องต้น (`reviewMeta.status: "draft"`) ควรตรวจสอบราคาจริงกับร้านค้าไม้ก่อนสั่งซื้อ
- **ผลการคำนวณฟิสิกส์:** ใช้สมมติฐานวัสดุเนื้อเดียวกัน (Isotropic/Static) เพื่อช่วยประเมินเปรียบเทียบเบื้องต้น ไม่แทนการรับรองจากวิศวกรโครงสร้าง

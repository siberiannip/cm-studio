# คู่มือการ Deploy ระบบ CM Studio (Static Frontend-Only — $0/เดือน)

เอกสารนี้สรุปขั้นตอนการนำระบบ **CM Studio** ขึ้นใช้งานจริงแบบ **Static SPA 100%** บน **GitHub Pages** โดยไม่ต้องดูแล Backend, Database หรือ Object Storage (ไม่มีค่าใช้จ่าย และโหลดทันทีไม่มี cold-start)

| ส่วนของระบบ | บริการที่ใช้ | ค่าใช้จ่าย | หน้าที่ |
|---|---|---|---|
| **Frontend** (`apps/web`) | **GitHub Pages** | ฟรี ($0/เดือน) | Static SPA (`https://siberiannip.github.io/cm-studio/`) |
| **Catalog Data** | Static JSON ใน repo | ฟรี | `apps/web/src/data/furniture/*.json` (validate ด้วย `@cm-studio/shared`) |

---

## ขั้นที่ 1: เปิดใช้งาน GitHub Pages

1. เปิด GitHub repo `siberiannip/cm-studio` (หรือ `wongsatornn/cm-studio` สำหรับ remote `personal`) → **Settings** → **Pages**
2. ตรง **Build and deployment → Source** เลือก **`GitHub Actions`**

> ไม่ต้องตั้งค่า `VITE_API_BASE_URL`, `DATABASE_URL`, `ADMIN_TOKEN` หรือตัวแปร Secret ใดๆ อีกต่อไป

---

## ขั้นที่ 2: Auto-Deploy ผ่าน GitHub Actions

โปรเจกต์ใช้ workflow [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml):

- ทุกครั้งที่ **merge PR เข้า branch `main`** ระบบจะทำงานอัตโนมัติ:
  1. `npm ci`
  2. `npm run verify` (build `@cm-studio/shared` → ตรวจ schema JSON ทั้งหมด → typecheck → `vite build` → Vitest)
  3. อัปโหลด `apps/web/dist` และ deploy ขึ้น GitHub Pages
- หากต้องการสั่ง deploy ด้วยตนเอง: เข้าแท็บ **Actions** → **Deploy to GitHub Pages** → กด **Run workflow** (เลือก branch `main`)

URL เว็บไซต์: **`https://siberiannip.github.io/cm-studio/`**

---

## ขั้นที่ 3: ทดสอบ Production Build ในเครื่องก่อน Merge

```powershell
cd C:\Users\MSI\workspace\cm-studio
npm.cmd run verify
npm.cmd run preview
```

เปิด URL ที่ Vite แสดง เพื่อตรวจหน้าแคตตาล็อก, ปรับขนาด/วัสดุ, 2D SVG, แผนตัดแผ่น, 3D Assembly Viewer, BOQ Excel และ Popup คำนวณฟิสิกส์โครงสร้าง

---

## ขั้นที่ 4: การเพิ่มหรือแก้ไขแบบเฟอร์นิเจอร์

1. เพิ่มหรือแก้ไฟล์ JSON ใน `apps/web/src/data/furniture/`
2. หากเพิ่มไฟล์ใหม่ ให้นำไปใส่ใน `CATALOG_ITEMS` ที่ `apps/web/src/data/index.ts`
3. รัน `npm.cmd run verify` เพื่อตรวจ Zod schema และ unit tests (รวมถึงเทสป้องกันตกหล่นจาก `CATALOG_ITEMS`)
4. เปิด PR เข้า `main` — หลัง merge เว็บจะอัปเดตอัตโนมัติภายใน ~1–2 นาที

---

## Checklist หลัง Deploy

- [ ] เปิด `https://siberiannip.github.io/cm-studio/` เห็นรายการเฟอร์นิเจอร์ครบ 5 แบบทันที ไม่มีข้อความ offline/cold-start
- [ ] ไม่มีปุ่ม `จัดการแบบ` บนแถบเมนู และเข้า `#/admin` จะไม่แสดงหน้า admin
- [ ] กดเข้าแบบเฟอร์นิเจอร์ → ทดลองปรับขนาด, เลือกไม้, สลับ `normal` / `heavy` และกดปุ่ม **"คำนวณฟิสิกส์โครงสร้าง"** ได้ปกติ
- [ ] เปิดแท็บขั้นตอนการประกอบ → โมเดล 3D และปุ่ม `ระยะเจาะ` แสดงผลครบ
- [ ] ดาวน์โหลด BOQ Excel (`.xlsx`) เปิดภาษาไทยได้สวยงาม

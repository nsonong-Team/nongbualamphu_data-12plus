# ระบบข้อมูลสินค้าอัตลักษณ์ 12Plus+ จังหวัดหนองบัวลำภู

เว็บสำหรับให้หน่วยงานกรอก แก้ไข และดูข้อมูลการผลิตและรายได้ของสินค้าอัตลักษณ์ 14 รายการ

- **หน้าเว็บ:** React (Vite) เปิดผ่าน GitHub Pages
- **ฐานข้อมูล:** Google Sheet
- **Backend:** Google Apps Script (Web App)

## ที่ตั้งค่าไว้แล้ว

- **Google Sheet:** [ฐานข้อมูลสินค้าอัตลักษณ์ 12Plus+ หนองบัวลำภู](https://docs.google.com/spreadsheets/d/1uaAq9XjyxwgLZvltwfbiY9nZUbbtwiUAjnYrAQPnbjk/edit) มีรายชื่อสินค้า 14 รายการ และกลุ่ม 40 กลุ่มนำเข้าไว้แล้ว
- **Apps Script Web App:** ตั้ง Script property `SHEET_ID` ไว้แล้ว และใส่ URL เป็นค่าเริ่มต้นใน `src/data/api.js`

ตั้ง `VITE_GAS_URL` เพื่อใช้ Web App ตัวอื่นได้ หรือตั้ง `VITE_GAS_URL=demo` เพื่อใช้**โหมดสาธิต**: ตัวเลขทั้งหมดเป็นข้อมูลตัวอย่าง และข้อมูลที่กรอกจะเก็บไว้ในเบราว์เซอร์นั้นเท่านั้น

## 1. ตั้งค่า Google Sheet + Apps Script

1. สร้าง Google Sheet ใหม่ 1 ไฟล์
2. ไปที่เมนู **ส่วนขยาย → Apps Script** ลบโค้ดเดิมทิ้ง แล้ววางโค้ดจาก [`apps-script/Code.gs`](apps-script/Code.gs)
3. เลือกฟังก์ชัน `setup` แล้วกด **Run** (ครั้งแรก Google จะขอสิทธิ์ ให้กดอนุญาต) ระบบจะสร้างชีต `products`, `enterprises`, `reports` ให้
4. กด **Deploy → New deployment** เลือกประเภท **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. คัดลอก **Web app URL** (ลงท้ายด้วย `/exec`) เก็บไว้

> ถ้าแก้โค้ดใน Code.gs ภายหลัง ต้องไปที่ **Deploy → Manage deployments → Edit → New version** ทุกครั้ง URL จึงจะได้โค้ดใหม่

## 2. รันบนเครื่องตัวเอง

```bash
npm install
cp .env.example .env.local   # แล้วใส่ VITE_GAS_URL=<Web app URL>
npm run dev
```

เมื่อเชื่อม Sheet แล้ว ให้เปิดหน้า **กรอกข้อมูล** แล้วกด **นำเข้ารายชื่อเริ่มต้น** ระบบจะนำเข้าสินค้า 14 รายการ และกลุ่ม/ผู้ประกอบการจากแบบฟอร์ม Excel เดิม (ดู `src/data/seed.json`)

## 3. เผยแพร่บน GitHub Pages

1. Push โปรเจกต์นี้ขึ้น GitHub repository (branch `main`)
2. ไปที่ **Settings → Pages → Build and deployment → Source:** เลือก **GitHub Actions**
3. (ไม่บังคับ) ถ้าจะใช้ Web App ตัวอื่น ไปที่ **Settings → Secrets and variables → Actions → Variables** แล้วเพิ่มตัวแปร `VITE_GAS_URL`
4. ทุกครั้งที่ push ขึ้น `main` เว็บจะ build และ deploy ใหม่อัตโนมัติ ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))

## อัปเดต v1.2 (ธ.ค. 2569): พิกัดแผนที่และรูปกลุ่ม — ต้อง Deploy Apps Script ใหม่

เว็บเวอร์ชันนี้เพิ่มคอลัมน์ `map_link`, `photo_url` ในชีต enterprises และคำสั่งอัปโหลดรูป (เก็บใน Google Drive โฟลเดอร์ "12Plus+ รูปกลุ่มผู้ประกอบการ")
ต้องอัปเดตโค้ด Apps Script ครั้งเดียว ไม่อย่างนั้นพิกัด/รูปจะไม่ถูกบันทึก

1. เปิด Google Sheet → ส่วนขยาย → Apps Script → วางโค้ดจาก `apps-script/Code.gs` ทับของเดิม → บันทึก
2. เลือกฟังก์ชัน `setup` → Run → อนุญาตสิทธิ์ (ครั้งนี้จะขอสิทธิ์ Google Drive เพิ่ม สำหรับเก็บรูป)
3. Deploy → **Manage deployments** → กดดินสอแก้ deployment เดิม → Version: **New version** → Deploy
   (ใช้ deployment เดิม URL จะไม่เปลี่ยน ไม่ต้องแก้ VITE_GAS_URL)

## โครงสร้างข้อมูลใน Sheet

| ชีต | เก็บอะไร |
|---|---|
| `products` | สินค้าอัตลักษณ์ 14 รายการ |
| `enterprises` | ข้อมูลกลุ่ม/ผู้ประกอบการ ช่องทางจำหน่าย ปัญหาและความต้องการ ผู้กรอกข้อมูล (หนึ่งแถวต่อหนึ่งกลุ่ม) |
| `items` | ผลิตภัณฑ์ของแต่ละกลุ่ม หนึ่งกลุ่มมีได้หลายแถว เชื่อมด้วย `enterprise_id` |
| `certs` | มาตรฐานและการรับรอง หนึ่งผลิตภัณฑ์มีได้หลายแถว เชื่อมด้วย `item_id` |
| `reports` | รายงานผลผลิตและรายได้ ทั้งรายเดือน (`period = monthly`) และรายปี (`period = yearly`) |

ปีใช้ พ.ศ. ทุกรายการเก็บชื่อผู้กรอกและเวลาแก้ไขล่าสุดไว้ด้วย

ช่องที่ติ๊กเลือกได้หลายข้อ (ช่องทางจำหน่าย ปัญหา ความต้องการ) เก็บเป็นข้อความเดียวคั่นด้วย ` | ` เช่น `Facebook: เพจกลุ่มข้าว | ตลาดชุมชน / ตลาดท้องถิ่น | อื่น ๆ: ขายส่งโรงสี`

> **อัปเดตจากเวอร์ชันแรก (patch-1.1):** วางโค้ด Code.gs ใหม่แล้ว Deploy เป็น New version ก็พอ ระบบจะสร้างชีต `items` / `certs` และเพิ่มคอลัมน์ใหม่ท้ายชีต `enterprises` ให้เองตอนบันทึกครั้งแรก ข้อมูลเดิมไม่ถูกย้ายหรือลบ กลุ่มเดิมที่เปิดแก้ไขจะดึงผลิตภัณฑ์ มาตรฐาน และช่องทางจำหน่ายจากคอลัมน์เก่ามาใส่ฟอร์มให้ แล้วย้ายไปเก็บในรูปแบบใหม่เมื่อกดบันทึก

## อัปเดตรายชื่อเริ่มต้นจาก Excel

ไฟล์ Excel ต้นฉบับอยู่ใน `data/raw/` ถ้าแบบฟอร์มเปลี่ยน ให้สร้าง `seed.json` ใหม่ด้วย:

```bash
npm install --no-save xlsx@0.18.5
node scripts/build-seed.cjs node_modules
```

## ข้อควรรู้

- เว็บเปิดให้ทุกคนที่มีลิงก์กรอกและแก้ไขได้ (ไม่มีระบบล็อกอิน) ตามที่ตกลงไว้
- GitHub Pages เป็นเว็บสาธารณะ ข้อมูลใน Sheet (รวมชื่อและเบอร์โทร) จึงอ่านได้โดยทุกคนที่มีลิงก์ Web App

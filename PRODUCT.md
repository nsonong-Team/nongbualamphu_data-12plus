# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React (Vite) single-page app hosted on GitHub Pages (github.io). Google Sheets is the database; Google Apps Script (deployed as a web app) is the backend API. Decided by the user.

## Users

- **Agency staff (หน่วยงานต่างๆ)** in Nong Bua Lam Phu province who collect production and revenue figures from community enterprises and farmers, then enter or correct them on the site. They use desktop and mobile about equally, sometimes in the field.
- **Dashboard viewers**: both provincial decision makers who want the province-level picture (totals, trends, comparisons between products and districts) and agency staff who drill down into a single group's figures.

## Product Purpose

One shared place to record and see production and revenue for the province's 14 identity products under the "12Plus+" value-add program (ข้าวหอมมรกต, อ้อย, ควายงาม, โคเนื้อ, ไก่พื้นเมือง, ปลาน้ำจืด, เห็ด, ผักหวานป่า, กล้วย, ผ้าฉนวนลุ่มภู, ว่านอุษาลำภู, กาแฟภูซาง, GI คล้าศรีบุญเรือง, GI ผ้าขิดสลับหมี่). It replaces the per-product Excel templates. Success means agencies actually fill it in, and the dashboard reflects the real numbers without anyone merging spreadsheets.

## Positioning

The site uses the province's own reporting form as its data model: the network directory, monthly reports with a next-month forecast, and yearly reports going back three years (2567–2569 B.E.). Figures entered in the form are the figures the dashboard shows. The next-month forecast exists so the provincial commerce office can find markets for producers ahead of supply.

## Operating Context

- Navigation flow: Home → choose **Dashboard** or **Data entry**. Data entry → choose **All records** (browse, see who has entered what, edit) or **New record**.
- Since v1.3 (Dec 2026): anyone with the link may view and add records, but editing or deleting an existing record needs a 6-digit PIN, checked by Apps Script. PINs live only in the Script Properties (`EDIT_PINS`), never in this public repo.
- Every record keeps who reported it, when it was last updated, and (for PIN edits) who edited it.
- A sibling site, the QR-based simple sales report for elderly producers (`nongbualamphu_data-12plus_form_only`), writes monthly reports into the same sheet.
- Goals, scope and rules in Thai: see PROJECT.md.

## Capabilities and Constraints

- Data entities, per the source forms: (1) enterprise/group profile (district, name, address, phone, products, processing type, price + unit, raw-material source, highlights, production method, monthly capacity, certified products, standards, sales location, online channel + link, problems & support needs); (2) monthly report (group, month/year, product, quantity, unit, quantity produced, revenue in baht, forecast for next month, note); (3) yearly report (group, year B.E., product, quantity, unit, revenue, note).
- Some products report per individual farmer, not per group (กาแฟภูซาง). Some products have more than one product line (for example ข้าวหอมมรกต and ข้าวฮาง).
- Years are in the Buddhist Era (พ.ศ.). The UI language is Thai.
- As of 2026-12-01 the source sheets contain the network directory (17 rice groups, 31 coffee farmers) but no production or revenue figures yet. The dashboard must handle empty data well.
- GitHub Pages is public and static, so anything shipped in the bundle is public.
- Undecided: the final site name and the owning agency. Use a placeholder title until the user provides them.

## Brand Commitments

None yet. The site name is a placeholder.

## Evidence on Hand

- Source templates: `data/raw/ตารางเก็บข้อมูล/*.xlsx` (7 products) and `data/raw/สรุปรายการข้อมูลมูลค่าเพิ่ม 12Plus+.xlsx` (index of the 14 products).
- There are no real production or revenue figures yet. Do not show invented numbers as real data. Any sample data must be labeled as a sample.

## Product Principles

1. Entering a report must be faster than filling in the Excel template it replaces.
2. Show completeness: make it obvious which groups have reported for a period and which have not.
3. One source of truth: the Google Sheet. The site never keeps its own divergent copy.
4. Trust through traceability: every change shows who made it and when.

## Accessibility & Inclusion

Thai-language users of mixed digital literacy, on desktop and mobile. Use readable Thai typography, large touch targets, and clear labels with units.

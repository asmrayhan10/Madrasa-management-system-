# Project Status — Jamia Darul Ulum Bangladesh (MMS & Public Website)

Last updated: `2026-12-19`  
Stack: **React 19 + Vite + TypeScript + Tailwind CSS v4 + Firebase Firestore & Google Auth**

---

## 1. Exact Folder Structure

```text
/
├── .env.example
├── .gitignore
├── PROJECT_STATUS.md
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── index.html
├── metadata.json
├── package.json
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── assets/
    │   └── images/
    │       ├── dept_hifz_quran_1797701228863.jpg
    │       ├── dept_kitab_library_1797701226892.jpg
    │       ├── hero_madrasa_campus_1797701226824.jpg
    │       ├── madrasa_archway_heritage_1797701227231.jpg
    │       └── madrasa_courtyard_architecture_1797694085113.jpg
    ├── components/
    │   ├── DashboardShell.tsx
    │   ├── ErrorBoundary.tsx
    │   ├── LoginScreen.tsx
    │   ├── accountant/
    │   │   ├── AccountantPanel.tsx
    │   │   ├── CsvImportTab.tsx
    │   │   ├── ExpensesAndCashbookTab.tsx
    │   │   ├── FeeCollectionTab.tsx
    │   │   ├── FundsAndDonationsTab.tsx
    │   │   └── ReceiptPreviewModal.tsx
    │   ├── muhtamim/
    │   │   ├── CardGeneratorTab.tsx
    │   │   ├── MuhtamimDashboardTab.tsx
    │   │   ├── MuhtamimPanel.tsx
    │   │   ├── PromotionWizardTab.tsx
    │   │   └── SettingsTab.tsx
    │   ├── public/
    │   │   ├── AboutAndDepartmentsPage.tsx
    │   │   ├── AdmissionPage.tsx
    │   │   ├── DonatePage.tsx
    │   │   ├── FatwaAndContactPage.tsx
    │   │   ├── HomePage.tsx
    │   │   ├── PublicLayout.tsx
    │   │   └── ResultsAndNoticesPage.tsx
    │   └── ustaz/
    │       ├── AttendanceTab.tsx
    │       ├── ExamMarksTab.tsx
    │       ├── HifzLoggerTab.tsx
    │       └── UstazPanel.tsx
    ├── data/
    │   ├── schemaRegistry.ts
    │   └── seedData.ts
    ├── lib/
    │   ├── csvHelper.ts
    │   ├── firebase.ts
    │   ├── grading.ts
    │   ├── hijri.ts
    │   ├── i18n.ts
    │   ├── mmsService.ts
    │   ├── offlineQueue.ts
    │   ├── publicContent.ts
    │   └── receiptBuilder.ts
    └── types/
        └── mms.ts
```

---

## 2. Database Collections (29 Firestore Collections)

All core tables include `branch_id` for multi-branch readiness and `is_deleted` soft deletes. `audit_logs` is strictly append-only / immutable (`allow update, delete: if false`).

| Domain | Collections |
| :--- | :--- |
| **Core & RBAC** | `branches`, `roles`, `users`, `settings` (includes `hijri_day_offset`, `logo_url`, `affiliation_type`) |
| **Academic & Hifz** | `departments`, `classes_marhalas` (Alia 1–12/Dakhil/Alim + Qawmi/Befaq marhalas), `guardians`, `students` (includes optional `blood_group`), `enrollments` (Gregorian + Hijri years), `attendance` (class + hostel roll call), `hifz_logs`, `sms_queue` |
| **Finance & Transparency (BD 2026 Policy)** | `fee_heads`, `fund_accounts` (General, Zakat, Sadaqah, Lillah Boarding, Construction), `student_invoices`, `payments` (mandatory reason on void/edit), `donors`, `donations`, `expense_vouchers`, `audit_logs` (immutable), `public_transparency_summary` |
| **Exams & Results** | `exams`, `exam_subjects`, `exam_marks` (Alia GPA-5 + Qawmi division grading), `public_results` (published marksheets + TC verification) |
| **Public Portal & Darul Ifta** | `notices`, `fatwas` (Darul Ifta Q&A), `admission_applications` (public `pending` submit), `donation_pledges` (public `pending_verification` submit) |

---

## 3. Completed Features

### Authentication & RBAC Shell (`/login`, `/dashboard`)
- Real Google OAuth login (`firebase/auth`) + role-scoped preview mode (`super_admin`, `nazim_accountant`, `ustaz_teacher`, `guardian`, `student`).
- Bangla primary labels with live Bangla/English toggle and dual Hijri/Gregorian dates adjusted by `hijri_day_offset` (`-1`, `0`, `+1`).
- One-click **Seed Database** control for Super Admin to populate all 29 collections and record a `SEED` audit log.
- Role-gated Firestore security rules (`firestore.rules`) validated via `@firebase/eslint-plugin-security-rules` and deployed via `fax.DeployRules`.

### Super Admin / Muhtamim Panel (`src/components/muhtamim/`)
- **Executive Dashboard:** Today's Attendance %, Monthly Fee Collection (Cash vs Bank/MFS ratio bar), Segregated Fund Balances (Zakat, Lillah Boarding, Construction, General, Sadaqah), Pending Online Admissions with 1-click Approve/Reject, and latest immutable `audit_logs` feed.
- **Bulk Printable ID & Admit Card Generator:** Filter by Class/Marhala and print A4-ready sheets (8 ID cards per page with photo placeholder, ID, blood group, guardian phone, and QR code; 4 Admit cards per page with exam details and signatures).
- **Year-End Promotion Wizard:** 3-step flow selecting source/target Class & Session, reviewing students and unpaid dues, marking Promote / Graduate / Dropout / Hold, carrying forward unpaid fee balances as new invoices, and logging an immutable audit record.
- **Institution Settings:** Edit Madrasa name (BN/EN), address, phone, email, EIIN/Befaq code, HTTPS `logo_url`, affiliation type (`alia` / `qawmi` / `both`), active years, and instant global `hijri_day_offset` (`-1` / `0` / `+1`) toggle.

### Accountant / Nazim Panel (`src/components/accountant/`)
- Fee collection by student/roll/phone, waivers/fines, payment channel (Cash, Bank, bKash, Nagad, TrxID).
- Receipt preview supporting **58mm/80mm Thermal POS** and **A4 PDF** print layouts with dual dates and QR code.
- Mandatory reason + immutable `audit_logs` entry enforced both in UI and `firestore.rules` on payment void/edit.
- Segregated fund ledgers, donor receipts, expense vouchers, daily cashbook, and CSV bulk student/opening-balance import.

### Ustaz Panel (`src/components/ustaz/`)
- Mobile-first daily class & hostel/boarding attendance (`Present`/`Absent`/`Leave`/`Late`), Mark All Present, `localStorage` offline draft queue + sync button, and absentee `sms_queue` entries.
- Hifz & Sabak logger (para, page, sabaq, sabaq_para, manzil/ampara, status, remarks, history).
- Exam marks entry with Alia GPA-5 / Qawmi division validation and draft save.

### Public Website (`/`, `/about`, `/departments`, `/admission`, `/results`, `/notices`, `/donate`, `/fatwa`, `/contact`)
- Fast mobile-first layout tuned for Bangladesh 3G/4G networks with Bangla/English toggle and dual Hijri/Gregorian dates.
- Home hero, notices ticker, quick stats, Muhtamim's message, departments & fee summaries, Shura committee & affiliations.
- Multi-step Online Admission form saving `pending` applications and returning a printable QR Tracking ID slip.
- Exam Result search with printable marksheet + Transfer Certificate (TC) verification tab.
- Filterable Notice Board with client-side downloadable text attachments.
- Donation & Transparency Portal with fund cards, bKash/Nagad/Bank pledge receipt with QR, and read-only Public Annual Financial Summary table.
- Darul Ifta Q&A (searchable rulings + private pending question submission), click-to-load YouTube bayan slot, click-to-load Google Maps slot, and direct Call/WhatsApp links.

---

## 4. Remaining TODOs for Live Production Rollout

1. **SMS Gateway Integration:** Connect `sms_queue` to a live Bangladeshi SMS provider (e.g., SSL Wireless, MuthoFun, or BulkSMSBD) via a server-side Express `/api/sms/send` route with API keys in `.env` (never client-side).
2. **bKash / Nagad / SSLCommerz Merchant API:** Add server-side tokenized payment initiation and IPN/webhook verification to automatically move `donation_pledges` and `admission_applications` from `pending` to `verified`/`approved` and post ledger entries.
3. **Firebase Storage for Photos & Notice PDFs:** Replace local-only photo previews on `/admission` and `.txt` notice downloads with real Firebase Storage uploads (enforcing file size & MIME security rules).
4. **Live YouTube Bayan Embed ID:** Store the official YouTube video/playlist ID in `settings` so the `/contact` bayan player streams real institutional lectures.
5. **Automated Scheduled Backups & Multi-Admin Governance:** Schedule nightly Firestore exports to Cloud Storage and review `firestore.rules` before opening to additional branches/roles.
6. **Custom Domain & PWA Offline Polish:** Configure custom `.edu.bd` domain DNS, SSL, and optional service worker caching for intermittent campus connectivity.

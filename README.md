<div align="center">

<img src="public/logo/logo-256.webp" alt="Fahad's Tutorial" width="120" />

# SSC Academic Course Feedback Platform

**A mobile-first, Bengali-language feedback system built for [Fahad's Tutorial](https://ft.education)** —
students rate courses and teachers, admins get live dashboards and exportable reports, and every
response lands in Google Sheets.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)
![Netlify Functions](https://img.shields.io/badge/Netlify-Functions-00C7B7?logo=netlify&logoColor=white)
![Google Sheets API](https://img.shields.io/badge/Google_Sheets-API_v4-34A853?logo=googlesheets&logoColor=white)
![Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)

</div>

---

## Overview

Fahad's Tutorial runs SSC 2027 / SSC 2028 academic courses (and future batches). The platform replaces generic
Google Forms with a purpose-built flow: students give structured feedback on each course **and each teacher assigned
to their batch**, in Bengali, on their phones. Responses go to **Google Sheets** through server-side
**Netlify Functions**. A protected **Admin Dashboard** manages courses, teachers, batches, questions, forms, sheets and
reports, so nothing needs a code change.

### Highlights

| | |
|---|---|
| 📱 **Student experience** | Step-by-step mobile flow, accessible star ratings, conditional follow-up questions, autosave & resume, Bengali digit input |
| 🛠️ **No-code admin** | Create a course + its feedback form + Google Sheet in one click; manage teachers, batches and questions from the UI |
| 📊 **Analytics & reports** | Live dashboard charts; course / teacher / batch / custom reports exported to **PDF (correct Bengali shaping), Excel and CSV** |
| 🔐 **Security by design** | scrypt-hashed admin password, HMAC-signed HttpOnly session cookies, CSRF header check, rate limiting, honeypot, Zod validation on every endpoint, strict security headers. All secrets are server-side only |
| ⚡ **Lightweight backend** | Google APIs called with plain `fetch` + signed JWT (no `googleapis` package), so cold starts are fast |

### Architecture

```mermaid
flowchart LR
  S[Student · mobile browser] -->|React SPA| F[Netlify Functions /api/*]
  A[Admin · dashboard] -->|session cookie| F
  F -->|Service account JWT| G[(Google Sheets<br/>master + per-course)]
  F --> D[Google Drive<br/>sheet creation]
  F --> B[(Netlify Blobs<br/>teacher photos)]
```

> 📘 **বাংলায় ধাপে ধাপে সম্পূর্ণ Integration Guide:** [docs/SETUP_GUIDE_BN.md](docs/SETUP_GUIDE_BN.md)

---

## Contents

1. [Features](#features)
2. [Tech stack](#tech-stack)
3. [Folder structure](#folder-structure)
4. [Local setup](#1-local-setup)
5. [Google Cloud setup](#2-google-cloud-setup)
6. [Google Sheets API](#3-google-sheets-api) · [Google Drive API](#4-google-drive-api)
7. [Service account](#5-service-account-setup) · [Sharing the master sheet](#6-share-the-master-google-sheet-with-the-service-account)
8. [Environment variables](#7-environment-variables)
9. [Netlify deployment](#8-netlify-deployment)
10. [Admin credentials](#9-admin-credentials-setup)
11. [Troubleshooting](#10-troubleshooting)
12. [How data is stored](#how-data-is-stored) · [Reports & counting rules](#reports--counting-rules)
13. [Known limitations](#known-limitations)

---

## Features

**Student portal** (`/`, `/feedback`, `/f/<course-slug>`)
- Step-by-step flow: Welcome → Student info → Course selection → one step per selected course → Overall → Review → Submit → Thank-you.
- Only the selected courses — and only the teachers assigned to that course **for the student's batch** — are shown.
- Accessible, touch-friendly 1–5 star rating (keyboard arrows / 1–5 keys, 48 px targets, screen-reader labels).
- Conditional follow-ups (improvement reasons appear only when overall rating ≤ 3).
- One optional comment per course (not per teacher).
- LocalStorage autosave with **“You have an unfinished feedback. Continue?”** and restart; reload-safe mid-flow; phone back button moves between steps.
- Bengali digits accepted (`০১৭…` → `017…`), mobile/Facebook/login validation, clear errors, retry on network failure.
- Direct course forms (`/f/physics`): course pre-selected, other courses hidden unless the admin allows them.
- Duplicate protection (Batch + Website Login Number, optionally + Mobile), idempotent retries, honeypot, per-IP rate limit. No Student ID, no NPS, no student accounts.

**Admin dashboard** (`/admin`, protected)
- Dashboard: total / per-batch / today / this-week responses, active courses & teachers, average course & teacher rating, charts (responses over time, course averages, teacher averages, batch comparison). No “best/worst” labels; items are shown in configured order.
- Courses: **Create Course & Feedback Form** (config + unique slug + teacher links + form route + analytics + report + sheet mapping in one click), edit, enable/disable, delete, duplicate, per-batch teacher matrix, reorder, copy link, open form, view responses, analytics, generate report, create sheet.
- Teachers: add/edit, photo upload (resized in the browser, stored in Netlify Blobs), active toggle, assign to courses × batches, analytics & feedback, report.
- Batches: add/rename/enable/disable/reorder, **copy course setup** from another batch (e.g. SSC 2027 → SSC 2028).
- Questions: star rating / single select / multi select / text / textarea; label, key, required, scope (Student Info, Course, Teacher, Overall), conditional logic, active, order, option editor. Core questions are locked (key/type) so reports keep working.
- Students: search by name, mobile, website login number, Facebook ID, school; detail page with all ratings, comments, overall feedback, submission history, **Allow resubmission** (admin reset).
- Responses: filter, paginate, view answers, admin notes, exclude spam/test entries, export Excel/CSV.
- Reports: Course, Teacher, Batch, Student Responses and Custom (batch, course, teacher, date range, min/max rating, pace, improvement reason) with **PDF, Excel and CSV** export.
- Forms & Sheets: create/connect master spreadsheet, initialize/seed tabs, test connection, create a separate course sheet, **create sheets for all courses** (per-course success/failure), sync existing responses, open sheets, toggle direct forms.
- Settings: site title, logo, intro & thank-you text, feedback open/closed, duplicate rules, autosave, review page, direct forms, Google status, report defaults.

---

## Tech stack

React 19 + TypeScript (strict) · Vite · Tailwind CSS v4 · shadcn/ui (Radix) · React Router · React Hook Form + Zod ·
TanStack Query · Lucide · Recharts · Framer Motion (admin only) · Netlify Functions (v2) · Google Sheets API v4 ·
Google Drive API v3 · jsPDF + html-to-image (PDF with correct Bengali shaping) · SheetJS (Excel) · Netlify Blobs · Vitest.

Google APIs are called with plain `fetch` + a signed JWT (no heavy `googleapis` package → fast cold starts).

---

## Folder structure

```
├── index.html
├── netlify.toml                    # build, SPA fallback, security headers
├── .env.example                    # every environment variable, documented
├── netlify/
│   ├── functions/                  # one file per endpoint, mounted at /api/<name>
│   │   ├── get-form-config.ts      submit-feedback.ts        (public)
│   │   ├── asset.ts                                            (public images)
│   │   ├── admin-auth.ts           admin-config.ts           admin-settings.ts
│   │   ├── admin-course.ts         admin-teacher.ts          admin-batch.ts
│   │   ├── admin-question.ts       admin-upload.ts           admin-students.ts
│   │   ├── admin-responses.ts      admin-sheets.ts           get-admin-summary.ts
│   │   ├── get-course-report.ts    get-teacher-report.ts     get-batch-report.ts
│   │   ├── get-custom-report.ts    create-course-sheet.ts    create-all-course-sheets.ts
│   │   └── sync-course-sheet.ts
│   └── utils/
│       ├── google/                 # googleAuth (JWT/OAuth), googleSheetsService, googleDriveService
│       ├── workbook/               # WorkbookBackend: googleWorkbook (prod) + localWorkbook (dev only)
│       ├── repositories/           # configRepository, responseRepository
│       ├── tableStore.ts           # header-mapped rows (column order never matters)
│       ├── schema.ts               # tab names + base headers (the sheet contract)
│       ├── validationService.ts    submissionService.ts      reportService.ts
│       ├── courseSheetService.ts   adminConfigService.ts     seedService.ts
│       └── auth.ts  http.ts  env.ts  storage.ts  blobService.ts  rateLimit.ts  errors.ts  cells.ts
├── public/
│   ├── logo/                       # official logo (badge, FT mark, favicons, og image)
│   └── teachers/                   # optional static teacher photos
├── scripts/hash-password.mjs       # ADMIN_PASSWORD_HASH generator
├── src/
│   ├── components/
│   │   ├── ui/                     # shadcn/ui: button, card, input, select, checkbox, radio-group, textarea,
│   │   │                           # badge, progress, tabs, dialog, alert-dialog, sheet, table,
│   │   │                           # dropdown-menu, skeleton, sonner (toast), separator, switch, label
│   │   ├── feedback/               # StarRating, ChoiceGroup, QuestionField, QuestionList, FlowShell, …
│   │   ├── admin/                  # AdminLayout, dialogs, filters, ResponsesTable, reports/*
│   │   ├── charts/                 # TrendChart, AverageBars, DistributionBars, GroupedBars
│   │   └── common/ErrorBoundary.tsx
│   ├── pages/
│   │   ├── student/                # FeedbackFlowPage, WelcomePage, StudentInfoPage, CourseSelectionPage,
│   │   │                           # CourseFeedbackPage, OverallFeedbackPage, ReviewPage, SuccessPage
│   │   └── admin/                  # LoginPage, DashboardPage, CoursesPage, CourseDetailPage, TeachersPage,
│   │                               # TeacherDetailPage, StudentsPage, StudentDetailPage, ResponsesPage,
│   │                               # ReportsPage, FormsSheetsPage, BatchesPage, QuestionsPage, SettingsPage
│   ├── data/seed/                  # initial batches, courses, teachers, assignments, questions, settings
│   ├── lib/core/                   # pure logic shared with the server (questions, validation, stats, dates)
│   ├── lib/export/                 # csv, excel, pdf
│   ├── schemas/                    # Zod schemas shared by forms and functions
│   ├── services/                   # feedbackApi, adminApi
│   ├── store/feedbackStore.tsx     # student draft state + autosave
│   ├── hooks/  routes/  types/
│   └── main.tsx
└── tests/                          # vitest: validation, Google adapter (mocked), end-to-end on dev adapter
```

---

## 1. Local setup

Requirements: **Node 20+** (22 recommended).

```bash
npm install
cp .env.example .env
npm run hash-password           # prints ADMIN_PASSWORD_HASH=…  → paste into .env
npm run generate-secret         # paste as ADMIN_SESSION_SECRET in .env
npm run dev                     # http://localhost:5173  (admin: /admin)
```

`npm run dev` serves the Netlify Functions at `/api/*` through a small Vite plugin, so the Netlify CLI
is optional (`netlify dev` also works).

**Without Google credentials** (`STORAGE_ADAPTER=local`), a **development-only** adapter stores the
workbook as JSON under `.data/` and seeds it automatically. It runs the same repositories, validation,
duplicate rules and reports as production — only the lowest storage layer differs. It is refused
outside `npm run dev` / `netlify dev`, so production can never silently use fake storage.
To use real Google Sheets locally, fill the Google variables and set `STORAGE_ADAPTER=google`.

Quality checks:

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

---

## 2. Google Cloud setup

1. Open <https://console.cloud.google.com/> and sign in with the Google account that should own the project.
2. Project picker → **New Project** → name it e.g. `fahads-tutorial-feedback` → **Create**. Note the **Project ID** (`GOOGLE_PROJECT_ID`).

## 3. Google Sheets API

**APIs & Services → Library** → search **Google Sheets API** → **Enable**.

## 4. Google Drive API

**APIs & Services → Library** → search **Google Drive API** → **Enable**.
(Needed for creating the master spreadsheet and separate course spreadsheets inside a folder.)

## 5. Service account setup

1. **IAM & Admin → Service Accounts → Create service account**, name `feedback-bot` → **Done** (no roles needed).
2. Open it → **Keys → Add key → Create new key → JSON** → download.
3. From the JSON file copy:
   - `client_email` → `GOOGLE_CLIENT_EMAIL`
   - `private_key` → `GOOGLE_PRIVATE_KEY` (keep the `\n` sequences exactly as in the file)
   - `project_id` → `GOOGLE_PROJECT_ID`
4. **Never commit the JSON file.** (`.gitignore` already blocks `*service-account*.json` and `credentials*.json`.) Delete it after copying the values.

## 6. Share the master Google Sheet with the service account

**Option A — use an existing sheet (works with any Google account):**
1. Create an empty Google Sheet (e.g. “SSC Academic Feedback — Master”).
2. **Share** → add the `GOOGLE_CLIENT_EMAIL` address as **Editor** (untick “Notify”).
3. Copy the ID from the URL `https://docs.google.com/spreadsheets/d/<ID>/edit` → `MASTER_SPREADSHEET_ID`,
   or paste the URL in **Admin › Forms & Sheets › Connect Existing Master Spreadsheet**.
4. Click **Initialize tabs** — all 12 tabs are created and empty metadata tabs are seeded (existing data is never overwritten).

**Option B — let the app create spreadsheets (master and per-course sheets):**
Service accounts have **no Drive storage of their own**, so new files must live in a **Shared Drive**:
1. Create a Shared Drive (Google Workspace) and a folder inside it.
2. Add the service account email as **Content manager** of the Shared Drive.
3. Put the folder ID (`https://drive.google.com/drive/folders/<ID>`) in `GOOGLE_DRIVE_FOLDER_ID`
   (or Admin › Settings › Google).
4. Use **Create Master Spreadsheet** / **Create Separate Course Sheet** / **Create Sheets for All Courses**.

On a personal Gmail (no Shared Drives), either use Option A for the master sheet and skip separate course
sheets, or set the optional OAuth variables (`GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`,
`GOOGLE_OAUTH_REFRESH_TOKEN` of a real user with Sheets + Drive scopes, e.g. created via the OAuth Playground);
files are then created in that user's Drive.

## 7. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_CLIENT_EMAIL` | yes (prod) | Service account email |
| `GOOGLE_PRIVATE_KEY` | yes (prod) | Service account private key (`\n` escaped). Alternative: `GOOGLE_PRIVATE_KEY_BASE64` |
| `GOOGLE_PROJECT_ID` | recommended | Google Cloud project id (reference) |
| `MASTER_SPREADSHEET_ID` | optional | Master sheet; can instead be connected from the admin UI (stored in Netlify Blobs) |
| `GOOGLE_DRIVE_FOLDER_ID` | optional | Folder for new spreadsheets (Shared Drive) |
| `GOOGLE_OAUTH_CLIENT_ID` / `_SECRET` / `_REFRESH_TOKEN` | optional | Use a real Google user instead of the service account |
| `ADMIN_USERNAME` | yes | Admin login name (default `admin`) |
| `ADMIN_PASSWORD_HASH` | yes | scrypt hash from `npm run hash-password` |
| `ADMIN_SESSION_SECRET` | yes | 32+ random characters (`npm run generate-secret`) |
| `STORAGE_ADAPTER` | optional | `google` (default when credentials exist) or `local` (dev only) |
| `SUBMIT_RATE_LIMIT_PER_MINUTE` | optional | Submissions per IP per minute (default 20 — many students share IPs) |

No variable is ever sent to the browser; spreadsheet IDs are only visible to signed-in admins.

## 8. Netlify deployment

1. Push this repository to GitHub.
2. Netlify → **Add new site → Import an existing project** → pick the repo.
   Build settings come from `netlify.toml` (build `npm run build`, publish `dist`, functions `netlify/functions`, Node 22).
3. **Site configuration → Environment variables** → add the variables above (scope: *Functions* is enough;
   for `GOOGLE_PRIVATE_KEY` paste the value including `-----BEGIN…` / `-----END…`).
4. Deploy. Open `https://<site>/admin`, sign in, go to **Forms & Sheets** → connect/create the master sheet → **Initialize tabs**.
5. Share `https://<site>/` (master form) or `https://<site>/f/<slug>` (course forms) with students.

Netlify Blobs (used for uploaded photos/logo and the connected master sheet id) works automatically on Netlify — no setup.

## 9. Admin credentials setup

```bash
npm run hash-password          # prompts for a password (min 10 chars), prints ADMIN_PASSWORD_HASH
npm run generate-secret        # prints a random ADMIN_SESSION_SECRET
```

Set `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, `ADMIN_SESSION_SECRET` in Netlify and redeploy.
Sessions are HMAC-signed, `HttpOnly`, `Secure`, `SameSite=Strict` cookies valid for 12 hours; every
`/api/admin-*`, report and sheet endpoint verifies the session on the server, and mutations also require
a custom header (CSRF defence). Login is rate-limited. To change the password, generate a new hash; to
sign everyone out, change the session secret.

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| Student page: “The feedback system is not set up yet” | Admin › Forms & Sheets → connect/create the master sheet → **Initialize tabs**. |
| “Google denied access. Share the spreadsheet/folder with …” | Share the sheet (Editor) / folder (Content manager) with `GOOGLE_CLIENT_EMAIL`. |
| “Google authentication failed (invalid_grant)” | `GOOGLE_PRIVATE_KEY` is malformed — paste the whole key; keep `\n`; or use `GOOGLE_PRIVATE_KEY_BASE64`. Check the server clock/key not deleted. |
| “… no storage quota” when creating sheets | Use a Shared Drive folder (Option B) or OAuth variables, or connect an existing sheet (Option A). |
| “Tab ‘07_Courses’ is missing” | Someone renamed/deleted a tab — **Initialize tabs** recreates missing tabs without touching data. |
| Admin login says “not configured” | Set `ADMIN_PASSWORD_HASH` and a 32+ char `ADMIN_SESSION_SECRET`, then redeploy. |
| Logged out immediately on a custom domain over HTTP | Cookies are `Secure`; use HTTPS (Netlify provides it). |
| Function env vars too large | AWS Lambda limits env vars to 4 KB total; keep only the variables above. |
| Changes in Admin take a few seconds to appear | Form config is cached ~15 s on the CDN and in function memory. |
| A student entered wrong data and is blocked as duplicate | Admin › Students → open the student → **Allow resubmission**. |
| Editing sheets by hand | Safe to edit values, add rows or reorder columns (rows are mapped by header name). Don't rename header cells or tabs. |

---

## How data is stored

One master spreadsheet with these tabs (headers are created automatically):

| Tab | Content |
|---|---|
| `01_Students` | One row per student (batch + website login number identity) |
| `02_Submissions` | One row per submission (status: submitted / reset / void) |
| `03_Course_Responses` | One row per student **per course** |
| `04_Teacher_Responses` | One row per student **per teacher per course** — never merged with course ratings |
| `05_Comments` | Course comments |
| `06_Overall_Feedback` | Overall program feedback |
| `07_Courses` `08_Teachers` `09_Course_Teacher_Map` `10_Batches` `11_Settings` `12_Questions` | Editable configuration (managed from the admin UI) |

Answers are stored in columns named after the question **key**; adding a question adds a column.
Multi-select answers are joined with `; `. All user text is written as plain strings (never formulas).
All Google writes for one submission happen in a single `batchUpdate` call.

**Separate course sheets** (“SSC Academic Feedback - Physics”) contain *Summary* (live formulas),
*Students*, *Course_Responses*, *Teacher_Responses* and *Comments*. New submissions are appended live
(Settings › Form); **Sync** rebuilds a course sheet from the master — it replaces, never duplicates.

## Reports & counting rules

- Only simple arithmetic means of 1–5 ratings; no weighting, no composite “scores”, no rankings.
- Course ratings come only from `03_Course_Responses`; teacher ratings only from `04_Teacher_Responses`.
- If a student has more than one response for the same course (resubmission allowed / admin reset),
  **only their latest response for that course is counted**. Excluded (void) submissions are never counted.
- Report exports (PDF/Excel/CSV) contain no personal data; the Student Responses export (admin only) does.
- Dates use the configured timezone (default Asia/Dhaka).

## Known limitations

- The per-IP rate limiter is in-memory per function instance (best effort, no external store).
- Very large datasets (tens of thousands of rows) make reports slower, because each report reads the response tabs from Google Sheets.
- Creating spreadsheets needs a Shared Drive folder or OAuth user credentials (Google no longer gives service accounts personal storage).
- PDF pages are rendered as images (this is what keeps Bengali text shaped correctly), so PDF text is not selectable.
- Only one admin account (single username/password); use a shared password manager for a team.

---

## Author

**Md. Shahed Ali** · CSE undergraduate, Southeast University · Social Media Manager & in-house developer at Fahad's Tutorial

[![GitHub](https://img.shields.io/badge/GitHub-shahed259-181717?logo=github)](https://github.com/shahed259)

Built for the Fahad's Tutorial academic team. Issues and suggestions are welcome.

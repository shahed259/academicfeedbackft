# সম্পূর্ণ Integration Guide — Fahad's Tutorial SSC Feedback

এই গাইড ধাপে ধাপে দেখাবে কীভাবে **GitHub → Google Sheets → Netlify → Admin Dashboard** সব একসাথে যুক্ত করে লাইভ করবে।
কোনো ধাপে কোড লিখতে হবে না — শুধু কিছু সেটিং কপি-পেস্ট করতে হবে।

> ⏱️ মোট সময়: প্রায় ৪৫–৬০ মিনিট (প্রথমবার)।
> 🔑 এই গাইডে যেসব গোপন তথ্য (private key, password hash, secret) তৈরি হবে, সেগুলো **কখনো GitHub-এ, WhatsApp-এ বা কাউকে পাঠাবে না।**

---

## সূচিপত্র

- [ধাপ ০ — যা যা লাগবে](#ধাপ-০--যা-যা-লাগবে)
- [ধাপ ১ — কোড GitHub-এ রেডি করা](#ধাপ-১--কোড-github-এ-রেডি-করা)
- [ধাপ ২ — Google Cloud Project তৈরি](#ধাপ-২--google-cloud-project-তৈরি)
- [ধাপ ৩ — Google Sheets API ও Google Drive API চালু করা](#ধাপ-৩--google-sheets-api-ও-google-drive-api-চালু-করা)
- [ধাপ ৪ — Service Account ও JSON Key তৈরি](#ধাপ-৪--service-account-ও-json-key-তৈরি)
- [ধাপ ৫ — Master Google Sheet তৈরি ও Share করা](#ধাপ-৫--master-google-sheet-তৈরি-ও-share-করা)
- [ধাপ ৬ — Admin Password ও Secret তৈরি](#ধাপ-৬--admin-password-ও-secret-তৈরি)
- [ধাপ ৭ — Netlify-তে Site Deploy করা](#ধাপ-৭--netlify-তে-site-deploy-করা)
- [ধাপ ৮ — Netlify-তে Environment Variables বসানো](#ধাপ-৮--netlify-তে-environment-variables-বসানো)
- [ধাপ ৯ — প্রথমবার Admin Login ও Sheet Connect](#ধাপ-৯--প্রথমবার-admin-login-ও-sheet-connect)
- [ধাপ ১০ — সব ঠিক আছে কিনা Test করা](#ধাপ-১০--সব-ঠিক-আছে-কিনা-test-করা)
- [ধাপ ১১ — Students-দের Link শেয়ার করা](#ধাপ-১১--students-দের-link-শেয়ার-করা)
- [ধাপ ১২ — (ঐচ্ছিক) প্রতিটি Course-এর আলাদা Google Sheet](#ধাপ-১২--ঐচ্ছিক-প্রতিটি-course-এর-আলাদা-google-sheet)
- [ধাপ ১৩ — (ঐচ্ছিক) নিজের Domain যুক্ত করা](#ধাপ-১৩--ঐচ্ছিক-নিজের-domain-যুক্ত-করা)
- [দৈনন্দিন ব্যবহার — Admin কী কী করতে পারবে](#দৈনন্দিন-ব্যবহার--admin-কী-কী-করতে-পারবে)
- [সমস্যা ও সমাধান (Troubleshooting)](#সমস্যা-ও-সমাধান-troubleshooting)
- [পরিশিষ্ট A — Personal Gmail দিয়ে আলাদা Course Sheet (OAuth)](#পরিশিষ্ট-a--personal-gmail-দিয়ে-আলাদা-course-sheet-oauth)
- [পরিশিষ্ট B — নিজের কম্পিউটারে চালানো (Local)](#পরিশিষ্ট-b--নিজের-কম্পিউটারে-চালানো-local)
- [শেষ Checklist](#শেষ-checklist)

---

## ধাপ ০ — যা যা লাগবে

| জিনিস | কেন | কোথায় |
|---|---|---|
| একটি Google Account | Google Cloud ও Google Sheets | যেমন `fahadstutorial.admin@gmail.com` (অফিসিয়াল একটা একাউন্ট ব্যবহার করা ভালো) |
| GitHub Account | কোড রাখা আছে `shahed259/academicfeedbackft` repo-তে | github.com |
| Netlify Account | Website hosting (ফ্রি প্ল্যানই যথেষ্ট) | netlify.com → *Sign up with GitHub* |
| Node.js (LTS) | শুধু Admin password hash বানাতে একবার লাগবে | nodejs.org → **LTS** ডাউনলোড করে install |

একটা **নোটপ্যাড/টেক্সট ফাইল খুলে রাখো** — নিচের ধাপগুলোতে যে মানগুলো (value) পাবে, সেগুলো এখানে সাময়িকভাবে লিখে রাখবে। কাজ শেষে ফাইলটা মুছে ফেলবে।

```
GOOGLE_CLIENT_EMAIL=
GOOGLE_PRIVATE_KEY=
GOOGLE_PROJECT_ID=
MASTER_SPREADSHEET_ID=
ADMIN_USERNAME=admin
ADMIN_PASSWORD_HASH=
ADMIN_SESSION_SECRET=
```

---

## ধাপ ১ — কোড GitHub-এ রেডি করা

কোড এখন আছে branch **`claude/build-master-prompt-project-ognpkq`**-এ।

**সবচেয়ে সহজ পথ:** GitHub-এ repo খোলো → উপরে হলুদ বার **“Compare & pull request”** এলে সেটাতে ক্লিক করো → **Create pull request** → **Merge pull request** → **Confirm merge**।
এতে সব কোড `main` branch-এ চলে যাবে এবং Netlify `main` থেকে deploy করবে।

> Repo-তে যদি `main` branch না থাকে: Netlify-তে deploy করার সময় branch হিসেবে সরাসরি `claude/build-master-prompt-project-ognpkq` বেছে নিলেও চলবে (ধাপ ৭)।

---

## ধাপ ২ — Google Cloud Project তৈরি

1. যাও <https://console.cloud.google.com/> — ধাপ ০-এর Google Account দিয়ে login।
2. প্রথমবার হলে Terms মেনে নাও (Country: Bangladesh)।
3. উপরের বাম দিকে **Project selector** (Google Cloud লোগোর পাশে) → **New Project**।
4. Project name: `fahads-tutorial-feedback` → **Create**।
5. তৈরি হলে project টি **Select** করো। Dashboard-এ **Project ID** দেখাবে (যেমন `fahads-tutorial-feedback-123456`)।
   👉 নোটপ্যাডে লিখো: `GOOGLE_PROJECT_ID=fahads-tutorial-feedback-123456`

> Billing / credit card লাগবে না — Sheets ও Drive API এই ব্যবহারের জন্য ফ্রি।

---

## ধাপ ৩ — Google Sheets API ও Google Drive API চালু করা

1. বাম মেনু (☰) → **APIs & Services** → **Library**।
2. সার্চ করো **Google Sheets API** → ক্লিক → **Enable**।
3. আবার **Library** → সার্চ **Google Drive API** → ক্লিক → **Enable**।

দুইটাই চালু হলে **APIs & Services → Enabled APIs & services**-এ দুটোর নাম দেখাবে।

---

## ধাপ ৪ — Service Account ও JSON Key তৈরি

Service Account হলো একটা “রোবট Google Account” — Website এটার মাধ্যমে তোমার Sheet-এ লিখবে।

1. ☰ → **IAM & Admin** → **Service Accounts** → উপরে **+ Create service account**।
2. Service account name: `feedback-bot` → **Create and continue**।
3. “Grant this service account access to project” — **কিছু বেছে নিতে হবে না** → **Continue** → **Done**।
4. লিস্টে `feedback-bot@....iam.gserviceaccount.com` দেখাবে।
   👉 এই email টি নোটপ্যাডে লিখো: `GOOGLE_CLIENT_EMAIL=feedback-bot@fahads-tutorial-feedback-123456.iam.gserviceaccount.com`
5. email-এ ক্লিক করো → উপরের **Keys** ট্যাব → **Add key** → **Create new key** → **JSON** → **Create**।
   একটা `.json` ফাইল ডাউনলোড হবে।
6. ফাইলটা Notepad দিয়ে খোলো। এর ভেতরে এমন লাইন থাকবে:

```json
"private_key": "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBg....\n-----END PRIVATE KEY-----\n",
```

   👉 দুই উদ্ধৃতি-চিহ্নের (`"`) **ভেতরের পুরো অংশ** কপি করো — `-----BEGIN` থেকে শেষের `\n` পর্যন্ত — এবং নোটপ্যাডে লিখো:
   `GOOGLE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----\nMIIEvQ....\n-----END PRIVATE KEY-----\n`

   ⚠️ `\n` গুলো যেমন আছে তেমনই রাখবে, মুছবে না।

7. কাজ শেষে এই JSON ফাইলটি **মুছে ফেলো বা নিরাপদ জায়গায় রাখো**। কখনো GitHub-এ আপলোড করবে না।

> “Key creation is disabled by organization policy” দেখালে: তুমি কোনো প্রতিষ্ঠানের Workspace account-এ আছো। Admin-কে বলো `iam.disableServiceAccountKeyCreation` policy বন্ধ করতে, অথবা personal Gmail দিয়ে project বানাও।

---

## ধাপ ৫ — Master Google Sheet তৈরি ও Share করা

সব Feedback এই একটা Master Spreadsheet-এ জমা হবে। (সহজ ও সবচেয়ে নির্ভরযোগ্য পদ্ধতি)

1. <https://sheets.google.com> → **Blank spreadsheet**।
2. নাম দাও: `SSC Academic Feedback — Master`।
3. ডান উপরে **Share** → ধাপ ৪-এর **service account email** পেস্ট করো → Role: **Editor** → “Notify people” টিক **উঠিয়ে দাও** → **Share**।
   (“This email isn’t a Google account” ধরনের সতর্কবার্তা এলে **Share anyway** চাপো।)
4. Browser-এর address bar থেকে Sheet-এর ID কপি করো:

```
https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890/edit
                                       └──────────── এই অংশটাই ID ─────────────┘
```

   👉 নোটপ্যাডে: `MASTER_SPREADSHEET_ID=1AbCdEfGhIjKlMnOpQrStUvWxYz1234567890`

> ট্যাব (01_Students, 02_Submissions …) নিজে বানাতে হবে না — ধাপ ৯-এ একটা বাটন চাপলে সব অটোমেটিক তৈরি হবে।

---

## ধাপ ৬ — Admin Password ও Secret তৈরি

Password সরাসরি কোথাও রাখা হয় না — শুধু তার একটি **hash** (এনক্রিপ্টেড রূপ) রাখা হয়।

### ৬.১ — কোড নিজের কম্পিউটারে নামানো

Command Prompt / Terminal খোলো (Windows: Start → লিখো `cmd` → Enter) এবং চালাও:

```bash
git clone https://github.com/shahed259/academicfeedbackft.git
cd academicfeedbackft
git checkout claude/build-master-prompt-project-ognpkq
npm install
```

> Git না থাকলে: GitHub repo পেজে **Code → Download ZIP** → unzip → সেই ফোল্ডারে Terminal খুলে `npm install`।

### ৬.২ — Password hash

```bash
npm run hash-password
```

একটা শক্ত password দাও (কমপক্ষে ১০ অক্ষর, যেমন `Ft@Feedback#2027`) → Enter। আউটপুট হবে এমন:

```
ADMIN_PASSWORD_HASH=scrypt:16384:8:1:yCEs6h22Az...:8s2NqoOQrJsT...
```

👉 পুরো লাইনটা নোটপ্যাডে বসাও। **আসল password টা আলাদাভাবে মনে রাখো** — Login করার সময় এটাই লাগবে।

### ৬.৩ — Session secret

```bash
npm run generate-secret
```

একটা লম্বা random লেখা আসবে (যেমন `k3Jx9...`)।
👉 নোটপ্যাডে: `ADMIN_SESSION_SECRET=k3Jx9...`

---

## ধাপ ৭ — Netlify-তে Site Deploy করা

1. <https://app.netlify.com> → **Add new site** (বা **Add new project**) → **Import an existing project**।
2. **Deploy with GitHub** → GitHub-এ অনুমতি দাও → repo **`academicfeedbackft`** বেছে নাও।
   (repo না দেখালে: “Configure the Netlify app on GitHub” লিংকে গিয়ে repo-টিকে access দাও।)
3. Settings:
   - **Branch to deploy:** `main` (ধাপ ১-এ merge করলে) অথবা `claude/build-master-prompt-project-ognpkq`
   - **Build command:** `npm run build` (অটো আসবে)
   - **Publish directory:** `dist` (অটো আসবে)
   - **Functions directory:** `netlify/functions` (অটো আসবে)
4. **Deploy** চাপো। ১–৩ মিনিট পরে একটা লিংক পাবে, যেমন `https://jolly-otter-12345.netlify.app`।
5. **Site configuration → Change site name** থেকে নাম দিতে পারো, যেমন `fahadstutorial-feedback` → লিংক হবে `https://fahadstutorial-feedback.netlify.app`।

> এই মুহূর্তে সাইট খুললে “ফর্মটি লোড করা যায়নি” দেখাবে — এটা স্বাভাবিক, কারণ এখনো Google-এর তথ্য দেওয়া হয়নি।

---

## ধাপ ৮ — Netlify-তে Environment Variables বসানো

1. Netlify-তে তোমার site → **Site configuration** → **Environment variables** → **Add a variable** → **Add a single variable**।
2. নিচের প্রতিটির জন্য আলাদা করে **Key** ও **Value** দাও (নোটপ্যাড থেকে কপি):

| Key | Value | “Contains secret values” |
|---|---|---|
| `GOOGLE_CLIENT_EMAIL` | service account email | না |
| `GOOGLE_PRIVATE_KEY` | `-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----\n` | ✅ হ্যাঁ |
| `GOOGLE_PROJECT_ID` | project id | না |
| `MASTER_SPREADSHEET_ID` | sheet id | না |
| `ADMIN_USERNAME` | `admin` (বা পছন্দের নাম) | না |
| `ADMIN_PASSWORD_HASH` | `scrypt:16384:8:1:…` | ✅ হ্যাঁ |
| `ADMIN_SESSION_SECRET` | random secret | ✅ হ্যাঁ |

   - **Scopes:** অন্তত **Functions** টিক দেওয়া থাকতে হবে (সব scope রাখলেও সমস্যা নেই)।
   - **Values:** “Same value for all deploy contexts” রাখো।
   - ⚠️ Value-র শুরুতে/শেষে বাড়তি space বা উদ্ধৃতি-চিহ্ন (`"`) দেবে না।

3. সবগুলো বসানো হলে: **Deploys** ট্যাব → **Trigger deploy** → **Deploy site** (নতুন variables কাজে লাগাতে আবার deploy লাগে)।

> `STORAGE_ADAPTER` দিতে হবে না — Google তথ্য থাকলে সাইট নিজেই Google Sheets ব্যবহার করবে।

---

## ধাপ ৯ — প্রথমবার Admin Login ও Sheet Connect

1. যাও `https://<তোমার-সাইট>.netlify.app/admin`
2. Username: `admin` (বা ধাপ ৮-এ যা দিয়েছ), Password: ধাপ ৬.২-এর **আসল password** → **Sign in**।
3. বাম মেনু → **Forms & Sheets**।
4. “Master spreadsheet” কার্ডে দেখবে: `source: env` এবং হয়তো “Missing: 01_Students, …”।
5. **Initialize tabs / seed empty tabs** বাটনে ক্লিক করো।
   - তোমার Google Sheet-এ ১২টি ট্যাব তৈরি হবে: `01_Students` … `12_Questions`
   - প্রাথমিক তথ্য বসে যাবে: SSC 2027, SSC 2028, ৯টি Course, ৯ জন Teacher, সব Course-Teacher assignment, সব প্রশ্ন ও Settings।
6. **Test connection** চাপো → সবুজ বার্তা “Connected — read test succeeded” আসা উচিত।
7. তোমার Google Sheet খুলে দেখো — ট্যাবগুলো ও ডেটা এসেছে কিনা।

> `MASTER_SPREADSHEET_ID` না দিয়ে থাকলে: একই পেজের **Connect Existing Master Spreadsheet** বক্সে Sheet-এর পুরো লিংক পেস্ট করে **Connect** চাপো — একই কাজ হবে।

---

## ধাপ ১০ — সব ঠিক আছে কিনা Test করা

1. মোবাইলে খোলো `https://<তোমার-সাইট>.netlify.app/` → **Start Feedback**।
2. নিজের তথ্য দিয়ে একটা **টেস্ট Feedback** জমা দাও (১–২টা Course বেছে নিয়ে)।
3. Google Sheet-এ দেখো:
   - `02_Submissions`-এ ১টা নতুন row
   - `03_Course_Responses`-এ প্রতিটি Course-এর জন্য ১টা row
   - `04_Teacher_Responses`-এ প্রতিটি Teacher-এর জন্য ১টা row
4. Admin → **Dashboard**-এ “Total Responses: 1” দেখাবে।
5. টেস্ট Feedback টা রিপোর্ট থেকে বাদ দিতে: Admin → **Responses** → row-এ ক্লিক → **Exclude from reports (spam / test)**।
6. একই তথ্য দিয়ে আবার জমা দিতে চাইলে “Feedback আগেই জমা হয়েছে” দেখাবে — অর্থাৎ Duplicate protection কাজ করছে। নিজেকে আবার সুযোগ দিতে: Admin → **Students** → নিজের নাম → **Allow resubmission**।

---

## ধাপ ১১ — Students-দের Link শেয়ার করা

| Link | কখন ব্যবহার করবে |
|---|---|
| `https://<সাইট>/` | Master form — Student নিজে সব Course বেছে নেবে |
| `https://<সাইট>/f/physics` | শুধু Physics-এর Feedback (Chemistry: `/f/chemistry`, Higher Math: `/f/higher-math`, BGS: `/f/bgs` …) |

- সব Course-এর link: Admin → **Forms & Sheets** → প্রতিটি Course-এর পাশে 📋 (copy) বাটন।
- Facebook Group / Class Group-এ পোস্ট করার আগে নিজে একবার link খুলে দেখে নাও।
- Feedback বন্ধ করতে: Admin → **Settings → Form → Feedback open** বন্ধ করে **Save settings**।

---

## ধাপ ১২ — (ঐচ্ছিক) প্রতিটি Course-এর আলাদা Google Sheet

Master Sheet-এ সবকিছু থাকেই। কেউ চাইলে প্রতিটি Course-এর জন্য আলাদা Spreadsheet (যেমন “SSC Academic Feedback - Physics”) বানানো যায় — Teacher-দের সাথে শেয়ার করার জন্য সুবিধাজনক।

⚠️ Google এখন Service Account-কে নিজের Drive storage দেয় না। তাই নতুন Spreadsheet **বানাতে** দুটি পথের একটি লাগবে:

**পথ ক — Google Workspace থাকলে (Shared Drive):**
1. Google Drive → **Shared drives** → **New** → নাম `Feedback Sheets`।
2. Shared drive-এ **Manage members** → service account email যোগ করো → Role: **Content manager**।
3. Shared drive-এর ভেতরে একটা ফোল্ডার বানাও → ফোল্ডার খুলে URL থেকে ID কপি করো:
   `https://drive.google.com/drive/folders/<এই-অংশ-ID>`
4. Admin → **Settings → Google → Drive folder ID**-এ পেস্ট করো → **Save settings**
   (অথবা Netlify-তে `GOOGLE_DRIVE_FOLDER_ID` variable হিসেবে দাও)।

**পথ খ — শুধু Personal Gmail থাকলে:** [পরিশিষ্ট A](#পরিশিষ্ট-a--personal-gmail-দিয়ে-আলাদা-course-sheet-oauth) দেখো।

তারপর Admin → **Forms & Sheets**:
- **Create Separate Course Sheet** — একটা Course-এর জন্য
- **Create Sheets for All Courses** — সব Active Course-এর জন্য (প্রতিটির সফল/ব্যর্থ ফলাফল নিচে দেখাবে; আগে থেকে থাকা Sheet আবার তৈরি হবে না)
- **Sync Existing Responses** — Master থেকে Course Sheet নতুন করে মিলিয়ে দেয় (ডুপ্লিকেট হয় না)

নতুন Feedback জমা হলে Course Sheet-এও অটোমেটিক যোগ হয় (Settings → Form → *Live-append to separate course sheets*)।

---

## ধাপ ১৩ — (ঐচ্ছিক) নিজের Domain যুক্ত করা

যেমন `feedback.fahadstutorial.com`:
1. Netlify → site → **Domain management** → **Add a domain** → `feedback.fahadstutorial.com` → Verify।
2. তোমার Domain provider-এর DNS-এ Netlify যে **CNAME** রেকর্ড বলবে সেটি যোগ করো
   (Host: `feedback`, Value: `<তোমার-সাইট>.netlify.app`)।
3. কিছুক্ষণ পরে Netlify নিজেই **HTTPS** সার্টিফিকেট দিয়ে দেবে। (HTTPS ছাড়া Admin login কাজ করবে না।)

---

## দৈনন্দিন ব্যবহার — Admin কী কী করতে পারবে

| কাজ | কোথায় |
|---|---|
| নতুন Course + Feedback Form | **Courses → Create Course & Feedback Form** |
| Course-এ Teacher যোগ/বাদ (Batch অনুযায়ী) | Courses → **Edit** → Teachers টেবিল |
| Course বন্ধ/চালু, Duplicate, Delete, ক্রম পরিবর্তন | Courses → ⋮ মেনু / ↑↓ |
| নতুন Teacher, ছবি আপলোড | **Teachers → Add Teacher** / Edit |
| নতুন Batch (যেমন SSC 2029) + আগের সেটআপ কপি | **Batches → Add batch** → “Copy course & teacher setup from” |
| প্রশ্ন যোগ/সম্পাদনা/ক্রম/Required | **Questions** |
| Student খোঁজা (নাম/মোবাইল/লগইন নম্বর/FB/স্কুল) | **Students** |
| Report (PDF / Excel / CSV) | **Reports** → ট্যাব বেছে → Generate → PDF/Excel/CSV |
| Course/Teacher Analytics | Courses বা Teachers-এ নামের উপর ক্লিক |
| Feedback চালু/বন্ধ, Duplicate নিয়ম, লেখা পরিবর্তন | **Settings** |

সব পরিবর্তন কয়েক সেকেন্ডের মধ্যে Student form-এ দেখা যায় — কোনো কোড বা redeploy লাগে না।

**Google Sheet সরাসরি এডিট করা নিয়ে:** Response-এর মান এডিট করা যায়, কিন্তু **ট্যাবের নাম বা প্রথম সারির হেডার পরিবর্তন করবে না।** Course/Teacher/প্রশ্ন সবসময় Admin Dashboard থেকে পরিবর্তন করো।

---

## সমস্যা ও সমাধান (Troubleshooting)

| সমস্যা | সমাধান |
|---|---|
| Student পেজে “The feedback system is not set up yet” | Admin → Forms & Sheets → **Initialize tabs** |
| “ফর্মটি লোড করা যায়নি” / “Google Sheets is not configured” | ধাপ ৮-এর variables ঠিক আছে কিনা দেখো → **Trigger deploy** |
| “Google denied access. Share the spreadsheet…” | Sheet-টি service account email-এর সাথে **Editor** হিসেবে Share করো (ধাপ ৫.৩) |
| “Google authentication failed (invalid_grant)” বা “could not be parsed” | `GOOGLE_PRIVATE_KEY` ভুল কপি হয়েছে। JSON থেকে আবার পুরোটা কপি করো, `\n` সহ; শুরু-শেষে `"` থাকবে না |
| “… no storage quota” (Sheet বানাতে গিয়ে) | ধাপ ১২-এর পথ ক বা পথ খ অনুসরণ করো |
| Admin login: “Admin login is not configured” | `ADMIN_PASSWORD_HASH` ও `ADMIN_SESSION_SECRET` দিয়ে আবার deploy করো |
| Admin login: “Incorrect username or password” | Username/Password মিলিয়ে দেখো। ভুলে গেলে ধাপ ৬.২ আবার করে নতুন hash বসাও ও deploy করো |
| “Too many login attempts” | ১৫ মিনিট অপেক্ষা করো |
| Admin-এ পরিবর্তন সাথে সাথে দেখা যাচ্ছে না | ১৫–৩০ সেকেন্ড অপেক্ষা করে পেজ রিফ্রেশ করো |
| কোনো Student ভুল তথ্য দিয়ে জমা দিয়েছে, আবার দিতে পারছে না | Admin → Students → Student → **Allow resubmission** |
| Deploy fail হয়েছে | Netlify → Deploys → failed deploy → **Deploy log**-এর শেষের লাল লেখা দেখো; বেশিরভাগ ক্ষেত্রে আবার **Retry deploy** করলেই হয় |
| নির্দিষ্ট Course-এর link কাজ করছে না | Admin → Courses → সেই Course **Active** ও **Direct form open** কিনা দেখো; Settings → *Direct course forms enabled* চালু কিনা দেখো |

Netlify-তে সার্ভারের বিস্তারিত error দেখতে: site → **Logs** → **Functions** → সংশ্লিষ্ট function (যেমন `submit-feedback`)।

---

## পরিশিষ্ট A — Personal Gmail দিয়ে আলাদা Course Sheet (OAuth)

শুধু তখনই দরকার যখন Google Workspace/Shared Drive নেই **এবং** আলাদা Course Sheet বানাতে চাও। (Master Sheet-এর জন্য এটা লাগে না।)

1. Google Cloud → ☰ → **APIs & Services → OAuth consent screen** (বা **Google Auth Platform**)
   - User type: **External** → App name: `Fahad's Tutorial Feedback`, support email ও developer email দাও → Save।
   - **Audience / Publishing status:** **Publish app** (In production) করো।
     ⚠️ “Testing” অবস্থায় থাকলে token ৭ দিন পর বাতিল হয়ে যায়।
2. **Credentials → + Create credentials → OAuth client ID**
   - Application type: **Web application**
   - Authorized redirect URIs: `https://developers.google.com/oauthplayground`
   - **Create** → **Client ID** ও **Client secret** কপি করো।
3. যাও <https://developers.google.com/oauthplayground>
   - ডান উপরে ⚙️ → **Use your own OAuth credentials** টিক → Client ID ও Secret পেস্ট।
   - বাম দিকে “Input your own scopes” বক্সে লিখো:
     `https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive`
   - **Authorize APIs** → নিজের Gmail বেছে নাও → “Google hasn’t verified this app” এলে **Advanced → Go to … (unsafe)** → Allow।
   - **Exchange authorization code for tokens** → **Refresh token** কপি করো।
4. Netlify-তে আরো ৩টি variable যোগ করো (secret হিসেবে):
   `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REFRESH_TOKEN` → **Trigger deploy**।
5. এখন সাইট তোমার Gmail হিসেবে কাজ করবে — নতুন Sheet তোমার নিজের Drive-এ তৈরি হবে। (`GOOGLE_DRIVE_FOLDER_ID` দিলে সেই ফোল্ডারে যাবে।)

> এই ৩টি variable থাকলে Service Account-এর বদলে এগুলোই ব্যবহার হয়। তাই Master Sheet-টিও তোমার Gmail-এর মালিকানায় থাকলেই চলবে।

---

## পরিশিষ্ট B — নিজের কম্পিউটারে চালানো (Local)

Google ছাড়াই পুরো সিস্টেম টেস্ট করতে:

```bash
cp .env.example .env          # Windows: copy .env.example .env
```

`.env` ফাইলে `STORAGE_ADAPTER=local` রেখে, ধাপ ৬-এর `ADMIN_PASSWORD_HASH` ও `ADMIN_SESSION_SECRET` বসাও। তারপর:

```bash
npm run dev
```

- Student form: <http://localhost:5173>
- Admin: <http://localhost:5173/admin>
- ডেটা জমা হবে `.data/` ফোল্ডারে (শুধু টেস্টের জন্য; লাইভ সাইটে এটা কখনো ব্যবহার হয় না)।

Local-এ আসল Google Sheet দিয়ে চালাতে: `.env`-এ Google-এর সব variable দাও এবং `STORAGE_ADAPTER=google` করো।

---

## শেষ Checklist

- [ ] Google Cloud project তৈরি, **Sheets API** ও **Drive API** Enabled
- [ ] Service account তৈরি, JSON key থেকে email ও private key কপি করা হয়েছে, JSON ফাইল মুছে ফেলা হয়েছে
- [ ] Master Sheet service account-এর সাথে **Editor** হিসেবে Share করা
- [ ] Password hash ও session secret তৈরি, আসল password নিরাপদে মনে রাখা
- [ ] Netlify-তে site deploy হয়েছে
- [ ] ৭টি environment variable বসানো ও আবার deploy করা
- [ ] `/admin`-এ login সফল
- [ ] Forms & Sheets → **Initialize tabs** → **Test connection** সবুজ
- [ ] টেস্ট Feedback জমা দিয়ে Sheet-এ row দেখা গেছে, তারপর **Exclude** করা হয়েছে
- [ ] Students-দের link শেয়ার করা হয়েছে
- [ ] নোটপ্যাডের গোপন তথ্য মুছে ফেলা হয়েছে

✅ সব টিক হলে সিস্টেম পুরোপুরি লাইভ!

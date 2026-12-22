# SwasthyaSetu (स्वास्थ्य सेतु)

**Connecting You to Better Healthcare**

SwasthyaSetu is a Nepal-first, globally extensible bilingual (English & Nepali) healthcare platform built with React, TypeScript, Vite, Tailwind CSS, Express, Supabase, and the Google Gemini API. It connects patients, verified doctors, hospitals, maternal care workflows, emergency information, and platform administrators behind role-based access control and Row Level Security (RLS).

---

## Core Features

### Public & Healthcare Discovery
- **Home & Informational Pages**: Landing page, About, How It Works, Services, FAQ, Help, Contact, Privacy Policy, Terms of Service, Easy Mode, and App Structure overview (`/app-preview`).
- **Hospital Directory & Map**: Search and filter NHFR-referenced healthcare facilities by type, location, and services, with Leaflet + OpenFreeMap interactive mapping, temporary browser-location distance sorting, live OpenStreetMap Overpass nearby healthcare discovery, OpenStreetMap directions, and detail pages (`/hospitals`, `/hospitals/:slug`).
- **Doctor Directory**: Browse verified clinicians and view profiles (`/doctors`, `/doctors/:slug`).
- **Emergency Information**: Verified Nepal emergency contacts (including **102** ambulance hotline) at `/emergency`.
- **Portal Guide Chatbot**: Bilingual website navigation and FAQ assistant powered exclusively by the backend `GEMINI_API_KEY`, with deterministic fallback for common navigation/emergency queries and zero exposure of API keys to the browser.

### Patient Workspace
- **Authentication**: Email/password sign-in and registration, password recovery, and Google Sign-In via Supabase Auth PKCE OAuth (`/signin`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`).
- **Patient Dashboard (`/dashboard`)**: Profile completion tracker, quick access to hospitals, doctors, appointments, medicines, medical records, maternal care, messages, AI assistance, and the **Apply to Become a Doctor** card.
- **Appointments (`/appointments`)**: Book, view, and manage consultations (`/appointments/:id`).
- **Medical Records & Prescriptions (`/records`)**: Private document vault for lab reports and prescriptions.
- **Medicine Reminders (`/medicines`)**: Daily schedule tracking, refill reminders, and optional Web Push notifications.
- **Maternal & Newborn Care (`/maternal-care`)**: Pregnancy tracking, newborn profiles, timeline, caregiver scoping, and educational resources.
- **Realtime Messages & Consultations (`/messages`)**: Patient-doctor chat and WebRTC voice/video call support with server-issued STUN/TURN credentials.
- **AI Health Assistant (`/ai-assistant`)**: Uses Google Gemini exclusively with optional patient **Bring Your Own Key (BYOK)** support (**AI Settings → Connect My Gemini API Key**), connection testing, session storage, and one-click disconnect.
- **Apply to Become a Doctor (`/apply-doctor`)**: Patients can submit professional registration details and private credential documents (PDF/JPEG/PNG/WebP, max 5 MB), prevent duplicate active submissions, track status, and resubmit when administrators request more information.

### Doctor Workspace
- **Doctor Dashboard (`/dashboard/doctor`)**: Role-protected workspace for verified clinicians with Overview, Appointment Requests, Clinical Prescriptions, Availability Management, and Credentials tabs.
- **Strict Verification Gate**: Only approved applicants receive the `doctor` role and verified status.

### Admin Console (Admin-Only)
Protected at `/dashboard/admin` by verified server-side and database `admin` role checks (hidden from patient and doctor navigation):
- **Overview**: Live counts with clickable shortcuts to management sections.
- **Patient Management**: Paginated directory of registered patients (excludes doctors/admins), search, status filter, profile inspection, and account access controls — without exposing unnecessary medical records.
- **Doctor Management**: Approved doctors directory with specialization, registration number, verification/approval dates, credential review, and account status controls.
- **Doctor Applications**: Dedicated review queue with lazy-loaded 120-second signed private document previews and confirmation-gated actions (**Approve** with mandatory credentials confirmation checkbox, **Reject** with required reason, **Request More Information** with required note, and **Mark Under Review**).
- **Verification History**: Paginated, append-only audit trail of all verification decisions and actors.
- **All Accounts & Roles, Hospitals, Appointments, Content, Support, Analytics, AI Configuration, and Settings**: Full administrative management tools preserved from earlier phases.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, `leaflet`, `maplibre-gl`, `@maplibre/maplibre-gl-leaflet`, `leaflet.markercluster`
- **Backend / API**: Express 4 (`server.ts` for local dev & production) and Vercel serverless wrappers under `api/`
- **Database, Auth & Storage**: Supabase (PostgreSQL with Row Level Security, Supabase Auth with PKCE Google OAuth, private Storage buckets)
- **AI Provider**: Google Gemini API exclusively via `@google/genai`
- **Notifications**: Web Push (`web-push`) with optional Vercel Cron support
- **Realtime Calls**: WebRTC STUN/TURN credential endpoint (`/api/turn-credentials`)

---

## Routes

### Public Routes
| Route | Description |
| --- | --- |
| `/` | Home page |
| `/about`, `/how-it-works`, `/services` | Platform overview and services |
| `/hospitals`, `/hospitals/:slug` | Healthcare facility directory, map, and detail view |
| `/doctors`, `/doctors/:slug` | Verified doctor directory and detail view |
| `/emergency` | Emergency contacts and hotlines (102) |
| `/faq`, `/help`, `/contact` | Support, FAQ, and contact form |
| `/easy-mode`, `/app-preview` | Simplified navigation view and architecture overview |
| `/privacy`, `/terms` | Legal policies |
| `/signin`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | Authentication and OAuth callback |

### Protected Routes
| Route | Access | Description |
| --- | --- | --- |
| `/dashboard` | Patient | Patient dashboard |
| `/appointments`, `/appointments/:id` | Authenticated | Appointment management |
| `/records` | Authenticated | Medical records and prescriptions |
| `/medicines` | Authenticated | Medicine reminders and push alerts |
| `/maternal-care` | Authenticated | Maternal and newborn care |
| `/messages` | Authenticated | Realtime chat and WebRTC consultations |
| `/ai-assistant` | Authenticated | AI Health Assistant with optional Gemini BYOK |
| `/apply-doctor` | Patient | Submit or resubmit a doctor verification application |
| `/profile`, `/settings`, `/onboarding` | Authenticated | Account profile, preferences, and onboarding |
| `/dashboard/doctor` | Doctor | Verified clinician workspace |
| `/dashboard/admin` | Admin | Protected admin console |

---

## API Endpoints

Mounted in both `server.ts` (Express) and `api/` (Vercel serverless):

| Endpoint | Method(s) | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/public-home` | `GET` | Public | Public landing/home summary data |
| `/api/ai/status` | `GET` | Public | Check backend Gemini availability |
| `/api/ai/portal-guide` | `POST` | Public | Portal Guide chatbot (uses server `GEMINI_API_KEY`) |
| `/api/ai/health-assistant` | `POST` | Authenticated | AI Health Assistant (supports optional BYOK) |
| `/api/ai/health-assistant/test-key` | `POST` | Authenticated | Validate a patient's Gemini API key |
| `/api/turn-credentials` | `GET` | Authenticated | Issue short-lived WebRTC STUN/TURN credentials |
| `/api/push/status` | `GET` | Public | Web Push configuration status |
| `/api/push/subscribe` | `GET`/`POST`/`DELETE` | Authenticated | Manage Web Push subscriptions |
| `/api/push/test` | `POST` | Authenticated | Send a test push notification |
| `/api/push/cron` | `GET`/`POST` | `CRON_SECRET` Bearer | Scheduled medication reminder push dispatch |
| `/api/admin/ai-config` | `GET`/`POST`/`PUT` | Admin Bearer JWT | Read/update platform AI configuration |
| `/api/admin/ai-config/test` | `POST` | Admin Bearer JWT | Test configured backend Gemini connection |
| `/api/admin/integrations-status` | `GET` | Admin Bearer JWT | Check backend integration configuration status |
| `/api/admin/doctor-applications` | `GET`/`POST` | Admin Bearer JWT | Paginated application queue, lazy signed document URLs, verification history, and atomic review decisions |

All admin endpoints return `401`/`403` with `Cache-Control: no-store` when unauthenticated or unauthorized, and never trust client-supplied role headers or payload fields.

---

## Project Structure

```text
├── api/                          # Consolidated Vercel serverless functions (6 total, Hobby limit: 12)
│   ├── admin.ts                  # Routes /api/admin/* (ai-config, ai-config/test, doctor-applications, integrations-status)
│   ├── ai.ts                     # Routes /api/ai/* (status, portal-guide, health-assistant, health-assistant/test-key)
│   ├── push.ts                   # Routes /api/push/{status,subscribe,test}
│   ├── push/cron.ts              # Standalone Vercel Cron target (/api/push/cron)
│   ├── public-home.ts            # Public landing data (/api/public-home)
│   └── turn-credentials.ts       # WebRTC STUN/TURN credentials (/api/turn-credentials)
├── server/                       # Shared backend handlers, dispatcher & tests
│   ├── aiHandlers.ts
│   ├── apiRouter.ts
│   ├── apiRouter.test.ts
│   ├── auth.test.ts
│   ├── doctorApplicationsService.ts
│   ├── httpUtils.ts
│   ├── integrationsService.ts
│   ├── publicHomeService.ts
│   ├── pushService.ts
│   └── turnService.ts
├── server.ts                     # Express dev/production server entry point
├── src/
│   ├── components/               # Reusable UI, layout, admin, doctor, shared, and AI components
│   ├── context/                  # AppContext (theme/language/router) & AuthContext (Supabase session/roles)
│   ├── i18n/                     # Bilingual English (en) & Nepali (ne) copy packs
│   ├── lib/                      # Supabase client & domain service modules
│   ├── pages/                    # Route-level page components
│   ├── types/                    # TypeScript interfaces & database types
│   ├── utils/                    # Pure validation, routing, geo, and workflow utilities + unit tests
│   └── App.tsx
├── supabase/
│   ├── assign_first_admin.sql    # Manual script to promote the first admin (outside migrations)
│   └── migrations/               # Ordered SQL migrations (0001 through 0012)
├── .env.example                  # Environment variable template (no secrets)
├── CONFIGURATION_GUIDE.md        # Additional setup guidance
├── IMPLEMENTATION_STATUS.md      # Phase-by-phase implementation notes
├── package.json
├── tsconfig.json
├── vercel.json
└── vite.config.ts
```

---

## Environment Variables

Copy `.env.example` to `.env` for local development and configure secrets in your hosting provider for production.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server-only | Google AI Studio Gemini API key powering Portal Guide and default backend AI |
| `AI_DEFAULT_MODEL` | Server-only (optional) | Default Gemini model (`gemini-helium` or `gemini-3.5-flash-lite`) |
| `APP_URL` | Server | Public app URL for self-referential links and OAuth callbacks |
| `VITE_SUPABASE_URL` | Browser (public) | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Browser (public) | Supabase anonymous public key (protected by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Never prefix with `VITE_` and never expose to browser code |
| `VITE_MAP_TILE_PROVIDER`, `VITE_MAP_STYLE_URL`, `VITE_MAP_STYLE_DARK_URL`, `VITE_MAP_RASTER_TILE_URL`, `VITE_OVERPASS_API_URL` | Browser (optional) | Override default OpenFreeMap tile styles, raster tiles, or Overpass API endpoint (zero API keys required) |
| `STUN_URLS`, `TURN_URLS`, `TURN_SHARED_SECRET`, `TURN_USERNAME`, `TURN_PASSWORD`, `TURN_TTL_SECONDS` | Server-only | WebRTC STUN/TURN configuration for realtime calls |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Server-only | Web Push keys (`npx web-push generate-vapid-keys`) |
| `CRON_SECRET` | Server-only | Bearer token (16+ chars) authorizing `/api/push/cron` |

> **Google OAuth Note**: Configure your Google OAuth Client ID and Client Secret **only** inside **Supabase Dashboard → Authentication → Sign In / Providers → Google**. Never place Google OAuth secrets in `.env` files or `VITE_*` variables.

---

## Database Setup (Supabase)

Run the migrations in `supabase/migrations/` **in order** inside the Supabase SQL Editor:

1. `0001_phase2_auth_profiles_rbac.sql` — Profiles, roles (`patient`, `doctor`, `admin`), and core RBAC helpers
2. `0002_phase3_hospitals_emergency.sql` — Healthcare facilities directory and emergency contacts
3. `0003_phase4_doctors_appointments.sql` — Doctor profiles, verifications, and appointments
4. `0004_phase5_records_prescriptions_medications.sql` — Medical records, prescriptions, and medicine reminders
5. `0005_phase6_maternal_newborn_care.sql` — Maternal, newborn, and caregiver records
6. `0006_phase7_realtime_chat_webrtc.sql` — Realtime chat threads and call signaling
7. `0007_phase8_ai_admin_cms_audit.sql` — AI config, CMS, support inquiries, and platform audit logs
8. `0008_fix_hospital_directory_grants.sql` — Table grants for public `healthcare_facilities` directory
9. `0009_google_oauth_profile_metadata.sql` — Google OAuth profile metadata sync (safe default `patient` role)
10. `0010_doctor_applications_workflow.sql` — Doctor applications queue, private `doctor-application-documents` Storage bucket, RLS policies, append-only history, and atomic `review_doctor_application` RPC
11. `0011_fix_phase2_auth_table_grants.sql` — Idempotent grants on `profiles` and `user_roles` to resolve Google OAuth / login permission-denied errors
12. `0012_fix_analytics_and_doctor_app_permissions.sql` — Fixes `appointment_status` enum values in `admin_get_platform_analytics()` and ensures admin/doctor application table grants

### Assigning the First Administrator
Never auto-promote users via frontend code or OAuth login. After signing up with your admin account:
1. Open `supabase/assign_first_admin.sql`.
2. Replace `'your-admin-email@example.com'` with your account email.
3. Run it manually in the Supabase SQL Editor.

---

## Local Development & Scripts

```bash
# Install dependencies
npm install

# Run full-stack dev server (Express + Vite middleware on port 3000)
npm run dev

# Type-check with TypeScript
npm run lint

# Build production frontend bundle
npm run build

# Start production Express server (after npm run build)
npm run start

# Preview built static site
npm run preview

# Run unit tests (backend auth, routing, i18n, validation, and utilities)
npx tsx --test server/*.test.ts src/i18n/i18n.test.ts src/utils/*.test.ts
```

---

## Security Highlights

- **Strict RBAC & RLS**: Every protected route, API handler, and database table checks verified Supabase auth and role membership; client-supplied roles and spoofed headers are ignored.
- **Zero Client Secrets**: `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `TURN_SHARED_SECRET`, `VAPID_PRIVATE_KEY`, and `CRON_SECRET` stay strictly server-side.
- **Private Document Storage**: Doctor verification documents live in the non-public `doctor-application-documents` bucket (PDF/JPEG/PNG/WebP, max 5 MB) and are served only via short-lived (120s) signed URLs loaded on demand.
- **Immutable Audit Trail**: All doctor verification approvals, rejections, and more-info requests are executed atomically via RPC and logged in `doctor_application_history` and `platform_audit_logs`.
- **Safe Defaults**: New email/password and Google OAuth sign-ups receive the default `patient` role; only explicit administrator approval grants the `doctor` role.
- **Bilingual & Accessible UI**: Full English and Nepali interface support, light/dark themes, keyboard navigation, and responsive layouts from mobile (`390px`) to desktop.

---

## Deployment

- **Vercel**: Supported via `vercel.json` and serverless functions under `api/`. Configure all required environment variables in Vercel project settings and add your deployed `/auth/callback` URL to Supabase Auth Redirect URLs.
- **Node / Express Server**: Run `npm run build` followed by `NODE_ENV=production npm run start` (serves `dist/` and all `/api/*` endpoints on port `3000` or `PORT`).

---

## Additional Documentation

- `CONFIGURATION_GUIDE.md` — Detailed service and integration configuration steps
- `IMPLEMENTATION_STATUS.md` — Phase-by-phase build status and Supabase project notes

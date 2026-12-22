# SwasthyaSetu (स्वास्थ्य सेतु) — Complete Configuration, API Keys & External Services Audit

**Audit & Readiness Date:** 2026-12-22  
**Application Scope:** Phase 9 Production Readiness (React + TypeScript + Vite + Shared `/server/` Engine + Express & Vercel `/api/` Serverless + Supabase)  
**Repository State:** Phase 9 infrastructure modules implemented; zero live secrets exposed or invented

---

## Executive Summary & Operational Status

SwasthyaSetu is a 9-phase full-stack healthcare platform built with **React 19 + Vite**, shared TypeScript backend modules under `/server/` serving **both** **Express (`server.ts`)** and **Vercel Node.js Serverless Functions (`/api/**`)**, and **Supabase** (PostgreSQL + Auth + Storage + Realtime). Before production launch, live probes confirm:

1. **No `.env` Files in Repository & Partial Runtime Secrets:** There are no `.env`, `.env.local`, or `.env.production` files committed. In the live runtime environment, `PORT`, `NODE_ENV`, `APP_URL`, `GEMINI_API_KEY`, and Supabase public connection keys are injected, while **TURN relay secrets, `SUPABASE_SERVICE_ROLE_KEY`, `AI_CONFIG_ENCRYPTION_KEY`, `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY`, and `CRON_SECRET` must be configured in hosting secrets**. Interactive maps via Leaflet + OpenFreeMap + OpenStreetMap Overpass require **zero API keys**.
2. **Supabase Schema Migrations (`0001`–`0007`) Need Owner Application:** Live probes still detect `schemaPending: true` until all 7 SQL migrations (`0001` through `0007`) are applied sequentially and an initial `admin` user is seeded into `public.user_roles`.
3. **Dual Vercel + Node.js Architecture Now Active:** Every API endpoint (`/api/public-home`, `/api/turn-credentials`, `/api/ai/status`, `/api/ai/health-assistant`, `/api/admin/ai-config*`, `/api/admin/integrations-status`, `/api/push/*`) is exposed via `/api/*.ts` Vercel Serverless Functions **and** Express `server.ts`, backed by unified logic in `/server/*.ts`.
4. **WebRTC Calling Is Currently STUN-Only:** Signaling uses Supabase Realtime + RPCs cleanly, **but no TURN server (`TURN_URLS` + `TURN_SHARED_SECRET`) is configured**. Calls will fail behind carrier-grade NAT (Nepal 4G/5G) or hospital firewalls until a TURN provider (`coturn`, Metered, Cloudflare Calls TURN, Twilio NTS) is configured.
5. **Notifications, Email & SMS Boundaries:**
   - **Portal Guide Chatbot** is 100% deterministic local routing—requires **zero** AI keys.
   - **Background Web Push (`web-push` + VAPID + `/api/push/cron`)** is **implemented in backend and client code**, and becomes active as soon as `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` are configured.
   - **Custom Email SMTP** requires owner configuration in Supabase Auth + DNS (`SPF`/`DKIM`/`DMARC`). **SMS is intentionally not implemented.**

---

## 1. Complete Inventory Table (Categories A–L)

| Category | Service | Required Field / Variable | Purpose | Required? | Where to Obtain It | Where to Enter It | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Supabase** | Supabase Project | `VITE_SUPABASE_URL` (server fallback `SUPABASE_URL`) | Project HTTPS API URL for browser + server | **Required** | Supabase Dashboard → Project Settings → Data API | Hosting Env Vars / `.env.local` (Public client + server) | **Partially configured** (injected in live server; absent in portable `.env`) |
| **A. Supabase** | Supabase Public Key | `VITE_SUPABASE_ANON_KEY` (server fallback `SUPABASE_ANON_KEY`) | Browser & server-proxy anon/RLS auth key | **Required** | Supabase Dashboard → Project Settings → API Keys (`anon`/`public`) | Hosting Env Vars / `.env.local` (Public client + server) | **Partially configured** (injected in live server; absent in portable `.env`) |
| **A. Supabase** | Supabase Admin Secret | `SUPABASE_SERVICE_ROLE_KEY` | Server-only DB access to encrypted `ai_provider_configs` | **Conditional** (required for Admin UI AI key storage) | Supabase Dashboard → Project Settings → API Keys (`service_role`) | Server-only Env Vars / Secrets Manager (NEVER `VITE_`) | **Missing** |
| **A. Supabase** | PostgreSQL Migrations | `supabase/migrations/0001`..`0007.sql` | Tables, `pgcrypto`, `btree_gist`, RLS, RPCs, 5 buckets, Realtime | **Required** | Local repository (`supabase/migrations/`) | Supabase SQL Editor or `supabase db push` | **Partially configured / Pending** (`schemaPending: true` live) |
| **A. Supabase** | Initial Admin Bootstrap | Row in `public.user_roles` (`role = 'admin'`) | Enables `/dashboard/admin` (admin signup blocked by design) | **Required** | Your registered `auth.users.id` UUID | Supabase SQL Editor (one-time insert) | **Missing** |
| **B. AI Providers** | Portal Guide Chatbot | None | Deterministic bilingual navigation & FAQ helper | Not needed | Built-in (`src/utils/portalGuide.ts`) | None | **Configured** (No key needed) |
| **B. AI Providers** | AI Health Assistant (Encryption) | `AI_CONFIG_ENCRYPTION_KEY` | AES-256-GCM key encrypting DB-stored provider API keys | **Conditional** (required for Admin UI key storage) | Locally generated 32+ char random secret (`openssl rand -base64 32`) | Server-only Env Vars (NEVER `VITE_`) | **Missing** |
| **B. AI Providers** | AI Health Assistant (Gemini) | `GEMINI_API_KEY` (or Admin UI entry) | Google Gemini (`@google/genai` `ai.interactions.create`) | **Conditional** (at least 1 AI provider if Assistant enabled) | Google AI Studio (`aistudio.google.com/apikey`) | Server-only Env Vars OR `/dashboard/admin` → AI Config | **Configured** (set in live AI Studio runtime) |
| **B. AI Providers** | AI Health Assistant (OpenAI) | `OPENAI_API_KEY` (or Admin UI entry) | OpenAI `https://api.openai.com/v1/chat/completions` | Optional | OpenAI Platform (`platform.openai.com/api-keys`) | Server-only Env Vars OR `/dashboard/admin` → AI Config | **Optional / Missing** |
| **B. AI Providers** | AI Health Assistant (Anthropic) | `ANTHROPIC_API_KEY` (or Admin UI entry) | Anthropic `https://api.anthropic.com/v1/messages` | Optional | Anthropic Console (`console.anthropic.com`) | Server-only Env Vars OR `/dashboard/admin` → AI Config | **Optional / Missing** |
| **B. AI Providers** | AI Health Assistant (Custom HTTPS) | `AI_CUSTOM_ENDPOINT`, `AI_CUSTOM_API_KEY`, `AI_ALLOWED_ENDPOINT_HOSTS` | SSRF-protected custom OpenAI-compatible HTTPS API | Optional | Custom LLM host (e.g., Together, Groq, Azure, vLLM) | Server-only Env Vars OR `/dashboard/admin` → AI Config | **Optional / Missing** |
| **B. AI Providers** | AI Defaults | `AI_PROVIDER_DEFAULT`, `AI_DEFAULT_MODEL` | Override env fallback provider (`gemini`\|`openai`\|`anthropic`\|`openai_compatible`) & model | Optional | Project owner choice | Server-only Env Vars | **Optional** (defaults `gemini` / `gemini-helium`) |
| **C. WebRTC** | Realtime Signaling | Supabase Realtime (`supabase_realtime`) | `messages`, `call_sessions`, `call_signals`, `conversation_members` | **Required for Chat/Calls** | Supabase Dashboard / Migration `0006` | Automatic via Migration `0006` + Supabase Realtime | **Blocked by external setup** (pending `0006` migration) |
| **C. WebRTC** | STUN Servers | `STUN_URLS` | Public IP discovery for peer-to-peer calls | Optional (has defaults) | Defaults to Google STUN (`stun.l.google.com:19302`) | Server-only Env Vars | **Configured (Default)** |
| **C. WebRTC** | TURN Relay Servers | `TURN_URLS` | Media relay across strict NATs, mobile data & hospital firewalls | **Strongly Recommended / Critical for Prod Calls** | Self-hosted `coturn`, Metered, Cloudflare Calls TURN, or Twilio NTS | Server-only Env Vars (NEVER `VITE_`) | **Missing** (`stun_only` mode active) |
| **C. WebRTC** | Ephemeral TURN Secret | `TURN_SHARED_SECRET`, `TURN_TTL_SECONDS` (300–3600) | Preferred HMAC-SHA1 time-limited credentials in `/api/turn-credentials` | **Required if using dynamic TURN** | TURN provider secret / `coturn` `static-auth-secret` | Server-only Env Vars (NEVER `VITE_`) | **Missing** |
| **C. WebRTC** | Static TURN Credentials | `TURN_USERNAME`, `TURN_PASSWORD` | Fallback static credentials if `TURN_SHARED_SECRET` unused | Optional fallback | TURN provider dashboard | Server-only Env Vars (NEVER `VITE_`) | **Missing** |
| **D. Maps & Geo** | Leaflet + OpenFreeMap + Overpass OSM | None required (optional `VITE_MAP_*` / `VITE_OVERPASS_API_URL`) | Interactive Hospital Map (`leaflet`, `@maplibre/maplibre-gl-leaflet`, `leaflet.markercluster`) & live OSM nearby discovery | Built-in | Public OpenFreeMap styles & Overpass API | `src/config/mapConfig.ts`, `src/components/hospitals/HospitalMap.tsx` | **Configured (Keyless)** |
| **D. Maps & Geo** | Browser Geolocation | Browser `navigator.geolocation` | Ephemeral user coordinates for distance sorting, Overpass nearby search & map center | Built-in (HTTPS required) | User browser permission prompt | User browser runtime | **Configured** (requires HTTPS in prod) |
| **D. Maps & Geo** | OpenStreetMap External Links | None (`https://www.openstreetmap.org/directions` & `/search`) | Opens external directions | Built-in | Public OpenStreetMap URLs | Built into `src/utils/geo.ts` | **Configured** |
| **E. Hospital Data** | Nepal NHFR | Admin CSV import / Manual CRUD / NHFR Developer Portal | Populates `healthcare_facilities`, `facility_identifiers`, `facility_services` | **Required for Hospital Directory** | NHFR (`nhfr.mohp.gov.np`) authorized dataset or Admin entry | `/dashboard/admin` → Hospitals tab | **Missing Data** (0 facilities until imported) |
| **F. Push** | In-Tab / SW Local Notifications | `/public/sw.js` + Browser `Notification` API | Active-tab reminders & incoming call alerts (`postMessage`) | Optional | Browser permission | User `/medicines` Settings | **Configured (Active Tab Only)** |
| **F. Push** | Background Web Push Worker | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` | Delivers pushes from `user_notifications` & `web_push_subscriptions` when browser is closed | Optional (recommended for medication alerts) | Generate via `npx web-push generate-vapid-keys` | Server-only Env Vars + Vercel Cron (`/api/push/cron`) | **Code Ready / Secrets Missing** |
| **G. Email** | Transactional Auth Email | Supabase Auth Email Templates & Redirect URLs | Signup verification (`/signin`) & password reset (`/reset-password`) | **Required for Accounts** | Supabase Dashboard → Auth → URL Configuration & SMTP | Supabase Dashboard | **Partially configured** (default mailer rate-limited; needs Custom SMTP for prod) |
| **H. SMS** | SMS Gateway / OTP | None | SMS OTP / appointment SMS alerts | **Not Implemented** | N/A (Twilio / Sparrow SMS / Aakash SMS not integrated) | Not in codebase | **Not Implemented (Optional Future)** |
| **I. Storage** | 5 Supabase Buckets | `avatars` (pub, 2MB), `doctor-credentials` (priv, 5MB), `appointment-documents` (priv, 10MB), `medical-records` (priv, 15MB), `chat-media` (priv, 15MB) | Profile photos, credentials, clinical docs, chat voice/files | **Required** | Created by Migrations `0001`, `0003`, `0004`, `0006` | Supabase SQL Migrations | **Blocked by external setup** (pending migrations) |
| **J. Hosting** | Runtime Host & Domain | `APP_URL`, `PORT` (3000), `NODE_ENV`, HTTPS Domain | Serves SPA (`dist/`) + `/api/**` Serverless Functions or Express (`server.ts`) | **Required** | Vercel (Serverless `/api/**`) or Cloud Run / Render / Railway (`node server.ts`) | Hosting Platform & DNS | **Configured (Vercel + Node Dual Support)** |
| **K. Auth/Sec** | Dev HMR Flag & Security Headers | `DISABLE_HMR` (dev only), `vercel.json` headers | Disables Vite WS in headless containers; sets `Permissions-Policy` | Built-in | `.env` / `vercel.json` / `server.ts` | Server Env / Config | **Configured** |
| **L. Other** | Google Fonts CDN & Web Speech | `fonts.googleapis.com`, `speechSynthesis`, `SpeechRecognition`, `MediaRecorder` | Typography (`Plus Jakarta Sans`, `Outfit`, `Noto Sans Devanagari`), Easy Mode TTS, voice notes | Built-in | External Google Fonts CDN + Browser APIs | `index.html`, `src/utils/speech.ts`, `VoiceRecorder.tsx` | **Configured** |

---

## 2. Detailed Service Audits (Categories A–L)

### A. Supabase (Database, Auth, Storage, Realtime)

- **Code References:** `src/lib/supabase.ts`, `src/lib/authService.ts`, `server.ts`, `server/aiProviders.ts`, `supabase/migrations/0001`–`0007`.
- **Environment Variables:**
  - `VITE_SUPABASE_URL` (Public — safe in client bundle; server also falls back to `SUPABASE_URL`)
  - `VITE_SUPABASE_ANON_KEY` (Public — safe in client bundle because all tables enforce RLS; server also falls back to `SUPABASE_ANON_KEY`)
  - `SUPABASE_SERVICE_ROLE_KEY` (**STRICTLY SERVER-ONLY** — bypasses all RLS; used only in `server/aiProviders.ts` to read/write encrypted `ai_provider_configs`).
- **Required Database Setup & Extensions:**
  1. Run all 7 migrations **strictly in order**:
     - `0001_phase2_auth_profiles_rbac.sql` (`pgcrypto`, `profiles`, `user_roles`, `doctor_profiles`, `user_preferences`, `user_notification_preferences`, `onboarding_status`, `contact_inquiries`, `handle_new_user()` trigger, `avatars` bucket)
     - `0002_phase3_hospitals_emergency.sql` (`facility_data_sources`, `healthcare_facilities`, `facility_services`, `facility_identifiers`, `facility_verifications`, `emergency_contacts` + 9 Nepal hotlines seed)
     - `0003_phase4_doctors_appointments.sql` (`btree_gist` extension, `doctor_credentials`, `doctor_verifications`, `doctor_availability`, `appointments` with GiST double-booking exclusion, `appointment_participants`, `appointment_status_history`, `appointment_documents`, `user_notifications`, RPCs `book_appointment`, `transition_appointment_status`, `review_doctor_verification`, `get_doctor_booked_slots`, buckets `doctor-credentials` & `appointment-documents`)
     - `0004_phase5_records_prescriptions_medications.sql` (`web_push_subscriptions`, `patient_records`, `record_files`, `record_audit_logs`, `prescriptions`, `prescription_items`, `medication_reminder_preferences`, `medication_schedules`, `medication_events`, `consultation_summaries`, `consultation_notes`, `follow_up_tasks`, RPCs `issue_prescription`, `log_record_access`, bucket `medical-records`)
     - `0005_phase6_maternal_newborn_care.sql` (`caregiver_invitations`, `caregiver_permissions`, `pregnancy_records`, `maternal_visits`, `maternal_measurements`, `newborn_records`, `newborn_visits`, `maternal_documents`)
     - `0006_phase7_realtime_chat_webrtc.sql` (`conversations`, `conversation_members`, `messages`, `call_sessions`, `call_participants`, `call_signals`, RPCs `ensure_patient_doctor_conversation`, `send_chat_message`, `start_call_session`, `update_call_session_status`, bucket `chat-media`, adds 4 tables to `supabase_realtime` publication)
     - `0007_phase8_ai_admin_cms_audit.sql` (`profiles.account_status`, `platform_announcements`, `cms_faqs`, `cms_help_articles`, `ai_provider_configs`, `ai_conversations`, `ai_messages`, `platform_audit_logs`, RPCs `get_public_platform_stats`, `admin_get_platform_analytics`)
  2. **Seed First Admin User:** `handle_new_user()` deliberately blocks self-assigning `'admin'` during signup (`authValidation.ts` + SQL trigger). You must register a normal user and insert an `admin` row into `public.user_roles` via the Supabase SQL Editor.
  3. **Auth Redirect URLs:** `authService.ts` sends `${window.location.origin}/signin` for email verification and `${window.location.origin}/reset-password` for password recovery. Both must be allowlisted in Supabase Auth Redirect URLs.
  4. **Verify Realtime:** Ensure `messages`, `call_sessions`, `call_signals`, and `conversation_members` remain enabled under Supabase Dashboard → Database → Publications (`supabase_realtime`).

---

### B. AI Providers (Portal Guide vs AI Health Assistant)

SwasthyaSetu has **two completely separate AI-labeled features**:

1. **Portal Guide Chatbot (`src/components/shared/PortalGuideWidget.tsx` + `src/utils/portalGuide.ts`)**
   - **API Needed?** **No.** 100% deterministic bilingual EN/NE rule-based navigation & FAQ matcher.
   - **Status:** Works immediately out-of-the-box with zero API keys or external cost.

2. **AI Health Assistant (`src/pages/AiAssistantPage.tsx` → `POST /api/ai/health-assistant` → `server/aiProviders.ts`)**
   - **Supported Adapters:**
     - `gemini`: Uses `@google/genai` (`ai.interactions.create`), default model `gemini-helium`, reads `GEMINI_API_KEY` (explicitly ignores `'MY_GEMINI_API_KEY'` placeholder).
     - `openai`: Direct `fetch` POST to `https://api.openai.com/v1/chat/completions`, default model `gpt-4o-mini`, reads `OPENAI_API_KEY`.
     - `anthropic`: Direct `fetch` POST to `https://api.anthropic.com/v1/messages` with `anthropic-version: 2023-06-01`, default model `claude-3-5-sonnet-latest` (env fallback) or `claude-3-5-haiku-latest` (Admin UI default), reads `ANTHROPIC_API_KEY`.
     - `openai_compatible`: Custom HTTPS endpoint validated against `AI_ALLOWED_ENDPOINT_HOSTS` (comma-separated allowed hostnames) + public DNS IP check (`assertPublicDnsResolution` blocks localhost/private IPs/HTTP to prevent SSRF), reads `AI_CUSTOM_ENDPOINT` and `AI_CUSTOM_API_KEY`.
   - **Two Storage Modes (Precedence Order):**
     1. **Encrypted Database Mode (`database_encrypted`):** Configured via `/dashboard/admin` → **AI Configuration** (`AdminAiConfigPanel.tsx`). Requires **both** `SUPABASE_SERVICE_ROLE_KEY` and `AI_CONFIG_ENCRYPTION_KEY` (AES-256-GCM via `scryptSync` with salt `'careconnect-ai-config-salt-v1'`) on the server, plus migration `0007` (`ai_provider_configs`).
     2. **Server Environment Fallback (`server_env`):** Used automatically if no DB row is saved. Controlled by `AI_PROVIDER_DEFAULT`, `AI_DEFAULT_MODEL`, and the provider key (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `AI_CUSTOM_ENDPOINT` + `AI_CUSTOM_API_KEY`).
   - **Live Check Finding:** `GET /api/ai/status` currently returns `{"configured":true,"enabled":true,"provider":"gemini","providerLabel":"Google Gemini (Server Environment)","model":"gemini-helium","storageMode":"server_env"}`. However, `/api/ai/health-assistant` still requires an authenticated, non-suspended Supabase Bearer token (`401` if signed out), and conversation history (`ai_conversations` / `ai_messages`) requires migration `0007`.

---

### C. WebRTC, STUN, and TURN Servers

- **Code References:** `server.ts` (`/api/turn-credentials`), `src/lib/chatService.ts` (`fetchTurnIceServers`, Realtime subscriptions), `src/lib/webrtcManager.ts`, `src/context/CallContext.tsx`.
- **Signaling:** Handled 100% by **Supabase Realtime** (`conv:<id>` channel for chat `postgres_changes` + typing `broadcast` + `presence`, and `user-calls:<userId>` / `call:<sessionId>` for `call_sessions` and `call_signals`) and Postgres RPCs (`start_call_session`, `update_call_session_status`). **No standalone WebSocket signaling server is needed.**
- **STUN Configuration (`STUN_URLS`):** Comma-separated list of `stun:` or `stuns:` URLs. Defaults to `stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302`.
- **TURN Relay Configuration (Server-Only — NEVER prefix with `VITE_`):**
  - `TURN_URLS`: Comma-separated `turn:` / `turns:` endpoints (e.g., `turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349?transport=tcp`).
  - **Mode 1 (Preferred) — Ephemeral HMAC-SHA1 (`ephemeral_hmac`):** Set `TURN_SHARED_SECRET` (and optional `TURN_TTL_SECONDS`, clamped between `300` and `3600`, default `900`). Server generates per-user credentials `${expiry}:${userId}` + HMAC-SHA1 base64 digest compatible with `coturn` (`use-auth-secret` / `static-auth-secret`).
  - **Mode 2 (Fallback) — Static Credentials (`static_env`):** Set `TURN_USERNAME` and `TURN_PASSWORD`. Server withholds them from client bundle and serves them only over authenticated `GET /api/turn-credentials` (`Cache-Control: no-store`, rate-limited 20 req/min/user).
- **Critical Production Warning:** Right now `TURN_URLS` and `TURN_SHARED_SECRET` are unset, so `/api/turn-credentials` returns `configured: false, mode: "stun_only"` and `CallOverlay.tsx` warns callers. **STUN-only is unreliable in production**, especially across Nepal cellular CGNAT (Ncell / Nepal Telecom), symmetric NATs, and hospital/corporate firewalls. Provision a real TURN server before production telehealth launch.

---

### D. Maps and Location

- **Code References:** `src/config/mapConfig.ts`, `src/components/hospitals/HospitalMap.tsx`, `src/utils/geo.ts`, `src/utils/overpassUtils.ts`, `src/lib/overpassService.ts`, `src/pages/HospitalsPage.tsx`, `src/pages/HospitalDetailPage.tsx`.
- **Provider:** **Leaflet** (`leaflet`, `leaflet.markercluster`) + **OpenFreeMap** vector tiles via `@maplibre/maplibre-gl-leaflet` + **OpenStreetMap Overpass API**. **Zero paid API keys required.**
- **Optional Configuration (`VITE_MAP_*`):** Defaults to `VITE_MAP_TILE_PROVIDER="openfreemap"` (`liberty` & `dark` styles), overridable via `VITE_MAP_STYLE_URL`, `VITE_MAP_STYLE_DARK_URL`, `VITE_MAP_RASTER_TILE_URL`, or `VITE_OVERPASS_API_URL`.
- **External Directions:** Built cleanly via `https://www.openstreetmap.org/directions` and `https://www.openstreetmap.org/search` (`src/utils/geo.ts`).
- **Browser Geolocation:** Uses `navigator.geolocation.getCurrentPosition()` only after explicit user consent modal. Coordinates are ephemeral in memory only (never stored in DB or `localStorage`), and trigger session-cached Overpass healthcare queries (default 10 km, selectable 25 / 50 km) combined cautiously with Supabase directory records.

---

### E. Hospital Directory (Nepal NHFR)

- **Code References:** `supabase/migrations/0002_phase3_hospitals_emergency.sql`, `src/utils/facilityUtils.ts`, `src/utils/csvImport.ts`, `src/components/admin/AdminHospitalsPanel.tsx`.
- **External API Integration Status:** **No live NHFR or FHIR REST calls exist in code.** SwasthyaSetu explicitly avoids scraping `https://nhfr.mohp.gov.np/`.
- **What Exists:** Migration `0002` seeds metadata for `nhfr-mohp-nepal` in `facility_data_sources` and seeds 9 verified Nepal emergency numbers in `emergency_contacts`. Zero hospitals are pre-populated (`listed_hospitals: 0`).
- **How to Populate:**
  1. *(Optional external step)* Register on `https://nhfr.mohp.gov.np/` (`API Sign Up` / MoHP authorization) if you want official national registry exports.
  2. Sign in as an Admin → `/dashboard/admin` → **Hospitals** tab → Download the blank RFC-4180 CSV template, populate authorized hospital data (names, province/district/municipality, optional lat/lng, NHFR codes, services), dry-run validate, and import, or add facilities manually.

---

### F. Push Notifications

- **Code References:** `public/sw.js`, `src/lib/notificationDelivery.ts`, `src/utils/medicationUtils.ts`, `src/context/CallContext.tsx`, `supabase/migrations/0004` (`web_push_subscriptions`, `user_notifications`).
- **What Works Today (Zero External Keys):**
  - Registers Service Worker at `/sw.js` (`Service-Worker-Allowed: /` in `vercel.json`).
  - Requests browser `Notification.permission`.
  - When a user has the tab open/active, dispatches privacy-redacted medication reminders (`SHOW_REMINDER`) and incoming call alerts (`SHOW_CALL`) via `ServiceWorker.postMessage` or `new Notification()`.
- **What Is NOT Implemented (Gap):**
  - **No VAPID keys** (`VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`) exist in `.env.example`, `server.ts`, or client code.
  - `notificationDelivery.ts` does **not** call `registration.pushManager.subscribe({ applicationServerKey })` to populate `public.web_push_subscriptions`.
  - **No background push worker (`web-push` npm package, Supabase Edge Function, or `pg_cron` job)** exists to poll `user_notifications` when the browser/tab is closed, even though `public/sw.js` already implements the `self.addEventListener('push', ...)` listener and migration `0004` documents the future cron/Edge Function design.
- **Impact:** Reminders and call notifications only fire reliably while SwasthyaSetu is open in a browser session until a Web Push backend + VAPID integration is built.

---

### G. Email Services

- **Code References:** `src/lib/authService.ts` (`signUp`, `resetPasswordForEmail`).
- **What Exists:** No custom email provider SDK (`Resend`, `SendGrid`, `Postmark`, `Nodemailer`, `SMTP_*` env vars) exists in `server.ts` or `package.json`. **All transactional auth emails (email confirmation links and password reset emails) are sent exclusively by Supabase Auth.**
- **Configuration Required:**
  - **Development:** Works out-of-the-box using Supabase's built-in mailer (strictly rate-limited, ~2–4 emails/hour, spam-prone).
  - **Production (Required):** Configure **Custom SMTP** inside **Supabase Dashboard → Project Settings → Authentication → SMTP Settings** (e.g., Resend, Amazon SES, Postmark, Brevo, or Google Workspace SMTP) with `SPF`, `DKIM`, and `DMARC` DNS records on your domain, and customize the Signup Confirmation and Reset Password email templates with SwasthyaSetu branding.
- **Note on Appointment / Medication Emails:** While `user_notification_preferences.email_updates` and `user_notifications.channel = 'email'` exist in the database schema, no automated email-sending worker exists yet for appointment or medication notifications.

---

### H. SMS Services

- **Audit Result:** **Not Implemented.**
- Neither `package.json`, `server.ts`, nor `src/` contains any SMS provider (Twilio, Vonage, Sparrow SMS, Aakash SMS) or phone OTP login (`signInWithOtp`).
- Phone numbers entered in `profiles.phone`, `profiles.emergency_contact_phone`, `healthcare_facilities.phone`, and `prescriptions.pharmacy_contact` are stored strictly as text metadata or rendered as clickable `tel:` dialer links.
- **Status:** Optional future enhancement only; **zero SMS credentials are required**.

---

### I. Storage & File Uploads

All file uploads use **Supabase Storage**, provisioned automatically by migrations `0001`, `0003`, `0004`, and `0006`:

| Bucket ID | Visibility | Max File Size | Allowed MIME Types | Path Isolation & Access Control | Migration |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `avatars` | **Public** (`public = true`) | 2 MB (`2,097,152` B) | `image/jpeg`, `image/png`, `image/webp` | Folder `<user_id>/avatar-*.ext`; public read, owner write/delete | `0001` |
| `doctor-credentials` | **Private** (`public = false`) | 5 MB (`5,242,880` B) | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | Folder `<doctor_uid>/...`; doctor owner + admin only via 120s signed URL | `0003` |
| `appointment-documents` | **Private** (`public = false`) | 10 MB (`10,485,760` B) | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | Folder `<appointment_uuid>/...`; appointment participants + admin via 120s signed URL | `0003` |
| `medical-records` | **Private** (`public = false`) | 15 MB (`15,728,640` B) | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` | Folder `<patient_uid>/...`; patient, active appointed doctor, scoped caregiver (`maternal_documents` selected IDs), admin via 120s signed URL + `record_audit_logs` | `0004` / `0005` |
| `chat-media` | **Private** (`public = false`) | 15 MB (`15,728,640` B) | PDF, JPEG, PNG, WebP + `audio/webm`, `audio/ogg`, `audio/mp4`, `audio/mpeg`, `audio/wav` | Folder `<conversation_uuid>/...`; verified conversation members only via 120s signed URL | `0006` |

**No extra S3/Cloudinary/GCS accounts are needed**—storage is built into your Supabase project plan.

---

### J. Vercel, Hosting & Domain

- **Code References:** `package.json`, `vercel.json`, `server.ts`, `vite.config.ts`.
- **CRITICAL ARCHITECTURAL FINDING (Vercel vs Express):**
  - `vercel.json` defines `"buildCommand": "npm run build"`, `"outputDirectory": "dist"`, security headers, and rewrites `"/api/(.*)" -> "/api/$1"` + `"/(.*)" -> "/index.html"`.
  - **However, there is NO `/api/` folder in this repository.** Instead, `package.json` uses `"dev": "tsx server.ts"` and `"start": "node server.ts"`, where Express serves both `/api/*` and the static `dist/` frontend.
  - **Consequence:** Deploying the repo as-is to Vercel static hosting will build `dist/`, **but every call to `/api/turn-credentials`, `/api/ai/status`, `/api/ai/health-assistant`, `/api/admin/ai-config*`, and `/api/public-home` will fail (404 or return `index.html`)**.
  - **Two Supported Paths:**
    - **Option 1 (Recommended as-is): Persistent Node.js Hosting** (Google Cloud Run, Render, Railway, Fly.io, DigitalOcean App Platform). Build with `npm run build`, start with `npm start` (`node server.ts`), set all `VITE_*` vars at **build time** and all server vars at **runtime**.
    - **Option 2 (If insisting on Vercel):** Create serverless entrypoints under `/api/*.ts` bridging the Express handlers from `server.ts` + `server/aiProviders.ts` before deploying to Vercel.
- **Required Runtime Variables:**
  - `NODE_ENV="production"` (switches `server.ts` from Vite dev middleware to serving `dist/`)
  - `PORT="3000"` (or platform-assigned port; AI Studio / Cloud Run expects `3000`)
  - `APP_URL="https://your-domain.com"` (runtime host URL reference)
- **Domain & HTTPS Requirements:**
  - Production **MUST** run over **HTTPS** (`https://`): required for WebRTC `navigator.mediaDevices.getUserMedia()` (audio/video calls & voice recorder), Browser Geolocation, and Service Worker registration (`/sw.js`).
  - Update **Supabase Auth Site URL & Redirect URLs** and custom DNS records (`A` / `CNAME` + SMTP `SPF`/`DKIM`/`DMARC`) to match your final custom domain.

---

### K. Authentication & Security

- **Authentication Method:** Email + Password only via Supabase Auth (`AuthPages.tsx`, `authService.ts`). **No OAuth/Social Login** (Google, Apple, GitHub, Facebook) is configured or required.
- **Password Policy & Validation:** Client validation enforces `authValidation.ts`; server enforcement is controlled in **Supabase Dashboard → Authentication → Providers → Email** (enable "Confirm email" and strong minimum password length).
- **Database Security & Anti-Tamper Controls:**
  - RLS enabled on **every table** across `0001`–`0007`.
  - Triggers block non-admins from mutating `doctor_profiles.verification_status` or `profiles.account_status`, block direct `appointments` status/schedule tampering outside RPCs, and make clinical `prescriptions` immutable outside `issue_prescription()`.
  - `platform_audit_logs` records governance events without storing secrets or clinical details.
- **Security Headers (`server.ts` & `vercel.json`):** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: geolocation=(self), camera=(self), microphone=(self)`, `X-Powered-By` disabled.
- **Dev Flag:** `DISABLE_HMR` (`"true"` in headless/agent environments; leave unset in normal local dev).

---

### L. Other External Services & Browser Dependencies

- **Google Fonts CDN (`index.html`):** Loads `Plus Jakarta Sans`, `Outfit`, `Public Sans`, `Noto Sans Devanagari`, and `JetBrains Mono` from `https://fonts.googleapis.com` / `https://fonts.gstatic.com`. **No API key required**, though completely air-gapped intranets would fall back to system fonts unless self-hosted.
- **Browser Web Speech API (`src/utils/speech.ts`):** Easy Mode read-aloud (`window.speechSynthesis`) and optional voice input (`SpeechRecognition`/`webkitSpeechRecognition`). Purely browser-native; zero API keys; `ne-NP` TTS voice quality depends on the user's OS/browser installed voices.
- **Public Health Reference Links:** Static verified `https://` links to WHO, MoHP Nepal, Nepal Ambulance Service (`102`), Ncell Emergency Services Info, and NHFR (`src/data/maternalEducation.ts`, `src/utils/facilityUtils.ts`). No API keys required.

---

## 3. Exact Environment Variable Inventory

> **Build-Time vs Runtime Rule (Vite):** Any variable prefixed with `VITE_` is baked into the client JavaScript bundle during `npm run build` and is **publicly readable in the browser**. NEVER prefix secret keys (`SUPABASE_SERVICE_ROLE_KEY`, `AI_CONFIG_ENCRYPTION_KEY`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `AI_CUSTOM_API_KEY`, `TURN_SHARED_SECRET`, `TURN_USERNAME`, `TURN_PASSWORD`) with `VITE_`.

| Variable | Scope | Secret? | Used In | Format / Valid Values | Default | Live Runtime Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Client + Server | Public | `src/lib/supabase.ts`, `server.ts`, `server/aiProviders.ts` | `https://<ref>.supabase.co` | `""` | Set in live server process; **Unset** in shell/portable `.env` |
| `VITE_SUPABASE_ANON_KEY` | Client + Server | Public | `src/lib/supabase.ts`, `server.ts` | Supabase JWT/publishable anon key | `""` | Set in live server process; **Unset** in shell/portable `.env` |
| `SUPABASE_URL` | Server fallback | Public | `server.ts`, `server/aiProviders.ts` | `https://<ref>.supabase.co` | Falls back to `VITE_SUPABASE_URL` | Optional alias if separating client/server |
| `SUPABASE_ANON_KEY` | Server fallback | Public | `server.ts` | Supabase anon key | Falls back to `VITE_SUPABASE_ANON_KEY` | Optional alias if separating client/server |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only | **CRITICAL SECRET** | `server/aiProviders.ts` | Supabase `service_role` key | `""` | **Missing** |
| `VITE_MAP_TILE_PROVIDER` | Client (optional) | Public | `src/config/mapConfig.ts` | `openfreemap` \| `raster` | `openfreemap` | **Configured (Default)** |
| `VITE_OVERPASS_API_URL` | Client (optional) | Public | `src/config/mapConfig.ts` | Overpass interpreter URL | `https://overpass-api.de/api/interpreter` | **Configured (Default)** |
| `AI_CONFIG_ENCRYPTION_KEY` | Server-only | **CRITICAL SECRET** | `server/aiProviders.ts` | 32+ char random string (`openssl rand -base64 32`) | `""` | **Missing** |
| `AI_PROVIDER_DEFAULT` | Server-only | Config | `server/aiProviders.ts` | `gemini` \| `openai` \| `anthropic` \| `openai_compatible` | Auto-order (`gemini` first) | **Unset** (auto-picks Gemini) |
| `AI_DEFAULT_MODEL` | Server-only | Config | `server/aiProviders.ts` | Provider model string (e.g. `gemini-helium`, `gpt-4o-mini`) | Provider default | **Unset** (`gemini-helium` active) |
| `GEMINI_API_KEY` | Server-only | **SECRET** | `server/aiProviders.ts` | Google AI Studio key (placeholder `MY_GEMINI_API_KEY` ignored) | `""` | **Configured** (live runtime, len=46) |
| `OPENAI_API_KEY` | Server-only | **SECRET** | `server/aiProviders.ts` | `sk-...` | `""` | **Missing** (optional) |
| `ANTHROPIC_API_KEY` | Server-only | **SECRET** | `server/aiProviders.ts` | `sk-ant-...` | `""` | **Missing** (optional) |
| `AI_CUSTOM_ENDPOINT` | Server-only | Config | `server/aiProviders.ts` | `https://...` (non-private DNS) | `""` | **Missing** (optional) |
| `AI_CUSTOM_API_KEY` | Server-only | **SECRET** | `server/aiProviders.ts` | Bearer token for custom endpoint | `""` | **Missing** (optional) |
| `AI_ALLOWED_ENDPOINT_HOSTS` | Server-only | Security Allowlist | `server/aiProviders.ts` | Comma-separated hostnames (e.g. `api.together.xyz,api.groq.com`) | `""` (empty = custom hosts blocked!) | **Missing** (required if using `openai_compatible`) |
| `STUN_URLS` | Server-only | Public config | `server.ts` | Comma-separated `stun:`/`stuns:` URIs | `stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302` | **Unset** (using built-in defaults) |
| `TURN_URLS` | Server-only | Config | `server.ts` | Comma-separated `turn:`/`turns:` URIs | `""` | **Missing** |
| `TURN_SHARED_SECRET` | Server-only | **SECRET** | `server.ts` | HMAC-SHA1 static auth secret matching `coturn`/provider | `""` | **Missing** |
| `TURN_USERNAME` | Server-only | **SECRET** | `server.ts` | Static TURN username (if no `TURN_SHARED_SECRET`) | `""` | **Missing** (optional fallback) |
| `TURN_PASSWORD` | Server-only | **SECRET** | `server.ts` | Static TURN password (if no `TURN_SHARED_SECRET`) | `""` | **Missing** (optional fallback) |
| `TURN_TTL_SECONDS` | Server-only | Config | `server.ts` | Integer `300`..`3600` (seconds) | `900` | **Unset** (defaults `900`) |
| `NODE_ENV` | Server-only | Config | `server.ts` | `development` \| `production` | `development` | **Configured** (`SET` in runtime) |
| `PORT` | Server-only | Config | `server.ts` | Port number (AI Studio/Cloud Run requires `3000`) | `3000` | **Configured** (`3000`) |
| `APP_URL` | Server-only | Config | Runtime host metadata | `https://your-app-domain.com` | `""` | **Configured** (runtime URL) |
| `DISABLE_HMR` | Dev-only | Config | `vite.config.ts` | `"true"` \| unset | unset | **Unset** |

---

## 4. Proposed `.env.example`

Below is the exact placeholder `.env.example` aligned with every variable actively read by the codebase (`server.ts`, `server/aiProviders.ts`, `src/lib/supabase.ts`, `src/components/hospitals/HospitalMap.tsx`, `vite.config.ts`)—with zero invented keys:

```dotenv
# ==============================================================================
# SwasthyaSetu (स्वास्थ्य सेतु) — Environment Configuration Template
# Copy to .env (local) or configure in your hosting dashboard (never commit secrets).
# SECURITY: NEVER prefix secret keys with VITE_ (Vite exposes VITE_* to browsers).
# ==============================================================================

# --- Runtime & Hosting (Server-Only) ---
NODE_ENV="development"
PORT="3000"
APP_URL="http://localhost:3000"
# Set to "true" only in headless/containerized environments without WebSocket HMR
# DISABLE_HMR="true"

# --- Supabase Public Client Config (Safe for browser bundle with RLS enabled) ---
VITE_SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_PUBLIC_KEY"

# Optional server-only aliases if separating server env from Vite build env:
# SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
# SUPABASE_ANON_KEY="YOUR_SUPABASE_ANON_PUBLIC_KEY"

# --- Supabase Server Admin Secret (STRICTLY SERVER-ONLY, NEVER VITE_) ---
# Required for Admin Console encrypted AI provider storage (ai_provider_configs)
SUPABASE_SERVICE_ROLE_KEY="YOUR_SUPABASE_SERVICE_ROLE_KEY"

# --- Maps & Overpass Discovery (Keyless — optional provider overrides only) ---
# VITE_MAP_TILE_PROVIDER="openfreemap"
# VITE_MAP_STYLE_URL="https://tiles.openfreemap.org/styles/liberty"
# VITE_OVERPASS_API_URL="https://overpass-api.de/api/interpreter"

# --- WebRTC STUN / TURN Relay (STRICTLY SERVER-ONLY, NEVER VITE_) ---
STUN_URLS="stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302"
TURN_URLS="turn:turn.yourdomain.com:3478?transport=udp,turns:turn.yourdomain.com:5349?transport=tcp"
# Preferred: HMAC-SHA1 shared secret for ephemeral credentials
TURN_SHARED_SECRET="YOUR_COTURN_OR_PROVIDER_HMAC_SHARED_SECRET"
TURN_TTL_SECONDS="900"
# Alternative static fallback (only used if TURN_SHARED_SECRET is blank):
TURN_USERNAME=""
TURN_PASSWORD=""

# --- AI Health Assistant Providers (STRICTLY SERVER-ONLY, NEVER VITE_) ---
# Encryption key (32+ random chars) required before saving keys in Admin Console UI
AI_CONFIG_ENCRYPTION_KEY="REPLACE_WITH_32_PLUS_CHAR_RANDOM_SECRET"

# Server-env fallback provider config (used when Admin DB AI config is not saved)
AI_PROVIDER_DEFAULT="gemini"
AI_DEFAULT_MODEL="gemini-helium"
GEMINI_API_KEY="MY_GEMINI_API_KEY"
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""

# Optional Custom OpenAI-Compatible HTTPS Endpoint (SSRF allowlist required)
AI_ALLOWED_ENDPOINT_HOSTS=""
AI_CUSTOM_ENDPOINT=""
AI_CUSTOM_API_KEY=""
```

---

## 5. Step-by-Step Setup Guide (With Official Documentation Links)

### Step 1: Supabase Project, Migrations, Admin Seed & Auth Email
1. Create a project at [Supabase Dashboard](https://supabase.com/dashboard) (select a nearby region such as Singapore `ap-southeast-1` or Mumbai `ap-south-1` for lowest Nepal latency).
2. Copy **Project URL** (`VITE_SUPABASE_URL`), **anon public key** (`VITE_SUPABASE_ANON_KEY`), and **service_role secret key** (`SUPABASE_SERVICE_ROLE_KEY`) from **Project Settings → API** ([Supabase API Keys Docs](https://supabase.com/docs/guides/api/api-keys)).
3. Open **SQL Editor** and run `supabase/migrations/0001_phase2_auth_profiles_rbac.sql` through `0007_phase8_ai_admin_cms_audit.sql` **in exact numerical order**, or push via CLI ([Supabase CLI Migrations](https://supabase.com/docs/guides/cli/local-development)).
4. Verify all 5 buckets exist under **Storage** (`avatars` public; `doctor-credentials`, `appointment-documents`, `medical-records`, `chat-media` private) and `messages`, `call_sessions`, `call_signals`, `conversation_members` are in `supabase_realtime` ([Supabase Realtime Docs](https://supabase.com/docs/guides/realtime)).
5. Configure **Authentication → URL Configuration**:
   - **Site URL:** `https://your-domain.com`
   - **Redirect URLs:** `https://your-domain.com/signin`, `https://your-domain.com/reset-password`, `http://localhost:3000/signin`, `http://localhost:3000/reset-password` ([Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)).
6. *(Production Required)* Configure **Project Settings → Authentication → SMTP Settings** with your own SMTP provider and verify `SPF`/`DKIM`/`DMARC` DNS records ([Supabase Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)).
7. Register your owner account via `/register`, confirm email, copy your `auth.users.id` UUID, and run in SQL Editor:
   ```sql
   insert into public.user_roles (user_id, role)
   values ('YOUR-USER-UUID-HERE', 'admin')
   on conflict (user_id, role) do nothing;
   ```

### Step 2: Interactive Map & Overpass Configuration (Zero API Key Required)
SwasthyaSetu uses **Leaflet**, **OpenFreeMap**, and **OpenStreetMap Overpass API** out of the box with no paid API keys. Optionally override `VITE_MAP_TILE_PROVIDER`, `VITE_MAP_STYLE_URL`, `VITE_MAP_STYLE_DARK_URL`, `VITE_MAP_RASTER_TILE_URL`, or `VITE_OVERPASS_API_URL` if hosting private tile or Overpass servers.

### Step 3: WebRTC TURN Relay (`TURN_URLS` + `TURN_SHARED_SECRET`)
1. Provision a TURN service—either:
   - **Managed:** [Cloudflare Calls TURN](https://developers.cloudflare.com/calls/turn/), [Metered Global TURN](https://www.metered.ca/tools/openrelay/), or [Twilio Network Traversal Service](https://www.twilio.com/docs/stun-turn), OR
   - **Self-hosted (`coturn`):** Ubuntu VPS with TLS cert (`turns:` on port 5349 + `turn:` on 3478) configured with `use-auth-secret` and `static-auth-secret=<TURN_SHARED_SECRET>` ([coturn GitHub](https://github.com/coturn/coturn)).
2. Prefer `TURN_URLS` + `TURN_SHARED_SECRET` + `TURN_TTL_SECONDS="900"` so `/api/turn-credentials` issues short-lived HMAC-SHA1 credentials per authenticated user.
3. Test two-device audio and video calling across **separate networks** (e.g., mobile cellular 4G/5G ↔ home/hospital Wi-Fi) via `/messages` or `/appointments/:id`.

### Step 4: AI Health Assistant Configuration
1. Generate a 32+ character encryption key (`openssl rand -base64 32`) and set `AI_CONFIG_ENCRYPTION_KEY` + `SUPABASE_SERVICE_ROLE_KEY` on the server.
2. Obtain an API key from your chosen provider:
   - **Google Gemini (Default):** [Google AI Studio API Keys](https://aistudio.google.com/apikey) (`@google/genai` Docs: [ai.google.dev](https://ai.google.dev/gemini-api/docs))
   - **OpenAI:** [OpenAI API Keys](https://platform.openai.com/api-keys)
   - **Anthropic:** [Anthropic Console](https://console.anthropic.com/)
   - **Custom OpenAI-Compatible:** Host must be HTTPS, resolve to a public IP, and be listed in `AI_ALLOWED_ENDPOINT_HOSTS`.
3. Sign in as Admin → `/dashboard/admin` → **AI Configuration** → Select provider & model, paste key, toggle **Enable**, click **Save**, then click **Test Connection**.

### Step 5: Background Web Push & Vercel / Node Hosting
1. **Generate Web Push VAPID Keys & Cron Secret (Optional but recommended):**
   ```bash
   npx web-push generate-vapid-keys
   openssl rand -base64 32   # use as CRON_SECRET
   ```
   Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`mailto:you@domain.com`), `CRON_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` in hosting environment variables.
2. **Deploy to Vercel (Recommended):** Connect the repository to Vercel (`npm run build` outputs `dist/`, and `/api/**/*.ts` deploys automatically as Vercel Node.js Serverless Functions).
   - `vercel.json` sets a default daily Cron schedule (`0 2 * * *`) on `/api/push/cron` so Hobby plans deploy cleanly. On **Vercel Pro** (or external schedulers like GitHub Actions / cron-job.org sending `Authorization: Bearer <CRON_SECRET>`), set `"schedule": "*/15 * * * *"` for timely medication dose delivery.
3. **Or Deploy as Persistent Node.js Server:** On Cloud Run / Render / Railway / Fly.io, build with `npm run build` and start with `npm start` (`node server.ts`) on `PORT=3000`.
4. Ensure HTTPS is active and verify `/dashboard/admin` → **Settings & Audit** (**Infrastructure & Integration Readiness**) to confirm all probes pass, then import authorized hospitals, verify doctor credentials, and publish announcements.

---

## 6. Visual Infrastructure & Integration Readiness Dashboard (Implemented)

`/dashboard/admin` → **Settings & Audit** now mounts `AdminIntegrationsPanel` backed by `GET / POST /api/admin/integrations-status`:
- Displays non-secret live status (`Configured`, `Partial`, `Missing`, `Verify in Dashboard`, `Not Implemented`) with semantic icons + text labels for WCAG AA accessibility.
- Probes all SQL migrations, all 5 storage buckets (`avatars` public; 4 private clinical buckets), WebRTC TURN relay mode, Background Web Push VAPID readiness, AI Health Assistant encryption readiness, Leaflet/OpenFreeMap/Overpass map status, Custom SMTP checklist, and SMS status.
- Includes live **Test Connection** buttons (`test_supabase`, `test_turn`, `test_ai`) and **Refresh Status** without exposing any secret values to browser bundles or logs.


# SwasthyaSetu (स्वास्थ्य सेतु) — Implementation Status

**Current Status:** Phase 9 Completed (Production Readiness, Infrastructure, Vercel Serverless & Web Push)
**Last Updated:** 2026-12-22
**Supabase Live Status:** Client connected to a live Supabase project endpoint in this runtime environment. Migrations `0001` through `0007_phase8_ai_admin_cms_audit.sql` must still be verified/applied sequentially on the target database, and `SUPABASE_SERVICE_ROLE_KEY` must be configured by the project owner. When env vars or tables are absent, features degrade gracefully with honest notices and zero fabricated data.
**Interactive Maps Status:** Provisioned and rendering live interactive maps via Leaflet + OpenFreeMap (`@maplibre/maplibre-gl-leaflet` + `leaflet.markercluster`) and OpenStreetMap Overpass live nearby discovery with zero paid API keys. Strictly scoped to non-emergency directory discovery and directions (never emergency dispatch/routing).

---

## Completed Work (Phase 1)

- Public homepage, bilingual English/Nepali dictionaries (`src/i18n/`), light/dark theme tokens (`src/index.css`), 4 locally generated Nepal healthcare images (`src/assets/images/`).
- Dedicated public pages: `/`, `/about`, `/services`, `/how-it-works`, `/faq`, `/help`, `/contact` (browser `localStorage` persistence), `/emergency`, `/app-preview`, `/privacy`, `/terms`, and accessible `404`.
- Honest pre-launch states for statistics, announcements, and Phase 4+ modules (`/doctors`, `/appointments`, `/medicines`, `/maternal-care`, `/ai-assistant`, `/records`).

---

## Completed Work (Phase 2)

- Supabase auth/profile/RBAC schema (`supabase/migrations/0001_phase2_auth_profiles_rbac.sql`), typed client (`src/lib/supabase.ts`), auth service (`src/lib/authService.ts`), and Patient/Doctor/Admin roles (no Admin self-assignment; doctor verification locked to admin).
- Authentication pages (`/signin`, `/register`, `/forgot-password`, `/reset-password`), protected routes (`ProtectedRoute`), profiles with avatar upload validation (`/profile`), account menu (`AccountMenu`), dashboards (`/dashboard`, `/dashboard/doctor`, `/dashboard/admin`), settings (`/settings`), Easy Mode (`/easy-mode` with `speechSynthesis` and optional voice helper), and 11-step onboarding (`/onboarding`).
- Complete EN/NE dictionaries (`src/i18n/phase2.ts`).

---

## Completed Work (Phase 3)

- **Database Schema & RLS (`supabase/migrations/0002_phase3_hospitals_emergency.sql`, `src/types/database.ts`)**
  - Added enum `facility_verification_status` and tables: `facility_data_sources`, `healthcare_facilities`, `facility_services`, `facility_identifiers`, `facility_verifications`, `emergency_contacts`.
  - Added B-tree, geo-coordinate, and GIN full-text search indexes.
  - RLS policies permit public read of active records only; writes are strictly admin-only via `public.has_role(auth.uid(), 'admin')`.
  - Seeds NHFR data-source metadata and 9 verified Nepal emergency hotlines (`2026-12-22`). **Zero fabricated hospitals are seeded.**
- **Nepal National Health Facility Registry (NHFR) Research & Policy**
  - Referenced official NHFR portal: `https://nhfr.mohp.gov.np/home` and `https://nhfr.mohp.gov.np/search`.
  - **API & Licensing Limitation:** NHFR provides a gated portal/API registration flow (`API Sign Up` / `API Login`) with no open anonymous bulk download endpoint. CareConnect **does not scrape** NHFR or fabricate facility records.
  - **Coverage Notice:** CareConnect honestly states that it does not claim complete coverage of all hospitals in Nepal until authorized datasets are imported and verified.
- **Hospital Directory (`/hospitals`, `src/pages/HospitalsPage.tsx`)**
  - Search by name, district, municipality, service, or NHFR code.
  - Filters: country registry (`NP` / `OTHER`), province, district, municipality, facility type, service, specialization, verified emergency services only, independently verified only.
  - Sorting (`name_asc`, `name_desc`, `distance`, `recently_verified`), pagination (12 per page), client-side query throttle (`200ms` in `src/lib/hospitalService.ts`).
  - Privacy-first ephemeral geolocation: explanation modal before requesting browser location, safe cancel/deny handling, manual search fallback, coordinates never saved to database or `localStorage`.
  - Friendly `schema_pending` notice when the connected Supabase database has not yet applied `0002_phase3_hospitals_emergency.sql`.
  - List view and interactive Leaflet + OpenFreeMap map view (`src/components/hospitals/HospitalMap.tsx`) with MarkerCluster clustering, distinct directory & live OpenStreetMap markers, accessible pin navigation strip, graceful tile warning & retry without hiding facility listings, and non-emergency usage disclaimer.
- **Hospital Detail Page (`/hospitals/:slug`, `src/pages/HospitalDetailPage.tsx`)**
  - Displays verified `tel:` links, sanitized `http://`/`https://` website links, services, departments, specializations, external identifiers, data source, verification status/dates, single-pin Leaflet map, OpenStreetMap directions URL, and honest unavailable states for missing fields.
- **Admin Hospital Management & RFC-4180 CSV Import (`src/components/admin/AdminHospitalsPanel.tsx`, `src/utils/csvImport.ts`)**
  - Integrated into the `hospitals` tab of `/dashboard/admin` (protected by admin RBAC).
  - Add/edit facilities, verify/unverify status updates with audit log entries (`facility_verifications`), safe deactivate/reactivate (no destructive bulk deletes).
  - Blank CSV template download (`buildBlankCsvTemplate`), RFC-4180 parsing (quoted commas, escaped quotes, CRLF/LF), dry-run validation (required columns, coordinate range & pairing, `http(s)` URL checks, non-negative integer `bed_capacity`), and duplicate detection (both in-file and against existing records by external ID or normalized `name|district|municipality`).
- **Enhanced Emergency Services (`/emergency`, `src/pages/EmergencyPage.tsx`, `src/utils/facilityUtils.ts`)**
  - Country selector (`NP` vs `OTHER`) — **strictly never reuses Nepal emergency numbers for other countries**. Country-neutral heading/copy displays when non-Nepal regions are selected.
  - Primary Ambulance Dispatch (`102`) hero card with `tel:102`, `2026-12-22` verification date, and authoritative source link (`https://www.nepalambulanceservice.org/content/index/call`).
  - Full 3×3 grid of 9 verified Nepal hotlines (`102`, `100`, `101`, `103`, `1234`, `1098`, `1145`, `1155`, `1166`) sourced from Nepal Ambulance Service and Ncell official emergency services info (`https://www.ncell.com.np/en/individual/emergency-services-information`).
  - Optional explicit-consent browser coordinates viewer/copy tool (never stored on servers), personal emergency contact card (linked from user profile), Nearby Hospitals CTA, and explicit dialer-only non-dispatch disclaimer.
- **Dashboard & i18n Updates**
  - Added Nearby Hospitals card to `PatientDashboardPage` (`src/pages/DashboardsPage.tsx`).
  - Complete bilingual copy in `src/i18n/phase3.ts` (`PHASE3_EN`, `PHASE3_NE`).
  - Updated footer phase note to `Phase 3 of 8 · Hospital Directory & Emergency` / `चरण ३ / ८ · अस्पताल निर्देशिका र आकस्मिक सेवा`.

---

## Completed Work (Phase 4)

- **Database Schema, Constraints, Triggers, RPCs & Private Storage (`supabase/migrations/0003_phase4_doctors_appointments.sql`, `src/types/database.ts`)**
  - Extended `doctor_verification_status` enum with `'suspended'` and extended the existing `public.doctor_profiles` table (no duplicate table) with `slug`, `bio`, `province`, `district`, `municipality`, `hospital_facility_id`, `consultation_methods`, `consultation_fee_npr`, `languages_spoken`, `slot_duration_minutes`, `booking_instructions`, and `verification_note` (protected by `protect_doctor_verification()`).
  - Created tables: `doctor_credentials`, `doctor_verifications`, `doctor_availability`, `appointments`, `appointment_participants`, `appointment_status_history`, `appointment_documents`, and `user_notifications`.
  - **Double-Booking Prevention:** Enabled `btree_gist` and enforced `EXCLUDE USING gist (doctor_id WITH =, tstzrange(scheduled_start, scheduled_end, '[)') WITH &&) WHERE (status IN ('pending', 'confirmed', 'rescheduled'))` on `public.appointments`, paired with transaction-safe `SECURITY DEFINER` RPCs (`book_appointment`, `transition_appointment_status`, `review_doctor_verification`, and non-PII `get_doctor_booked_slots`).
  - **Tamper Guard:** `protect_appointment_fields()` `BEFORE UPDATE` trigger checks transaction-local `app.via_appt_rpc = '1'` so direct `.update()` calls cannot alter `status`, `scheduled_start/end`, `doctor_id`, `patient_id`, `follow_up_*`, or counterparty notes.
  - **Least-Privilege Access & Private Storage:** Added explicit SQL `GRANT`s (`anon` gets `SELECT` on RLS-filtered verified `doctor_profiles` and `doctor_availability` only; `authenticated` gets RLS-gated access on Phase 4 tables). Configured strictly private storage buckets `doctor-credentials` (`public = false`, 5 MB) and `appointment-documents` (`public = false`, 10 MB) accessed via short-lived (`120s`) signed URLs.
- **Timezone & Scheduling Engine (`src/utils/kathmanduTime.ts`, `src/utils/appointmentUtils.ts`)**
  - Deterministic `Asia/Kathmandu` (UTC+05:45, no DST) helpers storing UTC `timestamptz` and displaying explicit NPT timestamps.
  - Slot generation merges recurring weekly schedules, one-time windows, full-day and partial unavailable exceptions, recurring/date breaks, non-PII occupied intervals, past-slot flags, and consultation method filters.
  - Role-strict transition rules (`canTransitionAppointmentStatus`), verified-only directory gating (`isVerifiedBookableDoctor`, `filterDoctors`), availability input validation, and supporting file MIME/size validation (`PDF`, `JPEG`, `PNG`, `WebP` only — SVG/EXE/oversized rejected).
- **Doctor Directory & Profile (`src/pages/DoctorsPage.tsx`, `src/pages/DoctorDetailPage.tsx`)**
  - `/doctors`: Search by name/specialization/qualification/hospital; filter by specialization, hospital, location (province/district), consultation type (`in_person` / `remote`), and available status; verified-doctor badge; friendly `schema_pending` banner (handles missing table/column and `42501` missing grant on public reads); honest empty state (**zero fabricated doctors or licenses**).
  - `/doctors/:slug`: Verified profile, qualifications, registration details, hospital affiliation, fee, languages, bio, instructions, 14-day `Asia/Kathmandu` slot picker, consultation method selector, sign-in gate, and confirmation modal. Remote consultations clearly display a Phase 7 notice (**no working video-call button**).
- **Doctor Verification & Workspace (`src/components/doctor/DoctorWorkspacePanels.tsx`, `src/components/admin/AdminDoctorsPanel.tsx`, `src/pages/DashboardsPage.tsx`, `src/pages/ProfilePage.tsx`)**
  - Added tabbed workspace inside `/dashboard/doctor`: **Overview**, **Appointments & Requests**, **Availability Schedule**, and **Credentials & Verification** (with unverified warning banner and shortcut link from `/profile`).
  - Added **Admin Verification Queue** inside `/dashboard/admin` → **Doctors** tab: status filter, private signed-URL credential inspection, review note, Mark Under Review / Verify / Request Info / Reject / Suspend actions. Unverified/suspended/rejected doctors cannot appear publicly or accept bookings.
- **Appointment Management, Preparation, Follow-Up & Notifications (`src/pages/AppointmentsPage.tsx`, `src/pages/AppointmentDetailPage.tsx`, `src/lib/doctorAppointmentService.ts`)**
  - `/appointments` (protected): Upcoming/History tabs, status filter, quick Accept/Reject/Cancel actions, cancel modal, and notification inbox (`user_notifications` with `Mark read`, respecting `user_notification_preferences.appointment_reminders`).
  - `/appointments/:id` (protected): Patient questions editor, private document upload & signed-URL viewing, Phase 5 medical records note, status history timeline, reschedule modal, doctor follow-up form (requirement, date, instructions), and Phase 7 remote notice.
- **i18n & Footer Updates (`src/i18n/phase4.ts`, `src/i18n/en.ts`, `src/i18n/ne.ts`, `src/context/AppContext.tsx`)**
  - Complete bilingual English/Nepali dictionaries (`PHASE4_EN`, `PHASE4_NE`) exposed via `useApp().p4`.
  - Updated footer phase note to `Phase 4 of 8 · Doctors & Appointments` / `चरण ४ / ८ · डाक्टर र अपोइन्टमेन्ट`.

---

## Completed Work (Phase 5)

- **Database Schema, Immutability Triggers, RPCs & Private Storage (`supabase/migrations/0004_phase5_records_prescriptions_medications.sql`, `src/types/database.ts`)**
  - Reused and extended existing `public.user_notifications` (no duplicate notifications table) with `'medication' | 'prescription' | 'follow_up' | 'record'` categories plus `channel`, `delivery_status`, unique `dedupe_key`, `scheduled_for`, `delivered_at`, `retry_count`, `last_error`, and `privacy_preview_redacted` (default `true`).
  - Added tables: `web_push_subscriptions`, `patient_records`, `record_files`, `record_audit_logs`, `prescriptions`, `prescription_items`, `medication_reminder_preferences`, `medication_schedules`, `medication_events`, `consultation_summaries`, `consultation_notes`, and `follow_up_tasks`.
  - **Doctor Prescription Immutability:** `protect_prescription_fields()` `BEFORE UPDATE` trigger prevents direct edits to clinical prescription fields outside the authorized `issue_prescription(...)` `SECURITY DEFINER` RPC. Amendments/replacements mark the old row `'amended'`/`'replaced'`, deactivate old schedules, and create a new linked row (`replaces_prescription_id`) preserving full history.
  - **Private Medical Storage:** Bucket `medical-records` (`public = false`, 15 MB, strictly `application/pdf`, `image/jpeg`, `image/png`, `image/webp`). Public URLs are never created; access uses short-lived (`120s`) signed URLs logged via `log_record_access(...)` into `record_audit_logs`. Zero `anon` grants on any Phase 5 medical table.
- **Medication Scheduling, Reminder Engine & Privacy-First Notifications (`src/utils/medicationUtils.ts`, `src/lib/notificationDelivery.ts`, `public/sw.js`)**
  - Generates daily occurrences in `Asia/Kathmandu` (UTC+05:45) strictly from doctor-entered periods/times (`morning`, `afternoon`, `evening`, `custom`) with deterministic `dedupe_key` (`med:{scheduleId}:{dateKey}:{time}`) preventing duplicate reminders. **Never infers dosage or frequency.**
  - Full status lifecycle (`upcoming`, `due`, `taken`, `skipped`, `snoozed`, `expired`), quiet-hours suppression (including overnight windows), and refill status tracking (`not_due`, `due_soon`, `requested`, `completed`) driven solely by doctor-entered `end_date` and `refill_lead_days`.
  - Added minimal privacy-first Service Worker (`/public/sw.js`, served at `200 text/javascript`) that never caches private medical records or signed URLs, handles `push`/`SHOW_REMINDER`/`notificationclick`, and redacts medicine names/instructions on locked-screen push previews by default.
  - **Honest Delivery Disclosure & Background Scheduling Note:** Browser permission manager tracks `default | granted | denied | unsupported` and reports `'sent'` / `'suppressed'` / `'failed'` honestly (never claiming `'delivered'` without confirmation). True background push when tabs are closed requires deploying a server-side cron/Edge Function worker with VAPID secrets polling `public.user_notifications` + `public.web_push_subscriptions` (documented inside `0004_phase5_records_prescriptions_medications.sql`).
- **Medical Records Vault (`/records`, `src/pages/RecordsPage.tsx`)**
  - Protected workspace organized by category tabs (`history`, `allergy`, `prescription`, `lab_report`, `test_result`, `document`, `consultation_summary`, `previous_visit`, `follow_up`), keyword search, date-range filter, private file upload with progress bar, signed-URL preview & download modal, doctor-vs-patient authorship badges, downloadable plain-text prescription/summary copies, and follow-up appointment booking shortcuts (`/doctors/:slug`).
- **Medicines & Daily Reminder Interface (`/medicines`, `src/pages/MedicinesPage.tsx`)**
  - Protected workspace with **Today's Schedule** (grouped by Morning / Afternoon / Evening / Custom with large, accessible **Taken / Skipped / Snooze / View Instructions** buttons), **Current Prescriptions** (read-only + download copy), **Reminder History**, **Refill Tracking** (with pharmacy contact field), and **Reminder Settings** (channel toggles, privacy preview toggle, Service Worker push permission manager, NPT period times, quiet hours, snooze minutes, refill lead days).
  - Prominent AI/patient immutability notice confirming prescriptions and dosages can only be issued or amended by authorized verified doctors.
- **Clinical Authoring Panels (`src/components/doctor/DoctorClinicalPanels.tsx`, `src/pages/AppointmentDetailPage.tsx`, `src/pages/DashboardsPage.tsx`)**
  - Mounted `AppointmentClinicalPanel` inside `/appointments/:id`: authorized doctors issue/amend prescriptions (with history preserved), author after-visit summaries with recommendations and follow-up task creation, and write clinical notes strictly separated from patient personal notes.
  - Added **Prescriptions & Summaries** tab (`DoctorPrescriptionsPanel`) to `/dashboard/doctor` and **My Medicines / Open Vault** shortcuts on `/dashboard`.
- **i18n & Footer Updates (`src/i18n/phase5.ts`, `src/i18n/en.ts`, `src/i18n/ne.ts`, `src/context/AppContext.tsx`)**
  - Complete bilingual EN/NE dictionaries (`PHASE5_EN`, `PHASE5_NE`) exposed via `useApp().p5`.
  - Updated footer phase note to `Phase 5 of 8 · Records, Prescriptions & Medicines` / `चरण ५ / ८ · मेडिकल रेकर्ड र औषधि`.

---

## Completed Work (Phase 6)

- **Database Schema, Strict RLS & Scoped Caregiver Access (`supabase/migrations/0005_phase6_maternal_newborn_care.sql`, `src/types/database.ts`)**
  - Extended `record_audit_logs_entity_type_check` with `'pregnancy_record'`, `'newborn_record'`, and `'caregiver_permission'`.
  - Created tables: `caregiver_invitations` (stores SHA-256 `token_hash` only — never plaintext tokens), `caregiver_permissions`, `pregnancy_records` (soft deactivation preserving clinical history via `deactivated_at`, `deactivation_reason`, and `retention_note`), `maternal_visits` (`antenatal` | `postnatal`, distinct `author_role`), `maternal_measurements` (factual values only, zero automatic risk scoring), `newborn_records` (`guardian_consent_confirmed`), `newborn_visits` (`checkup`, `vaccination_log`, `growth_note`, `follow_up`), and `maternal_documents` (reuses private `medical-records` bucket, `public = false`, 15 MB PDF/JPEG/PNG/WebP).
  - Implemented `SECURITY DEFINER` helper `has_caregiver_scope(p_patient_id, p_actor_id, p_scope)` enforcing active, unrevoked, consent-confirmed permissions. `maternal_documents` strictly checks `id = any(selected_document_ids)` for caregivers so documents are never shared automatically.
  - Explicit least-privilege `GRANT`s to `authenticated` only (**zero `anon` grants**). Zero fabricated pregnancy, maternal, newborn, or caregiver rows are seeded.
- **Pure Maternal Utilities & Service Layer (`src/utils/maternalUtils.ts`, `src/lib/maternalService.ts`)**
  - `calculateEstimatedPregnancyWeek`: UTC-safe gestational week estimate from clinician due date, user start date, or user due date (always marked `isEstimate: true` and never presented as a clinical assessment).
  - `buildMaternalTimeline`: merges profile milestones, antenatal/postnatal visits, follow-ups, appointments, and private documents sorted descending.
  - `hasCaregiverPermissionScope` & `canCaregiverAccessDocument`: strictly enforce active, unrevoked, consented scopes and selected document IDs.
  - `validatePregnancyForm`, `validateNewbornForm` (mandatory guardian consent), `validateCaregiverInvite` (valid email, >=1 scope, mandatory consent), and `filterMaternalEducation`.
  - `maternalService.ts`: parallel workspace loading with `schema_pending` fallback, soft profile deactivation, private signed-URL access (`120s`) logged via `logMedicalRecordAccess`, SHA-256 token hashing for caregiver invitations, and one-click permission/invitation revocation.
- **Reviewed Maternal Health Education (`src/data/maternalEducation.ts`)**
  - 6 bilingual (`EN`/`NE`) general maternal & newborn care topics sourced strictly from reputable public health organizations (WHO Antenatal/Postnatal/Newborn/Maternal Health recommendations, Nepal MoHP / Family Welfare Division, and Nepal Ambulance Service `102`), each displaying its official `https://` source URL and review date (`2026-12-22`). Readable without login. Zero diagnoses, prescriptions, or risk scoring.
- **Pregnancy, Maternal & Newborn Care Page (`/maternal-care`, `src/pages/MaternalCarePage.tsx`)**
  - Calm, welcoming, mobile-friendly tabbed workspace (`Overview & Timeline`, `Antenatal Care`, `Postnatal Care`, `Newborn Care`, `Caregiver Access`, `Health Education`) linked from Homepage, Footer, Patient Dashboard, Services page, and `Header.tsx` Services dropdown + mobile drawer.
  - Prominent non-diagnostic & non-emergency safety banner linking directly to `/emergency` (`102`) plus private-storage / zero-ads indicator.
  - Signed-out visitors immediately see reviewed **Health Education** without login; clicking any private tab shows a friendly Sign In / Create Account card with zero data exposed.
  - Distinguishes `Patient-entered` vs `Doctor-entered` records clearly. Virtual consultation notice links to `/doctors` and `/appointments` (**zero simulated video-call buttons** before Phase 7).
- **i18n & Footer Updates (`src/i18n/phase6.ts`, `src/i18n/en.ts`, `src/i18n/ne.ts`, `src/context/AppContext.tsx`)**
  - Complete bilingual EN/NE dictionaries (`PHASE6_EN`, `PHASE6_NE`) exposed via `useApp().p6`.
  - Updated footer phase note to `Phase 6 of 8 · Pregnancy & Maternal Care` / `चरण ६ / ८ · गर्भावस्था र मातृ सेवा`.

---

## Completed Work (Phase 7)

- **Database Schema, RLS, Rate Limits & Private Media Storage (`supabase/migrations/0006_phase7_realtime_chat_webrtc.sql`, `src/types/database.ts`)**
  - Extended existing `public.user_notifications` categories with `'message'` and `'call'` (no duplicate notification table).
  - Extended existing `public.appointments` with communication metadata (`call_enabled`, `last_call_session_id`, `consultation_started_at`, `consultation_ended_at`).
  - Added tables (all RLS-enabled, **zero `anon` grants**): `conversations`, `conversation_members`, `messages` (text, voice, document, call_event; `client_temp_id` idempotency), `call_sessions` (enforces `recording_enabled = false` by default), `call_participants`, and `call_signals` (strictly limited to verified call participants).
  - Added `SECURITY DEFINER` helpers (`is_conversation_member`, `is_call_participant`) and RPCs: `ensure_patient_doctor_conversation`, rate-limited `send_chat_message` (30/min per user per conversation), `start_call_session` (10/min), and `update_call_session_status` (logs call event messages, privacy-redacted notifications, and appointment start/end metadata).
  - Created private storage bucket `chat-media` (`public = false`, 15 MB, strictly PDF/JPEG/PNG/WebP & WebM/OGG/MP4/MPEG/WAV) restricted to conversation members by `<conversation_id>/...` path prefix.
  - Added `messages`, `call_sessions`, `call_signals`, and `conversation_members` to `supabase_realtime`. Zero fabricated conversations or messages seeded.
- **Express Backend & Server-Only TURN Configuration (`server.ts`, `.env.example`, `package.json`)**
  - Added `server.ts` serving Vite middleware in dev (`"dev": "tsx server.ts"`) and `dist/` in production (`"start": "node server.ts"`).
  - Exposed authenticated, rate-limited `GET /api/turn-credentials` (20 req/min per user): verifies Supabase Bearer token (`401` if missing/invalid), issues ephemeral HMAC-SHA1 TURN credentials (`TURN_URLS` + `TURN_SHARED_SECRET`) or static server-held credentials (`TURN_USERNAME`/`TURN_PASSWORD`), sets `Cache-Control: no-store`, and honestly reports `mode: "stun_only"` (`configured: false`) when TURN secrets are not set. Zero secrets in client bundle; zero wildcard CORS.
- **Realtime Chat & WebRTC Infrastructure (`src/utils/chatUtils.ts`, `src/lib/chatService.ts`, `src/lib/webrtcManager.ts`, `src/context/CallContext.tsx`)**
  - `CareConnectWebRtcManager`: real `RTCPeerConnection` with ICE candidate buffering until `remoteDescription` is set, automatic ICE restart on `'disconnected'`, `getStats()` RTT quality sampling, mute/unmute, camera enable/disable, camera facing-mode switching, speaker control where supported, and full track/peer cleanup on hangup/unmount.
  - `CallContext`: global authenticated incoming call listener mounted across the app, privacy-redacted browser/service-worker call notifications (`/public/sw.js` `SHOW_CALL` handler), and graceful permission/browser error mapping.
- **Messaging & Calling UI (`src/pages/MessagesPage.tsx`, `src/components/chat/CallOverlay.tsx`, `src/components/chat/VoiceRecorder.tsx`)**
  - `/messages`: responsive split-pane desktop & full-screen mobile conversation view with Back navigation, conversation search, unread badges, online/offline presence, typing indicators, delivery/read ticks, voice recorder (record, pause/resume, preview playback, send, 5-min limit), private document sharing (`120s` signed URLs), Conversation Info drawer, Call History tab, honest `schema_pending` notice, and prominent non-emergency `102` link.
  - `CallOverlay`: simple, accessible incoming call screen (large Accept/Decline buttons), active audio call UI, responsive video call UI (remote video, corner local preview, mute, camera toggle, switch camera, connection quality, duration, TURN-unconfigured warning if STUN-only, red End Call button, zero recording notice).
  - Connected `AppointmentDetailPage.tsx` directly to `ensureConversation` + `startCall` (**Open Chat**, **Audio Call**, **Video Call**) and added **Messages & Calls** shortcut to `Header.tsx` and `PatientDashboardPage`.
- **i18n & Footer Updates (`src/i18n/phase7.ts`, `src/i18n/en.ts`, `src/i18n/ne.ts`, `src/context/AppContext.tsx`)**
  - Complete bilingual EN/NE dictionaries (`PHASE7_EN`, `PHASE7_NE`) exposed via `useApp().p7`.
  - Updated footer phase note to `Phase 7 of 8 · Realtime Chat, Audio & Video Calls` / `चरण ७ / ८ · सन्देश, अडियो र भिडियो कल`.

---

## Dependencies & Environment Variables (Phase 3)

- **Added packages:** `leaflet`, `@types/leaflet`, `maplibre-gl`, `@maplibre/maplibre-gl-leaflet`, `leaflet.markercluster`, `@types/leaflet.markercluster` (removed `@vis.gl/react-google-maps`)
- **Optional map/Overpass env vars (documented in `.env.example`, zero API keys required):** `VITE_MAP_TILE_PROVIDER`, `VITE_MAP_STYLE_URL`, `VITE_MAP_STYLE_DARK_URL`, `VITE_MAP_RASTER_TILE_URL`, `VITE_OVERPASS_API_URL`.
- **Phase 7 server-only WebRTC env vars (`.env.example`, never prefixed with `VITE_`):** `STUN_URLS`, `TURN_URLS`, `TURN_SHARED_SECRET`, `TURN_USERNAME`, `TURN_PASSWORD`, `TURN_TTL_SECONDS`.
- **Existing env vars:** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, server-only `SUPABASE_SERVICE_ROLE_KEY`.

---

## Routes

| Route | Status | Description |
| --- | --- | --- |
| `/hospitals` | Live (Phase 3) | Nepal Hospital Directory with NHFR reference, filters, geolocation modal, live Overpass OSM discovery, list & Leaflet OpenFreeMap view |
| `/hospitals/:slug` | Live (Phase 3) | Individual facility detail view with sanitized links, identifiers, single-pin map, and directions URL |
| `/emergency` | Enhanced (Phase 3) | Country-scoped verified emergency hotlines (`NP` 9 hotlines verified `2026-12-22`; zero leakage to other countries), optional coordinates copy, personal contact |
| `/dashboard` | Live / Protected | Patient dashboard now includes prominent Nearby Hospitals link |
| `/dashboard/admin` | Live / Protected | Admin Console `hospitals` tab wired to `AdminHospitalsPanel` (CRUD, audit verification, safe deactivate/reactivate, CSV import) |
| `/doctors` | Live (Phase 4) | Verified doctor directory with filters, verified badges, and honest empty / `schema_pending` states |
| `/doctors/:slug` | Live (Phase 4) | Doctor profile with 14-day `Asia/Kathmandu` slot picker, method selector, and booking confirmation modal |
| `/appointments` | Live / Protected (Phase 4) | Upcoming/history appointments, status filter, cancel/accept/reject actions, and notification inbox |
| `/appointments/:id` | Live / Protected (Phase 4) | Appointment preparation questions, private supporting docs, status timeline, reschedule modal, and follow-up form |
| `/records` | Live / Protected (Phase 5) | Private Medical Records vault with categories, filters, upload progress, signed-URL preview/download, summaries, and follow-up booking |
| `/medicines` | Live / Protected (Phase 5) | Daily medication schedule (Morning/Afternoon/Evening/Custom), large reminder actions, prescriptions, history, refills, and push settings |
| `/dashboard` | Live / Protected | Patient dashboard with Nearby Hospitals, Find Doctors, My Appointments, My Medicines, and Medical Records shortcuts |
| `/dashboard/doctor` | Live / Protected | Tabbed Doctor workspace (Overview, Requests, Prescriptions & Summaries, Availability Schedule, Credentials & Verification) |
| `/dashboard/admin` | Live / Protected | Admin Console with `hospitals` manager and `doctors` credential verification queue |
| `/maternal-care` | Live (Phase 6) | Public WHO/MoHP Health Education + protected Pregnancy Profile, Timeline, Antenatal/Postnatal, Private Docs, Newborn Care & Scoped Caregiver Access |
| `/messages` | Live / Protected (Phase 7) | Realtime patient-doctor messaging, presence, typing, voice notes, private documents, call history, and WebRTC audio/video calling |
| `/ai-assistant` | Live (Phase 8) | Safety-gated bilingual AI Health Assistant with pre-use disclaimer, emergency 102 short-circuit, opt-in context consent, history, and honest unconfigured/disabled states |

---

## Completed in Phase 8 (AI Assistants, Administration, Security & Deployment)

- **Deterministic Portal Guide Chatbot (`src/utils/portalGuide.ts`, `src/components/shared/PortalGuideWidget.tsx`, mounted in `Layout.tsx`)**
  - Floating accessible launcher & expandable compact/full-screen help sheet across public pages and dashboards.
  - Operates 100% deterministically without any AI API key, resolving CareConnect workflows and bilingual EN/NE FAQ topics to clickable platform links, redirecting clinical symptom/dosage queries cleanly to `/ai-assistant`, `/doctors`, or `/emergency` (`102`), and giving honest fallbacks when unmatched.
- **Dedicated AI Health Assistant (`src/pages/AiAssistantPage.tsx`, `src/lib/aiAssistantService.ts`)**
  - Completely separate educational AI workspace (`/ai-assistant`) with mandatory pre-use Safety Disclaimer gate, persistent Nepal `102` emergency referral bar, human doctor (`/doctors`) & Portal Guide escalation buttons, conversation history (`ai_conversations` / `ai_messages`), suggested educational topics, explicit opt-in minimal context consent controls (cancelable, zero silent vault transmission), clear classification labels, and reliable reference links.
  - Displays honest unconfigured/disabled server notices whenever an admin has not enabled an AI API key—never fabricating AI replies.
- **Server-Side Multi-Provider AI Engine & Guardrails (`src/utils/aiSafety.ts`, `server/aiProviders.ts`, `server.ts`)**
  - Supports **Gemini** (`@google/genai` `ai.interactions.create`), **OpenAI**, **Anthropic**, and SSRF-protected allowlisted HTTPS **OpenAI-compatible** providers.
  - Enforces Bearer session auth, suspended-account blocking (`403`), per-user AI rate limiting (15 req/min), AES-256-GCM server-side key encryption (`AI_CONFIG_ENCRYPTION_KEY` + `SUPABASE_SERVICE_ROLE_KEY`) or server env fallback, public DNS IP resolution check + private IP/localhost/HTTP blocking, emergency 102 short-circuiting, output clinical boundary validation, and zero plaintext secret exposure.
- **Complete Unified Admin Console (`src/pages/DashboardsPage.tsx`, `src/components/admin/*`, `src/lib/adminService.ts`, `src/utils/adminUtils.ts`)**
  - Wired all 10 Admin sections cleanly: **Overview**, **Users** (search, role assignment, active/suspended toggle), **Doctors**, **Hospitals**, **Appointments** (conflict detection & resolution), **Content CMS** (bilingual Announcements linked to Homepage, CMS FAQs linked to `/faq`, Help Articles), **Support** (`contact_inquiries` management with strict zero-medical-record boundary), **Platform Analytics** (aggregate-only RPC), **AI Configuration** (write-only encrypted key entry, model/provider choice, live connection test, enable/disable toggle, key deletion), and **Audit Logs & Security Checklist**.
- **Public Live Connections, Performance & Deployment (`HomePage.tsx`, `FaqPage.tsx`, `ContactPage.tsx`, `App.tsx`, `vercel.json`, `.env.example`)**
  - Connected Homepage Platform Statistics (`get_public_platform_stats()`) & Announcements (`platform_announcements`), `/faq` CMS FAQs (`cms_faqs`), and `/contact` DB submission (`contact_inquiries`) with graceful fallbacks.
  - Added route-level `React.lazy` + `Suspense` code splitting across heavy feature routes in `src/App.tsx`, security response headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), and Vercel deployment config (`/vercel.json`).
  - Updated `src/i18n/phase8.ts`, `src/i18n/en.ts`, and `src/i18n/ne.ts` (footer: `Phase 8 of 8 · AI, Administration & Security`).

---

## Remaining External Setup Prerequisites (Required by Platform Owner Before Live Launch)

1. Apply database migrations `0001_phase2_auth_profiles_rbac.sql` through `0007_phase8_ai_admin_cms_audit.sql` in order against the target Supabase project (`mvrbmfjhocioywkqmomk.supabase.co`).
2. Seed initial `admin` user role securely in `public.user_roles` via SQL / service role, then sign into `/dashboard/admin` to import authorized hospital data, verify doctor credentials, and publish announcements.
3. Configure server-only secrets (never exposed with `VITE_`):
   - `SUPABASE_SERVICE_ROLE_KEY` & `AI_CONFIG_ENCRYPTION_KEY` (32+ chars) for encrypted admin AI key storage, OR direct provider env vars (`AI_PROVIDER_DEFAULT`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`).
   - `TURN_URLS` + `TURN_SHARED_SECRET` (or `TURN_USERNAME`/`TURN_PASSWORD`) for WebRTC NAT traversal across strict mobile/hospital networks, followed by two-device call acceptance tests.
4. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and server secrets in Vercel/Node hosting before running `npm run build` (`dist/`) and `npm start` (`node server.ts`).

---

## Verification Results (Phase 8 Final Check)

- **Unit Tests (`npx --yes tsx --test src/**/*.test.ts`):** Pure domain logic test suites (`aiSafety`, `portalGuide`, `adminUtils`, `i18n`, `appointmentUtils`, `kathmanduTime`, `medicationUtils`, `maternalUtils`, `chatUtils`, `facilityUtils`, `csvImport`) verified after final edits.
- **Production Build & Type Check (`compile_applet` & `lint_applet`):** Clean Vite production bundle and strict `tsc --noEmit` verification with zero errors.
- **Server Endpoints & Headers (`curl`):** Verified security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), unauthenticated protection on `POST /api/ai/health-assistant` (`401`), `GET /api/admin/ai-config` (`403`), and `GET /api/turn-credentials` (`401`), plus graceful `200` responses on `GET /api/ai/status` and `GET /api/public-home`.
- **Browser Visual & Console Check (Playwright Chromium):** Verified desktop (`1440x900`) and mobile (`390x844`) layouts across `/`, `/ai-assistant`, `/dashboard/admin`, and the Portal Guide widget with zero console errors, zero warnings, and zero horizontal overflow.

---

## Completed in Phase 9 (Production Readiness, Serverless Infrastructure & Background Web Push)

- **Shared Server Modules & Dual Vercel/Express Compatibility (`server/*.ts`, `server.ts`, `api/**/*.ts`, `vercel.json`)**
  - Extracted shared HTTP (`server/httpUtils.ts`), environment inspection (`server/env.ts`), auth & timing-safe cron verification (`server/auth.ts`), TURN credential generation (`server/turnService.ts`), public home aggregation (`server/publicHomeService.ts`), AI handlers (`server/aiHandlers.ts`), Web Push dispatch (`server/pushService.ts`), and integration probes (`server/integrationsService.ts`) so local Node (`tsx server.ts` / `node server.ts`) and Vercel Node.js Serverless Functions (`/api/**`) share identical backend logic with zero divergence.
  - Added full `/api/` Vercel serverless endpoints (`/api/public-home`, `/api/turn-credentials`, `/api/ai/status`, `/api/ai/health-assistant`, `/api/admin/ai-config`, `/api/admin/ai-config/test`, `/api/admin/integrations-status`, `/api/push/status`, `/api/push/subscribe`, `/api/push/test`, `/api/push/cron`) and updated `vercel.json` with function timeout configuration and scheduled cron entrypoint.
- **Closed-Tab Background Web Push (`web-push`, `server/pushService.ts`, `src/lib/notificationDelivery.ts`, `src/pages/MedicinesPage.tsx`)**
  - Implemented VAPID-authenticated Web Push subscription persistence (`POST/GET/DELETE /api/push/subscribe` backed by `public.web_push_subscriptions`), browser `pushManager.subscribe` wiring with base64 VAPID conversion, user-triggered **Send Test Push** (`POST /api/push/test`), and scheduled **Cron Worker** (`GET/POST /api/push/cron` protected by timing-safe `CRON_SECRET` comparison).
  - Enforces quiet hours (`Asia/Kathmandu`), `dedupe_key` idempotency, privacy-redacted payloads (`hide_medicine_in_preview`), automatic `404`/`410` endpoint deactivation, retry counters, and honest `delivery_status` updates (`'sent'` only upon confirmed transport response).
- **Admin Integration & Production Readiness Panel (`src/components/admin/AdminIntegrationsPanel.tsx`, `src/components/admin/AdminAuditSettingsPanel.tsx`)**
  - Added live non-secret diagnostics UI inside `/dashboard/admin` → **Settings & Audit** showing real-time probe status for Supabase migrations, 5 Storage Buckets, Custom SMTP & Auth Redirect checklist, AI Provider + 32-char encryption readiness, Portal Guide, WebRTC TURN relay, Background Web Push, Leaflet/OpenFreeMap/Overpass map status, SMS boundary (`not_implemented`), plus live **Test Connection** and **Refresh Status** actions.
- **Owner Environment & Documentation (`.env.example`, `CONFIGURATION_GUIDE.md`)**
  - Added `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, and `CRON_SECRET` to `.env.example` and updated setup & Vercel deployment documentation.



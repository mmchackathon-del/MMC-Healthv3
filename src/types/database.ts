export type AppRole = 'patient' | 'doctor' | 'admin';
export type DoctorVerificationStatus =
  | 'pending'
  | 'under_review'
  | 'verified'
  | 'rejected'
  | 'suspended';
export type DoctorAvailabilityStatus = 'available' | 'busy' | 'unavailable';
export type ThemePreference = 'light' | 'dark' | 'system';
export type AccentColor = 'blue' | 'teal' | 'slate';
export type LanguageCode = 'en' | 'ne';

export interface ProfileRecord {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  phone: string | null;
  address: string | null;
  province: string | null;
  district: string | null;
  municipality: string | null;
  date_of_birth: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  preferred_language: LanguageCode;
  created_at: string;
  updated_at: string;
}

export interface UserRoleRecord {
  id: string;
  user_id: string;
  role: AppRole;
  assigned_by: string | null;
  created_at: string;
}

export interface DoctorProfileRecord {
  user_id: string;
  full_name: string;
  photo_url: string | null;
  specialization: string | null;
  qualifications: string | null;
  registration_number: string | null;
  hospital_affiliation: string | null;
  consultation_info: string | null;
  availability_status: DoctorAvailabilityStatus;
  verification_status: DoctorVerificationStatus;
  verified_by: string | null;
  verified_at: string | null;
  slug?: string | null;
  bio?: string | null;
  province?: string | null;
  district?: string | null;
  municipality?: string | null;
  hospital_facility_id?: string | null;
  consultation_methods?: ConsultationMethod[];
  consultation_fee_npr?: number | null;
  languages_spoken?: string[];
  slot_duration_minutes?: number;
  booking_instructions?: string | null;
  verification_note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreferencesRecord {
  user_id: string;
  theme: ThemePreference;
  accent_color: AccentColor;
  easy_mode: boolean;
  preferred_language: LanguageCode;
  read_aloud_enabled: boolean;
  updated_at: string;
}

export interface UserNotificationPreferencesRecord {
  user_id: string;
  email_updates: boolean;
  appointment_reminders: boolean;
  medication_reminders: boolean;
  maternal_updates: boolean;
  platform_announcements: boolean;
  updated_at: string;
}

export interface OnboardingStatusRecord {
  user_id: string;
  completed: boolean;
  skipped: boolean;
  current_step: number;
  completed_at: string | null;
  updated_at: string;
}

export interface AccountBundle {
  profile: ProfileRecord;
  roles: AppRole[];
  doctorProfile: DoctorProfileRecord | null;
  preferences: UserPreferencesRecord;
  notifications: UserNotificationPreferencesRecord;
  onboarding: OnboardingStatusRecord;
}

export const NEPAL_PROVINCES = [
  'Koshi Province',
  'Madhesh Province',
  'Bagmati Province',
  'Gandaki Province',
  'Lumbini Province',
  'Karnali Province',
  'Sudurpashchim Province',
] as const;

export type FacilityVerificationStatus = 'unverified' | 'registered' | 'verified' | 'disputed';

export interface FacilityDataSourceRecord {
  id: string;
  country_code: string;
  source_key: string;
  name: string;
  official_url: string | null;
  license_note: string | null;
  coverage_note: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FacilityIdentifierRecord {
  id: string;
  facility_id: string;
  identifier_type: string;
  identifier_value: string;
  source_id: string | null;
  created_at: string;
}

export interface FacilityServiceRecord {
  id: string;
  facility_id: string;
  service_name: string;
  service_category: string | null;
  is_verified: boolean;
  created_at: string;
}

export interface HealthcareFacilityRecord {
  id: string;
  slug: string;
  country_code: string;
  name: string;
  facility_type: string;
  ownership: string | null;
  authority_level: string | null;
  province: string;
  district: string;
  municipality: string;
  ward: string | null;
  address: string | null;
  phone: string | null;
  official_website: string | null;
  latitude: number | null;
  longitude: number | null;
  emergency_services_verified: boolean;
  bed_capacity: number | null;
  departments: string[];
  specializations: string[];
  data_source_id: string | null;
  verification_status: FacilityVerificationStatus;
  last_verified_at: string | null;
  is_active: boolean;
  deactivated_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface HealthcareFacilityWithDetails extends HealthcareFacilityRecord {
  services: FacilityServiceRecord[];
  identifiers: FacilityIdentifierRecord[];
  data_source: FacilityDataSourceRecord | null;
  distanceKm?: number | null;
}

export interface EmergencyContactRecord {
  id: string;
  country_code: string;
  service_code: string;
  service_name_en: string;
  service_name_ne: string | null;
  phone_number: string;
  coverage_en: string;
  coverage_ne: string | null;
  description_en: string;
  description_ne: string | null;
  source_url: string | null;
  verified_on: string;
  is_primary_ambulance: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface CountryRegistryConfig {
  code: string;
  nameEn: string;
  nameNe: string;
  registryName: string;
  registryUrl: string | null;
  regionLabelEn: string;
  regionLabelNe: string;
  emergencyConfigured: boolean;
}

export type ConsultationMethod = 'in_person' | 'remote';
export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'
  | 'completed'
  | 'rescheduled';
export type AvailabilityEntryType =
  | 'recurring'
  | 'one_time'
  | 'exception_unavailable'
  | 'break';

export interface DoctorCredentialRecord {
  id: string;
  doctor_id: string;
  credential_type: 'license' | 'degree' | 'registration' | 'affiliation' | 'other';
  title: string;
  issuing_authority: string | null;
  credential_number: string | null;
  issued_on: string | null;
  expires_on: string | null;
  storage_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  review_status: 'pending' | 'verified' | 'rejected' | 'info_requested';
  review_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface DoctorVerificationRecord {
  id: string;
  doctor_id: string;
  previous_status: DoctorVerificationStatus | null;
  new_status: DoctorVerificationStatus;
  action_type: 'under_review' | 'verified' | 'rejected' | 'suspended' | 'info_requested' | 'reinstated';
  notes: string | null;
  reviewed_by: string;
  reviewed_at: string;
}

export interface DoctorAvailabilityRecord {
  id: string;
  doctor_id: string;
  entry_type: AvailabilityEntryType;
  day_of_week: number | null;
  specific_date: string | null;
  start_time: string | null;
  end_time: string | null;
  slot_duration_minutes: number;
  consultation_methods: ConsultationMethod[];
  timezone: string;
  note: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppointmentRecord {
  id: string;
  reference_code: string;
  patient_id: string;
  doctor_id: string;
  hospital_facility_id: string | null;
  appointment_type: ConsultationMethod;
  status: AppointmentStatus;
  scheduled_start: string;
  scheduled_end: string;
  timezone: string;
  reason_for_visit: string | null;
  patient_questions: string | null;
  consultation_instructions: string | null;
  cancellation_reason: string | null;
  rejection_reason: string | null;
  rescheduled_from_id: string | null;
  follow_up_required: boolean;
  follow_up_date: string | null;
  follow_up_instructions: string | null;
  created_at: string;
  updated_at: string;
  doctor_profile?: Partial<DoctorProfileRecord> | null;
}

export interface AppointmentStatusHistoryRecord {
  id: string;
  appointment_id: string;
  previous_status: AppointmentStatus | null;
  new_status: AppointmentStatus;
  changed_by: string | null;
  note: string | null;
  changed_at: string;
}

export interface AppointmentDocumentRecord {
  id: string;
  appointment_id: string;
  uploaded_by: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  note: string | null;
  created_at: string;
}

export interface UserNotificationRecord {
  id: string;
  user_id: string;
  category: 'appointment' | 'verification' | 'system' | 'medication' | 'prescription' | 'follow_up' | 'record' | 'message' | 'call';
  event_type: string;
  title: string;
  body: string;
  related_appointment_id: string | null;
  channel?: 'in_app' | 'web_push' | 'email';
  delivery_status?: 'pending' | 'sent' | 'delivered' | 'failed' | 'suppressed';
  dedupe_key?: string | null;
  scheduled_for?: string | null;
  delivered_at?: string | null;
  retry_count?: number;
  last_error?: string | null;
  privacy_preview_redacted?: boolean;
  read_at: string | null;
  created_at: string;
}

export interface TimeSlotInterval {
  scheduled_start: string;
  scheduled_end: string;
}

export interface GeneratedSlot {
  dateKey: string;
  startTime: string;
  endTime: string;
  startIso: string;
  endIso: string;
  methods: ConsultationMethod[];
  occupied: boolean;
  isPast: boolean;
}

// =========================================================================
// Phase 5: Medical Records, Prescriptions, Medications, Reminders & Follow-Ups
// =========================================================================

export type MedicalRecordCategory =
  | 'history'
  | 'allergy'
  | 'prescription'
  | 'lab_report'
  | 'test_result'
  | 'document'
  | 'consultation_summary'
  | 'previous_visit'
  | 'follow_up';

export interface PatientRecordItem {
  id: string;
  patient_id: string;
  category: MedicalRecordCategory;
  title: string;
  description: string | null;
  record_date: string;
  author_id: string | null;
  author_role: 'patient' | 'doctor';
  provider_name: string | null;
  facility_name: string | null;
  linked_appointment_id: string | null;
  tags: string[];
  is_archived: boolean;
  created_at: string;
  updated_at: string;
  files?: RecordFileItem[];
}

export interface RecordFileItem {
  id: string;
  record_id: string;
  patient_id: string;
  uploaded_by: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
}

export type PrescriptionStatus = 'active' | 'amended' | 'replaced' | 'expired' | 'cancelled';
export type RefillStatus = 'not_due' | 'due_soon' | 'requested' | 'completed';
export type MedicationTimePeriod = 'morning' | 'afternoon' | 'evening' | 'custom';
export type MedicationEventStatus =
  | 'upcoming'
  | 'due'
  | 'taken'
  | 'skipped'
  | 'snoozed'
  | 'expired';
export type DeliveryStatus = 'pending' | 'sent' | 'delivered' | 'failed' | 'suppressed';

export interface PrescriptionItemRecord {
  id: string;
  prescription_id: string;
  medicine_name: string;
  doctor_instructions: string;
  frequency_label: string;
  duration_days: number | null;
  start_date: string;
  end_date: string | null;
  time_of_day_slots: MedicationTimePeriod[];
  custom_times: string[];
  refill_notes: string | null;
  created_at: string;
}

export interface PrescriptionRecord {
  id: string;
  reference_code: string;
  patient_id: string;
  doctor_id: string;
  appointment_id: string | null;
  prescription_date: string;
  status: PrescriptionStatus;
  replaces_prescription_id: string | null;
  amendment_reason: string | null;
  general_notes: string | null;
  valid_until: string | null;
  refill_reminder_enabled: boolean;
  refill_status: RefillStatus;
  pharmacy_contact: string | null;
  created_at: string;
  updated_at: string;
  items?: PrescriptionItemRecord[];
  doctor_profile?: Partial<DoctorProfileRecord> | null;
}

export interface MedicationReminderPreferencesRecord {
  user_id: string;
  in_app_enabled: boolean;
  browser_push_enabled: boolean;
  hide_medicine_in_preview: boolean;
  morning_time: string;
  afternoon_time: string;
  evening_time: string;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  snooze_minutes: number;
  refill_lead_days: number;
  timezone: string;
  updated_at: string;
}

export interface MedicationScheduleRecord {
  id: string;
  patient_id: string;
  prescription_id: string;
  prescription_item_id: string;
  time_period: MedicationTimePeriod;
  scheduled_time: string;
  start_date: string;
  end_date: string | null;
  timezone: string;
  is_active: boolean;
  dedupe_key: string;
  created_at: string;
  updated_at: string;
}

export interface MedicationEventRecord {
  id: string;
  patient_id: string;
  schedule_id: string | null;
  prescription_item_id: string;
  scheduled_for: string;
  status: MedicationEventStatus;
  snoozed_until: string | null;
  acted_at: string | null;
  delivery_status: DeliveryStatus;
  patient_note: string | null;
  dedupe_key: string;
  created_at: string;
  updated_at: string;
}

export interface ConsultationSummaryRecord {
  id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  consultation_date: string;
  summary_text: string;
  recommendations: string | null;
  attached_record_ids: string[];
  follow_up_recommended: boolean;
  follow_up_date: string | null;
  follow_up_instructions: string | null;
  created_at: string;
  updated_at: string;
  doctor_profile?: Partial<DoctorProfileRecord> | null;
}

export interface ConsultationNoteRecord {
  id: string;
  appointment_id: string;
  patient_id: string;
  author_id: string;
  author_role: 'doctor' | 'patient';
  note_text: string;
  created_at: string;
  updated_at: string;
}

export interface FollowUpTaskRecord {
  id: string;
  patient_id: string;
  doctor_id: string;
  source_appointment_id: string | null;
  summary_id: string | null;
  booked_appointment_id: string | null;
  suggested_date: string | null;
  instructions: string | null;
  status: 'pending' | 'scheduled' | 'completed' | 'dismissed';
  reminder_sent_at: string | null;
  created_at: string;
  updated_at: string;
  doctor_profile?: Partial<DoctorProfileRecord> | null;
}

export interface PlannedMedicationOccurrence {
  dedupeKey: string;
  scheduleId: string;
  prescriptionId: string;
  prescriptionItemId: string;
  medicineName: string;
  doctorInstructions: string;
  frequencyLabel: string;
  timePeriod: MedicationTimePeriod;
  scheduledTime: string;
  scheduledForIso: string;
  status: MedicationEventStatus;
  snoozedUntil: string | null;
  eventId: string | null;
  deliveryStatus: DeliveryStatus;
}

// =========================================================================
// Phase 6: Pregnancy, Maternal & Newborn Care + Scoped Caregiver Access
// =========================================================================

export type PregnancyStatus = 'active' | 'postnatal' | 'completed' | 'deactivated';
export type MaternalVisitPhase = 'antenatal' | 'postnatal';
export type MaternalDocCategory =
  | 'lab_report'
  | 'ultrasound'
  | 'antenatal_record'
  | 'postnatal_record'
  | 'newborn_record'
  | 'other';
export type NewbornVisitType = 'checkup' | 'vaccination_log' | 'growth_note' | 'follow_up';

export type CaregiverPermissionScope =
  | 'view_pregnancy_overview'
  | 'view_timeline'
  | 'view_selected_documents'
  | 'view_newborn'
  | 'assist_appointments'
  | 'receive_reminders';

export interface PregnancyRecord {
  id: string;
  patient_id: string;
  status: PregnancyStatus;
  pregnancy_start_date: string | null;
  estimated_due_date: string | null;
  clinician_confirmed_due_date: string | null;
  relevant_history: string | null;
  allergies: string | null;
  provider_name: string | null;
  facility_name: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  deactivated_at: string | null;
  deactivation_reason: string | null;
  retention_note: string;
  created_at: string;
  updated_at: string;
}

export interface MaternalVisitRecord {
  id: string;
  pregnancy_id: string;
  patient_id: string;
  appointment_id: string | null;
  visit_phase: MaternalVisitPhase;
  visit_date: string;
  provider_name: string | null;
  facility_name: string | null;
  author_id: string | null;
  author_role: 'patient' | 'doctor';
  notes: string | null;
  clinician_instructions: string | null;
  follow_up_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface MaternalMeasurementRecord {
  id: string;
  pregnancy_id: string;
  visit_id: string | null;
  patient_id: string;
  measurement_type: string;
  measurement_value: string;
  unit: string | null;
  recorded_on: string;
  author_id: string | null;
  author_role: 'patient' | 'doctor';
  notes: string | null;
  created_at: string;
}

export interface MaternalDocumentRecord {
  id: string;
  patient_id: string;
  pregnancy_id: string | null;
  newborn_id: string | null;
  doc_category: MaternalDocCategory;
  title: string;
  document_date: string;
  uploaded_by: string | null;
  author_role: 'patient' | 'doctor';
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  notes: string | null;
  created_at: string;
}

export interface NewbornRecord {
  id: string;
  patient_id: string;
  pregnancy_id: string | null;
  display_name: string;
  birth_date: string;
  birth_notes: string | null;
  provider_name: string | null;
  facility_name: string | null;
  guardian_consent_confirmed: boolean;
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface NewbornVisitRecord {
  id: string;
  newborn_id: string;
  patient_id: string;
  appointment_id: string | null;
  visit_date: string;
  visit_type: NewbornVisitType;
  provider_name: string | null;
  author_id: string | null;
  author_role: 'patient' | 'doctor';
  summary: string | null;
  clinician_measurements: string | null;
  clinician_instructions: string | null;
  next_due_date: string | null;
  reference_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaregiverInvitationRecord {
  id: string;
  patient_id: string;
  invited_email: string;
  caregiver_label: string;
  relationship: string;
  allowed_scopes: CaregiverPermissionScope[];
  selected_document_ids: string[];
  guardian_consent_confirmed: boolean;
  status: 'pending' | 'accepted' | 'revoked' | 'expired';
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface CaregiverPermissionRecord {
  id: string;
  patient_id: string;
  caregiver_user_id: string | null;
  invitation_id: string | null;
  caregiver_label: string;
  relationship: string;
  allowed_scopes: CaregiverPermissionScope[];
  selected_document_ids: string[];
  guardian_consent_confirmed: boolean;
  is_active: boolean;
  granted_at: string;
  revoked_at: string | null;
  updated_at: string;
}

export interface MaternalTimelineEntry {
  id: string;
  date: string;
  type: 'profile' | 'antenatal_visit' | 'postnatal_visit' | 'appointment' | 'document' | 'follow_up';
  title: string;
  subtitle: string;
  authorRole?: 'patient' | 'doctor';
}

// =========================================================================
// Phase 7: Realtime Chat, Voice Messages, Audio & Video Calling (WebRTC)
// =========================================================================

export type ConversationType = 'direct_patient_doctor' | 'appointment';
export type ChatMessageType = 'text' | 'voice' | 'document' | 'call_event';
export type MessageDeliveryStatus = 'sent' | 'delivered' | 'read';
export type CallType = 'audio' | 'video';
export type CallStatus =
  | 'ringing'
  | 'accepted'
  | 'connected'
  | 'declined'
  | 'missed'
  | 'ended'
  | 'failed';
export type ConnectionQuality = 'unknown' | 'good' | 'fair' | 'poor' | 'reconnecting';
export type CallSignalType = 'offer' | 'answer' | 'ice_candidate' | 'hangup' | 'renegotiate';

export interface ConversationRecord {
  id: string;
  conversation_type: ConversationType;
  patient_id: string;
  doctor_id: string;
  appointment_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  created_at: string;
  updated_at: string;
  // Hydrated display metadata (never exposes unauthorized PII)
  peer_name?: string;
  peer_role?: 'patient' | 'doctor';
  peer_user_id?: string;
  unread_count?: number;
  last_read_at?: string | null;
}

export interface ConversationMemberRecord {
  id: string;
  conversation_id: string;
  user_id: string;
  member_role: 'patient' | 'doctor';
  last_read_at: string | null;
  last_delivered_at: string | null;
  muted: boolean;
  joined_at: string;
}

export interface ChatMessageRecord {
  id: string;
  conversation_id: string;
  sender_id: string;
  message_type: ChatMessageType;
  body: string | null;
  attachment_path: string | null;
  attachment_name: string | null;
  attachment_mime: string | null;
  attachment_size_bytes: number | null;
  voice_duration_seconds: number | null;
  delivery_status: MessageDeliveryStatus;
  read_at: string | null;
  client_temp_id: string | null;
  created_at: string;
}

export interface CallSessionRecord {
  id: string;
  conversation_id: string;
  appointment_id: string | null;
  initiated_by: string;
  recipient_id: string;
  call_type: CallType;
  status: CallStatus;
  started_at: string;
  connected_at: string | null;
  ended_at: string | null;
  duration_seconds: number;
  connection_quality: ConnectionQuality;
  end_reason: string | null;
  recording_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface CallParticipantRecord {
  id: string;
  call_session_id: string;
  user_id: string;
  participant_role: 'patient' | 'doctor';
  joined_at: string | null;
  left_at: string | null;
  muted_audio: boolean;
  camera_enabled: boolean;
  ice_connection_state: string | null;
}

export interface CallSignalRecord {
  id: string;
  call_session_id: string;
  sender_id: string;
  recipient_id: string;
  signal_type: CallSignalType;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface IceServerConfig {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface TurnCredentialsResponse {
  configured: boolean;
  mode: 'ephemeral_hmac' | 'static_env' | 'stun_only';
  ttlSeconds: number;
  iceServers: IceServerConfig[];
  notice?: string;
}

// =========================================================================
// Phase 8: AI Health Assistant, Admin Configuration, CMS, Analytics & Audit
// =========================================================================

export type AccountStatus = 'active' | 'suspended';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type SupportTicketPriority = 'low' | 'normal' | 'high';
export type AnnouncementCategory = 'update' | 'feature' | 'service' | 'maintenance';
export type AiProviderId = 'gemini';
export type AiClassification =
  | 'general_health_info'
  | 'doctor_provided_info'
  | 'uncertain_or_unavailable'
  | 'emergency_referral';

export interface AdminUserSummary {
  id: string;
  email: string;
  display_name: string;
  province: string | null;
  district: string | null;
  preferred_language: 'en' | 'ne';
  account_status?: AccountStatus;
  status_reason?: string | null;
  created_at: string;
  roles: AppRole[];
}

export interface SupportTicketRecord {
  id: string;
  reference_code: string;
  user_id: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  status?: SupportTicketStatus;
  priority?: SupportTicketPriority;
  admin_reply?: string | null;
  replied_by?: string | null;
  replied_at?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface PlatformAnnouncementRecord {
  id: string;
  title: string;
  summary: string;
  body: string | null;
  category: AnnouncementCategory;
  is_published: boolean;
  published_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CmsFaqRecord {
  id: string;
  category: 'general' | 'appointments' | 'privacy' | 'emergency' | 'roadmap';
  question_en: string;
  answer_en: string;
  question_ne: string;
  answer_ne: string;
  related_route: string | null;
  related_label_en: string | null;
  related_label_ne: string | null;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface CmsHelpArticleRecord {
  id: string;
  slug: string;
  title_en: string;
  body_en: string;
  title_ne: string;
  body_ne: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AiProviderConfigSummary {
  provider: AiProviderId;
  label: string;
  model: string;
  hasKey: boolean;
  keyHint: string | null;
  isEnabled: boolean;
  portalGuideReady: boolean;
  patientByokSupported: boolean;
  allowedModels: string[];
  lastTestedAt: string | null;
  lastTestStatus: 'passed' | 'failed' | 'untested' | null;
  lastError: string | null;
  storageMode: 'server_env' | 'unconfigured';
}

export interface AiStatusResponse {
  configured: boolean;
  enabled: boolean;
  provider: AiProviderId;
  providerLabel: string;
  model: string;
  portalGuideEnabled: boolean;
  patientByokSupported: boolean;
  authRequiredForAssistant: boolean;
  storageMode: 'server_env' | 'unconfigured';
  notice?: string;
}

export interface AiReferenceItem {
  title: string;
  url?: string;
}

export interface AiConversationRecord {
  id: string;
  user_id: string;
  title: string;
  language: 'en' | 'ne';
  disclaimer_accepted_at: string;
  created_at: string;
  updated_at: string;
}

export interface AiMessageRecord {
  id: string;
  conversation_id: string;
  user_id: string;
  role: 'user' | 'assistant';
  content: string;
  classification: AiClassification;
  sources: AiReferenceItem[];
  shared_context_consent: boolean;
  shared_context_summary: string | null;
  created_at: string;
}

export interface PlatformAuditLogRecord {
  id: string;
  actor_id: string | null;
  action_category:
    | 'role_change'
    | 'doctor_verification'
    | 'record_access'
    | 'prescription_change'
    | 'appointment_change'
    | 'caregiver_permission'
    | 'ai_config_change'
    | 'user_status_change'
    | 'cms_change'
    | 'support_change'
    | 'admin_action';
  target_type: string;
  target_id: string | null;
  summary: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PlatformAnalyticsData {
  total_users: number;
  total_patients: number;
  verified_doctors: number;
  pending_doctors: number;
  listed_hospitals: number;
  verified_hospitals: number;
  total_appointments: number;
  completed_consultations: number;
  cancelled_appointments: number;
  active_reminders: number;
  open_support: number;
  total_support: number;
  published_announcements: number;
  published_faqs: number;
}

export interface PublicPlatformStats {
  registered_patients: number;
  verified_doctors: number;
  listed_hospitals: number;
  completed_consultations: number;
}

export type IntegrationStatusState =
  | 'configured'
  | 'partial'
  | 'missing'
  | 'unverified'
  | 'not_implemented';

export interface IntegrationReadinessItem {
  id: string;
  category: string;
  name: string;
  status: IntegrationStatusState;
  requiredForProduction: boolean;
  summary: string;
  details: string;
  missingVars: string[];
  ownerAction: string;
  testableAction?: 'test_supabase' | 'test_turn' | 'test_ai';
}

export interface StorageBucketCheck {
  name: string;
  expectedPublic: boolean;
  status: 'configured' | 'missing' | 'unverified';
}

export interface AdminIntegrationsStatusReport {
  checkedAt: string;
  runtimeHost: 'vercel' | 'node_server';
  appUrlConfigured: boolean;
  overallReady: boolean;
  schemaPending: boolean;
  migrationChecks: Array<{
    migration: string;
    probeTable: string;
    status: 'applied' | 'pending' | 'unverified';
  }>;
  storageBuckets: StorageBucketCheck[];
  items: IntegrationReadinessItem[];
}

export type DoctorApplicationStatus =
  | 'pending'
  | 'under_review'
  | 'more_info_required'
  | 'approved'
  | 'rejected';

export type DoctorApplicationDocumentType =
  | 'license'
  | 'degree'
  | 'registration'
  | 'id_proof'
  | 'experience'
  | 'other';

export type DoctorApplicationActionType =
  | 'submitted'
  | 'resubmitted'
  | 'under_review'
  | 'more_info_required'
  | 'approved'
  | 'rejected';

export interface DoctorApplicationRecord {
  id: string;
  applicant_user_id: string;
  full_name: string;
  email: string;
  phone: string;
  specialization: string;
  registration_number: string;
  qualification: string;
  medical_institution: string;
  experience_years: number;
  experience_summary: string | null;
  status: DoctorApplicationStatus;
  admin_note: string | null;
  rejection_reason: string | null;
  credentials_confirmed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  approved_by: string | null;
  approved_at: string | null;
  submitted_at: string;
  updated_at: string;
}

export interface DoctorApplicationDocumentRecord {
  id: string;
  application_id: string;
  applicant_user_id: string;
  document_type: DoctorApplicationDocumentType;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
  signed_url?: string | null;
}

export interface DoctorApplicationHistoryRecord {
  id: string;
  application_id: string;
  previous_status: string | null;
  new_status: DoctorApplicationStatus;
  action_type: DoctorApplicationActionType;
  actor_id: string | null;
  actor_name?: string | null;
  applicant_name?: string | null;
  notes: string | null;
  credentials_confirmed: boolean;
  created_at: string;
}

export interface AdminDoctorSummary extends DoctorProfileRecord {
  email?: string | null;
  account_status?: AccountStatus;
  status_reason?: string | null;
}







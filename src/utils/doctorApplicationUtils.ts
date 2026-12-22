import type {
  DoctorApplicationDocumentType,
  DoctorApplicationStatus,
} from '../types/database.ts';
import { sanitizePlainText, sanitizeSingleLine } from './validation.ts';

export const DOCTOR_APPLICATION_STATUSES: readonly DoctorApplicationStatus[] = [
  'pending',
  'under_review',
  'more_info_required',
  'approved',
  'rejected',
] as const;

export const ACTIVE_APPLICATION_STATUSES: readonly DoctorApplicationStatus[] = [
  'pending',
  'under_review',
  'more_info_required',
] as const;

export const ALLOWED_APPLICATION_DOC_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_APPLICATION_DOC_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_APPLICATION_DOCUMENTS = 6;

export const DOCUMENT_TYPE_OPTIONS: Array<{
  value: DoctorApplicationDocumentType;
  labelEn: string;
  labelNe: string;
}> = [
  { value: 'license', labelEn: 'Medical Council License', labelNe: 'मेडिकल काउन्सिल लाइसेन्स' },
  { value: 'registration', labelEn: 'Council Registration Certificate', labelNe: 'काउन्सिल दर्ता प्रमाणपत्र' },
  { value: 'degree', labelEn: 'Medical Degree / Qualification', labelNe: 'चिकित्सा डिग्री / योग्यता' },
  { value: 'experience', labelEn: 'Experience Certificate', labelNe: 'अनुभव प्रमाणपत्र' },
  { value: 'id_proof', labelEn: 'Government ID Proof', labelNe: 'सरकारी परिचयपत्र' },
  { value: 'other', labelEn: 'Other Supporting Document', labelNe: 'अन्य सहयोगी कागजात' },
];

export interface DoctorApplicationFormInput {
  fullName: string;
  phone: string;
  specialization: string;
  registrationNumber: string;
  qualification: string;
  medicalInstitution: string;
  experienceYears: string | number;
  experienceSummary: string;
}

export interface DoctorApplicationFormErrors {
  fullName?: string;
  phone?: string;
  specialization?: string;
  registrationNumber?: string;
  qualification?: string;
  medicalInstitution?: string;
  experienceYears?: string;
  experienceSummary?: string;
}

export type AdminReviewAction =
  | 'under_review'
  | 'more_info_required'
  | 'approve'
  | 'reject';

const PHONE_PATTERN = /^[+\d][\d\s-]{6,18}$/;

export function canSubmitNewDoctorApplication(
  existingStatuses: readonly DoctorApplicationStatus[]
): boolean {
  return !existingStatuses.some((status) => ACTIVE_APPLICATION_STATUSES.includes(status));
}

export function validateDoctorApplicationForm(
  input: DoctorApplicationFormInput
): DoctorApplicationFormErrors {
  const errors: DoctorApplicationFormErrors = {};
  const fullName = sanitizeSingleLine(input.fullName);
  const phone = sanitizeSingleLine(input.phone);
  const specialization = sanitizeSingleLine(input.specialization);
  const registrationNumber = sanitizeSingleLine(input.registrationNumber);
  const qualification = sanitizeSingleLine(input.qualification);
  const medicalInstitution = sanitizeSingleLine(input.medicalInstitution);
  const summary = sanitizePlainText(input.experienceSummary);

  const yearsNum =
    typeof input.experienceYears === 'number'
      ? input.experienceYears
      : Number(String(input.experienceYears).trim());

  if (fullName.length < 2 || fullName.length > 120) {
    errors.fullName = 'Enter your full name (2–120 characters).';
  }
  if (!phone || !PHONE_PATTERN.test(phone)) {
    errors.phone = 'Enter a valid phone number (e.g., +977 98XXXXXXXX).';
  }
  if (specialization.length < 2 || specialization.length > 120) {
    errors.specialization = 'Enter your medical specialization (e.g., Internal Medicine).';
  }
  if (registrationNumber.length < 2 || registrationNumber.length > 80) {
    errors.registrationNumber = 'Enter your Medical Council registration number.';
  }
  if (qualification.length < 2 || qualification.length > 160) {
    errors.qualification = 'Enter your medical qualification (e.g., MBBS, MD).';
  }
  if (medicalInstitution.length < 2 || medicalInstitution.length > 160) {
    errors.medicalInstitution = 'Enter your primary hospital or medical institution.';
  }
  if (!Number.isInteger(yearsNum) || yearsNum < 0 || yearsNum > 70) {
    errors.experienceYears = 'Enter whole years of experience between 0 and 70.';
  }
  if (summary.length > 2000) {
    errors.experienceSummary = 'Experience summary must be 2,000 characters or fewer.';
  }

  return errors;
}

export function validateApplicationDocumentFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string; extension?: 'pdf' | 'jpg' | 'png' | 'webp'; safeFileName?: string } {
  const mime = (file.type || '').toLowerCase();
  if (
    !ALLOWED_APPLICATION_DOC_MIME_TYPES.includes(
      mime as (typeof ALLOWED_APPLICATION_DOC_MIME_TYPES)[number]
    )
  ) {
    return {
      valid: false,
      error: 'Only PDF, JPEG, PNG, or WebP verification documents are permitted.',
    };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: 'Selected document file is empty.' };
  }
  if (file.size > MAX_APPLICATION_DOC_BYTES) {
    return { valid: false, error: 'Each verification document must be 5 MB or smaller.' };
  }

  const extension: 'pdf' | 'jpg' | 'png' | 'webp' =
    mime === 'application/pdf'
      ? 'pdf'
      : mime === 'image/png'
        ? 'png'
        : mime === 'image/webp'
          ? 'webp'
          : 'jpg';

  const cleanedName = sanitizeSingleLine(file.name)
    .replace(/[/\\]/g, '_')
    .slice(0, 180) || `document.${extension}`;

  return { valid: true, extension, safeFileName: cleanedName };
}

export function buildApplicationDocStoragePath(
  applicantUserId: string,
  applicationId: string,
  docId: string,
  extension: 'pdf' | 'jpg' | 'png' | 'webp'
): string {
  return `${applicantUserId}/${applicationId}/${docId}.${extension}`;
}

export function validateAdminReviewPayload(input: {
  action: string;
  notes?: string;
  rejectionReason?: string;
  credentialsConfirmed?: boolean;
}): {
  valid: boolean;
  error?: string;
  action?: AdminReviewAction;
  cleanNotes: string | null;
  cleanRejectionReason: string | null;
  credentialsConfirmed: boolean;
  grantsDoctorRole: boolean;
} {
  const allowed: readonly AdminReviewAction[] = [
    'under_review',
    'more_info_required',
    'approve',
    'reject',
  ];
  const action = input.action as AdminReviewAction;
  const cleanNotes = sanitizePlainText(input.notes ?? '').slice(0, 1500) || null;
  const cleanRejectionReason = sanitizePlainText(input.rejectionReason ?? '').slice(0, 1000) || null;
  const credentialsConfirmed = Boolean(input.credentialsConfirmed);

  if (!allowed.includes(action)) {
    return {
      valid: false,
      error: 'Unsupported review action.',
      cleanNotes,
      cleanRejectionReason,
      credentialsConfirmed: false,
      grantsDoctorRole: false,
    };
  }

  if (action === 'approve' && !credentialsConfirmed) {
    return {
      valid: false,
      error: 'Please confirm that professional credentials have been reviewed before approving.',
      cleanNotes,
      cleanRejectionReason,
      credentialsConfirmed: false,
      grantsDoctorRole: false,
    };
  }

  if (action === 'reject' && (!cleanRejectionReason || cleanRejectionReason.length < 5)) {
    return {
      valid: false,
      error: 'Provide a clear rejection reason (at least 5 characters).',
      cleanNotes,
      cleanRejectionReason,
      credentialsConfirmed: false,
      grantsDoctorRole: false,
    };
  }

  if (action === 'more_info_required' && (!cleanNotes || cleanNotes.length < 5)) {
    return {
      valid: false,
      error: 'Specify what additional information or documents are required (at least 5 characters).',
      cleanNotes,
      cleanRejectionReason,
      credentialsConfirmed: false,
      grantsDoctorRole: false,
    };
  }

  return {
    valid: true,
    action,
    cleanNotes,
    cleanRejectionReason: action === 'reject' ? cleanRejectionReason : null,
    credentialsConfirmed: action === 'approve' ? true : false,
    grantsDoctorRole: action === 'approve',
  };
}

export function getApplicationStatusMeta(
  status: DoctorApplicationStatus,
  language: 'en' | 'ne' = 'en'
): { label: string; toneClass: string } {
  switch (status) {
    case 'approved':
      return {
        label: language === 'ne' ? 'स्वीकृत' : 'Approved',
        toneClass: 'border-success/35 bg-success-soft text-success',
      };
    case 'rejected':
      return {
        label: language === 'ne' ? 'अस्वीकृत' : 'Rejected',
        toneClass: 'border-emergency/35 bg-emergency-soft text-emergency',
      };
    case 'more_info_required':
      return {
        label: language === 'ne' ? 'थप जानकारी आवश्यक' : 'More Information Required',
        toneClass: 'border-warning/40 bg-warning-soft text-ink',
      };
    case 'under_review':
      return {
        label: language === 'ne' ? 'समीक्षाधीन' : 'Under Review',
        toneClass: 'border-brand/35 bg-brand-soft text-brand-strong',
      };
    default:
      return {
        label: language === 'ne' ? 'विचाराधीन' : 'Pending',
        toneClass: 'border-border-strong bg-surface-subtle text-ink-secondary',
      };
  }
}

export function paginateList<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): { items: T[]; page: number; totalPages: number; total: number } {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: items.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    total,
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidUuid(value: string | null | undefined): boolean {
  if (!value) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value.trim()
  );
}

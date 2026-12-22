import type {
  AppointmentStatus,
  AvailabilityEntryType,
  ConsultationMethod,
  DoctorProfileRecord,
  DoctorVerificationStatus,
  HealthcareFacilityWithDetails,
} from '../types/database';
import { calculateDistanceKm, isValidCoordinate, type GeoCoordinates } from './geo';
import { sanitizeSingleLine } from './validation';
import { parseTimeToMinutes } from './kathmanduTime';

export const ALLOWED_DOC_MIME_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_CREDENTIAL_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_APPOINTMENT_DOC_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Valid status transitions by actor role. Enforced both in UI and in PostgreSQL RPC.
 */
export function canTransitionAppointmentStatus(params: {
  actorRole: 'patient' | 'doctor' | 'admin';
  currentStatus: AppointmentStatus;
  nextStatus: AppointmentStatus;
}): boolean {
  const { actorRole, currentStatus, nextStatus } = params;
  const active = currentStatus === 'pending' || currentStatus === 'confirmed' || currentStatus === 'rescheduled';

  if (actorRole === 'patient') {
    return active && (nextStatus === 'cancelled' || nextStatus === 'rescheduled');
  }
  if (actorRole === 'doctor') {
    if (nextStatus === 'confirmed' || nextStatus === 'rejected') {
      return currentStatus === 'pending' || currentStatus === 'rescheduled';
    }
    if (nextStatus === 'cancelled' || nextStatus === 'rescheduled') {
      return active;
    }
    if (nextStatus === 'completed') {
      return currentStatus === 'confirmed' || currentStatus === 'rescheduled' || currentStatus === 'completed';
    }
    return false;
  }
  if (actorRole === 'admin') {
    return active && nextStatus === 'cancelled';
  }
  return false;
}

export function isVerifiedBookableDoctor(
  doctor: Pick<DoctorProfileRecord, 'verification_status'> | null | undefined
): boolean {
  return doctor?.verification_status === 'verified';
}

export type DoctorSortOption = 'name_asc' | 'distance';

export type DoctorWithDistance = DoctorProfileRecord & {
  distanceKm?: number | null;
};

export interface DoctorFilterCriteria {
  query?: string;
  specialization?: string;
  hospital?: string;
  location?: string;
  method?: '' | ConsultationMethod;
  availableOnly?: boolean;
  maxDistanceKm?: number | null;
}

/**
 * Attaches straight-line browser distance ONLY using real verified coordinates from
 * the facility linked via `hospital_facility_id` (or exact active facility name match).
 * Never invents coordinates and never persists `origin`.
 */
export function attachDoctorDistances(
  doctors: readonly DoctorProfileRecord[],
  facilities: readonly Pick<HealthcareFacilityWithDetails, 'id' | 'name' | 'latitude' | 'longitude' | 'is_active'>[],
  origin: GeoCoordinates | null
): DoctorWithDistance[] {
  if (!origin || !isValidCoordinate(origin.lat, origin.lng)) {
    return doctors.map((d) => ({ ...d, distanceKm: null }));
  }

  const byId = new Map<string, { lat: number; lng: number }>();
  const byName = new Map<string, { lat: number; lng: number }>();

  for (const fac of facilities) {
    if (!fac.is_active) continue;
    if (!isValidCoordinate(fac.latitude, fac.longitude)) continue;
    const coords = { lat: fac.latitude as number, lng: fac.longitude as number };
    byId.set(fac.id, coords);
    const key = fac.name.trim().toLowerCase();
    if (key && !byName.has(key)) {
      byName.set(key, coords);
    }
  }

  return doctors.map((doc) => {
    let target: { lat: number; lng: number } | undefined;
    if (doc.hospital_facility_id) {
      target = byId.get(doc.hospital_facility_id);
    }
    if (!target && doc.hospital_affiliation) {
      target = byName.get(doc.hospital_affiliation.trim().toLowerCase());
    }
    return {
      ...doc,
      distanceKm: target ? calculateDistanceKm(origin, target) : null,
    };
  });
}

export function sortDoctors<T extends DoctorWithDistance>(
  doctors: readonly T[],
  sortBy: DoctorSortOption
): T[] {
  const copy = [...doctors];
  if (sortBy === 'distance') {
    return copy.sort((a, b) => {
      const aHas = typeof a.distanceKm === 'number' && Number.isFinite(a.distanceKm);
      const bHas = typeof b.distanceKm === 'number' && Number.isFinite(b.distanceKm);
      if (aHas && bHas) return (a.distanceKm as number) - (b.distanceKm as number);
      if (aHas) return -1;
      if (bHas) return 1;
      return a.full_name.localeCompare(b.full_name);
    });
  }
  return copy.sort((a, b) => a.full_name.localeCompare(b.full_name));
}

export function filterDoctors<T extends DoctorWithDistance>(
  doctors: readonly T[],
  criteria: DoctorFilterCriteria
): T[] {
  const q = (criteria.query ?? '').trim().toLowerCase();
  const spec = (criteria.specialization ?? '').trim().toLowerCase();
  const hosp = (criteria.hospital ?? '').trim().toLowerCase();
  const loc = (criteria.location ?? '').trim().toLowerCase();

  return doctors.filter((doc) => {
    if (doc.verification_status !== 'verified') return false;

    if (
      typeof criteria.maxDistanceKm === 'number' &&
      Number.isFinite(criteria.maxDistanceKm) &&
      criteria.maxDistanceKm > 0
    ) {
      if (typeof doc.distanceKm !== 'number' || !Number.isFinite(doc.distanceKm)) {
        return false;
      }
      if (doc.distanceKm > criteria.maxDistanceKm) {
        return false;
      }
    }

    if (spec && (doc.specialization ?? '').toLowerCase() !== spec) return false;
    if (hosp && !(doc.hospital_affiliation ?? '').toLowerCase().includes(hosp)) return false;
    if (loc) {
      const locHaystack = [doc.province, doc.district, doc.municipality]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!locHaystack.includes(loc)) return false;
    }
    if (criteria.method) {
      const methods = doc.consultation_methods ?? ['in_person'];
      if (!methods.includes(criteria.method)) return false;
    }
    if (criteria.availableOnly && doc.availability_status !== 'available') {
      return false;
    }
    if (q) {
      const haystack = [
        doc.full_name,
        doc.specialization,
        doc.qualifications,
        doc.hospital_affiliation,
        doc.province,
        doc.district,
        doc.municipality,
        doc.bio,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function getDoctorFacetOptions(doctors: readonly DoctorProfileRecord[]) {
  const specializations = new Set<string>();
  const hospitals = new Set<string>();
  const locations = new Set<string>();

  for (const doc of doctors) {
    if (doc.verification_status !== 'verified') continue;
    if (doc.specialization) specializations.add(doc.specialization);
    if (doc.hospital_affiliation) hospitals.add(doc.hospital_affiliation);
    if (doc.district) locations.add(doc.district);
    if (doc.province) locations.add(doc.province);
  }

  return {
    specializations: [...specializations].sort(),
    hospitals: [...hospitals].sort(),
    locations: [...locations].sort(),
  };
}

export function slugifyDoctorName(name: string, userIdSuffix?: string): string {
  const base = sanitizeSingleLine(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  const suffix = userIdSuffix ? userIdSuffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) : '';
  return suffix ? `${base || 'doctor'}-${suffix}` : base || 'doctor';
}

export function validateAvailabilityInput(input: {
  entryType: AvailabilityEntryType;
  dayOfWeek?: number | null;
  specificDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  slotDurationMinutes?: number;
  methods?: ConsultationMethod[];
}): string | null {
  if (input.entryType === 'recurring') {
    if (input.dayOfWeek === null || input.dayOfWeek === undefined || input.dayOfWeek < 0 || input.dayOfWeek > 6) {
      return 'Please select a valid working day (Sunday–Saturday).';
    }
  } else if (input.entryType === 'one_time' || input.entryType === 'exception_unavailable') {
    if (!input.specificDate || !/^\d{4}-\d{2}-\d{2}$/.test(input.specificDate)) {
      return 'Please select a valid calendar date.';
    }
  }

  if (input.entryType === 'exception_unavailable') {
    if (input.startTime || input.endTime) {
      const s = parseTimeToMinutes(input.startTime);
      const e = parseTimeToMinutes(input.endTime);
      if (s === null || e === null || s >= e) {
        return 'Partial unavailable times must have a valid start before end time.';
      }
    }
    return null;
  }

  const s = parseTimeToMinutes(input.startTime);
  const e = parseTimeToMinutes(input.endTime);
  if (s === null || e === null || s >= e) {
    return 'End time must be after start time.';
  }

  if (input.entryType === 'break') {
    if (
      (input.dayOfWeek === null || input.dayOfWeek === undefined) &&
      !input.specificDate
    ) {
      return 'Breaks require either a recurring weekday or a specific date.';
    }
    return null;
  }

  const duration = input.slotDurationMinutes ?? 30;
  if (!Number.isInteger(duration) || duration < 10 || duration > 120) {
    return 'Slot duration must be an integer between 10 and 120 minutes.';
  }

  if (e - s < duration) {
    return 'Working hours window must be at least as long as one consultation slot.';
  }

  if (!input.methods || input.methods.length === 0) {
    return 'Select at least one consultation method.';
  }

  return null;
}

export function validateSupportingFile(
  file: { name: string; type: string; size: number },
  maxBytes: number
): { valid: boolean; error?: string } {
  const mime = file.type.toLowerCase();
  if (!ALLOWED_DOC_MIME_TYPES.includes(mime as (typeof ALLOWED_DOC_MIME_TYPES)[number])) {
    return { valid: false, error: 'Only PDF, JPEG, PNG, or WebP files are permitted.' };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Selected file appears to be empty.' };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return { valid: false, error: `File size must be ${maxMb} MB or smaller.` };
  }
  return { valid: true };
}

export function getDoctorVerificationBadgeTone(status: DoctorVerificationStatus): string {
  switch (status) {
    case 'verified':
      return 'text-success bg-success-soft border-success/30';
    case 'under_review':
      return 'text-brand bg-brand-soft border-brand/30';
    case 'rejected':
    case 'suspended':
      return 'text-emergency bg-emergency-soft border-emergency/30';
    default:
      return 'text-warning bg-warning-soft border-warning/30';
  }
}

export function getAppointmentStatusBadgeTone(status: AppointmentStatus): string {
  switch (status) {
    case 'confirmed':
      return 'text-success bg-success-soft border-success/30';
    case 'completed':
      return 'text-teal bg-teal-soft border-teal/30';
    case 'rescheduled':
      return 'text-brand bg-brand-soft border-brand/30';
    case 'rejected':
    case 'cancelled':
      return 'text-emergency bg-emergency-soft border-emergency/30';
    default:
      return 'text-warning bg-warning-soft border-warning/30';
  }
}

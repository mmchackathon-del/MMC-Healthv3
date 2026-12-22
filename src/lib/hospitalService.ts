import { isSupabaseConfigured, supabase } from './supabase';
import type { ServiceResult } from './authService';
import type {
  EmergencyContactRecord,
  FacilityDataSourceRecord,
  FacilityVerificationStatus,
  HealthcareFacilityWithDetails,
} from '../types/database';
import type { ParsedFacilityRow } from '../utils/csvImport';
import { sanitizeExternalUrl, slugifyFacilityName } from '../utils/facilityUtils';
import { sanitizeSingleLine } from '../utils/validation';

const NOT_CONFIGURED_MSG =
  'Supabase database is not configured yet. Connect VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and run migration 0002_phase3_hospitals_emergency.sql.';

const SCHEMA_PENDING_MSG =
  'Database migration 0002_phase3_hospitals_emergency.sql has not been applied to the connected Supabase project yet.';

const PERMISSION_DENIED_MSG =
  'Database read permissions are missing on the hospital directory tables. Run migration 0008_fix_hospital_directory_grants.sql in your Supabase SQL Editor to grant least-privilege read access.';

function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === 'PGRST205' || error.code === '42P01') return true;
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('schema cache') || msg.includes('does not exist');
}

function isPermissionDeniedError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42501') return true;
  const msg = (error.message ?? '').toLowerCase();
  return msg.includes('permission denied');
}

// Lightweight client-side throttle to prevent accidental rapid query storms
let lastSearchTimestamp = 0;
const MIN_QUERY_INTERVAL_MS = 200;

interface RawFacilityRow {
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
  departments: string[] | null;
  specializations: string[] | null;
  data_source_id: string | null;
  verification_status: FacilityVerificationStatus;
  last_verified_at: string | null;
  is_active: boolean;
  deactivated_reason: string | null;
  created_at: string;
  updated_at: string;
  facility_services?: Array<{
    id: string;
    facility_id: string;
    service_name: string;
    service_category: string | null;
    is_verified: boolean;
    created_at: string;
  }>;
  facility_identifiers?: Array<{
    id: string;
    facility_id: string;
    identifier_type: string;
    identifier_value: string;
    source_id: string | null;
    created_at: string;
  }>;
  facility_data_sources?: FacilityDataSourceRecord | null;
}

function mapFacilityRow(row: RawFacilityRow): HealthcareFacilityWithDetails {
  return {
    id: row.id,
    slug: row.slug,
    country_code: row.country_code,
    name: row.name,
    facility_type: row.facility_type,
    ownership: row.ownership,
    authority_level: row.authority_level,
    province: row.province,
    district: row.district,
    municipality: row.municipality,
    ward: row.ward,
    address: row.address,
    phone: row.phone,
    official_website: row.official_website,
    latitude: row.latitude,
    longitude: row.longitude,
    emergency_services_verified: row.emergency_services_verified,
    bed_capacity: row.bed_capacity,
    departments: row.departments ?? [],
    specializations: row.specializations ?? [],
    data_source_id: row.data_source_id,
    verification_status: row.verification_status,
    last_verified_at: row.last_verified_at,
    is_active: row.is_active,
    deactivated_reason: row.deactivated_reason,
    created_at: row.created_at,
    updated_at: row.updated_at,
    services: row.facility_services ?? [],
    identifiers: row.facility_identifiers ?? [],
    data_source: row.facility_data_sources ?? null,
    distanceKm: null,
  };
}

export async function fetchHealthcareFacilities(options?: {
  includeInactive?: boolean;
}): Promise<ServiceResult<HealthcareFacilityWithDetails[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }

  const now = Date.now();
  if (now - lastSearchTimestamp < MIN_QUERY_INTERVAL_MS) {
    await new Promise((resolve) => setTimeout(resolve, MIN_QUERY_INTERVAL_MS));
  }
  lastSearchTimestamp = Date.now();

  let query = supabase
    .from('healthcare_facilities')
    .select(
      '*, facility_services(*), facility_identifiers(*), facility_data_sources(*)'
    )
    .order('name', { ascending: true });

  if (!options?.includeInactive) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: [] };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, code: 'unauthorized', error: PERMISSION_DENIED_MSG, data: [] };
    }
    return { ok: false, code: 'network', error: error.message, data: [] };
  }

  return {
    ok: true,
    data: ((data ?? []) as unknown as RawFacilityRow[]).map(mapFacilityRow),
  };
}

export async function fetchFacilityBySlugOrId(
  slugOrId: string
): Promise<ServiceResult<HealthcareFacilityWithDetails | null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: null };
  }

  const clean = slugOrId.trim();
  if (!clean) {
    return { ok: true, data: null };
  }

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
  const { data, error } = await supabase
    .from('healthcare_facilities')
    .select(
      '*, facility_services(*), facility_identifiers(*), facility_data_sources(*)'
    )
    .eq(isUuid ? 'id' : 'slug', clean)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: null };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, code: 'unauthorized', error: PERMISSION_DENIED_MSG, data: null };
    }
    return { ok: false, code: 'network', error: error.message, data: null };
  }

  return {
    ok: true,
    data: data ? mapFacilityRow(data as unknown as RawFacilityRow) : null,
  };
}

export async function fetchDataSources(): Promise<ServiceResult<FacilityDataSourceRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('facility_data_sources')
    .select('*')
    .order('name', { ascending: true });
  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: [] };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, code: 'unauthorized', error: PERMISSION_DENIED_MSG, data: [] };
    }
    return { ok: false, code: 'network', error: error.message, data: [] };
  }
  return { ok: true, data: (data ?? []) as FacilityDataSourceRecord[] };
}

export async function fetchEmergencyContacts(
  countryCode: string
): Promise<ServiceResult<EmergencyContactRecord[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG, data: [] };
  }
  const { data, error } = await supabase
    .from('emergency_contacts')
    .select('*')
    .eq('country_code', countryCode.toUpperCase())
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) {
    if (isMissingTableError(error)) {
      return { ok: false, code: 'schema_pending', error: SCHEMA_PENDING_MSG, data: [] };
    }
    if (isPermissionDeniedError(error)) {
      return { ok: false, code: 'unauthorized', error: PERMISSION_DENIED_MSG, data: [] };
    }
    return { ok: false, code: 'network', error: error.message, data: [] };
  }
  return { ok: true, data: (data ?? []) as EmergencyContactRecord[] };
}

export interface UpsertFacilityInput {
  id?: string;
  country_code: string;
  name: string;
  facility_type: string;
  ownership?: string | null;
  authority_level?: string | null;
  province: string;
  district: string;
  municipality: string;
  ward?: string | null;
  address?: string | null;
  phone?: string | null;
  official_website?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  emergency_services_verified?: boolean;
  bed_capacity?: number | null;
  departments?: string[];
  specializations?: string[];
  services?: string[];
  external_id_type?: string;
  external_id?: string;
  data_source_id?: string | null;
  verification_status?: FacilityVerificationStatus;
}

export async function upsertFacilityAsAdmin(
  input: UpsertFacilityInput,
  adminUserId: string
): Promise<ServiceResult<{ id: string }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }

  const name = sanitizeSingleLine(input.name);
  const website = input.official_website ? sanitizeExternalUrl(input.official_website) : null;
  if (input.official_website && !website) {
    return { ok: false, code: 'validation', error: 'Official website must use http:// or https://.' };
  }

  const payload = {
    slug: slugifyFacilityName(name, input.external_id || input.district),
    country_code: (input.country_code || 'NP').toUpperCase().slice(0, 2),
    name,
    facility_type: sanitizeSingleLine(input.facility_type),
    ownership: input.ownership ? sanitizeSingleLine(input.ownership) : null,
    authority_level: input.authority_level ? sanitizeSingleLine(input.authority_level) : null,
    province: sanitizeSingleLine(input.province),
    district: sanitizeSingleLine(input.district),
    municipality: sanitizeSingleLine(input.municipality),
    ward: input.ward ? sanitizeSingleLine(input.ward) : null,
    address: input.address ? sanitizeSingleLine(input.address) : null,
    phone: input.phone ? sanitizeSingleLine(input.phone) : null,
    official_website: website,
    latitude: typeof input.latitude === 'number' && Number.isFinite(input.latitude) ? input.latitude : null,
    longitude: typeof input.longitude === 'number' && Number.isFinite(input.longitude) ? input.longitude : null,
    emergency_services_verified: Boolean(input.emergency_services_verified),
    bed_capacity: typeof input.bed_capacity === 'number' && Number.isFinite(input.bed_capacity) ? Math.floor(input.bed_capacity) : null,
    departments: (input.departments ?? []).map(sanitizeSingleLine).filter(Boolean),
    specializations: (input.specializations ?? []).map(sanitizeSingleLine).filter(Boolean),
    data_source_id: input.data_source_id ?? null,
    verification_status: input.verification_status ?? 'unverified',
    last_verified_at: input.verification_status === 'verified' ? new Date().toISOString() : null,
    created_by: adminUserId,
  };

  let facilityId = input.id;
  if (facilityId) {
    const { error } = await supabase
      .from('healthcare_facilities')
      .update(payload)
      .eq('id', facilityId);
    if (error) return { ok: false, code: 'unauthorized', error: error.message };
  } else {
    const { data, error } = await supabase
      .from('healthcare_facilities')
      .insert(payload)
      .select('id')
      .single();
    if (error || !data) {
      return { ok: false, code: 'unauthorized', error: error?.message ?? 'Insert failed.' };
    }
    facilityId = data.id;
  }

  if (input.services && input.services.length > 0 && facilityId) {
    const rows = input.services
      .map(sanitizeSingleLine)
      .filter(Boolean)
      .map((service_name) => ({
        facility_id: facilityId as string,
        service_name,
        is_verified: false,
      }));
    if (rows.length > 0) {
      await supabase
        .from('facility_services')
        .upsert(rows, { onConflict: 'facility_id,service_name' });
    }
  }

  if (input.external_id && facilityId) {
    await supabase.from('facility_identifiers').upsert(
      {
        facility_id: facilityId,
        identifier_type: sanitizeSingleLine(input.external_id_type || 'NHFR'),
        identifier_value: sanitizeSingleLine(input.external_id),
        source_id: input.data_source_id ?? null,
      },
      { onConflict: 'identifier_type,identifier_value' }
    );
  }

  return { ok: true, data: { id: facilityId as string } };
}

export async function updateFacilityVerificationAsAdmin(params: {
  facilityId: string;
  previousStatus: FacilityVerificationStatus;
  newStatus: FacilityVerificationStatus;
  notes?: string;
  adminUserId: string;
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const now = new Date().toISOString();
  const { error } = await supabase
    .from('healthcare_facilities')
    .update({
      verification_status: params.newStatus,
      last_verified_at: params.newStatus === 'verified' ? now : undefined,
    })
    .eq('id', params.facilityId);
  if (error) return { ok: false, code: 'unauthorized', error: error.message };

  await supabase.from('facility_verifications').insert({
    facility_id: params.facilityId,
    previous_status: params.previousStatus,
    new_status: params.newStatus,
    notes: params.notes ? sanitizeSingleLine(params.notes) : null,
    verified_by: params.adminUserId,
    verified_at: now,
  });

  return { ok: true, data: null };
}

export async function setFacilityActiveAsAdmin(params: {
  facilityId: string;
  isActive: boolean;
  reason?: string;
}): Promise<ServiceResult<null>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  const { error } = await supabase
    .from('healthcare_facilities')
    .update({
      is_active: params.isActive,
      deactivated_reason: params.isActive ? null : sanitizeSingleLine(params.reason ?? 'Deactivated by admin'),
    })
    .eq('id', params.facilityId);
  if (error) return { ok: false, code: 'unauthorized', error: error.message };
  return { ok: true, data: null };
}

export async function importFacilitiesBatchAsAdmin(
  rows: readonly ParsedFacilityRow[],
  adminUserId: string,
  dataSourceId: string | null
): Promise<ServiceResult<{ imported: number; failed: number; errors: string[] }>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, code: 'not_configured', error: NOT_CONFIGURED_MSG };
  }
  let imported = 0;
  let failed = 0;
  const errors: string[] = [];

  for (const row of rows) {
    const res = await upsertFacilityAsAdmin(
      {
        country_code: row.country_code,
        name: row.name,
        facility_type: row.facility_type,
        ownership: row.ownership,
        authority_level: row.authority_level,
        province: row.province,
        district: row.district,
        municipality: row.municipality,
        ward: row.ward,
        address: row.address,
        phone: row.phone,
        official_website: row.official_website,
        latitude: row.latitude,
        longitude: row.longitude,
        emergency_services_verified: row.emergency_services_verified,
        bed_capacity: row.bed_capacity,
        services: row.services,
        departments: row.departments,
        specializations: row.specializations,
        external_id_type: row.external_id_type,
        external_id: row.external_id,
        data_source_id: dataSourceId,
        verification_status: 'registered',
      },
      adminUserId
    );
    if (res.ok) {
      imported += 1;
    } else {
      failed += 1;
      errors.push(`Row ${row.rowNumber} (${row.name}): ${res.error ?? 'Unknown error'}`);
    }
  }

  return { ok: true, data: { imported, failed, errors } };
}

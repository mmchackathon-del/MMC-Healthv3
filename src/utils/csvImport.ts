import type { HealthcareFacilityWithDetails } from '../types/database';
import { sanitizeSingleLine } from './validation';
import { sanitizeExternalUrl, slugifyFacilityName } from './facilityUtils';
import { isValidCoordinate } from './geo';

export interface ParsedFacilityRow {
  rowNumber: number;
  country_code: string;
  external_id_type: string;
  external_id: string;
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
  services: string[];
  departments: string[];
  specializations: string[];
  slug: string;
}

export interface CsvImportIssue {
  rowNumber: number;
  name: string;
  kind: 'error' | 'duplicate_in_file' | 'duplicate_existing';
  message: string;
}

export interface CsvImportAnalysis {
  totalRows: number;
  validRows: ParsedFacilityRow[];
  issues: CsvImportIssue[];
}

export const CSV_TEMPLATE_HEADERS = [
  'country_code',
  'external_id_type',
  'external_id',
  'name',
  'facility_type',
  'ownership',
  'authority_level',
  'province',
  'district',
  'municipality',
  'ward',
  'address',
  'phone',
  'official_website',
  'latitude',
  'longitude',
  'emergency_services_verified',
  'bed_capacity',
  'services',
  'departments',
  'specializations',
] as const;

export function buildBlankCsvTemplate(): string {
  return `${CSV_TEMPLATE_HEADERS.join(',')}\n`;
}

/**
 * Parses RFC-4180 CSV text safely handling quoted fields, escaped quotes, and CRLF/LF newlines.
 */
export function parseCsvText(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = input.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

function splitList(raw: string): string[] {
  return raw
    .split(/[;|]/)
    .map((item) => sanitizeSingleLine(item))
    .filter(Boolean);
}

function parseBool(raw: string): boolean {
  const norm = raw.trim().toLowerCase();
  return norm === 'true' || norm === '1' || norm === 'yes';
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : NaN;
}

function normalizeCompositeKey(name: string, district: string, municipality: string): string {
  return `${name.toLowerCase().trim()}|${district.toLowerCase().trim()}|${municipality.toLowerCase().trim()}`;
}

export function analyzeFacilityCsv(
  csvText: string,
  existingFacilities: readonly HealthcareFacilityWithDetails[] = []
): CsvImportAnalysis {
  const table = parseCsvText(csvText);
  if (table.length < 2) {
    return {
      totalRows: 0,
      validRows: [],
      issues: [
        {
          rowNumber: 1,
          name: '',
          kind: 'error',
          message: 'CSV file must include a header row and at least one facility data row.',
        },
      ],
    };
  }

  const headers = table[0].map((h) => h.trim().toLowerCase());
  const indexByHeader: Record<string, number> = {};
  headers.forEach((h, idx) => {
    indexByHeader[h] = idx;
  });

  const requiredHeaders = ['name', 'facility_type', 'province', 'district', 'municipality'];
  const missing = requiredHeaders.filter((h) => indexByHeader[h] === undefined);
  if (missing.length > 0) {
    return {
      totalRows: table.length - 1,
      validRows: [],
      issues: [
        {
          rowNumber: 1,
          name: '',
          kind: 'error',
          message: `Missing required CSV columns: ${missing.join(', ')}.`,
        },
      ],
    };
  }

  const getCell = (cells: string[], col: string): string => {
    const idx = indexByHeader[col];
    return idx === undefined ? '' : (cells[idx] ?? '').trim();
  };

  const existingExternalIds = new Set<string>();
  const existingCompositeKeys = new Set<string>();

  for (const existing of existingFacilities) {
    existingCompositeKeys.add(
      normalizeCompositeKey(existing.name, existing.district, existing.municipality)
    );
    for (const id of existing.identifiers) {
      if (id.identifier_value) {
        existingExternalIds.add(
          `${id.identifier_type.toLowerCase()}:${id.identifier_value.toLowerCase()}`
        );
      }
    }
  }

  const seenExternalIds = new Set<string>();
  const seenCompositeKeys = new Set<string>();
  const validRows: ParsedFacilityRow[] = [];
  const issues: CsvImportIssue[] = [];

  for (let i = 1; i < table.length; i += 1) {
    const rowNumber = i + 1;
    const cells = table[i];
    const name = sanitizeSingleLine(getCell(cells, 'name'));
    const facility_type = sanitizeSingleLine(getCell(cells, 'facility_type'));
    const province = sanitizeSingleLine(getCell(cells, 'province'));
    const district = sanitizeSingleLine(getCell(cells, 'district'));
    const municipality = sanitizeSingleLine(getCell(cells, 'municipality'));
    const country_code = (getCell(cells, 'country_code') || 'NP').toUpperCase().slice(0, 2);
    const external_id_type = sanitizeSingleLine(getCell(cells, 'external_id_type')) || 'NHFR';
    const external_id = sanitizeSingleLine(getCell(cells, 'external_id'));

    const rowErrors: string[] = [];
    if (!name) rowErrors.push('Facility name is required.');
    if (!facility_type) rowErrors.push('Facility type is required.');
    if (!province) rowErrors.push('Province is required.');
    if (!district) rowErrors.push('District is required.');
    if (!municipality) rowErrors.push('Municipality is required.');

    const rawLat = getCell(cells, 'latitude');
    const rawLng = getCell(cells, 'longitude');
    const latitude = parseOptionalNumber(rawLat);
    const longitude = parseOptionalNumber(rawLng);

    if ((rawLat && !rawLng) || (!rawLat && rawLng)) {
      rowErrors.push('Both latitude and longitude must be provided together.');
    } else if (rawLat && rawLng) {
      if (!isValidCoordinate(latitude, longitude)) {
        rowErrors.push('Coordinates are out of valid range (-90..90, -180..180).');
      }
    }

    const rawWebsite = getCell(cells, 'official_website');
    const official_website = rawWebsite ? sanitizeExternalUrl(rawWebsite) : null;
    if (rawWebsite && !official_website) {
      rowErrors.push('Official website must be a valid http:// or https:// URL.');
    }

    const rawBeds = getCell(cells, 'bed_capacity');
    const bedNum = parseOptionalNumber(rawBeds);
    if (rawBeds && (!Number.isInteger(bedNum) || (bedNum as number) < 0)) {
      rowErrors.push('Bed capacity must be a non-negative integer.');
    }

    if (rowErrors.length > 0) {
      issues.push({
        rowNumber,
        name,
        kind: 'error',
        message: rowErrors.join(' '),
      });
      continue;
    }

    const extKey = external_id ? `${external_id_type.toLowerCase()}:${external_id.toLowerCase()}` : '';
    const compKey = normalizeCompositeKey(name, district, municipality);

    if (
      (extKey && existingExternalIds.has(extKey)) ||
      existingCompositeKeys.has(compKey)
    ) {
      issues.push({
        rowNumber,
        name,
        kind: 'duplicate_existing',
        message: extKey && existingExternalIds.has(extKey)
          ? `Duplicate of existing facility identifier ${external_id_type}:${external_id}.`
          : `Duplicate of existing facility "${name}" in ${municipality}, ${district}.`,
      });
      continue;
    }

    if ((extKey && seenExternalIds.has(extKey)) || seenCompositeKeys.has(compKey)) {
      issues.push({
        rowNumber,
        name,
        kind: 'duplicate_in_file',
        message: extKey && seenExternalIds.has(extKey)
          ? `Duplicate identifier ${external_id_type}:${external_id} appears earlier in this CSV.`
          : `Duplicate facility "${name}" (${municipality}, ${district}) appears earlier in this CSV.`,
      });
      continue;
    }

    if (extKey) seenExternalIds.add(extKey);
    seenCompositeKeys.add(compKey);

    validRows.push({
      rowNumber,
      country_code,
      external_id_type,
      external_id,
      name,
      facility_type,
      ownership: sanitizeSingleLine(getCell(cells, 'ownership')) || null,
      authority_level: sanitizeSingleLine(getCell(cells, 'authority_level')) || null,
      province,
      district,
      municipality,
      ward: sanitizeSingleLine(getCell(cells, 'ward')) || null,
      address: sanitizeSingleLine(getCell(cells, 'address')) || null,
      phone: sanitizeSingleLine(getCell(cells, 'phone')) || null,
      official_website,
      latitude: Number.isNaN(latitude) ? null : latitude,
      longitude: Number.isNaN(longitude) ? null : longitude,
      emergency_services_verified: parseBool(getCell(cells, 'emergency_services_verified')),
      bed_capacity: bedNum !== null && Number.isFinite(bedNum) ? Math.floor(bedNum) : null,
      services: splitList(getCell(cells, 'services')),
      departments: splitList(getCell(cells, 'departments')),
      specializations: splitList(getCell(cells, 'specializations')),
      slug: slugifyFacilityName(name, external_id || district),
    });
  }

  return {
    totalRows: table.length - 1,
    validRows,
    issues,
  };
}

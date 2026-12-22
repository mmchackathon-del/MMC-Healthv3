import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDataSources,
  fetchHealthcareFacilities,
  importFacilitiesBatchAsAdmin,
  setFacilityActiveAsAdmin,
  updateFacilityVerificationAsAdmin,
  upsertFacilityAsAdmin,
  type UpsertFacilityInput,
} from '../../lib/hospitalService';
import type {
  FacilityDataSourceRecord,
  HealthcareFacilityWithDetails,
} from '../../types/database';
import { NEPAL_PROVINCES } from '../../types/database';
import {
  analyzeFacilityCsv,
  buildBlankCsvTemplate,
  type CsvImportAnalysis,
} from '../../utils/csvImport';
import { Button } from '../ui/Button';
import { SupabaseNotice } from '../shared/SupabaseNotice';

const EMPTY_FORM: UpsertFacilityInput = {
  country_code: 'NP',
  name: '',
  facility_type: '',
  ownership: '',
  authority_level: '',
  province: '',
  district: '',
  municipality: '',
  ward: '',
  address: '',
  phone: '',
  official_website: '',
  latitude: null,
  longitude: null,
  emergency_services_verified: false,
  bed_capacity: null,
  departments: [],
  specializations: [],
  services: [],
  external_id_type: 'NHFR',
  external_id: '',
  data_source_id: null,
  verification_status: 'unverified',
};

export function AdminHospitalsPanel() {
  const { p3, pushToast } = useApp();
  const { configured, user } = useAuth();
  const [subTab, setSubTab] = useState<'list' | 'import' | 'form'>('list');
  const [facilities, setFacilities] = useState<HealthcareFacilityWithDetails[]>([]);
  const [sources, setSources] = useState<FacilityDataSourceRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Add/Edit form state
  const [form, setForm] = useState<UpsertFacilityInput>(EMPTY_FORM);
  const [servicesText, setServicesText] = useState('');
  const [departmentsText, setDepartmentsText] = useState('');
  const [specializationsText, setSpecializationsText] = useState('');
  const [saving, setSaving] = useState(false);

  // CSV Import state
  const [csvAnalysis, setCsvAnalysis] = useState<CsvImportAnalysis | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState('');

  const refresh = async () => {
    if (!configured) return;
    setLoading(true);
    try {
      const [facRes, srcRes] = await Promise.all([
        fetchHealthcareFacilities({ includeInactive: true }),
        fetchDataSources(),
      ]);
      if (facRes.ok && facRes.data) setFacilities(facRes.data);
      if (srcRes.ok && srcRes.data) setSources(srcRes.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [configured]);

  const handleDownloadTemplate = () => {
    const csv = buildBlankCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'swasthyasetu-facilities-template.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCsvFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportSummary('');
    const text = await file.text();
    setCsvAnalysis(analyzeFacilityCsv(text, facilities));
  };

  const handleCommitImport = async () => {
    if (!csvAnalysis || csvAnalysis.validRows.length === 0 || !user || !configured) return;
    setImporting(true);
    try {
      const nhfrSource = sources.find((s) => s.source_key === 'nhfr-mohp-nepal') ?? sources[0] ?? null;
      const res = await importFacilitiesBatchAsAdmin(
        csvAnalysis.validRows,
        user.id,
        nhfrSource?.id ?? null
      );
      if (res.ok && res.data) {
        setImportSummary(`Imported ${res.data.imported} records. Failed: ${res.data.failed}.`);
        pushToast({
          title: `Imported ${res.data.imported} facilities`,
          tone: res.data.failed > 0 ? 'info' : 'success',
        });
        await refresh();
      } else {
        pushToast({ title: res.error ?? 'Import failed', tone: 'error' });
      }
    } finally {
      setImporting(false);
    }
  };

  const openEdit = (facility: HealthcareFacilityWithDetails) => {
    const firstId = facility.identifiers[0];
    setForm({
      id: facility.id,
      country_code: facility.country_code,
      name: facility.name,
      facility_type: facility.facility_type,
      ownership: facility.ownership ?? '',
      authority_level: facility.authority_level ?? '',
      province: facility.province,
      district: facility.district,
      municipality: facility.municipality,
      ward: facility.ward ?? '',
      address: facility.address ?? '',
      phone: facility.phone ?? '',
      official_website: facility.official_website ?? '',
      latitude: facility.latitude,
      longitude: facility.longitude,
      emergency_services_verified: facility.emergency_services_verified,
      bed_capacity: facility.bed_capacity,
      data_source_id: facility.data_source_id,
      verification_status: facility.verification_status,
      external_id_type: firstId?.identifier_type ?? 'NHFR',
      external_id: firstId?.identifier_value ?? '',
    });
    setServicesText(facility.services.map((s) => s.service_name).join('; '));
    setDepartmentsText(facility.departments.join('; '));
    setSpecializationsText(facility.specializations.join('; '));
    setSubTab('form');
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !configured) return;
    setSaving(true);
    try {
      const splitSemi = (s: string) =>
        s
          .split(';')
          .map((item) => item.trim())
          .filter(Boolean);
      const res = await upsertFacilityAsAdmin(
        {
          ...form,
          services: splitSemi(servicesText),
          departments: splitSemi(departmentsText),
          specializations: splitSemi(specializationsText),
        },
        user.id
      );
      if (res.ok) {
        pushToast({ title: 'Facility saved', tone: 'success' });
        setForm(EMPTY_FORM);
        setServicesText('');
        setDepartmentsText('');
        setSpecializationsText('');
        setSubTab('list');
        await refresh();
      } else {
        pushToast({ title: res.error ?? 'Could not save facility', tone: 'error' });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-ink">{p3.admin.title}</h2>
          <p className="mt-1 text-sm text-ink-muted">{p3.admin.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant={subTab === 'list' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setSubTab('list')}
          >
            {p3.admin.listTab}
          </Button>
          <Button
            type="button"
            variant={subTab === 'import' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setSubTab('import')}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>{p3.admin.importCsvTab}</span>
          </Button>
          <Button
            type="button"
            variant={subTab === 'form' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setForm(EMPTY_FORM);
              setServicesText('');
              setDepartmentsText('');
              setSpecializationsText('');
              setSubTab('form');
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{p3.admin.addFacility}</span>
          </Button>
        </div>
      </div>

      <SupabaseNotice compact />

      {subTab === 'import' ? (
        <section className="space-y-5 rounded-xl border border-border bg-surface p-6">
          <p className="text-sm leading-relaxed text-ink-muted">{p3.admin.csvHelp}</p>
          {!configured ? (
            <p className="rounded-lg border border-warning/35 bg-warning-soft px-4 py-3 text-sm text-ink">
              {p3.admin.importReadOnlyNote}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" size="md" onClick={handleDownloadTemplate}>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{p3.admin.downloadTemplate}</span>
            </Button>

            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-on-brand hover:bg-brand-hover cc-transition">
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{p3.admin.uploadCsvLabel}</span>
              <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} className="sr-only" />
            </label>
          </div>

          {csvAnalysis ? (
            <div className="space-y-4 border-t border-border pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-ink">{p3.admin.previewTitle}</h3>
                <div className="flex flex-wrap gap-4 text-sm tabular-nums">
                  <span className="font-semibold text-success">
                    {p3.admin.validRowsLabel}: {csvAnalysis.validRows.length}
                  </span>
                  <span className="font-semibold text-warning">
                    {p3.admin.issuesLabel}: {csvAnalysis.issues.length}
                  </span>
                </div>
              </div>

              {csvAnalysis.issues.length > 0 ? (
                <ul className="max-h-64 space-y-2 overflow-y-auto rounded-lg border border-border bg-canvas p-3 text-xs">
                  {csvAnalysis.issues.map((issue, idx) => (
                    <li key={`${issue.rowNumber}-${idx}`} className="flex items-start gap-2 text-ink-secondary">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                      <span>
                        <strong className="text-ink">Row {issue.rowNumber}</strong>
                        {issue.name ? ` (${issue.name})` : ''}: {issue.message}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}

              {csvAnalysis.validRows.length > 0 ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    disabled={!configured || !user || importing}
                    onClick={handleCommitImport}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{p3.admin.commitImportButton}</span>
                  </Button>
                  {importSummary ? (
                    <span className="text-sm font-medium text-success">{importSummary}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : subTab === 'form' ? (
        <form onSubmit={handleSaveForm} className="space-y-4 rounded-xl border border-border bg-surface p-6">
          <h3 className="text-lg font-semibold text-ink">
            {form.id ? p3.admin.editFacility : p3.admin.addFacility}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.name} *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.facilityType} *</label>
              <input required value={form.facility_type} onChange={(e) => setForm({ ...form, facility_type: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.countryCode}</label>
              <input maxLength={2} value={form.country_code} onChange={(e) => setForm({ ...form, country_code: e.target.value.toUpperCase() })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.province} *</label>
              <select required value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink">
                <option value="">Select</option>
                {NEPAL_PROVINCES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.district} *</label>
              <input required value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.municipality} *</label>
              <input required value={form.municipality} onChange={(e) => setForm({ ...form, municipality: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.address}</label>
              <input value={form.address ?? ''} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.phone}</label>
              <input value={form.phone ?? ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.officialWebsite}</label>
              <input type="url" value={form.official_website ?? ''} onChange={(e) => setForm({ ...form, official_website: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.latitude}</label>
              <input type="number" step="any" value={form.latitude ?? ''} onChange={(e) => setForm({ ...form, latitude: e.target.value === '' ? null : Number(e.target.value) })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.longitude}</label>
              <input type="number" step="any" value={form.longitude ?? ''} onChange={(e) => setForm({ ...form, longitude: e.target.value === '' ? null : Number(e.target.value) })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.bedCapacity}</label>
              <input type="number" min="0" value={form.bed_capacity ?? ''} onChange={(e) => setForm({ ...form, bed_capacity: e.target.value === '' ? null : Number(e.target.value) })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.externalIdType}</label>
              <input value={form.external_id_type ?? 'NHFR'} onChange={(e) => setForm({ ...form, external_id_type: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.externalId}</label>
              <input value={form.external_id ?? ''} onChange={(e) => setForm({ ...form, external_id: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.ownership}</label>
              <input value={form.ownership ?? ''} onChange={(e) => setForm({ ...form, ownership: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.services}</label>
              <input value={servicesText} onChange={(e) => setServicesText(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.departments}</label>
              <input value={departmentsText} onChange={(e) => setDepartmentsText(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink-secondary">{p3.admin.fields.specializations}</label>
              <input value={specializationsText} onChange={(e) => setSpecializationsText(e.target.value)} className="mt-1 min-h-10 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink" />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 pt-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={Boolean(form.emergency_services_verified)}
              onChange={(e) => setForm({ ...form, emergency_services_verified: e.target.checked })}
              className="h-4 w-4 accent-brand"
            />
            <span>{p3.admin.fields.emergencyVerified}</span>
          </label>

          <div className="flex flex-wrap gap-3 border-t border-border pt-4">
            <Button type="submit" variant="primary" disabled={!configured || !user || saving}>
              {p3.admin.saveFacilityButton}
            </Button>
            <Button type="button" variant="outline" onClick={() => setSubTab('list')}>
              {p3.admin.cancelButton}
            </Button>
          </div>
        </form>
      ) : (
        <section className="rounded-xl border border-border bg-surface p-6">
          {loading ? (
            <p className="text-sm text-ink-muted">Loading records...</p>
          ) : facilities.length === 0 ? (
            <p className="text-sm text-ink-muted">{p3.admin.noFacilitiesYet}</p>
          ) : (
            <div className="space-y-3">
              {facilities.map((facility) => (
                <div
                  key={facility.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-canvas p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {facility.name}{' '}
                      {!facility.is_active ? (
                        <span className="ml-2 text-xs font-medium text-warning">({p3.admin.inactiveBadge})</span>
                      ) : null}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {facility.facility_type} · {facility.municipality}, {facility.district} · {facility.verification_status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEdit(facility)}>
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{p3.admin.editFacility}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!user}
                      onClick={async () => {
                        if (!user) return;
                        const nextStatus = facility.verification_status === 'verified' ? 'unverified' : 'verified';
                        const res = await updateFacilityVerificationAsAdmin({
                          facilityId: facility.id,
                          previousStatus: facility.verification_status,
                          newStatus: nextStatus,
                          adminUserId: user.id,
                        });
                        if (res.ok) await refresh();
                      }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {facility.verification_status === 'verified'
                          ? p3.admin.markUnverified
                          : p3.admin.markVerified}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const res = await setFacilityActiveAsAdmin({
                          facilityId: facility.id,
                          isActive: !facility.is_active,
                        });
                        if (res.ok) await refresh();
                      }}
                    >
                      {facility.is_active ? p3.admin.deactivate : p3.admin.reactivate}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}

import { lazy, Suspense, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchFacilityBySlugOrId } from '../lib/hospitalService';
import type { HealthcareFacilityWithDetails } from '../types/database';
import { sanitizeExternalUrl, sanitizePhoneHref } from '../utils/facilityUtils';
import { buildDirectionsUrl, isValidCoordinate } from '../utils/geo';
import { AppLink } from '../components/ui/Button';
import { LoadingState } from '../components/ui/Feedback';
import { SupabaseNotice } from '../components/shared/SupabaseNotice';
import { MapErrorBoundary } from '../components/hospitals/MapErrorBoundary';
const HospitalMap = lazy(() => import('../components/hospitals/HospitalMap'));

export function HospitalDetailPage({ slug }: { slug: string }) {
  const { p3, language } = useApp();
  const [loading, setLoading] = useState(true);
  const [facility, setFacility] = useState<HealthcareFacilityWithDetails | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchFacilityBySlugOrId(slug)
      .then((res) => {
        if (!active) return;
        setFacility(res.ok ? (res.data ?? null) : null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Loading facility details..." />
      </div>
    );
  }

  if (!facility) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
        <AppLink to="/hospitals" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{p3.detail.backToDirectory}</span>
        </AppLink>
        <div className="mt-6 rounded-xl border border-border bg-surface p-8">
          <h1 className="font-display text-2xl font-bold text-ink">{p3.detail.notFoundTitle}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">{p3.detail.notFoundBody}</p>
          <div className="mt-5">
            <SupabaseNotice compact />
          </div>
        </div>
      </div>
    );
  }

  const telHref = sanitizePhoneHref(facility.phone);
  const webHref = sanitizeExternalUrl(facility.official_website);
  const hasCoords = isValidCoordinate(facility.latitude, facility.longitude);
  const directionsUrl = buildDirectionsUrl({
    latitude: facility.latitude,
    longitude: facility.longitude,
    name: facility.name,
    address: facility.address,
    municipality: facility.municipality,
    countryCode: facility.country_code,
  });

  const formatDate = (iso: string | null) =>
    iso
      ? new Date(iso).toLocaleDateString(language === 'ne' ? 'ne-NP' : 'en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : p3.detail.notVerifiedYet;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <AppLink to="/hospitals" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>{p3.detail.backToDirectory}</span>
      </AppLink>

      <header className="mt-5 border-b border-border pb-6">
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
          <span className="text-brand">{facility.facility_type}</span>
          <span aria-hidden="true" className="text-ink-subtle">·</span>
          <span className={facility.verification_status === 'verified' ? 'inline-flex items-center gap-1 text-success' : 'text-ink-muted'}>
            {facility.verification_status === 'verified' ? (
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : null}
            <span>
              {facility.verification_status === 'verified'
                ? p3.directory.statusVerified
                : facility.verification_status === 'registered'
                  ? p3.directory.statusRegistered
                  : facility.verification_status === 'disputed'
                    ? p3.directory.statusDisputed
                    : p3.directory.statusUnverified}
            </span>
          </span>
          {facility.emergency_services_verified ? (
            <>
              <span aria-hidden="true" className="text-ink-subtle">·</span>
              <span className="text-emergency">{p3.directory.emergencyVerifiedBadge}</span>
            </>
          ) : null}
        </div>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          {facility.name}
        </h1>
        <p className="mt-2 flex items-start gap-2 text-base text-ink-muted">
          <MapPin className="mt-1 h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
          <span>
            {[facility.address, facility.ward ? `Ward ${facility.ward}` : '', facility.municipality, facility.district, facility.province]
              .filter(Boolean)
              .join(', ')}
          </span>
        </p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink">{p3.detail.contactHeading}</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <span className="text-ink-muted">Phone</span>
                {telHref ? (
                  <a href={telHref} className="inline-flex items-center gap-1.5 font-semibold text-success hover:underline">
                    <PhoneCall className="h-4 w-4" aria-hidden="true" />
                    <span>{facility.phone}</span>
                  </a>
                ) : (
                  <span className="text-ink-muted">{p3.detail.noPhone}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-ink-muted">Website</span>
                {webHref ? (
                  <a
                    href={webHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"
                  >
                    <Globe className="h-4 w-4" aria-hidden="true" />
                    <span>{p3.detail.officialWebsite}</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-ink-muted">{p3.detail.noWebsite}</span>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="text-lg font-semibold text-ink">{p3.detail.servicesHeading}</h2>
            {facility.services.length > 0 ? (
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {facility.services.map((s) => (
                  <li key={s.id} className="rounded-lg border border-border bg-canvas px-3.5 py-2 text-sm text-ink">
                    {s.service_name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">{p3.detail.noServices}</p>
            )}
          </section>

          <section className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">{p3.detail.departmentsHeading}</h2>
              {facility.departments.length > 0 ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
                  {facility.departments.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-muted">{p3.detail.noDepartments}</p>
              )}
            </div>
            <div className="rounded-xl border border-border bg-surface p-6">
              <h2 className="text-base font-semibold text-ink">{p3.detail.specializationsHeading}</h2>
              {facility.specializations.length > 0 ? (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
                  {facility.specializations.map((sp) => (
                    <li key={sp}>{sp}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-muted">{p3.directory.unavailable}</p>
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-border bg-surface p-5">
            <h2 className="mb-3 text-lg font-semibold text-ink">{p3.detail.locationHeading}</h2>
            {hasCoords ? (
              <MapErrorBoundary title={p3.directory.mapFallbackTitle} body={p3.directory.mapFallbackBody}>
                <Suspense fallback={<LoadingState label="Loading map..." />}>
                  <HospitalMap
                    facilities={[facility]}
                    heightClass="h-[300px]"
                    defaultZoom={15}
                    selectedId={facility.id}
                  />
                </Suspense>
              </MapErrorBoundary>
            ) : (
              <p className="rounded-lg border border-border bg-canvas p-4 text-sm text-ink-muted">
                {p3.detail.noCoords}
              </p>
            )}
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 text-sm font-medium text-on-brand hover:bg-brand-hover cc-transition"
            >
              <span>{p3.detail.openDirections}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </section>

          <section className="rounded-xl border border-border bg-surface p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{p3.detail.facilityInfoHeading}</span>
            </h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{p3.detail.ownershipLabel}</dt>
                <dd className="font-medium text-ink">{facility.ownership ?? p3.directory.unavailable}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{p3.detail.authorityLabel}</dt>
                <dd className="font-medium text-ink">{facility.authority_level ?? p3.directory.unavailable}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-ink-muted">{p3.detail.bedsLabel}</dt>
                <dd className="font-medium text-ink tabular-nums">
                  {facility.bed_capacity !== null ? facility.bed_capacity : p3.directory.unavailable}
                </dd>
              </div>
              {facility.identifiers.length > 0 ? (
                <div className="border-t border-border pt-2.5">
                  <dt className="text-xs font-medium text-ink-muted">{p3.detail.identifiersLabel}</dt>
                  <dd className="mt-1 space-y-1">
                    {facility.identifiers.map((id) => (
                      <span key={id.id} className="block font-mono text-xs text-ink">
                        {id.identifier_type}: {id.identifier_value}
                      </span>
                    ))}
                  </dd>
                </div>
              ) : null}
              <div className="border-t border-border pt-2.5 text-xs text-ink-muted">
                <p>
                  {p3.detail.lastVerifiedLabel} <span className="text-ink">{formatDate(facility.last_verified_at)}</span>
                </p>
                <p className="mt-1">
                  {p3.detail.lastUpdatedLabel} <span className="text-ink">{formatDate(facility.updated_at)}</span>
                </p>
                {facility.data_source ? (
                  <p className="mt-1">
                    Source: <span className="text-ink">{facility.data_source.name}</span>
                  </p>
                ) : null}
              </div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}

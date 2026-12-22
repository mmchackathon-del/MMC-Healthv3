import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Loader2,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  ShieldCheck,
  Stethoscope,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { fetchVerifiedDoctors } from '../lib/doctorAppointmentService';
import { fetchHealthcareFacilities } from '../lib/hospitalService';
import type {
  ConsultationMethod,
  DoctorProfileRecord,
  HealthcareFacilityWithDetails,
} from '../types/database';
import {
  attachDoctorDistances,
  filterDoctors,
  getDoctorFacetOptions,
  sortDoctors,
  type DoctorSortOption,
} from '../utils/appointmentUtils';
import {
  isNearbySearchIntent,
  MAX_DISTANCE_OPTIONS_KM,
  sanitizeExternalUrl,
} from '../utils/facilityUtils';
import { formatDistanceKm, type GeoCoordinates } from '../utils/geo';
import { getInitials } from '../utils/authValidation';
import { AppLink, Button } from '../components/ui/Button';
import { LoadingState } from '../components/ui/Feedback';
import { AccessibleModal } from '../components/ui/Overlay';
import { SupabaseNotice } from '../components/shared/SupabaseNotice';

export function DoctorsPage() {
  const { p3, p4, language } = useApp();
  const [loading, setLoading] = useState(true);
  const [doctors, setDoctors] = useState<DoctorProfileRecord[]>([]);
  const [facilities, setFacilities] = useState<HealthcareFacilityWithDetails[]>([]);
  const [schemaPending, setSchemaPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [query, setQuery] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [hospital, setHospital] = useState('');
  const [location, setLocation] = useState('');
  const [method, setMethod] = useState<'' | ConsultationMethod>('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<DoctorSortOption>('name_asc');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);

  // Ephemeral browser geolocation (never saved to DB or localStorage)
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locatingLocation, setLocatingLocation] = useState(false);
  const [userLocation, setUserLocation] = useState<GeoCoordinates | null>(null);
  const [locationError, setLocationError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchVerifiedDoctors(), fetchHealthcareFacilities()])
      .then(([docRes, facRes]) => {
        if (!active) return;
        if (docRes.ok && docRes.data) {
          setDoctors(docRes.data);
          setSchemaPending(false);
          setErrorMsg('');
        } else if (docRes.code === 'schema_pending') {
          setDoctors([]);
          setSchemaPending(true);
          setErrorMsg('');
        } else if (docRes.code !== 'not_configured') {
          setDoctors([]);
          setErrorMsg(docRes.error ?? 'Unable to load doctors.');
        }
        if (facRes.ok && facRes.data) {
          setFacilities(facRes.data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const facets = useMemo(() => getDoctorFacetOptions(doctors), [doctors]);
  const withDistances = useMemo(
    () => attachDoctorDistances(doctors, facilities, userLocation),
    [doctors, facilities, userLocation]
  );
  const nearbyIntent = useMemo(() => isNearbySearchIntent(query), [query]);
  const effectiveSortBy: DoctorSortOption =
    nearbyIntent && userLocation ? 'distance' : sortBy;

  const filtered = useMemo(() => {
    const list = filterDoctors(withDistances, {
      query: nearbyIntent ? '' : query,
      specialization,
      hospital,
      location,
      method,
      availableOnly,
      maxDistanceKm: userLocation ? maxDistanceKm : null,
    });
    return sortDoctors(list, effectiveSortBy);
  }, [
    withDistances,
    nearbyIntent,
    query,
    specialization,
    hospital,
    location,
    method,
    availableOnly,
    userLocation,
    maxDistanceKm,
    effectiveSortBy,
  ]);

  const withCoordsCount = useMemo(
    () =>
      userLocation
        ? filtered.filter((d) => typeof d.distanceKm === 'number' && Number.isFinite(d.distanceKm)).length
        : 0,
    [userLocation, filtered]
  );

  const hasFilters = Boolean(
    query || specialization || hospital || location || method || availableOnly || maxDistanceKm
  );

  const resetFilters = () => {
    setQuery('');
    setSpecialization('');
    setHospital('');
    setLocation('');
    setMethod('');
    setAvailableOnly(false);
    setMaxDistanceKm(null);
  };

  const handleClearLocation = () => {
    setUserLocation(null);
    setMaxDistanceKm(null);
    setLocationError('');
    if (sortBy === 'distance') setSortBy('name_asc');
  };

  const handleRequestLocation = () => {
    setLocationModalOpen(false);
    setLocationError('');
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationError(p3.directory.locationUnsupportedError);
      return;
    }
    setLocatingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setSortBy('distance');
        setLocatingLocation(false);
      },
      () => {
        setLocatingLocation(false);
        setLocationError(p3.directory.locationDeniedError);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const findNearbyDoctorsLabel =
    language === 'ne' ? 'नजिकका डाक्टर खोज्नुहोस्' : 'Find Nearby Doctors';

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-5 border-b border-border pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-teal">{p4.directory.eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {p4.directory.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">{p4.directory.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {userLocation ? (
            <Button type="button" variant="outline" size="md" onClick={handleClearLocation}>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{p3.directory.clearLocation}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={locatingLocation}
              onClick={() => setLocationModalOpen(true)}
            >
              {locatingLocation ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{locatingLocation ? p3.directory.locatingLocation : findNearbyDoctorsLabel}</span>
            </Button>
          )}
          <AppLink to="/appointments" variant="outline" size="md">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            <span>{p4.directory.myAppointmentsCta}</span>
          </AppLink>
          <AppLink to="/register" variant="primary" size="md">
            <Stethoscope className="h-4 w-4" aria-hidden="true" />
            <span>{p4.directory.doctorRegisterCta}</span>
          </AppLink>
        </div>
      </header>

      <div className="mt-6 space-y-4">
        <SupabaseNotice compact />

        {locationError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-ink"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>{locationError}</span>
          </div>
        ) : null}

        {locatingLocation ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-ink"
          >
            <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" aria-hidden="true" />
            <span>{p3.directory.locatingLocation}</span>
          </div>
        ) : null}

        {userLocation ? (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-col gap-3 rounded-xl border border-teal/35 bg-teal-soft px-4 py-3.5 text-sm text-ink lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="flex items-start gap-2.5">
              <LocateFixed className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
              <div>
                <p className="font-medium text-ink">{p3.directory.locationActiveLabel}</p>
                <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                  {p3.directory.coordsReadoutPrefix} {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                  {' · '}
                  {withCoordsCount} / {filtered.length} {p3.directory.coordsMappedSummary}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="doctor-nearby-radius" className="text-xs font-medium text-ink-secondary">
                {p3.directory.radiusLabel}:
              </label>
              <select
                id="doctor-nearby-radius"
                value={maxDistanceKm ?? ''}
                onChange={(e) => {
                  const raw = e.target.value;
                  setMaxDistanceKm(raw ? Number(raw) : null);
                }}
                className="min-h-9 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs font-medium text-ink"
              >
                <option value="">{p3.directory.allDistancesOption}</option>
                {MAX_DISTANCE_OPTIONS_KM.map((km) => (
                  <option key={km} value={km}>
                    {language === 'ne' ? `${km} कि.मि. भित्र` : `Within ${km} km`}
                  </option>
                ))}
              </select>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={locatingLocation}
                onClick={handleRequestLocation}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${locatingLocation ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{p3.directory.refreshLocation}</span>
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={handleClearLocation}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{p3.directory.clearLocation}</span>
              </Button>
            </div>
          </div>
        ) : null}

        {nearbyIntent ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-ink"
          >
            <span>
              {userLocation ? p3.directory.nearbySearchActiveHint : p3.directory.nearbySearchPrompt}
            </span>
            {!userLocation ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={locatingLocation}
                onClick={() => setLocationModalOpen(true)}
              >
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{findNearbyDoctorsLabel}</span>
              </Button>
            ) : null}
          </div>
        ) : null}

        {schemaPending ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-brand/30 bg-brand-soft p-4 text-sm text-ink"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
            <span>{p4.directory.schemaPendingNotice}</span>
          </div>
        ) : null}

        {errorMsg ? (
          <div role="alert" className="rounded-xl border border-emergency/35 bg-emergency-soft p-4 text-sm text-ink">
            {errorMsg}
          </div>
        ) : null}
      </div>

      {/* Filters */}
      <section aria-label={p4.directory.searchLabel} className="mt-6 rounded-xl border border-border bg-surface p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="doctor-search" className="block text-xs font-semibold text-ink-secondary">
              {p4.directory.searchLabel}
            </label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                id="doctor-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={p4.directory.searchPlaceholder}
                className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas pl-10 pr-3 text-sm text-ink"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="doctor-spec" className="block text-xs font-semibold text-ink-secondary">
              {p4.directory.specializationLabel}
            </label>
            <select
              id="doctor-spec"
              value={specialization}
              onChange={(e) => setSpecialization(e.target.value)}
              disabled={facets.specializations.length === 0}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted"
            >
              <option value="">{p4.directory.allOption}</option>
              {facets.specializations.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="doctor-method" className="block text-xs font-semibold text-ink-secondary">
              {p4.directory.methodLabel}
            </label>
            <select
              id="doctor-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as '' | ConsultationMethod)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="">{p4.directory.allOption}</option>
              <option value="in_person">{p4.directory.methodInPerson}</option>
              <option value="remote">{p4.directory.methodRemote}</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="doctor-hosp" className="block text-xs font-semibold text-ink-secondary">
              {p4.directory.hospitalLabel}
            </label>
            <select
              id="doctor-hosp"
              value={hospital}
              onChange={(e) => setHospital(e.target.value)}
              disabled={facets.hospitals.length === 0}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted"
            >
              <option value="">{p4.directory.allOption}</option>
              {facets.hospitals.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="doctor-loc" className="block text-xs font-semibold text-ink-secondary">
              {p4.directory.locationLabel}
            </label>
            <select
              id="doctor-loc"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              disabled={facets.locations.length === 0}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-muted"
            >
              <option value="">{p4.directory.allOption}</option>
              {facets.locations.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="doctor-sort" className="block text-xs font-semibold text-ink-secondary">
              {p3.directory.sortLabel}
            </label>
            <select
              id="doctor-sort"
              value={effectiveSortBy}
              onChange={(e) => {
                const next = e.target.value as DoctorSortOption;
                if (next === 'distance' && !userLocation) {
                  setLocationModalOpen(true);
                  return;
                }
                setSortBy(next);
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="name_asc">{p3.directory.sortNameAsc}</option>
              <option value="distance">{p3.directory.sortDistance}</option>
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              <span>{p4.directory.availableOnlyLabel}</span>
            </label>
          </div>
        </div>

        {hasFilters ? (
          <div className="mt-4 border-t border-border pt-3">
            <button
              type="button"
              onClick={resetFilters}
              className="text-sm font-medium text-brand hover:underline cursor-pointer"
            >
              {p4.directory.clearFilters}
            </button>
          </div>
        ) : null}
      </section>

      {/* Results */}
      <div className="mt-6">
        {loading ? (
          <LoadingState label="Loading verified doctors..." />
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center sm:p-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-soft text-teal">
              <Stethoscope className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">{p4.directory.emptyTitle}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
              {hasFilters ? p4.directory.emptyFilteredBody : p4.directory.emptyBody}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {hasFilters ? (
                <Button type="button" variant="outline" size="md" onClick={resetFilters}>
                  {p4.directory.clearFilters}
                </Button>
              ) : null}
              <AppLink to="/hospitals" variant="outline" size="md">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                <span>Hospitals</span>
              </AppLink>
              <AppLink to="/register" variant="primary" size="md">
                {p4.directory.doctorRegisterCta}
              </AppLink>
            </div>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm font-medium text-ink-secondary tabular-nums">
              {filtered.length} {p4.directory.resultsCount}
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((doc) => {
                const slug = doc.slug || doc.user_id;
                const photoUrl = sanitizeExternalUrl(doc.photo_url);
                const methods = doc.consultation_methods ?? ['in_person'];
                const locationText = [doc.municipality, doc.district, doc.province]
                  .filter(Boolean)
                  .join(', ');

                return (
                  <article
                    key={doc.user_id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5"
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-teal-soft font-semibold text-teal">
                          {photoUrl ? (
                            <img
                              src={photoUrl}
                              alt={doc.full_name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>{getInitials(doc.full_name)}</span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{p4.directory.verifiedBadge}</span>
                          </span>
                          <h2 className="mt-1 truncate font-display text-lg font-bold text-ink">
                            {doc.full_name}
                          </h2>
                          <p className="text-sm font-medium text-brand">
                            {doc.specialization ?? 'General Practitioner'}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 space-y-1.5 text-xs text-ink-muted">
                        {doc.hospital_affiliation ? (
                          <p className="flex items-start gap-1.5">
                            <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{doc.hospital_affiliation}</span>
                          </p>
                        ) : null}
                        {locationText ? (
                          <p className="flex items-start gap-1.5">
                            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{locationText}</span>
                          </p>
                        ) : null}
                        {typeof doc.distanceKm === 'number' ? (
                          <p className="text-xs font-semibold text-teal tabular-nums">
                            ~ {formatDistanceKm(doc.distanceKm)} {p3.directory.distanceAwaySuffix}
                          </p>
                        ) : userLocation ? (
                          <p className="text-xs text-ink-muted">
                            {p3.directory.distanceUnavailableNote}
                          </p>
                        ) : null}
                        <p className="flex flex-wrap items-center gap-2 pt-1 text-ink-secondary">
                          {methods.includes('in_person') ? <span>{p4.directory.methodInPerson}</span> : null}
                          {methods.includes('remote') ? (
                            <span className="inline-flex items-center gap-1">
                              <Video className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                              <span>Remote (Phase 7 video)</span>
                            </span>
                          ) : null}
                        </p>
                        <p className="font-medium text-ink tabular-nums">
                          {typeof doc.consultation_fee_npr === 'number'
                            ? `${p4.directory.feePrefix} ${doc.consultation_fee_npr}`
                            : p4.directory.feeUnavailable}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
                      <AppLink to={`/doctors/${slug}`} variant="primary" size="sm">
                        {p4.directory.bookShortcut}
                      </AppLink>
                      <AppLink to={`/doctors/${slug}`} variant="outline" size="sm">
                        {p4.directory.viewProfile}
                      </AppLink>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Geolocation permission explanation modal (temporary, never saved) */}
      <AccessibleModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title={p3.directory.locationExplainTitle}
      >
        <p className="text-sm leading-relaxed text-ink-secondary">{p3.directory.locationExplainBody}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button type="button" variant="outline" size="md" onClick={() => setLocationModalOpen(false)}>
            {p3.directory.locationCancelButton}
          </Button>
          <Button type="button" variant="primary" size="md" onClick={handleRequestLocation}>
            {p3.directory.locationAllowButton}
          </Button>
        </div>
      </AccessibleModal>
    </div>
  );
}

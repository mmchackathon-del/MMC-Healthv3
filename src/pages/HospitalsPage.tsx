import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { fetchDataSources, fetchHealthcareFacilities } from '../lib/hospitalService';
import {
  NEPAL_CITY_PRESETS,
  searchManualLocation,
  type ManualLocationCandidate,
} from '../lib/locationSearchService';
import { fetchNearbyOsmHealthcare } from '../lib/overpassService';
import type {
  FacilityDataSourceRecord,
  FacilityVerificationStatus,
  HealthcareFacilityWithDetails,
} from '../types/database';
import {
  attachDistances,
  countFacilitiesWithDistance,
  filterFacilities,
  getUniqueFacetOptions,
  isNearbySearchIntent,
  MAX_DISTANCE_OPTIONS_KM,
  paginateItems,
  sanitizeExternalUrl,
  sanitizePhoneHref,
  sortFacilities,
  SUPPORTED_COUNTRIES,
  type FacilitySortOption,
} from '../utils/facilityUtils';
import { buildDirectionsUrl, formatDistanceKm, isValidCoordinate, type GeoCoordinates } from '../utils/geo';
import {
  deduplicateOsmAgainstSupabase,
  DEFAULT_OSM_NEARBY_RADIUS_KM,
  filterOsmFacilities,
  OSM_NEARBY_RADIUS_OPTIONS_KM,
  type OsmDiscoveredFacility,
  type OsmHealthcareCategory,
} from '../utils/overpassUtils';
import { AppLink, Button } from '../components/ui/Button';
import { AccessibleModal } from '../components/ui/Overlay';
import { LoadingState } from '../components/ui/Feedback';
import { SupabaseNotice } from '../components/shared/SupabaseNotice';
import { MapErrorBoundary } from '../components/hospitals/MapErrorBoundary';

const HospitalMap = lazy(() => import('../components/hospitals/HospitalMap'));

const PAGE_SIZE = 12;

type SourceFilter = 'all' | 'directory' | 'osm';

type CombinedDirectoryItem =
  | { kind: 'supabase'; facility: HealthcareFacilityWithDetails; distanceKm: number | null; id: string }
  | { kind: 'osm'; osm: OsmDiscoveredFacility; distanceKm: number; id: string };

function getVerificationLabel(status: FacilityVerificationStatus, p3: ReturnType<typeof useApp>['p3']) {
  switch (status) {
    case 'verified':
      return { text: p3.directory.statusVerified, tone: 'text-success' };
    case 'registered':
      return { text: p3.directory.statusRegistered, tone: 'text-brand' };
    case 'disputed':
      return { text: p3.directory.statusDisputed, tone: 'text-warning' };
    default:
      return { text: p3.directory.statusUnverified, tone: 'text-ink-muted' };
  }
}

export function HospitalsPage() {
  const { p3, language } = useApp();
  const { loading: authLoading, user, roles } = useAuth();
  const isAdmin = !authLoading && Boolean(user) && roles.includes('admin');
  const [countryCode, setCountryCode] = useState<string>('NP');
  const [loading, setLoading] = useState<boolean>(true);
  const [facilities, setFacilities] = useState<HealthcareFacilityWithDetails[]>([]);
  const [dataSources, setDataSources] = useState<FacilityDataSourceRecord[]>([]);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [schemaPending, setSchemaPending] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  // Filter states
  const [query, setQuery] = useState('');
  const [province, setProvince] = useState('');
  const [district, setDistrict] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [facilityType, setFacilityType] = useState('');
  const [service, setService] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [emergencyVerifiedOnly, setEmergencyVerifiedOnly] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<FacilitySortOption>('name_asc');
  const [maxDistanceKm, setMaxDistanceKm] = useState<number | null>(null);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [osmCategory, setOsmCategory] = useState<'' | OsmHealthcareCategory>('');
  const [page, setPage] = useState(1);

  // Ephemeral browser geolocation or manual search center (never saved to DB or localStorage)
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locatingLocation, setLocatingLocation] = useState(false);
  const [userLocation, setUserLocation] = useState<GeoCoordinates | null>(null);
  const [locationMode, setLocationMode] = useState<'gps' | 'manual' | null>(null);
  const [manualCenterLabel, setManualCenterLabel] = useState('');
  const [manualQuery, setManualQuery] = useState('');
  const [manualSearching, setManualSearching] = useState(false);
  const [manualCandidates, setManualCandidates] = useState<ManualLocationCandidate[]>([]);
  const [manualSearchError, setManualSearchError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [selectedMapId, setSelectedMapId] = useState('');
  const [expandDirectoryAllNepal, setExpandDirectoryAllNepal] = useState(false);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const mapSectionRef = useRef<HTMLDivElement | null>(null);

  // Live OpenStreetMap Overpass nearby discovery (ephemeral session state)
  const [nearbyRadiusKm, setNearbyRadiusKm] = useState<number>(DEFAULT_OSM_NEARBY_RADIUS_KM);
  const [osmLoading, setOsmLoading] = useState<boolean>(false);
  const [osmRawItems, setOsmRawItems] = useState<OsmDiscoveredFacility[]>([]);
  const [osmFromCache, setOsmFromCache] = useState<boolean>(false);
  const [osmError, setOsmError] = useState<string>('');
  const [osmHasSearched, setOsmHasSearched] = useState<boolean>(false);
  const overpassReqSeqRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('nearby') === '1') {
        setLocationModalOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchHealthcareFacilities(), fetchDataSources()])
      .then(([facRes, srcRes]) => {
        if (!active) return;
        if (facRes.ok && facRes.data) {
          setFacilities(facRes.data);
          setErrorMsg('');
          setSchemaPending(false);
        } else if (facRes.code === 'schema_pending') {
          setFacilities([]);
          setErrorMsg('');
          setSchemaPending(true);
        } else if (facRes.code !== 'not_configured') {
          setErrorMsg(facRes.error ?? 'Unable to load facilities.');
          setSchemaPending(false);
        }
        if (srcRes.ok && srcRes.data) {
          setDataSources(srcRes.data);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const runOverpassDiscovery = useCallback(
    async (coords: GeoCoordinates, radiusKm: number, forceRefresh = false) => {
      const seq = ++overpassReqSeqRef.current;
      setOsmLoading(true);
      setOsmError('');
      setOsmHasSearched(true);

      const res = await fetchNearbyOsmHealthcare({
        coords,
        radiusKm,
        forceRefresh,
      });

      if (seq !== overpassReqSeqRef.current) return;
      setOsmLoading(false);

      if (res.ok) {
        setOsmRawItems(res.items);
        setOsmFromCache(res.fromCache);
        setOsmError('');
      } else {
        setOsmFromCache(false);
        setOsmError(res.error ?? 'Unable to fetch nearby OpenStreetMap facilities.');
      }
    },
    []
  );

  const selectedCountry = SUPPORTED_COUNTRIES.find((c) => c.code === countryCode) ?? SUPPORTED_COUNTRIES[0];
  const withDistances = useMemo(
    () => attachDistances(facilities, userLocation),
    [facilities, userLocation]
  );
  const nearbyIntent = useMemo(() => isNearbySearchIntent(query), [query]);
  const effectiveSortBy: FacilitySortOption =
    nearbyIntent && userLocation ? 'distance' : sortBy;

  const facets = useMemo(() => {
    const inCountry = withDistances.filter((f) => f.country_code.toUpperCase() === countryCode);
    return getUniqueFacetOptions(inCountry);
  }, [withDistances, countryCode]);

  const effectiveMaxDistanceKm = useMemo(() => {
    if (!userLocation) return null;
    if (expandDirectoryAllNepal) return null;
    return maxDistanceKm ?? nearbyRadiusKm;
  }, [userLocation, expandDirectoryAllNepal, maxDistanceKm, nearbyRadiusKm]);

  const filteredSupabase = useMemo(() => {
    if (sourceFilter === 'osm') return [];
    const filtered = filterFacilities(withDistances, {
      query: nearbyIntent ? '' : query,
      countryCode,
      province,
      district,
      municipality,
      facilityType,
      service,
      specialization,
      emergencyVerifiedOnly,
      verifiedOnly,
      maxDistanceKm: effectiveMaxDistanceKm,
    });
    return sortFacilities(filtered, effectiveSortBy);
  }, [
    sourceFilter,
    withDistances,
    nearbyIntent,
    query,
    countryCode,
    province,
    district,
    municipality,
    facilityType,
    service,
    specialization,
    emergencyVerifiedOnly,
    verifiedOnly,
    effectiveMaxDistanceKm,
    effectiveSortBy,
  ]);

  const osmDeduplicated = useMemo(
    () => deduplicateOsmAgainstSupabase(osmRawItems, facilities),
    [osmRawItems, facilities]
  );

  const filteredOsm = useMemo(() => {
    if (!userLocation || sourceFilter === 'directory') return [];
    // If specific Supabase registry dropdowns (province/district/verifiedOnly) are selected, don't filter OSM by those non-OSM attributes; apply search query, OSM category, radius, and emergency flag.
    return filterOsmFacilities(osmDeduplicated.uniqueOsm, {
      query: nearbyIntent ? '' : query,
      category: osmCategory,
      maxDistanceKm: nearbyRadiusKm,
      emergencyOnly: emergencyVerifiedOnly,
    });
  }, [
    userLocation,
    sourceFilter,
    osmDeduplicated.uniqueOsm,
    nearbyIntent,
    query,
    osmCategory,
    nearbyRadiusKm,
    emergencyVerifiedOnly,
  ]);

  const combinedItems = useMemo<CombinedDirectoryItem[]>(() => {
    const supaItems: CombinedDirectoryItem[] = filteredSupabase.map((facility) => ({
      kind: 'supabase',
      facility,
      distanceKm: typeof facility.distanceKm === 'number' ? facility.distanceKm : null,
      id: facility.id,
    }));
    const osmItems: CombinedDirectoryItem[] = filteredOsm.map((osm) => ({
      kind: 'osm',
      osm,
      distanceKm: osm.distanceKm,
      id: osm.id,
    }));

    if (effectiveSortBy === 'distance' && userLocation) {
      return [...supaItems, ...osmItems].sort((a, b) => {
        const da = a.distanceKm;
        const db = b.distanceKm;
        if (da !== null && db !== null) return da - db;
        if (da !== null) return -1;
        if (db !== null) return 1;
        return 0;
      });
    }

    return [...supaItems, ...osmItems];
  }, [filteredSupabase, filteredOsm, effectiveSortBy, userLocation]);

  const withCoordsCount = useMemo(
    () => (userLocation ? countFacilitiesWithDistance(filteredSupabase) + filteredOsm.length : 0),
    [userLocation, filteredSupabase, filteredOsm.length]
  );

  const paginated = useMemo(
    () => paginateItems(combinedItems, page, PAGE_SIZE),
    [combinedItems, page]
  );

  const lastSyncedText = useMemo(() => {
    const dates = dataSources
      .map((s) => s.last_synced_at)
      .filter((d): d is string => Boolean(d))
      .sort()
      .reverse();
    if (dates.length === 0) return p3.directory.notSyncedYet;
    return new Date(dates[0]).toLocaleDateString(language === 'ne' ? 'ne-NP' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }, [dataSources, language, p3.directory.notSyncedYet]);

  const hasActiveFilters = Boolean(
    query ||
      province ||
      district ||
      municipality ||
      facilityType ||
      service ||
      specialization ||
      emergencyVerifiedOnly ||
      verifiedOnly ||
      maxDistanceKm ||
      sourceFilter !== 'all' ||
      osmCategory
  );

  const resetFilters = () => {
    setQuery('');
    setProvince('');
    setDistrict('');
    setMunicipality('');
    setFacilityType('');
    setService('');
    setSpecialization('');
    setEmergencyVerifiedOnly(false);
    setVerifiedOnly(false);
    setMaxDistanceKm(null);
    setSourceFilter('all');
    setOsmCategory('');
    setPage(1);
  };

  const handleClearLocation = () => {
    overpassReqSeqRef.current += 1;
    setUserLocation(null);
    setLocationMode(null);
    setManualCenterLabel('');
    setManualCandidates([]);
    setManualSearchError('');
    setMaxDistanceKm(null);
    setExpandDirectoryAllNepal(false);
    setLocationError('');
    setOsmLoading(false);
    setOsmRawItems([]);
    setOsmFromCache(false);
    setOsmError('');
    setOsmHasSearched(false);
    setSourceFilter('all');
    setOsmCategory('');
    if (sortBy === 'distance') setSortBy('name_asc');
    setPage(1);
  };

  const activateLocationCenter = (
    coords: GeoCoordinates,
    mode: 'gps' | 'manual',
    label = ''
  ) => {
    setUserLocation(coords);
    setLocationMode(mode);
    setManualCenterLabel(label);
    setManualCandidates([]);
    setManualSearchError('');
    setLocationError('');
    setExpandDirectoryAllNepal(false);
    setMaxDistanceKm(nearbyRadiusKm);
    setSortBy('distance');
    setViewMode('map');
    setPage(1);
    void runOverpassDiscovery(coords, nearbyRadiusKm, false);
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
        const coords: GeoCoordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setLocatingLocation(false);
        activateLocationCenter(coords, 'gps');
      },
      () => {
        setLocatingLocation(false);
        setLocationError(p3.directory.locationDeniedError);
        globalThis.setTimeout(() => manualInputRef.current?.focus(), 60);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  const handleManualLocationSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setManualSearchError('');
    setManualCandidates([]);
    if (!manualQuery.trim()) {
      setManualSearchError('Enter a city, district, or area name.');
      return;
    }
    setManualSearching(true);
    const res = await searchManualLocation(manualQuery, { countryCode });
    setManualSearching(false);
    if (!res.ok || res.candidates.length === 0) {
      setManualSearchError(res.error ?? 'Location not found.');
      return;
    }
    if (res.candidates.length === 1) {
      const picked = res.candidates[0];
      setManualQuery(picked.label);
      activateLocationCenter(picked.coords, 'manual', `${picked.label}${picked.sublabel ? `, ${picked.sublabel}` : ''}`);
      return;
    }
    setManualCandidates(res.candidates);
  };

  const handleSelectManualCandidate = (candidate: ManualLocationCandidate) => {
    setManualQuery(candidate.label);
    activateLocationCenter(
      candidate.coords,
      'manual',
      `${candidate.label}${candidate.sublabel ? `, ${candidate.sublabel}` : ''}`
    );
  };

  const handleRadiusChange = (nextKm: number) => {
    setNearbyRadiusKm(nextKm);
    setExpandDirectoryAllNepal(false);
    setMaxDistanceKm(nextKm);
    setPage(1);
    if (userLocation) {
      void runOverpassDiscovery(userLocation, nextKm, false);
    }
  };

  const handleSearchAgain = () => {
    if (!userLocation) {
      setLocationModalOpen(true);
      return;
    }
    void runOverpassDiscovery(userLocation, nearbyRadiusKm, true);
  };

  const focusItemOnMap = (id: string) => {
    setSelectedMapId(id);
    setViewMode('map');
    globalThis.setTimeout(() => {
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-5 border-b border-border pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-brand">{p3.directory.eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            {p3.directory.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted">{p3.directory.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {userLocation ? (
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handleClearLocation}
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{p3.directory.clearLocation}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={locatingLocation}
              onClick={() => setLocationModalOpen(true)}
            >
              {locatingLocation ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{locatingLocation ? p3.directory.locatingLocation : p3.directory.useMyLocation}</span>
            </Button>
          )}
          <AppLink to="/emergency" variant="emergency" size="md">
            <PhoneCall className="h-4 w-4" aria-hidden="true" />
            <span>102</span>
          </AppLink>
        </div>
      </header>

      <div className="mt-6 space-y-4">
        <SupabaseNotice compact />

        <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-3xl">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>{p3.directory.dataSourceTitle}</span>
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {p3.directory.dataSourceBody}
            </p>
            <p className="mt-1.5 text-xs text-ink-muted">
              {p3.directory.coverageNote} · <span className="font-medium text-ink">{p3.directory.lastUpdatedLabel}</span> {lastSyncedText}
            </p>
          </div>
          {selectedCountry.registryUrl ? (
            <a
              href={selectedCountry.registryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3.5 text-sm font-medium text-ink hover:bg-surface-subtle cc-transition"
            >
              <span>{p3.directory.dataSourceLinkLabel}</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      </div>

      {locationError ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning-soft p-4 text-sm text-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <span>{locationError}</span>
        </div>
      ) : null}

      {locatingLocation ? (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 flex items-center gap-2 rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-ink"
        >
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand" aria-hidden="true" />
          <span>{p3.directory.locatingLocation}</span>
        </div>
      ) : null}

      {userLocation ? (
        <div
          role="region"
          aria-label={p3.directory.osmDiscoveryTitle}
          className="mt-4 space-y-3 rounded-xl border border-teal/35 bg-teal-soft px-4 py-3.5 text-sm text-ink"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-2.5">
              <LocateFixed className="mt-0.5 h-4 w-4 shrink-0 text-teal" aria-hidden="true" />
              <div>
                <p className="font-medium text-ink">
                  {locationMode === 'manual' && manualCenterLabel
                    ? `${p3.directory.manualLocationActiveLabel} ${manualCenterLabel}`
                    : p3.directory.locationActiveLabel}
                </p>
                <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                  {p3.directory.coordsReadoutPrefix} {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                  {' · '}
                  {withCoordsCount} / {combinedItems.length} {p3.directory.coordsMappedSummary}
                  {osmDeduplicated.skippedDuplicateCount > 0
                    ? ` · ${osmDeduplicated.skippedDuplicateCount} ${p3.directory.osmDedupeNote}`
                    : ''}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-ink-secondary">{p3.directory.radiusLabel}:</span>
              <div className="inline-flex rounded-lg border border-border-strong bg-canvas p-0.5" role="group" aria-label={p3.directory.radiusLabel}>
                {OSM_NEARBY_RADIUS_OPTIONS_KM.map((km) => (
                  <button
                    key={km}
                    type="button"
                    aria-pressed={nearbyRadiusKm === km}
                    onClick={() => handleRadiusChange(km)}
                    className={`min-h-8 rounded-md px-2.5 text-xs font-semibold cursor-pointer cc-transition ${
                      nearbyRadiusKm === km
                        ? 'bg-brand text-on-brand'
                        : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {language === 'ne' ? `${km} कि.मि.` : `${km} km`}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={osmLoading}
                onClick={handleSearchAgain}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${osmLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{p3.directory.osmSearchAgain}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={locatingLocation}
                onClick={handleRequestLocation}
              >
                <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{p3.directory.refreshLocation}</span>
              </Button>
            </div>
          </div>

          {osmLoading ? (
            <p className="flex items-center gap-2 text-xs font-medium text-brand-strong">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{p3.directory.osmLoadingLabel}</span>
            </p>
          ) : null}

          {osmHasSearched && !osmLoading && !osmError ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-teal/20 pt-2.5 text-xs text-ink-secondary">
              <span>{p3.directory.osmDisclaimer}</span>
              {osmFromCache ? (
                <span className="font-medium text-teal">{p3.directory.osmCachedBadge}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {osmError ? (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-ink"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>{osmError}</span>
          </div>
          {userLocation ? (
            <Button type="button" variant="outline" size="sm" onClick={handleSearchAgain}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{p3.directory.osmRetryButton}</span>
            </Button>
          ) : null}
        </div>
      ) : null}

      {nearbyIntent ? (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand-soft px-4 py-3 text-sm text-ink"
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
              <span>{p3.directory.useMyLocation}</span>
            </Button>
          ) : null}
        </div>
      ) : null}

      {schemaPending ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-brand/30 bg-brand-soft p-4 text-sm text-ink"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <span>
            {language === 'ne'
              ? 'जडान गरिएको Supabase डाटाबेसमा चरण ३ अस्पताल निर्देशिका तालिकाहरू अझै सेटअप भएका छैनन्। अधिकृत सुविधाहरू प्रकाशित गर्न प्रशासन कन्सोल प्रयोग गर्नुहोस्।'
              : 'The Phase 3 hospital directory tables are not initialized on the connected database yet. Once migration 0002_phase3_hospitals_emergency.sql is applied, verified registry records will appear here.'}
          </span>
        </div>
      ) : null}

      {errorMsg ? (
        <div role="alert" className="mt-4 rounded-xl border border-emergency/35 bg-emergency-soft p-4 text-sm text-ink">
          {errorMsg}
        </div>
      ) : null}

      {/* Manual Location Search Bar (works without GPS permission or API keys) */}
      <section
        aria-label={p3.directory.manualLocationLabel}
        className="mt-5 rounded-xl border border-border bg-surface p-4 sm:p-5"
      >
        <form onSubmit={handleManualLocationSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="manual-location-input" className="block text-xs font-semibold text-ink-secondary">
              {p3.directory.manualLocationLabel}
            </label>
            <div className="relative mt-1.5">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                ref={manualInputRef}
                id="manual-location-input"
                type="text"
                value={manualQuery}
                onChange={(e) => setManualQuery(e.target.value)}
                placeholder={p3.directory.manualLocationPlaceholder}
                className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas pl-10 pr-3 text-sm text-ink"
              />
            </div>
          </div>
          <Button
            type="submit"
            variant="outline"
            size="md"
            disabled={manualSearching || locatingLocation}
          >
            {manualSearching ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Search className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{p3.directory.manualLocationButton}</span>
          </Button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-medium text-ink-muted mr-1">{p3.directory.manualLocationQuickCities}</span>
          {NEPAL_CITY_PRESETS.slice(0, 7).map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => handleSelectManualCandidate(city)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer cc-transition ${
                locationMode === 'manual' && manualCenterLabel.startsWith(city.label)
                  ? 'border-brand bg-brand-soft text-brand-strong'
                  : 'border-border bg-canvas text-ink-secondary hover:bg-surface-subtle hover:text-ink'
              }`}
            >
              {city.label.split(' (')[0]}
            </button>
          ))}
        </div>

        {manualCandidates.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
            {manualCandidates.map((cand) => (
              <button
                key={cand.id}
                type="button"
                onClick={() => handleSelectManualCandidate(cand)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
              >
                <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                <span>{cand.label}</span>
                {cand.sublabel ? <span className="text-ink-muted">· {cand.sublabel}</span> : null}
              </button>
            ))}
          </div>
        ) : null}

        {manualSearchError ? (
          <p role="alert" className="mt-2.5 text-xs font-medium text-warning">
            {manualSearchError}
          </p>
        ) : null}
      </section>

      {/* Filter & Search Bar */}
      <section aria-label={p3.directory.searchLabel} className="mt-4 rounded-xl border border-border bg-surface p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="hospital-search" className="block text-xs font-semibold text-ink-secondary">
              {p3.directory.searchLabel}
            </label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                id="hospital-search"
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                placeholder={p3.directory.searchPlaceholder}
                className="min-h-11 w-full rounded-lg border border-border-strong bg-canvas pl-10 pr-3 text-sm text-ink"
              />
            </div>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="hospital-country" className="block text-xs font-semibold text-ink-secondary">
              {p3.directory.countryLabel}
            </label>
            <select
              id="hospital-country"
              value={countryCode}
              onChange={(e) => {
                setCountryCode(e.target.value);
                resetFilters();
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            >
              {SUPPORTED_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {language === 'ne' ? country.nameNe : country.nameEn}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="hospital-sort" className="block text-xs font-semibold text-ink-secondary">
              {p3.directory.sortLabel}
            </label>
            <select
              id="hospital-sort"
              value={effectiveSortBy}
              onChange={(e) => {
                const next = e.target.value as FacilitySortOption;
                if (next === 'distance' && !userLocation) {
                  setLocationModalOpen(true);
                  return;
                }
                setSortBy(next);
                setPage(1);
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-border-strong bg-canvas px-3 text-sm text-ink"
            >
              <option value="name_asc">{p3.directory.sortNameAsc}</option>
              <option value="name_desc">{p3.directory.sortNameDesc}</option>
              <option value="distance">{p3.directory.sortDistance}</option>
              <option value="recently_verified">{p3.directory.sortRecentlyVerified}</option>
            </select>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {[
            { id: 'prov', label: p3.directory.provinceLabel, value: province, set: setProvince, opts: facets.provinces },
            { id: 'dist', label: p3.directory.districtLabel, value: district, set: setDistrict, opts: facets.districts },
            { id: 'muni', label: p3.directory.municipalityLabel, value: municipality, set: setMunicipality, opts: facets.municipalities },
            { id: 'type', label: p3.directory.facilityTypeLabel, value: facilityType, set: setFacilityType, opts: facets.types },
            { id: 'svc', label: p3.directory.serviceLabel, value: service, set: setService, opts: facets.services },
            { id: 'spec', label: p3.directory.specializationLabel, value: specialization, set: setSpecialization, opts: facets.specializations },
          ].map((f) => (
            <div key={f.id}>
              <label htmlFor={`filter-${f.id}`} className="block text-xs font-medium text-ink-muted">
                {f.label}
              </label>
              <select
                id={`filter-${f.id}`}
                value={f.value}
                onChange={(e) => {
                  f.set(e.target.value);
                  setPage(1);
                }}
                disabled={f.opts.length === 0}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-canvas px-2.5 text-sm text-ink disabled:opacity-55"
              >
                <option value="">{p3.directory.allOption}</option>
                {f.opts.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>

        {userLocation ? (
          <div className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <div>
              <label htmlFor="filter-source" className="block text-xs font-medium text-ink-muted">
                {p3.directory.sourceLabel}
              </label>
              <select
                id="filter-source"
                value={sourceFilter}
                onChange={(e) => {
                  setSourceFilter(e.target.value as SourceFilter);
                  setPage(1);
                }}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-canvas px-2.5 text-sm text-ink"
              >
                <option value="all">{p3.directory.sourceAll}</option>
                <option value="directory">{p3.directory.sourceDirectory}</option>
                <option value="osm">{p3.directory.sourceOsm}</option>
              </select>
            </div>

            <div>
              <label htmlFor="filter-osm-cat" className="block text-xs font-medium text-ink-muted">
                {p3.directory.osmCategoryLabel}
              </label>
              <select
                id="filter-osm-cat"
                value={osmCategory}
                disabled={sourceFilter === 'directory'}
                onChange={(e) => {
                  setOsmCategory(e.target.value as '' | OsmHealthcareCategory);
                  setPage(1);
                }}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-canvas px-2.5 text-sm text-ink disabled:opacity-55"
              >
                <option value="">{p3.directory.osmCategoryAll}</option>
                <option value="hospital">{p3.directory.osmCategoryHospital}</option>
                <option value="clinic">{p3.directory.osmCategoryClinic}</option>
                <option value="doctor">{p3.directory.osmCategoryDoctor}</option>
                <option value="other">{p3.directory.osmCategoryOther}</option>
              </select>
            </div>

            <div>
              <label htmlFor="filter-dir-radius" className="block text-xs font-medium text-ink-muted">
                {p3.directory.sourceDirectoryBadge} · {p3.directory.radiusLabel}
              </label>
              <select
                id="filter-dir-radius"
                value={expandDirectoryAllNepal ? '' : (maxDistanceKm ?? nearbyRadiusKm)}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (!raw) {
                    setExpandDirectoryAllNepal(true);
                    setMaxDistanceKm(null);
                  } else {
                    setExpandDirectoryAllNepal(false);
                    setMaxDistanceKm(Number(raw));
                  }
                  setPage(1);
                }}
                className="mt-1 min-h-10 w-full rounded-lg border border-border bg-canvas px-2.5 text-sm text-ink"
              >
                <option value="">{p3.directory.allDistancesOption}</option>
                {MAX_DISTANCE_OPTIONS_KM.map((km) => (
                  <option key={km} value={km}>
                    {language === 'ne' ? `${km} कि.मि. भित्र` : `Within ${km} km`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-4 text-sm text-ink">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={emergencyVerifiedOnly}
                onChange={(e) => {
                  setEmergencyVerifiedOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-brand"
              />
              <span>{p3.directory.emergencyVerifiedOnly}</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setVerifiedOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-brand"
              />
              <span>{p3.directory.verifiedOnly}</span>
            </label>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="text-sm font-medium text-brand hover:underline cursor-pointer"
              >
                {p3.directory.clearFilters}
              </button>
            ) : null}
          </div>

          <div className="inline-flex rounded-lg border border-border-strong bg-canvas p-1" role="group" aria-label="View mode">
            <button
              type="button"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium cursor-pointer cc-transition ${
                viewMode === 'list' ? 'bg-brand text-on-brand' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <List className="h-4 w-4" aria-hidden="true" />
              <span>{p3.directory.listView}</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium cursor-pointer cc-transition ${
                viewMode === 'map' ? 'bg-brand text-on-brand' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <MapIcon className="h-4 w-4" aria-hidden="true" />
              <span>{p3.directory.mapView}</span>
            </button>
          </div>
        </div>
      </section>

      <p className="mt-4 text-xs text-ink-muted">{p3.directory.openHoursDisclaimer}</p>

      {/* Main content area */}
      <div ref={mapSectionRef} className="mt-6">
        {countryCode !== 'NP' ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center">
            <Building2 className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold text-ink">{p3.directory.countryNotConfiguredTitle}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
              {p3.directory.countryNotConfiguredBody}
            </p>
          </div>
        ) : viewMode === 'map' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <MapErrorBoundary title={p3.directory.mapFallbackTitle} body={p3.directory.mapFallbackBody}>
                <Suspense fallback={<LoadingState label="Loading interactive map..." />}>
                  <HospitalMap
                    facilities={filteredSupabase}
                    osmFacilities={filteredOsm}
                    userLocation={userLocation}
                    radiusKm={userLocation ? nearbyRadiusKm : undefined}
                    locationLabel={locationMode === 'manual' && manualCenterLabel ? manualCenterLabel : undefined}
                    selectedId={selectedMapId}
                    onSelectFacility={setSelectedMapId}
                  />
                </Suspense>
              </MapErrorBoundary>
            </div>

            <div className="lg:col-span-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-4 py-3">
                <p className="text-sm font-semibold text-ink tabular-nums">
                  {combinedItems.length} {p3.directory.resultsCount}
                </p>
                {userLocation && !expandDirectoryAllNepal && facilities.length > 0 && filteredSupabase.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setExpandDirectoryAllNepal(true)}
                    className="text-xs font-medium text-brand hover:underline cursor-pointer"
                  >
                    {p3.directory.expandDirectoryLink}
                  </button>
                ) : null}
              </div>

              {(loading || osmLoading) && combinedItems.length === 0 ? (
                <LoadingState label={osmLoading ? p3.directory.osmLoadingLabel : 'Loading healthcare facilities...'} />
              ) : combinedItems.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface p-6 text-center">
                  {osmError ? (
                    <>
                      <AlertTriangle className="mx-auto h-7 w-7 text-warning" aria-hidden="true" />
                      <h2 className="mt-3 font-display text-base font-bold text-ink">
                        {p3.directory.osmDiscoveryTitle}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{osmError}</p>
                      {userLocation ? (
                        <div className="mt-4 flex justify-center">
                          <Button type="button" variant="outline" size="sm" onClick={handleSearchAgain}>
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{p3.directory.osmRetryButton}</span>
                          </Button>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <Building2 className="mx-auto h-7 w-7 text-brand" aria-hidden="true" />
                      <h2 className="mt-3 font-display text-base font-bold text-ink">{p3.directory.emptyTitle}</h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                        {hasActiveFilters || userLocation ? p3.directory.emptyFilteredBody : p3.directory.emptyBody}
                      </p>
                    </>
                  )}
                </div>
              ) : (
                <div className="max-h-[560px] space-y-3 overflow-y-auto pr-1" aria-label={p3.directory.resultsCount}>
                  {combinedItems.slice(0, 60).map((item) => {
                    if (item.kind === 'osm') {
                      const osm = item.osm;
                      const telHref = sanitizePhoneHref(osm.phone);
                      const directionsUrl = buildDirectionsUrl({
                        latitude: osm.latitude,
                        longitude: osm.longitude,
                        name: osm.displayName,
                        address: osm.address,
                        origin: userLocation,
                      });
                      const typeLabel = language === 'ne' ? osm.facilityTypeLabelNe : osm.facilityTypeLabel;
                      const isSelected = selectedMapId === osm.id;

                      return (
                        <article
                          key={osm.id}
                          className={`rounded-xl border p-4 transition ${
                            isSelected ? 'border-brand bg-brand-soft/35' : 'border-teal/35 bg-surface'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-teal">{typeLabel}</span>
                            <span className="rounded bg-teal-soft px-2 py-0.5 font-medium text-teal">
                              {p3.directory.osmUnverifiedTag}
                            </span>
                          </div>
                          <h3 className="mt-1.5 font-display text-base font-bold text-ink">{osm.displayName}</h3>
                          {osm.address ? (
                            <p className="mt-1 text-xs text-ink-muted">{osm.address}</p>
                          ) : null}
                          <p className="mt-1 text-xs font-semibold text-teal tabular-nums">
                            ~ {formatDistanceKm(osm.distanceKm)} {p3.directory.distanceAwaySuffix}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedMapId(osm.id)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
                            >
                              <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                              <span>{p3.directory.osmFocusOnMap}</span>
                            </button>
                            <a
                              href={directionsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand px-2.5 text-xs font-medium text-on-brand hover:bg-brand-hover"
                            >
                              <span>{p3.directory.directions}</span>
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                            {telHref ? (
                              <a
                                href={telHref}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs font-medium text-success hover:bg-surface-subtle"
                              >
                                <PhoneCall className="h-3 w-3" aria-hidden="true" />
                                <span>{p3.directory.callFacility}</span>
                              </a>
                            ) : null}
                          </div>
                        </article>
                      );
                    }

                    const facility = item.facility;
                    const badge = getVerificationLabel(facility.verification_status, p3);
                    const telHref = sanitizePhoneHref(facility.phone);
                    const hasCoords = isValidCoordinate(facility.latitude, facility.longitude);
                    const directionsUrl = buildDirectionsUrl({
                      latitude: facility.latitude,
                      longitude: facility.longitude,
                      name: facility.name,
                      address: facility.address,
                      municipality: facility.municipality,
                      countryCode: facility.country_code,
                      origin: userLocation,
                    });
                    const isSelected = selectedMapId === facility.id;

                    return (
                      <article
                        key={facility.id}
                        className={`rounded-xl border p-4 transition ${
                          isSelected ? 'border-brand bg-brand-soft/35' : 'border-border bg-surface'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-brand">{facility.facility_type}</span>
                          <span className={`inline-flex items-center gap-1 font-medium ${badge.tone}`}>
                            {facility.verification_status === 'verified' ? (
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            ) : null}
                            <span>{p3.directory.sourceDirectoryBadge} · {badge.text}</span>
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display text-base font-bold text-ink">
                          <AppLink to={`/hospitals/${facility.slug}`} className="hover:text-brand hover:underline">
                            {facility.name}
                          </AppLink>
                        </h3>
                        <p className="mt-1 text-xs text-ink-muted">
                          {[facility.address, facility.municipality, facility.district].filter(Boolean).join(', ')}
                        </p>
                        {typeof facility.distanceKm === 'number' ? (
                          <p className="mt-1 text-xs font-semibold text-teal tabular-nums">
                            ~ {formatDistanceKm(facility.distanceKm)} {p3.directory.distanceAwaySuffix}
                          </p>
                        ) : null}
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {hasCoords ? (
                            <button
                              type="button"
                              onClick={() => setSelectedMapId(facility.id)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
                            >
                              <MapPin className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                              <span>{p3.directory.osmFocusOnMap}</span>
                            </button>
                          ) : null}
                          <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand px-2.5 text-xs font-medium text-on-brand hover:bg-brand-hover"
                          >
                            <span>{p3.directory.directions}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                          <AppLink to={`/hospitals/${facility.slug}`} variant="outline" size="sm">
                            {p3.directory.viewDetails}
                          </AppLink>
                          {telHref ? (
                            <a
                              href={telHref}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border-strong bg-canvas px-2.5 text-xs font-medium text-success hover:bg-surface-subtle"
                            >
                              <PhoneCall className="h-3 w-3" aria-hidden="true" />
                              <span>{p3.directory.callFacility}</span>
                            </a>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : loading ? (
          <LoadingState label="Loading healthcare facilities..." />
        ) : combinedItems.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-8 text-center sm:p-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Building2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-xl font-bold text-ink">{p3.directory.emptyTitle}</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
              {hasActiveFilters || userLocation ? p3.directory.emptyFilteredBody : p3.directory.emptyBody}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {userLocation && !expandDirectoryAllNepal && facilities.length > 0 && filteredSupabase.length === 0 ? (
                <Button type="button" variant="primary" size="md" onClick={() => setExpandDirectoryAllNepal(true)}>
                  {p3.directory.expandDirectoryLink}
                </Button>
              ) : null}
              {hasActiveFilters ? (
                <Button type="button" variant="outline" size="md" onClick={resetFilters}>
                  {p3.directory.clearFilters}
                </Button>
              ) : null}
              <Button type="button" variant="outline" size="md" onClick={() => setViewMode('map')}>
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                <span>{p3.directory.mapView}</span>
              </Button>
              {isAdmin ? (
                <AppLink to="/dashboard/admin" variant="primary" size="md">
                  {p3.directory.emptyAdminCta}
                </AppLink>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <p className="mb-4 text-sm font-medium text-ink-secondary tabular-nums">
              {paginated.total} {p3.directory.resultsCount}
              {filteredOsm.length > 0 ? ` (${filteredSupabase.length} ${p3.directory.sourceDirectoryBadge} · ${filteredOsm.length} ${p3.directory.sourceOsmBadge})` : ''}
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {paginated.items.map((item) => {
                if (item.kind === 'osm') {
                  const osm = item.osm;
                  const telHref = sanitizePhoneHref(osm.phone);
                  const webHref = sanitizeExternalUrl(osm.website);
                  const directionsUrl = buildDirectionsUrl({
                    latitude: osm.latitude,
                    longitude: osm.longitude,
                    name: osm.displayName,
                    address: osm.address,
                    origin: userLocation,
                  });
                  const typeLabel = language === 'ne' ? osm.facilityTypeLabelNe : osm.facilityTypeLabel;

                  return (
                    <article
                      key={osm.id}
                      className="flex flex-col justify-between rounded-xl border border-teal/35 bg-surface p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-teal">{typeLabel}</span>
                          <span className="inline-flex items-center gap-1 rounded bg-teal-soft px-2 py-0.5 font-medium text-teal">
                            {p3.directory.sourceOsmBadge} · {p3.directory.osmUnverifiedTag}
                          </span>
                        </div>

                        <h3 className="mt-2 font-display text-lg font-bold text-ink">
                          {osm.displayName}
                        </h3>

                        <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-muted">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                          <span>{osm.address ?? p3.directory.unavailable}</span>
                        </p>

                        <p className="mt-1.5 text-xs font-semibold text-teal tabular-nums">
                          ~ {formatDistanceKm(osm.distanceKm)} {p3.directory.distanceAwaySuffix}
                        </p>

                        <div className="mt-3 space-y-1 text-xs text-ink-muted">
                          <p>
                            <span className="font-medium text-ink-secondary">Phone:</span>{' '}
                            {osm.phone ?? p3.directory.unavailable}
                          </p>
                          <p>
                            <span className="font-medium text-ink-secondary">Website:</span>{' '}
                            {webHref ? (
                              <a href={webHref} target="_blank" rel="noopener noreferrer" className="text-brand underline">
                                {webHref}
                              </a>
                            ) : (
                              p3.directory.unavailable
                            )}
                          </p>
                          {osm.openingHours ? (
                            <p className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
                              <span>
                                <strong className="font-medium text-ink-secondary">{p3.directory.osmOpeningHoursLabel}</strong>{' '}
                                {osm.openingHours}
                              </span>
                            </p>
                          ) : null}
                          {osm.speciality ? (
                            <p>
                              <strong className="font-medium text-ink-secondary">{p3.directory.osmSpecialityLabel}</strong>{' '}
                              {osm.speciality}
                            </p>
                          ) : null}
                          {osm.emergencyYes ? (
                            <p className="font-semibold text-emergency">Emergency tagged (OSM)</p>
                          ) : null}
                          {osm.isIncomplete ? (
                            <p className="text-warning font-medium">{p3.directory.osmIncompleteBadge}</p>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                        <a
                          href={directionsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-sm font-medium text-on-brand hover:bg-brand-hover cc-transition"
                        >
                          <span>{p3.directory.directions}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => focusItemOnMap(osm.id)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer cc-transition"
                        >
                          <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p3.directory.osmFocusOnMap}</span>
                        </button>
                        <a
                          href={osm.osmPermalink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-sm font-medium text-ink hover:bg-surface-subtle cc-transition"
                        >
                          <span>{p3.directory.osmViewRecordLink}</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        {telHref ? (
                          <a
                            href={telHref}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-sm font-medium text-success hover:bg-surface-subtle cc-transition"
                          >
                            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{p3.directory.callFacility}</span>
                          </a>
                        ) : null}
                      </div>
                    </article>
                  );
                }

                const facility = item.facility;
                const badge = getVerificationLabel(facility.verification_status, p3);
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
                  origin: userLocation,
                });

                return (
                  <article
                    key={facility.id}
                    className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-brand">{facility.facility_type}</span>
                        <span className={`inline-flex items-center gap-1 font-medium ${badge.tone}`}>
                          {facility.verification_status === 'verified' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : null}
                          <span>{badge.text}</span>
                        </span>
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold text-ink">
                        <AppLink to={`/hospitals/${facility.slug}`} className="hover:text-brand hover:underline">
                          {facility.name}
                        </AppLink>
                      </h3>

                      <p className="mt-1.5 flex items-start gap-1.5 text-sm text-ink-muted">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
                        <span>
                          {[facility.address, facility.municipality, facility.district, facility.province]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      </p>

                      {typeof facility.distanceKm === 'number' ? (
                        <p className="mt-1.5 text-xs font-semibold text-teal tabular-nums">
                          ~ {formatDistanceKm(facility.distanceKm)} {p3.directory.distanceAwaySuffix}
                        </p>
                      ) : userLocation ? (
                        <p className="mt-1.5 text-xs text-ink-muted">
                          {p3.directory.distanceUnavailableNote}
                        </p>
                      ) : null}

                      <div className="mt-3 space-y-1 text-xs text-ink-muted">
                        <p>
                          <span className="font-medium text-ink-secondary">Phone:</span>{' '}
                          {facility.phone ?? p3.directory.unavailable}
                        </p>
                        <p>
                          <span className="font-medium text-ink-secondary">Website:</span>{' '}
                          {webHref ? (
                            <a href={webHref} target="_blank" rel="noopener noreferrer" className="text-brand underline">
                              {webHref}
                            </a>
                          ) : (
                            p3.directory.unavailable
                          )}
                        </p>
                        {facility.emergency_services_verified ? (
                          <p className="font-semibold text-emergency">{p3.directory.emergencyVerifiedBadge}</p>
                        ) : null}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                      <AppLink to={`/hospitals/${facility.slug}`} variant="primary" size="sm">
                        {p3.directory.viewDetails}
                      </AppLink>
                      <a
                        href={directionsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-sm font-medium text-ink hover:bg-surface-subtle cc-transition"
                      >
                        <span>{p3.directory.directions}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                      {hasCoords ? (
                        <button
                          type="button"
                          onClick={() => focusItemOnMap(facility.id)}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-sm font-medium text-ink hover:bg-surface-subtle cursor-pointer cc-transition"
                        >
                          <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p3.directory.osmFocusOnMap}</span>
                        </button>
                      ) : null}
                      {telHref ? (
                        <a
                          href={telHref}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas px-3 text-sm font-medium text-success hover:bg-surface-subtle cc-transition"
                        >
                          <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{p3.directory.callFacility}</span>
                        </a>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>

            {paginated.totalPages > 1 ? (
              <div className="mt-8 flex items-center justify-center gap-4">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={paginated.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {p3.directory.previousPage}
                </Button>
                <span className="text-sm text-ink-secondary tabular-nums">
                  {p3.directory.pageOf} {paginated.page} / {paginated.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={paginated.page >= paginated.totalPages}
                  onClick={() => setPage((p) => Math.min(paginated.totalPages, p + 1))}
                >
                  {p3.directory.nextPage}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Geolocation permission explanation modal */}
      <AccessibleModal
        open={locationModalOpen}
        onClose={() => setLocationModalOpen(false)}
        title={p3.directory.locationExplainTitle}
      >
        <p className="text-sm leading-relaxed text-ink-secondary">{p3.directory.locationExplainBody}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={() => {
              setLocationModalOpen(false);
              globalThis.setTimeout(() => manualInputRef.current?.focus(), 60);
            }}
          >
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

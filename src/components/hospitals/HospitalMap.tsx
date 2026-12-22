import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { MarkerClusterGroup as RawMarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';

if (typeof window !== 'undefined' && maplibreWorkerUrl) {
  setWorkerUrl(new URL(maplibreWorkerUrl, window.location.href).href);
}

interface LeafletClusterGroup extends L.FeatureGroup {
  zoomToShowLayer?: (layer: L.Layer, callback?: () => void) => void;
}
import {
  AlertTriangle,
  Crosshair,
  LocateFixed,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { getMapConfig } from '../../config/mapConfig';
import { useApp } from '../../context/AppContext';
import type { HealthcareFacilityWithDetails } from '../../types/database';
import { sanitizePhoneHref } from '../../utils/facilityUtils';
import {
  buildDirectionsUrl,
  formatDistanceKm,
  isValidCoordinate,
  NEPAL_DEFAULT_CENTER,
  NEPAL_DEFAULT_ZOOM,
  type GeoCoordinates,
} from '../../utils/geo';
import type { OsmDiscoveredFacility } from '../../utils/overpassUtils';
import { Button } from '../ui/Button';

export interface HospitalMapProps {
  facilities: readonly HealthcareFacilityWithDetails[];
  osmFacilities?: readonly OsmDiscoveredFacility[];
  userLocation?: GeoCoordinates | null;
  radiusKm?: number;
  locationLabel?: string;
  heightClass?: string;
  defaultZoom?: number;
  selectedId?: string;
  onSelectFacility?: (id: string) => void;
}

type UnifiedMarkerItem =
  | {
      kind: 'supabase';
      id: string;
      name: string;
      typeLabel: string;
      lat: number;
      lng: number;
      distanceKm: number | null;
      addressText: string;
      phone: string | null;
      website: string | null;
      directionsUrl: string;
      slug: string;
      isEmergency: boolean;
      isVerified: boolean;
      openingHours: string | null;
      speciality: string | null;
      isIncomplete: boolean;
      osmPermalink: string | null;
    }
  | {
      kind: 'osm';
      id: string;
      name: string;
      typeLabel: string;
      lat: number;
      lng: number;
      distanceKm: number;
      addressText: string;
      phone: string | null;
      website: string | null;
      directionsUrl: string;
      category: OsmDiscoveredFacility['category'];
      isEmergency: boolean;
      openingHours: string | null;
      speciality: string | null;
      isIncomplete: boolean;
      osmPermalink: string;
    };

function supportsWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function createPinIcon(opts: {
  bg: string;
  border: string;
  glyph: string;
  selected: boolean;
  dashed?: boolean;
}): L.DivIcon {
  const size = opts.selected ? 34 : 28;
  const ringStyle = opts.selected
    ? 'box-shadow: 0 0 0 4px rgba(14, 116, 144, 0.32), 0 4px 10px rgba(15, 23, 42, 0.28);'
    : 'box-shadow: 0 2px 6px rgba(15, 23, 42, 0.26);';
  const borderStyle = opts.dashed ? `2px dashed ${opts.border}` : `2px solid ${opts.border}`;

  return L.divIcon({
    className: 'ss-leaflet-pin-wrapper',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:9999px;background:${opts.bg};color:#ffffff;border:${borderStyle};font-size:${opts.glyph.length > 1 ? '10px' : '12px'};font-weight:700;line-height:1;font-family:system-ui,-apple-system,sans-serif;${ringStyle}">${opts.glyph}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2) - 4],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'ss-leaflet-user-wrapper',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:rgba(13,148,136,0.22);border:2px solid #0f766e;"><span style="width:10px;height:10px;border-radius:9999px;background:#0f766e;border:2px solid #ffffff;"></span></span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -14],
  });
}

function buildPopupElement(
  item: UnifiedMarkerItem,
  labels: {
    sourceDirectoryBadge: string;
    sourceOsmBadge: string;
    viewDetails: string;
    directions: string;
    callFacility: string;
    osmIncompleteBadge: string;
    osmOpeningHoursLabel: string;
    osmViewRecordLink: string;
    distanceAwaySuffix: string;
  },
  onViewDetails: (slug: string) => void
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'min-w-[210px] max-w-[260px] space-y-1.5 text-slate-900 font-sans';

  const topRow = document.createElement('div');
  topRow.className = 'flex flex-wrap items-center gap-1.5 text-[11px] font-semibold';

  const sourceBadge = document.createElement('span');
  sourceBadge.className =
    item.kind === 'supabase'
      ? item.isVerified
        ? 'inline-block rounded bg-sky-100 px-1.5 py-0.5 text-sky-900'
        : 'inline-block rounded bg-slate-100 px-1.5 py-0.5 text-slate-800'
      : 'inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900';
  sourceBadge.textContent =
    item.kind === 'supabase'
      ? `${labels.sourceDirectoryBadge}${item.isVerified ? ' · Verified' : ''}`
      : `${labels.sourceOsmBadge} · Unverified`;
  topRow.appendChild(sourceBadge);

  const typeSpan = document.createElement('span');
  typeSpan.className = 'text-slate-600';
  typeSpan.textContent = item.typeLabel;
  topRow.appendChild(typeSpan);
  root.appendChild(topRow);

  const title = document.createElement('p');
  title.className = 'text-sm font-bold leading-snug text-slate-900 m-0';
  title.textContent = item.name;
  root.appendChild(title);

  if (item.addressText) {
    const addr = document.createElement('p');
    addr.className = 'text-xs text-slate-600 leading-snug m-0';
    addr.textContent = item.addressText;
    root.appendChild(addr);
  }

  if (typeof item.distanceKm === 'number') {
    const dist = document.createElement('p');
    dist.className = 'text-xs font-semibold text-teal-700 m-0';
    dist.textContent = `~ ${formatDistanceKm(item.distanceKm)} ${labels.distanceAwaySuffix}`;
    root.appendChild(dist);
  }

  if (item.openingHours) {
    const hours = document.createElement('p');
    hours.className = 'text-xs text-slate-700 m-0';
    hours.textContent = `${labels.osmOpeningHoursLabel} ${item.openingHours}`;
    root.appendChild(hours);
  }

  if (item.isIncomplete) {
    const incomplete = document.createElement('p');
    incomplete.className = 'text-[11px] font-medium text-amber-800 m-0';
    incomplete.textContent = labels.osmIncompleteBadge;
    root.appendChild(incomplete);
  }

  const actions = document.createElement('div');
  actions.className = 'flex flex-wrap items-center gap-2.5 pt-1.5 text-xs font-semibold';

  if (item.kind === 'supabase') {
    const detailBtn = document.createElement('button');
    detailBtn.type = 'button';
    detailBtn.className = 'text-sky-700 underline cursor-pointer bg-transparent border-0 p-0 text-xs font-semibold';
    detailBtn.textContent = labels.viewDetails;
    detailBtn.addEventListener('click', () => onViewDetails(item.slug));
    actions.appendChild(detailBtn);
  } else if (item.osmPermalink) {
    const osmLink = document.createElement('a');
    osmLink.href = item.osmPermalink;
    osmLink.target = '_blank';
    osmLink.rel = 'noopener noreferrer';
    osmLink.className = 'text-emerald-700 underline';
    osmLink.textContent = labels.osmViewRecordLink;
    actions.appendChild(osmLink);
  }

  const dirLink = document.createElement('a');
  dirLink.href = item.directionsUrl;
  dirLink.target = '_blank';
  dirLink.rel = 'noopener noreferrer';
  dirLink.className = 'text-slate-700 underline';
  dirLink.textContent = labels.directions;
  actions.appendChild(dirLink);

  const telHref = sanitizePhoneHref(item.phone);
  if (telHref) {
    const telLink = document.createElement('a');
    telLink.href = telHref;
    telLink.className = 'text-emerald-800 underline';
    telLink.textContent = labels.callFacility;
    actions.appendChild(telLink);
  }

  root.appendChild(actions);
  return root;
}

export function HospitalMap({
  facilities,
  osmFacilities = [],
  userLocation = null,
  radiusKm,
  locationLabel,
  heightClass = 'h-[340px] sm:h-[440px]',
  defaultZoom,
  selectedId: controlledSelectedId,
  onSelectFacility,
}: HospitalMapProps) {
  const { p3, language, theme, navigate } = useApp();
  const [internalSelectedId, setInternalSelectedId] = useState<string>('');
  const [tileWarning, setTileWarning] = useState<boolean>(false);
  const [tileRetryNonce, setTileRetryNonce] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.Layer | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | LeafletClusterGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.Marker>>(new Map());
  const navigateRef = useRef(navigate);
  const onSelectRef = useRef(onSelectFacility);
  const lastViewportKeyRef = useRef<string>('');

  navigateRef.current = navigate;
  onSelectRef.current = onSelectFacility;

  const selectedId = controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;
  const setSelectedId = (id: string) => {
    setInternalSelectedId(id);
    onSelectRef.current?.(id);
  };

  const unifiedMarkers = useMemo<UnifiedMarkerItem[]>(() => {
    const supaItems: UnifiedMarkerItem[] = facilities
      .filter((f) => isValidCoordinate(f.latitude, f.longitude))
      .map((f) => ({
        kind: 'supabase',
        id: f.id,
        name: f.name,
        typeLabel: f.facility_type,
        lat: f.latitude as number,
        lng: f.longitude as number,
        distanceKm: typeof f.distanceKm === 'number' ? f.distanceKm : null,
        addressText: [f.address, f.municipality, f.district].filter(Boolean).join(', '),
        phone: f.phone,
        website: f.official_website,
        directionsUrl: buildDirectionsUrl({
          latitude: f.latitude,
          longitude: f.longitude,
          name: f.name,
          address: f.address,
          municipality: f.municipality,
          countryCode: f.country_code,
          origin: userLocation,
        }),
        slug: f.slug,
        isEmergency: f.emergency_services_verified,
        isVerified: f.verification_status === 'verified',
        openingHours: null,
        speciality: f.specializations.slice(0, 2).join(', ') || null,
        isIncomplete: false,
        osmPermalink: null,
      }));

    const osmItems: UnifiedMarkerItem[] = osmFacilities
      .filter((o) => isValidCoordinate(o.latitude, o.longitude))
      .map((o) => ({
        kind: 'osm',
        id: o.id,
        name: o.displayName,
        typeLabel: language === 'ne' ? o.facilityTypeLabelNe : o.facilityTypeLabel,
        lat: o.latitude,
        lng: o.longitude,
        distanceKm: o.distanceKm,
        addressText: o.address ?? '',
        phone: o.phone,
        website: o.website,
        directionsUrl: buildDirectionsUrl({
          latitude: o.latitude,
          longitude: o.longitude,
          name: o.displayName,
          address: o.address,
          origin: userLocation,
        }),
        category: o.category,
        isEmergency: o.emergencyYes,
        openingHours: o.openingHours,
        speciality: o.speciality,
        isIncomplete: o.isIncomplete,
        osmPermalink: o.osmPermalink,
      }));

    return [...supaItems, ...osmItems];
  }, [facilities, osmFacilities, userLocation, language]);

  const initialCenter = useMemo<[number, number]>(() => {
    if (userLocation && isValidCoordinate(userLocation.lat, userLocation.lng)) {
      return [userLocation.lat, userLocation.lng];
    }
    if (unifiedMarkers.length > 0) {
      return [unifiedMarkers[0].lat, unifiedMarkers[0].lng];
    }
    return [NEPAL_DEFAULT_CENTER.lat, NEPAL_DEFAULT_CENTER.lng];
  }, [userLocation, unifiedMarkers]);

  const initialZoom = useMemo(() => {
    if (defaultZoom) return defaultZoom;
    if (userLocation) return 12;
    if (unifiedMarkers.length === 1) return 14;
    if (unifiedMarkers.length > 1) return 10;
    return NEPAL_DEFAULT_ZOOM;
  }, [defaultZoom, userLocation, unifiedMarkers.length]);

  // 1. Mount single Leaflet map instance + ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: initialCenter,
      zoom: initialZoom,
      zoomControl: true,
      attributionControl: false,
    });

    L.control.attribution({ prefix: false }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomleft' }).addTo(map);

    mapRef.current = map;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(el);

    const frameId = window.requestAnimationFrame(() => {
      map.invalidateSize({ animate: false });
    });

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      baseLayerRef.current = null;
      markerLayerRef.current = null;
      userLayerRef.current = null;
      markersByIdRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Attach or swap OpenFreeMap / configurable raster base layer safely
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    setTileWarning(false);

    if (baseLayerRef.current) {
      try {
        map.removeLayer(baseLayerRef.current);
      } catch {
        // ignore partial WebGL layer teardown
      }
      baseLayerRef.current = null;
    }

    const cfg = getMapConfig();

    if (cfg.provider === 'raster' && cfg.rasterTileUrl) {
      let tileErrorCount = 0;
      const tileLayer = L.tileLayer(cfg.rasterTileUrl, {
        attribution: cfg.rasterAttribution,
        maxZoom: 19,
      });
      tileLayer.on('tileerror', () => {
        tileErrorCount += 1;
        if (tileErrorCount >= 3) {
          setTileWarning(true);
        }
      });
      tileLayer.on('load', () => {
        tileErrorCount = 0;
        setTileWarning(false);
      });
      tileLayer.addTo(map);
      baseLayerRef.current = tileLayer;
      return;
    }

    if (!supportsWebGL()) {
      setTileWarning(true);
      return;
    }

    try {
      const styleUrl = theme === 'dark' ? cfg.openFreeMapDarkStyleUrl : cfg.openFreeMapLightStyleUrl;
      const glLayer = maplibreGL({
        style: styleUrl,
        attributionControl: false,
      });
      glLayer.addTo(map);
      baseLayerRef.current = glLayer;

      // Ensure explicit OpenFreeMap + OpenStreetMap attribution is present
      const attribControl = (map as unknown as { attributionControl?: L.Control.Attribution }).attributionControl;
      if (attribControl) {
        attribControl.setPrefix(false);
        attribControl.addAttribution(cfg.openFreeMapAttribution);
      }

      const glMap = glLayer.getMaplibreMap?.();
      if (glMap) {
        glMap.on('error', () => {
          setTileWarning(true);
        });
      }
    } catch {
      setTileWarning(true);
    }
  }, [theme, tileRetryNonce]);

  // 3. Render user temporary location + facility markers (with MarkerCluster for > 15 markers)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (markerLayerRef.current) {
      map.removeLayer(markerLayerRef.current);
      markerLayerRef.current = null;
    }
    if (userLayerRef.current) {
      map.removeLayer(userLayerRef.current);
      userLayerRef.current = null;
    }
    markersByIdRef.current.clear();

    if (userLocation && isValidCoordinate(userLocation.lat, userLocation.lng)) {
      const userGroup = L.layerGroup();
      if (typeof radiusKm === 'number' && Number.isFinite(radiusKm) && radiusKm > 0) {
        L.circle([userLocation.lat, userLocation.lng], {
          radius: radiusKm * 1000,
          color: '#0f766e',
          weight: 1.5,
          opacity: 0.55,
          dashArray: '6 6',
          fillColor: '#0f766e',
          fillOpacity: 0.05,
          interactive: false,
        }).addTo(userGroup);
      }
      const userMarker = L.marker([userLocation.lat, userLocation.lng], {
        icon: createUserLocationIcon(),
        title: locationLabel || p3.directory.locationActiveLabel,
        zIndexOffset: 900,
      });
      const userPopupEl = document.createElement('div');
      userPopupEl.className = 'text-xs font-semibold text-teal-800';
      userPopupEl.textContent = locationLabel || p3.directory.locationActiveLabel;
      userMarker.bindPopup(userPopupEl);
      userMarker.addTo(userGroup);
      userGroup.addTo(map);
      userLayerRef.current = userGroup;
    }

    const useCluster = unifiedMarkers.length > 15;
    const containerGroup: L.LayerGroup | LeafletClusterGroup = useCluster
      ? (new RawMarkerClusterGroup({
          chunkedLoading: true,
          maxClusterRadius: 48,
          showCoverageOnHover: false,
          spiderfyOnMaxZoom: true,
          animate: !prefersReducedMotion,
        }) as unknown as LeafletClusterGroup)
      : L.layerGroup();

    const popupLabels = {
      sourceDirectoryBadge: p3.directory.sourceDirectoryBadge,
      sourceOsmBadge: p3.directory.sourceOsmBadge,
      viewDetails: p3.directory.viewDetails,
      directions: p3.directory.directions,
      callFacility: p3.directory.callFacility,
      osmIncompleteBadge: p3.directory.osmIncompleteBadge,
      osmOpeningHoursLabel: p3.directory.osmOpeningHoursLabel,
      osmViewRecordLink: p3.directory.osmViewRecordLink,
      distanceAwaySuffix: p3.directory.distanceAwaySuffix,
    };

    for (const item of unifiedMarkers) {
      const isSelected = selectedId === item.id;
      let icon: L.DivIcon;

      if (item.kind === 'supabase') {
        icon = createPinIcon({
          bg: item.isEmergency ? '#b91c1c' : item.isVerified ? '#0369a1' : '#475569',
          border: '#ffffff',
          glyph: item.isEmergency ? '!' : item.isVerified ? '✓' : 'H',
          selected: isSelected,
        });
      } else {
        const osmStyle =
          item.category === 'hospital'
            ? { bg: '#1d4ed8', glyph: 'H' }
            : item.category === 'clinic'
              ? { bg: '#0f766e', glyph: '+' }
              : item.category === 'doctor'
                ? { bg: '#b45309', glyph: 'Dr' }
                : { bg: '#475569', glyph: '•' };
        icon = createPinIcon({
          bg: osmStyle.bg,
          border: '#e2e8f0',
          glyph: osmStyle.glyph,
          selected: isSelected,
          dashed: true,
        });
      }

      const marker = L.marker([item.lat, item.lng], {
        icon,
        title: `${item.name} (${item.typeLabel})`,
        keyboard: true,
      });

      marker.bindPopup(
        () =>
          buildPopupElement(item, popupLabels, (slug) => {
            navigateRef.current(`/hospitals/${slug}`);
          }),
        { maxWidth: 280 }
      );

      marker.on('click', () => {
        setInternalSelectedId(item.id);
        onSelectRef.current?.(item.id);
      });

      markersByIdRef.current.set(item.id, marker);
      marker.addTo(containerGroup);
    }

    containerGroup.addTo(map);
    markerLayerRef.current = containerGroup;
  }, [unifiedMarkers, userLocation, radiusKm, locationLabel, selectedId, p3]);

  // 4. Adjust viewport when user location, radius, or facility set changes significantly (before opening selected popup)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const viewportKey = `${userLocation ? `${userLocation.lat.toFixed(3)},${userLocation.lng.toFixed(3)}:${radiusKm ?? 'all'}` : 'none'}::${unifiedMarkers.length}`;
    if (viewportKey === lastViewportKeyRef.current) return;
    lastViewportKeyRef.current = viewportKey;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (userLocation && isValidCoordinate(userLocation.lat, userLocation.lng)) {
      const nearestMarkers = unifiedMarkers.slice(0, 12);
      if (nearestMarkers.length > 0) {
        const bounds = L.latLngBounds([[userLocation.lat, userLocation.lng]]);
        for (const m of nearestMarkers) {
          bounds.extend([m.lat, m.lng]);
        }
        map.fitBounds(bounds, {
          padding: [42, 42],
          maxZoom: 14,
          animate: !prefersReducedMotion,
        });
      } else {
        map.setView([userLocation.lat, userLocation.lng], 12, { animate: !prefersReducedMotion });
      }
      return;
    }

    if (unifiedMarkers.length === 1) {
      map.setView([unifiedMarkers[0].lat, unifiedMarkers[0].lng], defaultZoom ?? 14, {
        animate: !prefersReducedMotion,
      });
    } else if (unifiedMarkers.length > 1) {
      const bounds = L.latLngBounds(unifiedMarkers.map((m) => [m.lat, m.lng] as [number, number]));
      map.fitBounds(bounds, {
        padding: [36, 36],
        maxZoom: 14,
        animate: !prefersReducedMotion,
      });
    }
  }, [userLocation, radiusKm, unifiedMarkers, defaultZoom]);

  // 5. Open popup and zoom/pan smoothly when selectedId changes externally (e.g. clicking list card or pin strip)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedId) return;
    const marker = markersByIdRef.current.get(selectedId);
    if (!marker) return;

    const group = markerLayerRef.current;
    if (group && 'zoomToShowLayer' in group && typeof group.zoomToShowLayer === 'function') {
      group.zoomToShowLayer(marker, () => {
        marker.openPopup();
      });
    } else {
      marker.openPopup();
    }
  }, [selectedId]);

  const handleFitAll = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = unifiedMarkers.map((m) => [m.lat, m.lng]);
    if (userLocation && isValidCoordinate(userLocation.lat, userLocation.lng)) {
      pts.push([userLocation.lat, userLocation.lng]);
    }
    if (pts.length === 0) {
      map.setView([NEPAL_DEFAULT_CENTER.lat, NEPAL_DEFAULT_CENTER.lng], NEPAL_DEFAULT_ZOOM);
      return;
    }
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    map.fitBounds(L.latLngBounds(pts), {
      padding: [36, 36],
      maxZoom: 14,
      animate: !prefersReducedMotion,
    });
  };

  return (
    <div className="space-y-3">
      {tileWarning ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-xs sm:text-sm text-ink"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>{p3.directory.mapTileWarning}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setTileRetryNonce((n) => n + 1)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{p3.directory.retryMapTiles}</span>
          </Button>
        </div>
      ) : null}

      <div
        className={`isolate relative z-0 w-full overflow-hidden rounded-xl border border-border bg-surface-subtle ${heightClass}`}
      >
        <div
          ref={containerRef}
          data-testid="leaflet-hospital-map"
          className="h-full w-full"
          aria-label="Interactive healthcare facilities map"
        />
        {unifiedMarkers.length > 1 ? (
          <div className="pointer-events-auto absolute right-3 top-3 z-[450]">
            <button
              type="button"
              onClick={handleFitAll}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-canvas/95 px-2.5 py-1.5 text-xs font-semibold text-ink shadow-sm backdrop-blur hover:bg-surface cursor-pointer"
            >
              <Crosshair className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>{p3.directory.mapFitBoundsButton}</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Legend & attribution strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-2.5 text-xs text-ink-secondary">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#b91c1c]" aria-hidden="true" />
            <span>{p3.directory.emergencyVerifiedBadge}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full bg-[#0369a1]" aria-hidden="true" />
            <span>{p3.directory.sourceDirectoryBadge}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full border border-dashed border-slate-300 bg-[#1d4ed8]" aria-hidden="true" />
            <span>OSM Hospital</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-full border border-dashed border-slate-300 bg-[#0f766e]" aria-hidden="true" />
            <span>OSM Clinic</span>
          </span>
          {userLocation ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-teal">
              <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Your location</span>
            </span>
          ) : null}
        </div>
        <span className="text-[11px] text-ink-muted">{p3.directory.mapAttributionNote}</span>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-2 text-xs text-ink-muted">
        <p className="flex items-start gap-1.5">
          <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
          <span>{p3.directory.mapNonEmergencyNote}</span>
        </p>
        {unifiedMarkers.length === 0 ? (
          <p className="font-medium text-ink-secondary">{p3.directory.noCoordsOnMap}</p>
        ) : null}
      </div>

      {/* Keyboard-accessible summary of mappable markers when displaying a multi-facility directory */}
      {unifiedMarkers.length > 1 ? (
        <div className="rounded-xl border border-border bg-surface p-3">
          <p className="mb-2 text-xs font-semibold text-ink-secondary">
            {p3.directory.mapPinsListTitle} ({unifiedMarkers.length})
          </p>
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {unifiedMarkers.slice(0, 30).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-left text-xs transition cursor-pointer ${
                  selectedId === m.id
                    ? 'border-brand bg-brand-soft font-semibold text-brand-strong'
                    : 'border-border bg-canvas text-ink hover:bg-surface-subtle'
                }`}
              >
                <span className="truncate max-w-[200px]">{m.name}</span>
                <span className="text-ink-muted">· {m.typeLabel}</span>
                {typeof m.distanceKm === 'number' ? (
                  <span className="text-teal tabular-nums">({formatDistanceKm(m.distanceKm)})</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default HospitalMap;

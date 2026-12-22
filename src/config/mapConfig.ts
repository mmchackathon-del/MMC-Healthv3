export type MapTileProviderKind = 'openfreemap' | 'raster';

function readViteEnv(key: string): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  return (metaEnv?.[key] ?? '').trim();
}

export interface MapProviderConfig {
  provider: MapTileProviderKind;
  openFreeMapLightStyleUrl: string;
  openFreeMapDarkStyleUrl: string;
  rasterTileUrl: string;
  rasterAttribution: string;
  openFreeMapAttribution: string;
  overpassApiUrl: string;
  nominatimSearchUrl: string;
}

export const DEFAULT_OPENFREEMAP_LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
export const DEFAULT_OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';
export const DEFAULT_OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';
export const DEFAULT_NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

/**
 * Runtime-configurable map tile and Overpass API configuration.
 * Zero paid API keys required. Providers can be swapped via VITE_MAP_* env vars
 * without modifying map rendering components.
 */
export function getMapConfig(): MapProviderConfig {
  const rawProvider = readViteEnv('VITE_MAP_TILE_PROVIDER').toLowerCase();
  const rasterTileUrl = readViteEnv('VITE_MAP_RASTER_TILE_URL');
  const provider: MapTileProviderKind =
    rawProvider === 'raster' && rasterTileUrl ? 'raster' : 'openfreemap';

  const openFreeMapLightStyleUrl =
    readViteEnv('VITE_MAP_STYLE_URL') || DEFAULT_OPENFREEMAP_LIGHT_STYLE;
  const openFreeMapDarkStyleUrl =
    readViteEnv('VITE_MAP_STYLE_DARK_URL') || DEFAULT_OPENFREEMAP_DARK_STYLE;

  const overpassApiUrl = readViteEnv('VITE_OVERPASS_API_URL') || DEFAULT_OVERPASS_API_URL;
  const nominatimSearchUrl =
    readViteEnv('VITE_NOMINATIM_SEARCH_URL') || DEFAULT_NOMINATIM_SEARCH_URL;

  return {
    provider,
    openFreeMapLightStyleUrl,
    openFreeMapDarkStyleUrl,
    rasterTileUrl,
    rasterAttribution:
      readViteEnv('VITE_MAP_RASTER_ATTRIBUTION') ||
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    openFreeMapAttribution:
      '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    overpassApiUrl,
    nominatimSearchUrl,
  };
}

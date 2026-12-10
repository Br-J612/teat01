import type { Geometry, LineString, MultiLineString, Position } from 'geojson';
import type {
  PlateBoundaryCategory,
  PlateBoundaryCollection,
  PlateBoundaryFeature,
} from '../types/plateBoundary';

export const USGS_PLATE_BOUNDARIES_QUERY_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer/1/query?where=1%3D1&outFields=NAME%2CLABEL&outSR=4326&f=geojson';

export const USGS_PLATE_BOUNDARIES_SERVICE_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer';

const MAX_PAGINATION_PAGES = 25;

export interface PlateBoundaryStyleSpec {
  category: PlateBoundaryCategory;
  translatedLabel: string;
  color: string;
  weight: number;
  opacity: number;
  dashArray?: string;
  lineDescription: string;
}

export const PLATE_BOUNDARY_STYLES: Record<
  PlateBoundaryCategory,
  PlateBoundaryStyleSpec
> = {
  convergent: {
    category: 'convergent',
    translatedLabel: '수렴 경계',
    color: '#991b1b',
    weight: 2.5,
    opacity: 0.9,
    lineDescription: '짙은 붉은 실선',
  },
  divergent: {
    category: 'divergent',
    translatedLabel: '발산 경계',
    color: '#0f766e',
    weight: 2.4,
    opacity: 0.9,
    dashArray: '10 6',
    lineDescription: '짙은 청록색 긴 점선',
  },
  transform: {
    category: 'transform',
    translatedLabel: '보존 경계',
    color: '#334155',
    weight: 2.2,
    opacity: 0.9,
    dashArray: '3 5',
    lineDescription: '짙은 회색 짧은 점선',
  },
  other: {
    category: 'other',
    translatedLabel: '기타·미분류 경계',
    color: '#94a3b8',
    weight: 1.8,
    opacity: 0.85,
    dashArray: '4 4',
    lineDescription: '옅은 회색 점선',
  },
};

export const PLATE_BOUNDARY_CATEGORIES: PlateBoundaryCategory[] = [
  'convergent',
  'divergent',
  'transform',
  'other',
];

export function translatePlateBoundaryLabel(rawLabel: unknown): {
  category: PlateBoundaryCategory;
  translatedLabel: string;
  rawLabel: string | null;
} {
  const trimmed =
    typeof rawLabel === 'string' && rawLabel.trim().length > 0
      ? rawLabel.trim()
      : null;

  switch (trimmed) {
    case 'Convergent Boundary':
      return {
        category: 'convergent',
        translatedLabel: '수렴 경계',
        rawLabel: trimmed,
      };
    case 'Divergent Boundary':
      return {
        category: 'divergent',
        translatedLabel: '발산 경계',
        rawLabel: trimmed,
      };
    case 'Transform Boundary':
      return {
        category: 'transform',
        translatedLabel: '보존 경계',
        rawLabel: trimmed,
      };
    default:
      return {
        category: 'other',
        translatedLabel: '기타·미분류 경계',
        rawLabel: trimmed,
      };
  }
}

function isAllowedWgs84Crs(crs: unknown): boolean {
  if (crs === undefined || crs === null) {
    return true;
  }
  if (typeof crs !== 'object') {
    return false;
  }
  const properties = (crs as { properties?: { name?: unknown } }).properties;
  const name =
    typeof properties?.name === 'string'
      ? properties.name.toUpperCase()
      : '';
  return (
    name.includes('4326') ||
    name.includes('CRS84') ||
    name.includes('WGS84') ||
    name === ''
  );
}

function isValidLonLat(pos: unknown): pos is Position {
  if (!Array.isArray(pos) || pos.length < 2) {
    return false;
  }
  const lon = pos[0];
  const lat = pos[1];
  return (
    typeof lon === 'number' &&
    Number.isFinite(lon) &&
    lon >= -180 &&
    lon <= 180 &&
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90
  );
}

function splitAntimeridianLine(rawCoords: unknown): Position[][] {
  if (!Array.isArray(rawCoords)) {
    return [];
  }
  const validCoords = rawCoords.filter(isValidLonLat);
  if (validCoords.length < 2) {
    return [];
  }

  const segments: Position[][] = [];
  let current: Position[] = [[validCoords[0][0], validCoords[0][1]]];

  for (let i = 1; i < validCoords.length; i += 1) {
    const prev = validCoords[i - 1];
    const next = validCoords[i];
    const lon1 = prev[0];
    const lat1 = prev[1];
    const lon2 = next[0];
    const lat2 = next[1];
    const deltaLon = lon2 - lon1;

    if (Math.abs(deltaLon) > 180) {
      const crossingSign = deltaLon > 0 ? -1 : 1;
      const boundaryLon1 = crossingSign * 180;
      const boundaryLon2 = -crossingSign * 180;
      const adjustedDelta = deltaLon > 0 ? deltaLon - 360 : deltaLon + 360;
      const t =
        adjustedDelta !== 0 ? (boundaryLon1 - lon1) / adjustedDelta : 0.5;
      const clampedT = Math.max(0, Math.min(1, t));
      const crossLat = lat1 + clampedT * (lat2 - lat1);

      current.push([boundaryLon1, crossLat]);
      if (current.length >= 2) {
        segments.push(current);
      }
      current = [
        [boundaryLon2, crossLat],
        [lon2, lat2],
      ];
    } else {
      current.push([lon2, lat2]);
    }
  }

  if (current.length >= 2) {
    segments.push(current);
  }

  return segments;
}

function normalizeGeometry(rawGeometry: unknown): Geometry | null {
  if (!rawGeometry || typeof rawGeometry !== 'object') {
    return null;
  }
  const geom = rawGeometry as { type?: unknown; coordinates?: unknown };

  if (geom.type === 'LineString') {
    const parts = splitAntimeridianLine(geom.coordinates);
    if (parts.length === 0) {
      return null;
    }
    if (parts.length === 1) {
      const line: LineString = {
        type: 'LineString',
        coordinates: parts[0],
      };
      return line;
    }
    const multi: MultiLineString = {
      type: 'MultiLineString',
      coordinates: parts,
    };
    return multi;
  }

  if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
    const allParts: Position[][] = [];
    for (const line of geom.coordinates) {
      allParts.push(...splitAntimeridianLine(line));
    }
    if (allParts.length === 0) {
      return null;
    }
    if (allParts.length === 1) {
      const single: LineString = {
        type: 'LineString',
        coordinates: allParts[0],
      };
      return single;
    }
    const multi: MultiLineString = {
      type: 'MultiLineString',
      coordinates: allParts,
    };
    return multi;
  }

  return null;
}

interface RawArcGisGeoJsonResponse {
  error?: {
    code?: unknown;
    message?: unknown;
  };
  type?: unknown;
  crs?: unknown;
  exceededTransferLimit?: unknown;
  properties?: {
    exceededTransferLimit?: unknown;
  } | null;
  features?: unknown;
}

function parseSingleGeoJsonPage(payload: unknown): {
  features: PlateBoundaryFeature[];
  exceededTransferLimit: boolean;
  rawFeatureCount: number;
} {
  if (!payload || typeof payload !== 'object') {
    throw new Error('판 경계 응답이 올바른 JSON 객체가 아닙니다.');
  }

  const data = payload as RawArcGisGeoJsonResponse;

  if (data.error && typeof data.error === 'object') {
    const msg =
      typeof data.error.message === 'string' && data.error.message.trim()
        ? data.error.message.trim()
        : 'USGS 판 경계 서비스에서 오류가 반환되었습니다.';
    throw new Error(msg);
  }

  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error('판 경계 응답이 GeoJSON FeatureCollection 형식이 아닙니다.');
  }

  if (!isAllowedWgs84Crs(data.crs)) {
    throw new Error('판 경계 좌표계가 WGS84(EPSG:4326)와 일치하지 않습니다.');
  }

  const exceededTransferLimit = Boolean(
    data.exceededTransferLimit === true ||
      data.properties?.exceededTransferLimit === true,
  );

  const parsedFeatures: PlateBoundaryFeature[] = [];

  for (const rawFeature of data.features) {
    if (!rawFeature || typeof rawFeature !== 'object') {
      continue;
    }
    const candidate = rawFeature as {
      type?: unknown;
      geometry?: unknown;
      properties?: {
        NAME?: unknown;
        LABEL?: unknown;
      } | null;
    };

    if (candidate.type !== 'Feature') {
      continue;
    }

    const geometry = normalizeGeometry(candidate.geometry);
    if (!geometry) {
      continue;
    }

    const rawName = candidate.properties?.NAME;
    const name =
      typeof rawName === 'string' && rawName.trim().length > 0
        ? rawName.trim()
        : null;

    const labelInfo = translatePlateBoundaryLabel(candidate.properties?.LABEL);

    parsedFeatures.push({
      type: 'Feature',
      geometry,
      properties: {
        name,
        rawLabel: labelInfo.rawLabel,
        category: labelInfo.category,
        translatedLabel: labelInfo.translatedLabel,
      },
    });
  }

  return {
    features: parsedFeatures,
    exceededTransferLimit,
    rawFeatureCount: data.features.length,
  };
}

export async function fetchAllPlateBoundaries(
  signal: AbortSignal,
): Promise<PlateBoundaryCollection> {
  const allFeatures: PlateBoundaryFeature[] = [];
  let offset = 0;
  let pageSize: number | null = null;
  let pageCount = 0;
  let truncatedByLimit = false;

  while (pageCount < MAX_PAGINATION_PAGES) {
    const requestUrl =
      pageCount === 0
        ? USGS_PLATE_BOUNDARIES_QUERY_URL
        : `${USGS_PLATE_BOUNDARIES_QUERY_URL}&resultOffset=${offset}&resultRecordCount=${pageSize ?? 1000}`;

    const response = await fetch(requestUrl, { signal });
    if (!response.ok) {
      throw new Error(`USGS 판 경계 서버 응답 오류 (HTTP ${response.status})`);
    }

    const rawPayload: unknown = await response.json();
    const page = parseSingleGeoJsonPage(rawPayload);

    allFeatures.push(...page.features);
    pageCount += 1;

    if (!page.exceededTransferLimit || page.rawFeatureCount === 0) {
      truncatedByLimit = false;
      break;
    }

    if (pageSize === null) {
      pageSize = page.rawFeatureCount;
    }
    offset += page.rawFeatureCount;
    truncatedByLimit = true;
  }

  return {
    type: 'FeatureCollection',
    features: allFeatures,
    totalCount: allFeatures.length,
    truncatedByLimit,
  };
}

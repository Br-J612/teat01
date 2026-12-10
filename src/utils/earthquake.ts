import type {
  DepthFilterKey,
  EarthquakeFeedResult,
  EarthquakeItem,
  EarthquakeSortKey,
  EarthquakeSummary,
  PeriodKey,
} from '../types/earthquake';

export const PERIOD_OPTIONS: Array<{
  key: PeriodKey;
  label: string;
  url: string;
}> = [
  {
    key: 'day',
    label: '최근 24시간',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  },
  {
    key: 'week',
    label: '최근 7일',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson',
  },
  {
    key: 'month',
    label: '최근 30일',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson',
  },
];

export const DEFAULT_PERIOD: PeriodKey = 'week';
export const DEFAULT_MIN_MAGNITUDE = 2.5;
export const DEFAULT_DEPTH_FILTER: DepthFilterKey = 'all';

export const MIN_MAGNITUDE_OPTIONS = [
  2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0,
] as const;

export const DEPTH_FILTER_OPTIONS: Array<{
  key: DepthFilterKey;
  label: string;
}> = [
  { key: 'all', label: '전체' },
  { key: 'shallow', label: '70km 미만' },
  { key: 'intermediate', label: '70~300km 미만' },
  { key: 'deep', label: '300km 이상' },
  { key: 'unknown', label: '정보 없음' },
];

export function getPeriodInfo(period: PeriodKey) {
  return (
    PERIOD_OPTIONS.find((option) => option.key === period) ?? PERIOD_OPTIONS[1]
  );
}

export function getDepthFilterLabel(depth: DepthFilterKey): string {
  return (
    DEPTH_FILTER_OPTIONS.find((option) => option.key === depth)?.label ?? '전체'
  );
}

export type DepthCategoryKey = 'shallow' | 'intermediate' | 'deep' | 'unknown';

export interface DepthStyle {
  key: DepthCategoryKey;
  label: string;
  colorName: string;
  fillColor: string;
  strokeColor: string;
}

export const DEPTH_STYLES: Record<DepthCategoryKey, DepthStyle> = {
  shallow: {
    key: 'shallow',
    label: '70 km 미만',
    colorName: '주황색',
    fillColor: '#f97316',
    strokeColor: '#c2410c',
  },
  intermediate: {
    key: 'intermediate',
    label: '70 km 이상 ~ 300 km 미만',
    colorName: '파란색',
    fillColor: '#2563eb',
    strokeColor: '#1d4ed8',
  },
  deep: {
    key: 'deep',
    label: '300 km 이상',
    colorName: '보라색',
    fillColor: '#7c3aed',
    strokeColor: '#5b21b6',
  },
  unknown: {
    key: 'unknown',
    label: '깊이 정보 없음',
    colorName: '회색',
    fillColor: '#64748b',
    strokeColor: '#334155',
  },
};

export function getDepthStyle(depthKm: number | null): DepthStyle {
  if (depthKm === null || !Number.isFinite(depthKm)) {
    return DEPTH_STYLES.unknown;
  }
  if (depthKm < 70) {
    return DEPTH_STYLES.shallow;
  }
  if (depthKm < 300) {
    return DEPTH_STYLES.intermediate;
  }
  return DEPTH_STYLES.deep;
}

export function filterEarthquakes(
  items: EarthquakeItem[],
  minMagnitude: number,
  depthFilter: DepthFilterKey,
): EarthquakeItem[] {
  return items.filter((item) => {
    if (minMagnitude > DEFAULT_MIN_MAGNITUDE) {
      if (item.magnitude === null || item.magnitude < minMagnitude) {
        return false;
      }
    } else if (item.magnitude !== null && item.magnitude < minMagnitude) {
      return false;
    }

    if (depthFilter !== 'all') {
      const depthCategory = getDepthStyle(item.depthKm).key;
      if (depthCategory !== depthFilter) {
        return false;
      }
    }

    return true;
  });
}

export function sortEarthquakes(
  items: EarthquakeItem[],
  sortBy: EarthquakeSortKey,
): EarthquakeItem[] {
  const copy = [...items];
  copy.sort((a, b) => {
    if (sortBy === 'magnitude') {
      const magA = a.magnitude;
      const magB = b.magnitude;
      if (magA === null && magB !== null) return 1;
      if (magA !== null && magB === null) return -1;
      if (magA !== null && magB !== null && magA !== magB) {
        return magB - magA;
      }
    }

    const timeA = a.occurredAtMs;
    const timeB = b.occurredAtMs;
    if (timeA === null && timeB !== null) return 1;
    if (timeA !== null && timeB === null) return -1;
    if (timeA !== null && timeB !== null && timeA !== timeB) {
      return timeB - timeA;
    }

    const magFallbackA = a.magnitude ?? -Infinity;
    const magFallbackB = b.magnitude ?? -Infinity;
    return magFallbackB - magFallbackA;
  });
  return copy;
}

export function summarizeEarthquakes(items: EarthquakeItem[]): EarthquakeSummary {
  const depthCounts = {
    shallow: 0,
    intermediate: 0,
    deep: 0,
    unknown: 0,
  };

  let maxMagnitude: number | null = null;
  let missingMagnitudeCount = 0;
  let missingOccurredAtCount = 0;

  for (const item of items) {
    const depthKey = getDepthStyle(item.depthKm).key;
    depthCounts[depthKey] += 1;

    if (item.magnitude !== null && Number.isFinite(item.magnitude)) {
      if (maxMagnitude === null || item.magnitude > maxMagnitude) {
        maxMagnitude = item.magnitude;
      }
    } else {
      missingMagnitudeCount += 1;
    }

    if (item.occurredAtMs === null || !Number.isFinite(item.occurredAtMs)) {
      missingOccurredAtCount += 1;
    }
  }

  return {
    totalCount: items.length,
    maxMagnitude,
    missingMagnitudeCount,
    missingOccurredAtCount,
    depthCounts,
  };
}

export function getMagnitudeRadius(magnitude: number | null): number {
  if (magnitude === null || !Number.isFinite(magnitude)) {
    return 4;
  }
  return Math.max(4, Math.min(22, 4 + (magnitude - 2.5) * 3));
}

export function getMaxValidMagnitude(items: EarthquakeItem[]): number | null {
  let maxMagnitude: number | null = null;
  for (const item of items) {
    if (item.magnitude !== null && Number.isFinite(item.magnitude)) {
      if (maxMagnitude === null || item.magnitude > maxMagnitude) {
        maxMagnitude = item.magnitude;
      }
    }
  }
  return maxMagnitude;
}

function toFiniteNumberOrNull(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return null;
}

function toTrimmedStringOrNull(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getSafeUsgsUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (hostname !== 'earthquake.usgs.gov' && !hostname.endsWith('.usgs.gov')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatKstDateTime(epochMs: number | null): string {
  if (epochMs === null || !Number.isFinite(epochMs)) {
    return '시각 정보 없음';
  }
  try {
    const formatted = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(new Date(epochMs));
    return `${formatted} (한국시간 KST)`;
  } catch {
    return '시각 정보 없음';
  }
}

export function formatMagnitude(
  magnitude: number | null,
  magType: string | null,
): string {
  if (magnitude === null || !Number.isFinite(magnitude)) {
    return magType ? `값 없음 (${magType})` : '값 없음';
  }
  const value = magnitude.toFixed(1);
  return magType ? `${value} (${magType})` : value;
}

export function formatDepthKm(depthKm: number | null): string {
  if (depthKm === null || !Number.isFinite(depthKm)) {
    return '깊이 정보 없음';
  }
  return `${depthKm.toFixed(1)} km`;
}

interface RawGeoJsonFeature {
  id?: unknown;
  properties?: {
    type?: unknown;
    place?: unknown;
    mag?: unknown;
    magType?: unknown;
    time?: unknown;
    url?: unknown;
  } | null;
  geometry?: {
    type?: unknown;
    coordinates?: unknown;
  } | null;
}

interface RawGeoJsonCollection {
  type?: unknown;
  metadata?: {
    generated?: unknown;
  } | null;
  features?: unknown;
}

export function parseUsgsEarthquakeGeoJson(
  payload: unknown,
  fetchedAtMs: number,
): EarthquakeFeedResult {
  if (!payload || typeof payload !== 'object') {
    throw new Error('올바르지 않은 GeoJSON 응답 형식입니다.');
  }

  const data = payload as RawGeoJsonCollection;
  if (data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
    throw new Error('USGS 지진 목록 데이터를 찾을 수 없습니다.');
  }

  const generatedAtMs = toFiniteNumberOrNull(data.metadata?.generated);

  const items: EarthquakeItem[] = [];
  let totalEarthquakeFeatures = 0;
  let excludedInvalidCount = 0;

  data.features.forEach((rawFeature, index) => {
    if (!rawFeature || typeof rawFeature !== 'object') {
      return;
    }
    const feature = rawFeature as RawGeoJsonFeature;
    const props = feature.properties;
    if (!props || typeof props !== 'object') {
      return;
    }

    if (props.type !== 'earthquake') {
      return;
    }

    totalEarthquakeFeatures += 1;

    const geometry = feature.geometry;
    const coords = geometry?.type === 'Point' ? geometry.coordinates : null;
    if (!Array.isArray(coords) || coords.length < 2) {
      excludedInvalidCount += 1;
      return;
    }

    const longitude = toFiniteNumberOrNull(coords[0]);
    const latitude = toFiniteNumberOrNull(coords[1]);
    const depthKm = coords.length >= 3 ? toFiniteNumberOrNull(coords[2]) : null;

    if (
      latitude === null ||
      longitude === null ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      excludedInvalidCount += 1;
      return;
    }

    const rawId = toTrimmedStringOrNull(feature.id);
    const id = rawId ?? `eq-${index}-${latitude}-${longitude}`;

    items.push({
      id,
      latitude,
      longitude,
      depthKm,
      magnitude: toFiniteNumberOrNull(props.mag),
      magType: toTrimmedStringOrNull(props.magType),
      place: toTrimmedStringOrNull(props.place),
      occurredAtMs: toFiniteNumberOrNull(props.time),
      usgsUrl: getSafeUsgsUrl(props.url),
    });
  });

  return {
    items,
    totalEarthquakeFeatures,
    excludedInvalidCount,
    generatedAtMs,
    fetchedAtMs,
  };
}

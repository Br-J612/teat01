export type PeriodKey = 'day' | 'week' | 'month';

export type DepthFilterKey =
  | 'all'
  | 'shallow'
  | 'intermediate'
  | 'deep'
  | 'unknown';

export type EarthquakeSortKey = 'latest' | 'magnitude';

export interface EarthquakeItem {
  id: string;
  latitude: number;
  longitude: number;
  depthKm: number | null;
  magnitude: number | null;
  magType: string | null;
  place: string | null;
  occurredAtMs: number | null;
  usgsUrl: string | null;
}

export interface EarthquakeFeedResult {
  items: EarthquakeItem[];
  totalEarthquakeFeatures: number;
  excludedInvalidCount: number;
  generatedAtMs: number | null;
  fetchedAtMs: number;
}

export interface EarthquakeSummary {
  totalCount: number;
  maxMagnitude: number | null;
  missingMagnitudeCount: number;
  missingOccurredAtCount: number;
  depthCounts: {
    shallow: number;
    intermediate: number;
    deep: number;
    unknown: number;
  };
}

export type FeedStatus = 'loading' | 'success' | 'empty' | 'error';

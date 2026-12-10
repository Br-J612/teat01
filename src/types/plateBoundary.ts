import type { Feature, Geometry } from 'geojson';

export type PlateBoundaryCategory =
  | 'convergent'
  | 'divergent'
  | 'transform'
  | 'other';

export type PlateBoundaryStatus = 'idle' | 'loading' | 'success' | 'error';

export interface PlateBoundaryProperties {
  name: string | null;
  rawLabel: string | null;
  category: PlateBoundaryCategory;
  translatedLabel: string;
}

export type PlateBoundaryFeature = Feature<Geometry, PlateBoundaryProperties>;

export interface PlateBoundaryCollection {
  type: 'FeatureCollection';
  features: PlateBoundaryFeature[];
  totalCount: number;
  truncatedByLimit: boolean;
}

export interface SelectedPlateBoundary {
  name: string | null;
  rawLabel: string | null;
  category: PlateBoundaryCategory;
  translatedLabel: string;
}

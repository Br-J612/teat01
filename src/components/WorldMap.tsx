import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { RotateCcw } from 'lucide-react';
import type { EarthquakeItem } from '../types/earthquake';
import type {
  PlateBoundaryCategory,
  PlateBoundaryCollection,
  PlateBoundaryProperties,
  SelectedPlateBoundary,
} from '../types/plateBoundary';
import {
  formatDepthKm,
  formatKstDateTime,
  getDepthStyle,
  getMagnitudeRadius,
} from '../utils/earthquake';
import {
  PLATE_BOUNDARY_CATEGORIES,
  PLATE_BOUNDARY_STYLES,
} from '../utils/plateBoundary';

const INITIAL_CENTER: L.LatLngTuple = [20, 0];
const INITIAL_ZOOM = 2;
const MIN_ZOOM = 2;
const MAX_ZOOM = 18;
const ZOOM_SNAP = 1;

interface WorldMapProps {
  earthquakes: EarthquakeItem[];
  onSelectEarthquake: (item: EarthquakeItem) => void;
  focusRequest: { item: EarthquakeItem; seq: number } | null;
  plateBoundaries: PlateBoundaryCollection | null;
  showPlateBoundaries: boolean;
  visibleBoundaryTypes: Record<PlateBoundaryCategory, boolean>;
  onSelectBoundary: (boundary: SelectedPlateBoundary) => void;
}

interface ViewState {
  lat: number;
  lng: number;
  zoom: number;
}

function formatLatitude(lat: number): string {
  const clamped = Math.max(-90, Math.min(90, lat));
  const hemi = clamped >= 0 ? 'N' : 'S';
  return `${Math.abs(clamped).toFixed(1)}° ${hemi}`;
}

function formatLongitude(lng: number): string {
  const normalized = ((((lng + 180) % 360) + 360) % 360) - 180;
  const hemi = normalized >= 0 ? 'E' : 'W';
  return `${Math.abs(normalized).toFixed(1)}° ${hemi}`;
}

function appendDetailRow(
  list: HTMLDListElement,
  label: string,
  value: string,
  mono = false,
) {
  const row = document.createElement('div');
  row.className =
    'flex items-baseline justify-between gap-3 py-1 border-b border-slate-100 last:border-b-0';

  const dt = document.createElement('dt');
  dt.className = 'text-xs text-slate-500 shrink-0';
  dt.textContent = label;

  const dd = document.createElement('dd');
  dd.className = mono
    ? 'text-xs font-medium text-slate-900 font-mono tabular-nums text-right'
    : 'text-xs font-medium text-slate-900 text-right';
  dd.textContent = value;

  row.appendChild(dt);
  row.appendChild(dd);
  list.appendChild(row);
}

function createSafeEarthquakePopupElement(item: EarthquakeItem): HTMLElement {
  const root = document.createElement('div');
  root.className = 'min-w-[235px] max-w-[300px] text-slate-900';

  const title = document.createElement('p');
  title.className = 'text-sm font-semibold text-slate-900 leading-snug mb-2';
  title.textContent = item.place ?? '위치 설명 정보가 없습니다.';
  root.appendChild(title);

  const depthStyle = getDepthStyle(item.depthKm);

  const list = document.createElement('dl');
  list.className = 'mb-2';

  appendDetailRow(
    list,
    '규모',
    item.magnitude !== null ? item.magnitude.toFixed(1) : '값 없음',
    true,
  );

  if (item.magType) {
    appendDetailRow(list, '규모 종류', item.magType, true);
  }

  appendDetailRow(list, '깊이', formatDepthKm(item.depthKm), true);
  appendDetailRow(
    list,
    '깊이 구간',
    `${depthStyle.label} (${depthStyle.colorName})`,
    false,
  );
  appendDetailRow(list, '발생 시각', formatKstDateTime(item.occurredAtMs), false);

  root.appendChild(list);

  if (item.depthKm !== null && item.depthKm < 0) {
    const negNote = document.createElement('p');
    negNote.className = 'text-[11px] text-slate-600 leading-snug mb-2';
    negNote.textContent =
      '음수(-) 깊이는 기준면 설정이나 초기 위치 추정값과 관련될 수 있습니다.';
    root.appendChild(negNote);
  }

  const linkWrap = document.createElement('div');
  linkWrap.className = 'pt-1';

  if (item.usgsUrl) {
    const anchor = document.createElement('a');
    anchor.href = item.usgsUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.className =
      'inline-block text-xs font-medium text-sky-700 underline hover:text-sky-800';
    anchor.textContent = 'USGS 상세 페이지 보기';
    linkWrap.appendChild(anchor);
  } else {
    const noLink = document.createElement('span');
    noLink.className = 'text-xs text-slate-500';
    noLink.textContent = '유효한 USGS 상세 페이지 링크가 없습니다.';
    linkWrap.appendChild(noLink);
  }

  root.appendChild(linkWrap);
  return root;
}

function createSafeBoundaryPopupElement(
  props: PlateBoundaryProperties,
): HTMLElement {
  const root = document.createElement('div');
  root.className = 'min-w-[200px] max-w-[260px] text-slate-900';

  const kicker = document.createElement('p');
  kicker.className = 'text-[11px] font-medium text-slate-500 mb-0.5';
  kicker.textContent = '판 경계 정보';
  root.appendChild(kicker);

  const title = document.createElement('p');
  title.className = 'text-sm font-semibold text-slate-900 leading-snug mb-2';
  title.textContent = props.translatedLabel;
  root.appendChild(title);

  const list = document.createElement('dl');
  if (props.name) {
    appendDetailRow(list, '원문 NAME', props.name, false);
  } else {
    appendDetailRow(list, '원문 NAME', '정보 없음', false);
  }
  appendDetailRow(list, '경계 종류', props.translatedLabel, false);

  root.appendChild(list);
  return root;
}

export default function WorldMap({
  earthquakes,
  onSelectEarthquake,
  focusRequest,
  plateBoundaries,
  showPlateBoundaries,
  visibleBoundaryTypes,
  onSelectBoundary,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const markerByIdRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const plateCategoryLayersRef = useRef<
    Partial<Record<PlateBoundaryCategory, L.GeoJSON>>
  >({});

  const onSelectEarthquakeRef = useRef(onSelectEarthquake);
  onSelectEarthquakeRef.current = onSelectEarthquake;

  const onSelectBoundaryRef = useRef(onSelectBoundary);
  onSelectBoundaryRef.current = onSelectBoundary;

  const [viewState, setViewState] = useState<ViewState>({
    lat: INITIAL_CENTER[0],
    lng: INITIAL_CENTER[1],
    zoom: INITIAL_ZOOM,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current) {
      return;
    }

    const map = L.map(container, {
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      zoomSnap: ZOOM_SNAP,
      zoomDelta: 1,
      scrollWheelZoom: true,
      attributionControl: true,
    });

    mapRef.current = map;

    const platePane = map.createPane('plateBoundariesPane');
    platePane.style.zIndex = '390';

    const earthquakesPane = map.createPane('earthquakesPane');
    earthquakesPane.style.zIndex = '450';

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
    }).addTo(map);

    const markerLayer = L.layerGroup().addTo(map);
    markerLayerRef.current = markerLayer;

    const syncViewState = () => {
      const center = map.getCenter();
      setViewState({
        lat: center.lat,
        lng: center.lng,
        zoom: map.getZoom(),
      });
    };

    map.on('moveend zoomend', syncViewState);

    const handleWheel = (event: WheelEvent) => {
      const zoomSnap = map.options.zoomSnap ?? ZOOM_SNAP;
      if (event.deltaY > 0 && map.getZoom() - zoomSnap < map.getMinZoom()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    container.addEventListener('wheel', handleWheel, {
      capture: true,
      passive: false,
    });

    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current) {
        mapRef.current.invalidateSize({ pan: false });
      }
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      container.removeEventListener('wheel', handleWheel, { capture: true });
      map.off('moveend zoomend', syncViewState);

      markerLayer.clearLayers();
      markerByIdRef.current.clear();
      markerLayerRef.current = null;

      for (const cat of PLATE_BOUNDARY_CATEGORIES) {
        const layer = plateCategoryLayersRef.current[cat];
        if (layer) {
          layer.remove();
        }
      }
      plateCategoryLayersRef.current = {};

      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    for (const cat of PLATE_BOUNDARY_CATEGORIES) {
      const existing = plateCategoryLayersRef.current[cat];
      if (existing) {
        existing.remove();
      }
    }
    plateCategoryLayersRef.current = {};

    if (!plateBoundaries) {
      return;
    }

    for (const cat of PLATE_BOUNDARY_CATEGORIES) {
      const featuresForCategory = plateBoundaries.features.filter(
        (feature) => feature.properties.category === cat,
      );
      if (featuresForCategory.length === 0) {
        continue;
      }

      const styleSpec = PLATE_BOUNDARY_STYLES[cat];

      const categoryCollection: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: featuresForCategory,
      };

      const layer = L.geoJSON(
        categoryCollection,
        {
          pane: 'plateBoundariesPane',
          style: () => ({
            color: styleSpec.color,
            weight: styleSpec.weight,
            opacity: styleSpec.opacity,
            dashArray: styleSpec.dashArray,
            lineCap: 'round',
            lineJoin: 'round',
          }),
          onEachFeature: (feature, featureLayer) => {
            const props = feature.properties as PlateBoundaryProperties;
            featureLayer.bindPopup(() => createSafeBoundaryPopupElement(props), {
              maxWidth: 280,
            });
            featureLayer.on('click', () => {
              onSelectBoundaryRef.current({
                name: props.name,
                rawLabel: props.rawLabel,
                category: props.category,
                translatedLabel: props.translatedLabel,
              });
            });
          },
        },
      );

      plateCategoryLayersRef.current[cat] = layer;
    }
  }, [plateBoundaries]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    for (const cat of PLATE_BOUNDARY_CATEGORIES) {
      const layer = plateCategoryLayersRef.current[cat];
      if (!layer) {
        continue;
      }

      const shouldShow = showPlateBoundaries && visibleBoundaryTypes[cat];
      const isAdded = map.hasLayer(layer);

      if (shouldShow && !isAdded) {
        layer.addTo(map);
      } else if (!shouldShow && isAdded) {
        map.removeLayer(layer);
      }
    }
  }, [plateBoundaries, showPlateBoundaries, visibleBoundaryTypes]);

  useEffect(() => {
    const markerLayer = markerLayerRef.current;
    if (!markerLayer) {
      return;
    }

    markerLayer.clearLayers();
    markerByIdRef.current.clear();

    earthquakes.forEach((item) => {
      const depthStyle = getDepthStyle(item.depthKm);
      const radius = getMagnitudeRadius(item.magnitude);

      const marker = L.circleMarker([item.latitude, item.longitude], {
        pane: 'earthquakesPane',
        radius,
        color: depthStyle.strokeColor,
        weight: 1.5,
        fillColor: depthStyle.fillColor,
        fillOpacity: 0.72,
      });

      marker.bindPopup(() => createSafeEarthquakePopupElement(item), {
        maxWidth: 320,
      });

      marker.on('click', () => {
        onSelectEarthquakeRef.current(item);
      });

      marker.addTo(markerLayer);
      markerByIdRef.current.set(item.id, marker);
    });
  }, [earthquakes]);

  useEffect(() => {
    if (!focusRequest || !mapRef.current) {
      return;
    }

    const { item } = focusRequest;
    const map = mapRef.current;
    const targetZoom = Math.max(map.getZoom(), 5);
    map.setView([item.latitude, item.longitude], targetZoom, {
      animate: false,
    });

    const marker = markerByIdRef.current.get(item.id);
    if (marker) {
      marker.openPopup();
    }
  }, [focusRequest]);

  const handleResetView = () => {
    if (!mapRef.current) {
      return;
    }
    mapRef.current.setView(INITIAL_CENTER, INITIAL_ZOOM);
  };

  return (
    <section
      aria-label="세계 지도 탐색 영역"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-slate-600">
          <span className="font-medium text-slate-800">세계 지도</span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            중심 {formatLatitude(viewState.lat)}, {formatLongitude(viewState.lng)}
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-700">
            확대 수준 {viewState.zoom}
          </span>
        </div>

        <button
          type="button"
          onClick={handleResetView}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>처음 위치로</span>
        </button>
      </div>

      <div
        ref={containerRef}
        className="w-full h-[380px] sm:h-[480px] lg:h-[580px] min-h-[380px]"
        aria-label="OpenStreetMap 기반 세계 지진 및 판 경계 지도"
      />
    </section>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Info,
  ExternalLink,
  RotateCcw,
  Layers,
} from 'lucide-react';
import WorldMap from './components/WorldMap';
import MapLegendPanel from './components/MapLegendPanel';
import EarthquakeSummaryCards from './components/EarthquakeSummaryCards';
import EarthquakeListPanel from './components/EarthquakeListPanel';
import ClassroomInquiryPanel from './components/ClassroomInquiryPanel';
import type {
  DepthFilterKey,
  EarthquakeFeedResult,
  EarthquakeItem,
  EarthquakeSortKey,
  FeedStatus,
  PeriodKey,
} from './types/earthquake';
import type {
  PlateBoundaryCategory,
  PlateBoundaryCollection,
  PlateBoundaryStatus,
  SelectedPlateBoundary,
} from './types/plateBoundary';
import {
  DEFAULT_DEPTH_FILTER,
  DEFAULT_MIN_MAGNITUDE,
  DEFAULT_PERIOD,
  DEPTH_FILTER_OPTIONS,
  MIN_MAGNITUDE_OPTIONS,
  PERIOD_OPTIONS,
  filterEarthquakes,
  formatDepthKm,
  formatKstDateTime,
  formatMagnitude,
  getDepthFilterLabel,
  getDepthStyle,
  getPeriodInfo,
  parseUsgsEarthquakeGeoJson,
  sortEarthquakes,
  summarizeEarthquakes,
} from './utils/earthquake';
import {
  PLATE_BOUNDARY_CATEGORIES,
  PLATE_BOUNDARY_STYLES,
  USGS_PLATE_BOUNDARIES_SERVICE_URL,
  fetchAllPlateBoundaries,
} from './utils/plateBoundary';

const CACHE_TTL_MS = 3 * 60 * 1000;
const LIST_PAGE_SIZE = 20;

const INITIAL_BOUNDARY_VISIBILITY: Record<PlateBoundaryCategory, boolean> = {
  convergent: true,
  divergent: true,
  transform: true,
  other: true,
};

export default function App() {
  const [period, setPeriod] = useState<PeriodKey>(DEFAULT_PERIOD);
  const [minMagnitude, setMinMagnitude] = useState<number>(
    DEFAULT_MIN_MAGNITUDE,
  );
  const [depthFilter, setDepthFilter] =
    useState<DepthFilterKey>(DEFAULT_DEPTH_FILTER);
  const [sortBy, setSortBy] = useState<EarthquakeSortKey>('latest');
  const [visibleCount, setVisibleCount] = useState<number>(LIST_PAGE_SIZE);

  const [status, setStatus] = useState<FeedStatus>('loading');
  const [feedResult, setFeedResult] = useState<EarthquakeFeedResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedEarthquake, setSelectedEarthquake] =
    useState<EarthquakeItem | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    item: EarthquakeItem;
    seq: number;
  } | null>(null);

  const [showPlateBoundaries, setShowPlateBoundaries] = useState(false);
  const [visibleBoundaryTypes, setVisibleBoundaryTypes] = useState<
    Record<PlateBoundaryCategory, boolean>
  >(INITIAL_BOUNDARY_VISIBILITY);
  const [plateStatus, setPlateStatus] = useState<PlateBoundaryStatus>('idle');
  const [plateBoundaries, setPlateBoundaries] =
    useState<PlateBoundaryCollection | null>(null);
  const [plateErrorMessage, setPlateErrorMessage] = useState<string | null>(
    null,
  );
  const [selectedBoundary, setSelectedBoundary] =
    useState<SelectedPlateBoundary | null>(null);

  const mapAreaRef = useRef<HTMLDivElement | null>(null);
  const cacheRef = useRef<Partial<Record<PeriodKey, EarthquakeFeedResult>>>({});
  const requestSeqRef = useRef(0);
  const activePeriodRef = useRef<PeriodKey>(DEFAULT_PERIOD);
  const activeControllerRef = useRef<AbortController | null>(null);
  const inFlightPeriodRef = useRef<PeriodKey | null>(null);
  const focusSeqRef = useRef(0);

  const plateControllerRef = useRef<AbortController | null>(null);
  const plateCacheRef = useRef<PlateBoundaryCollection | null>(null);

  const loadPeriodFeed = useCallback(
    async (targetPeriod: PeriodKey, forceRefresh: boolean) => {
      activePeriodRef.current = targetPeriod;

      if (!forceRefresh) {
        const cached = cacheRef.current[targetPeriod];
        if (cached && Date.now() - cached.fetchedAtMs < CACHE_TTL_MS) {
          requestSeqRef.current += 1;
          if (activeControllerRef.current) {
            activeControllerRef.current.abort();
            activeControllerRef.current = null;
          }
          inFlightPeriodRef.current = null;
          setFeedResult(cached);
          setErrorMessage(null);
          setStatus(cached.items.length > 0 ? 'success' : 'empty');
          return;
        }
      }

      if (inFlightPeriodRef.current === targetPeriod && activeControllerRef.current) {
        return;
      }

      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
        activeControllerRef.current = null;
      }

      const reqId = ++requestSeqRef.current;
      const controller = new AbortController();
      activeControllerRef.current = controller;
      inFlightPeriodRef.current = targetPeriod;

      setStatus('loading');
      setErrorMessage(null);

      const { url } = getPeriodInfo(targetPeriod);

      try {
        const response = await fetch(url, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`USGS 서버 응답 오류 (HTTP ${response.status})`);
        }

        const rawData: unknown = await response.json();
        const parsed = parseUsgsEarthquakeGeoJson(rawData, Date.now());

        if (
          reqId !== requestSeqRef.current ||
          targetPeriod !== activePeriodRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        cacheRef.current[targetPeriod] = parsed;
        setFeedResult(parsed);
        setStatus(parsed.items.length > 0 ? 'success' : 'empty');
      } catch (err) {
        if (
          reqId !== requestSeqRef.current ||
          targetPeriod !== activePeriodRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const message =
          err instanceof Error && err.message
            ? err.message
            : '네트워크 연결 문제로 데이터를 받지 못했습니다.';

        setFeedResult(null);
        setStatus('error');
        setErrorMessage(message);
      } finally {
        if (reqId === requestSeqRef.current) {
          activeControllerRef.current = null;
          inFlightPeriodRef.current = null;
        }
      }
    },
    [],
  );

  const loadPlateBoundaries = useCallback(async () => {
    if (plateCacheRef.current) {
      setPlateBoundaries(plateCacheRef.current);
      setPlateStatus('success');
      setPlateErrorMessage(null);
      return;
    }

    if (plateControllerRef.current) {
      return;
    }

    const controller = new AbortController();
    plateControllerRef.current = controller;

    setPlateStatus('loading');
    setPlateErrorMessage(null);

    try {
      const collection = await fetchAllPlateBoundaries(controller.signal);
      if (controller.signal.aborted) {
        return;
      }

      if (collection.totalCount === 0) {
        throw new Error('표시할 수 있는 유효한 판 경계 데이터가 없습니다.');
      }

      plateCacheRef.current = collection;
      setPlateBoundaries(collection);
      setPlateStatus('success');
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }

      const message =
        err instanceof Error && err.message
          ? err.message
          : '판 경계 데이터를 불러오지 못했습니다.';

      setPlateBoundaries(null);
      setPlateStatus('error');
      setPlateErrorMessage(message);
    } finally {
      if (plateControllerRef.current === controller) {
        plateControllerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void loadPeriodFeed(period, false);

    return () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
        activeControllerRef.current = null;
        inFlightPeriodRef.current = null;
      }
    };
  }, [period, loadPeriodFeed]);

  useEffect(() => {
    return () => {
      if (plateControllerRef.current) {
        plateControllerRef.current.abort();
        plateControllerRef.current = null;
      }
    };
  }, []);

  const filteredEarthquakes = useMemo(() => {
    if (!feedResult || status === 'error' || status === 'loading') {
      return [];
    }
    return filterEarthquakes(feedResult.items, minMagnitude, depthFilter);
  }, [feedResult, status, minMagnitude, depthFilter]);

  const sortedEarthquakes = useMemo(
    () => sortEarthquakes(filteredEarthquakes, sortBy),
    [filteredEarthquakes, sortBy],
  );

  const earthquakeSummary = useMemo(
    () => summarizeEarthquakes(filteredEarthquakes),
    [filteredEarthquakes],
  );

  useEffect(() => {
    setVisibleCount(LIST_PAGE_SIZE);
  }, [period, minMagnitude, depthFilter, sortBy, feedResult]);

  useEffect(() => {
    if (!selectedEarthquake) {
      return;
    }
    const stillVisible = filteredEarthquakes.some(
      (item) => item.id === selectedEarthquake.id,
    );
    if (!stillVisible) {
      setSelectedEarthquake(null);
    }
  }, [filteredEarthquakes, selectedEarthquake]);

  const handleSelectListItem = (item: EarthquakeItem) => {
    setSelectedEarthquake(item);
    focusSeqRef.current += 1;
    setFocusRequest({ item, seq: focusSeqRef.current });
    mapAreaRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
    });
  };

  const handleTogglePlateBoundaries = () => {
    const nextShow = !showPlateBoundaries;
    setShowPlateBoundaries(nextShow);

    if (nextShow && !plateCacheRef.current && plateStatus !== 'loading') {
      void loadPlateBoundaries();
    }

    if (!nextShow) {
      setSelectedBoundary(null);
    }
  };

  const handleToggleBoundaryCategory = (category: PlateBoundaryCategory) => {
    setVisibleBoundaryTypes((prev) => {
      const next = {
        ...prev,
        [category]: !prev[category],
      };
      if (
        selectedBoundary &&
        selectedBoundary.category === category &&
        !next[category]
      ) {
        setSelectedBoundary(null);
      }
      return next;
    });
  };

  const periodInfo = getPeriodInfo(period);
  const depthLabel = getDepthFilterLabel(depthFilter);

  const effectiveStatus: FeedStatus =
    status === 'loading'
      ? 'loading'
      : status === 'error'
        ? 'error'
        : filteredEarthquakes.length > 0
          ? 'success'
          : 'empty';

  const handleResetFilters = () => {
    setPeriod(DEFAULT_PERIOD);
    setMinMagnitude(DEFAULT_MIN_MAGNITUDE);
    setDepthFilter(DEFAULT_DEPTH_FILTER);
  };

  const isDefaultFilters =
    period === DEFAULT_PERIOD &&
    minMagnitude === DEFAULT_MIN_MAGNITUDE &&
    depthFilter === DEFAULT_DEPTH_FILTER;

  const selectedDepthStyle = selectedEarthquake
    ? getDepthStyle(selectedEarthquake.depthKm)
    : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:px-8 flex flex-col gap-5">
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs sm:text-sm font-medium text-sky-700">
              USGS {periodInfo.label} · 규모 2.5 이상 자료
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 text-balance">
              지구는 지금 어디서 흔들릴까?
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-3xl">
              미국 지질조사국(USGS)이 공개한 규모 2.5 이상 지진(earthquake) 기록을
              기간·규모·깊이 조건에 따라 살펴보고, 판 경계 참고 모델과 함께 비교해
              보세요.
            </p>
          </div>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void loadPeriodFeed(period, true)}
              disabled={status === 'loading'}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:bg-slate-400 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-4 h-4 ${status === 'loading' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {status === 'loading' ? '불러오는 중...' : '지진 데이터 새로고침'}
              </span>
            </button>
          </div>
        </header>

        <section
          aria-label="지진 탐색 조건 및 판 경계 표시 설정"
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-4 shadow-xs"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-end gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-slate-600">기간</span>
                <div
                  role="group"
                  aria-label="기간 선택"
                  className="inline-flex items-center p-1 bg-slate-100 rounded-lg"
                >
                  {PERIOD_OPTIONS.map((option) => {
                    const active = period === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => setPeriod(option.key)}
                        aria-pressed={active}
                        className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="min-magnitude-select"
                  className="text-xs font-medium text-slate-600"
                >
                  최소 규모
                </label>
                <select
                  id="min-magnitude-select"
                  value={minMagnitude.toFixed(1)}
                  onChange={(e) => setMinMagnitude(Number(e.target.value))}
                  className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 font-mono tabular-nums cursor-pointer"
                >
                  {MIN_MAGNITUDE_OPTIONS.map((mag) => (
                    <option key={mag} value={mag.toFixed(1)}>
                      규모 {mag.toFixed(1)} 이상
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="depth-filter-select"
                  className="text-xs font-medium text-slate-600"
                >
                  깊이 구간
                </label>
                <select
                  id="depth-filter-select"
                  value={depthFilter}
                  onChange={(e) =>
                    setDepthFilter(e.target.value as DepthFilterKey)
                  }
                  className="px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 cursor-pointer"
                >
                  {DEPTH_FILTER_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleResetFilters}
              disabled={isDefaultFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 hover:text-slate-900 disabled:text-slate-400 disabled:border-slate-200 disabled:bg-slate-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>조건 초기화</span>
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleTogglePlateBoundaries}
                  aria-pressed={showPlateBoundaries}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                    showPlateBoundaries
                      ? 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Layers className="w-4 h-4" aria-hidden="true" />
                  <span>
                    판 경계 표시: {showPlateBoundaries ? '켜짐' : '꺼짐'}
                  </span>
                </button>

                {!showPlateBoundaries && (
                  <span className="text-xs text-slate-500">
                    판 경계를 켜면 경계 종류별로 표시를 선택할 수 있습니다.
                  </span>
                )}
              </div>

              {plateStatus === 'loading' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-sky-700 font-medium">
                  <RefreshCw
                    className="w-3.5 h-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  <span>판 경계 자료를 불러오는 중입니다...</span>
                </span>
              )}

              {plateStatus === 'success' && plateBoundaries && (
                <span className="text-xs text-slate-600 font-mono tabular-nums">
                  판 경계 {plateBoundaries.totalCount}개 구간 불러옴
                  {plateBoundaries.truncatedByLimit ? ' (일부 제한됨)' : ''}
                </span>
              )}

              {plateStatus === 'error' && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-red-700 font-medium">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      판 경계 불러오기 실패:{' '}
                      {plateErrorMessage ?? '자료를 가져오지 못했습니다.'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadPlateBoundaries()}
                    className="px-2.5 py-1 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    다시 시도
                  </button>
                </div>
              )}
            </div>

            {showPlateBoundaries && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-medium text-slate-600 mr-1">
                  경계 종류 선택:
                </span>
                {PLATE_BOUNDARY_CATEGORIES.map((category) => {
                  const spec = PLATE_BOUNDARY_STYLES[category];
                  const checked = visibleBoundaryTypes[category];
                  const disabled = plateStatus !== 'success';
                  return (
                    <label
                      key={category}
                      className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        disabled
                          ? 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                          : checked
                            ? 'bg-slate-50 border-slate-300 text-slate-900 cursor-pointer hover:bg-slate-100'
                            : 'bg-white border-slate-200 text-slate-500 cursor-pointer hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled}
                        onChange={() => handleToggleBoundaryCategory(category)}
                        className="rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                      />
                      <svg
                        width="22"
                        height="8"
                        viewBox="0 0 22 8"
                        aria-hidden="true"
                      >
                        <line
                          x1="1"
                          y1="4"
                          x2="21"
                          y2="4"
                          stroke={spec.color}
                          strokeWidth={spec.weight}
                          strokeDasharray={spec.dashArray}
                          strokeLinecap="round"
                        />
                      </svg>
                      <span>{spec.translatedLabel}</span>
                    </label>
                  );
                })}
              </div>
            )}

            {plateStatus === 'error' && (
              <p className="text-xs text-slate-600">
                판 경계 자료를 불러오지 못해도 위의 지진 데이터와 필터 기능은
                정상적으로 사용할 수 있습니다.
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs sm:text-sm">
              <p className="text-slate-700">
                <span className="font-medium text-slate-900">현재 조건:</span>{' '}
                {periodInfo.label} · 최소 규모{' '}
                <span className="font-mono tabular-nums">
                  {minMagnitude.toFixed(1)}
                </span>{' '}
                이상 · 깊이 {depthLabel}
              </p>

              {effectiveStatus !== 'loading' && effectiveStatus !== 'error' && (
                <p className="font-medium text-slate-900 font-mono tabular-nums">
                  조건에 맞는 지진: {filteredEarthquakes.length}건
                </p>
              )}
            </div>

            {effectiveStatus !== 'error' && (
              <p className="text-xs text-slate-500">
                표시되는 건수는 현재 지도 화면 안쪽의 개수가 아니라 선택한
                기간·규모·깊이 조건 전체에 해당하는 개수입니다.
              </p>
            )}
          </div>
        </section>

        <EarthquakeSummaryCards
          summary={earthquakeSummary}
          status={effectiveStatus}
        />

        <div
          ref={mapAreaRef}
          className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] xl:grid-cols-[minmax(0,1fr)_350px] gap-5 items-start"
        >
          <WorldMap
            earthquakes={filteredEarthquakes}
            onSelectEarthquake={setSelectedEarthquake}
            focusRequest={focusRequest}
            plateBoundaries={plateBoundaries}
            showPlateBoundaries={showPlateBoundaries}
            visibleBoundaryTypes={visibleBoundaryTypes}
            onSelectBoundary={setSelectedBoundary}
          />
          <MapLegendPanel
            earthquakes={filteredEarthquakes}
            status={effectiveStatus}
          />
        </div>

        <EarthquakeListPanel
          earthquakes={sortedEarthquakes}
          totalCount={filteredEarthquakes.length}
          status={effectiveStatus}
          sortBy={sortBy}
          onChangeSort={setSortBy}
          visibleCount={visibleCount}
          pageSize={LIST_PAGE_SIZE}
          onShowMore={() => setVisibleCount((prev) => prev + LIST_PAGE_SIZE)}
          selectedId={selectedEarthquake?.id ?? null}
          onSelectItem={handleSelectListItem}
        />

        <section
          aria-label="지진 데이터 상태 및 시각 정보"
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex items-start sm:items-center gap-2">
              {effectiveStatus === 'loading' && (
                <>
                  <RefreshCw
                    className="w-4 h-4 text-sky-700 animate-spin shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm sm:text-base font-medium text-slate-800">
                    불러오는 중: {periodInfo.label} USGS 지진 데이터를 가져오고
                    있습니다.
                  </span>
                </>
              )}

              {effectiveStatus === 'success' && (
                <>
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm sm:text-base font-medium text-slate-900">
                    불러오기 완료: 현재 조건에 맞는 지진{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {filteredEarthquakes.length}
                    </span>
                    건 표시됨
                  </span>
                </>
              )}

              {effectiveStatus === 'empty' && (
                <>
                  <Info
                    className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm sm:text-base font-medium text-slate-800">
                    현재 조건에 맞는 지진이 없습니다. 기간을 늘리거나 최소 규모를
                    낮춰 보세요.
                  </span>
                </>
              )}

              {effectiveStatus === 'error' && (
                <>
                  <AlertCircle
                    className="w-4 h-4 text-red-700 shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm sm:text-base font-medium text-red-800">
                    불러오기 실패: {errorMessage ?? '데이터를 가져오지 못했습니다.'}
                  </span>
                </>
              )}
            </div>

            {feedResult &&
              effectiveStatus !== 'error' &&
              effectiveStatus !== 'loading' && (
                <p className="text-xs sm:text-sm text-slate-600 font-mono tabular-nums">
                  기간 전체 유효 지진 {feedResult.items.length}건 · 좌표 오류 제외{' '}
                  {feedResult.excludedInvalidCount}건
                </p>
              )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="flex flex-col gap-0.5">
              <dt className="text-slate-500">USGS 데이터 생성 시각</dt>
              <dd className="font-mono tabular-nums text-slate-800">
                {effectiveStatus === 'loading'
                  ? '확인 중...'
                  : effectiveStatus === 'error'
                    ? '불러오지 못함'
                    : formatKstDateTime(feedResult?.generatedAtMs ?? null)}
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-slate-500">앱에서 마지막으로 받은 시각</dt>
              <dd className="font-mono tabular-nums text-slate-800">
                {effectiveStatus === 'loading'
                  ? '확인 중...'
                  : effectiveStatus === 'error'
                    ? '받지 못함'
                    : formatKstDateTime(feedResult?.fetchedAtMs ?? null)}
              </dd>
            </div>
          </dl>

          {effectiveStatus === 'error' && (
            <p className="text-xs sm:text-sm text-slate-600 pt-2 border-t border-slate-100">
              네트워크 연결이나 USGS 서버 응답을 확인한 뒤 오른쪽 위의 ‘지진
              데이터 새로고침’ 버튼을 눌러 다시 시도해 주세요. 불러오기 실패는
              0건과 다르며, 가상의 지진 데이터는 표시하지 않습니다.
            </p>
          )}
        </section>

        {selectedEarthquake && selectedDepthStyle && (
          <section
            aria-label="선택한 지진 상세 정보"
            className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-xs font-medium text-slate-500">
                  선택한 지진 정보
                </h2>
                <p className="text-base sm:text-lg font-semibold text-slate-900">
                  {selectedEarthquake.place ?? '위치 설명 정보가 없습니다.'}
                </p>
              </div>

              {selectedEarthquake.usgsUrl ? (
                <a
                  href={selectedEarthquake.usgsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-sky-700 underline hover:text-sky-800 whitespace-nowrap shrink-0"
                >
                  <span>USGS 상세 페이지</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-xs text-slate-500">
                  유효한 USGS 상세 페이지 링크가 없습니다.
                </span>
              )}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs sm:text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-slate-500">규모</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatMagnitude(
                    selectedEarthquake.magnitude,
                    selectedEarthquake.magType,
                  )}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-slate-500">깊이</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatDepthKm(selectedEarthquake.depthKm)}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-slate-500">깊이 구간</dt>
                <dd className="font-medium text-slate-900">
                  {selectedDepthStyle.label} ({selectedDepthStyle.colorName})
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-slate-500">발생 시각</dt>
                <dd className="font-mono tabular-nums font-medium text-slate-900">
                  {formatKstDateTime(selectedEarthquake.occurredAtMs)}
                </dd>
              </div>
            </dl>

            {selectedEarthquake.depthKm !== null &&
              selectedEarthquake.depthKm < 0 && (
                <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                  음수(-) 깊이는 0으로 바꾸지 않은 원자료 값이며, 기준면 설정이나
                  초기 위치 추정값과 관련될 수 있습니다.
                </p>
              )}
          </section>
        )}

        {selectedBoundary && (
          <section
            aria-label="선택한 판 경계 정보"
            className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2 pb-2 border-b border-slate-100">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-xs font-medium text-slate-500">
                  선택한 판 경계 정보
                </h2>
                <p className="text-base sm:text-lg font-semibold text-slate-900">
                  {selectedBoundary.translatedLabel}
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="text-slate-500">원문 NAME</dt>
                <dd className="font-medium text-slate-900">
                  {selectedBoundary.name ?? '정보 없음'}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-slate-500">경계 종류</dt>
                <dd className="font-medium text-slate-900">
                  {selectedBoundary.translatedLabel}
                </dd>
              </div>
            </dl>
          </section>
        )}

        <ClassroomInquiryPanel />
      </main>

      <footer className="w-full max-w-7xl mx-auto px-4 py-4 sm:px-6 lg:px-8 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          지구는 지금 어디서 흔들릴까? · USGS {periodInfo.label} 2.5+ 지진 자료
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            판 경계 출처:{' '}
            <a
              href={USGS_PLATE_BOUNDARIES_SERVICE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-700 underline hover:text-sky-800"
            >
              USGS Tectonic Plate Boundaries
            </a>{' '}
            (Peter Bird, 2003)
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            지도 타일:{' '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-700 underline hover:text-sky-800"
            >
              © OpenStreetMap contributors
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}

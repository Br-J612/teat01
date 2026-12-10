import type { EarthquakeItem, EarthquakeSortKey, FeedStatus } from '../types/earthquake';
import {
  formatDepthKm,
  formatKstDateTime,
  formatMagnitude,
  getDepthStyle,
} from '../utils/earthquake';

interface EarthquakeListPanelProps {
  earthquakes: EarthquakeItem[];
  totalCount: number;
  status: FeedStatus;
  sortBy: EarthquakeSortKey;
  onChangeSort: (sort: EarthquakeSortKey) => void;
  visibleCount: number;
  pageSize: number;
  onShowMore: () => void;
  selectedId: string | null;
  onSelectItem: (item: EarthquakeItem) => void;
}

export default function EarthquakeListPanel({
  earthquakes,
  totalCount,
  status,
  sortBy,
  onChangeSort,
  visibleCount,
  pageSize,
  onShowMore,
  selectedId,
  onSelectItem,
}: EarthquakeListPanelProps) {
  const visibleItems = earthquakes.slice(0, visibleCount);
  const remainingCount = Math.max(0, totalCount - visibleItems.length);

  return (
    <section
      aria-label="선택 조건에 맞는 지진 목록"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-4 py-3.5 sm:px-5 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900">
            지진 목록
          </h2>
          <p className="text-xs text-slate-600 font-mono tabular-nums">
            {status === 'loading'
              ? '목록을 불러오는 중입니다...'
              : status === 'error'
                ? '데이터를 불러오지 못해 목록을 표시할 수 없습니다.'
                : `전체 ${totalCount}건 중 ${visibleItems.length}건 표시 중`}
          </p>
        </div>

        <div
          role="group"
          aria-label="목록 정렬 방식"
          className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto"
        >
          <button
            type="button"
            onClick={() => onChangeSort('latest')}
            aria-pressed={sortBy === 'latest'}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
              sortBy === 'latest'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            최신순
          </button>
          <button
            type="button"
            onClick={() => onChangeSort('magnitude')}
            aria-pressed={sortBy === 'magnitude'}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
              sortBy === 'magnitude'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            규모 큰 순
          </button>
        </div>
      </div>

      {status === 'loading' && (
        <div className="px-4 py-8 sm:px-5 text-center text-sm text-slate-600">
          USGS 지진 데이터를 불러오고 있습니다...
        </div>
      )}

      {status === 'error' && (
        <div className="px-4 py-8 sm:px-5 text-center text-sm text-red-700">
          지진 데이터를 가져오지 못했습니다. 상단의 ‘지진 데이터 새로고침’을 눌러
          다시 시도해 주세요.
        </div>
      )}

      {(status === 'success' || status === 'empty') && totalCount === 0 && (
        <div className="px-4 py-8 sm:px-5 text-center text-sm text-slate-600">
          현재 조건에 맞는 지진이 없습니다. 기간을 늘리거나 최소 규모를 낮춰
          보세요.
        </div>
      )}

      {status === 'success' && visibleItems.length > 0 && (
        <>
          <ul className="divide-y divide-slate-200">
            {visibleItems.map((item) => {
              const depthStyle = getDepthStyle(item.depthKm);
              const isSelected = selectedId === item.id;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    aria-pressed={isSelected}
                    className={`w-full text-left px-4 py-3.5 sm:px-5 transition-colors flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600 ${
                      isSelected
                        ? 'bg-sky-50/90 hover:bg-sky-50'
                        : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="text-sm sm:text-base font-medium text-slate-900 leading-snug">
                        {item.place ?? '위치 설명 정보가 없습니다.'}
                      </span>
                      <span className="text-xs text-slate-600 font-mono tabular-nums">
                        {formatKstDateTime(item.occurredAtMs)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm shrink-0 font-mono tabular-nums text-slate-700">
                      <span>
                        규모{' '}
                        <strong className="font-semibold text-slate-900">
                          {formatMagnitude(item.magnitude, item.magType)}
                        </strong>
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span>
                        깊이{' '}
                        <strong className="font-semibold text-slate-900">
                          {formatDepthKm(item.depthKm)}
                        </strong>{' '}
                        <span className="font-sans text-xs text-slate-500">
                          ({depthStyle.label})
                        </span>
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>

          {remainingCount > 0 && (
            <div className="px-4 py-3.5 sm:px-5 border-t border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                전체 {totalCount}건 중 {visibleItems.length}건 표시 중 (남은{' '}
                {remainingCount}건)
              </p>
              <button
                type="button"
                onClick={onShowMore}
                className="px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                더 보기 (+{Math.min(pageSize, remainingCount)}건)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

import type { EarthquakeSummary, FeedStatus } from '../types/earthquake';

interface EarthquakeSummaryCardsProps {
  summary: EarthquakeSummary;
  status: FeedStatus;
}

export default function EarthquakeSummaryCards({
  summary,
  status,
}: EarthquakeSummaryCardsProps) {
  const isLoading = status === 'loading';
  const isError = status === 'error';

  return (
    <section
      aria-label="선택 조건 지진 요약 정보"
      className="grid grid-cols-1 md:grid-cols-3 gap-4"
    >
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 shadow-xs">
        <div className="flex flex-col gap-1">
          <h2 className="text-xs font-medium text-slate-500">
            조건에 맞는 지진 수
          </h2>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {isLoading
              ? '확인 중...'
              : isError
                ? '불러오기 실패'
                : `${summary.totalCount}건`}
          </p>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          {isError
            ? '데이터를 불러오지 못해 건수를 계산할 수 없습니다.'
            : '선택한 기간·최소 규모·깊이 조건에 해당하는 전체 건수이며, 판 경계 표시 여부와 무관합니다.'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2 shadow-xs">
        <div className="flex flex-col gap-1">
          <h2 className="text-xs font-medium text-slate-500">최대 규모</h2>
          <p className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 font-mono tabular-nums">
            {isLoading
              ? '확인 중...'
              : isError
                ? '불러오기 실패'
                : summary.maxMagnitude !== null
                  ? summary.maxMagnitude.toFixed(1)
                  : '해당 없음'}
          </p>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed font-mono tabular-nums">
          {isLoading
            ? '유효한 규모 값을 확인하고 있습니다.'
            : isError
              ? '유효한 자료를 받은 뒤 계산됩니다.'
              : `규모 정보 없음: ${summary.missingMagnitudeCount}건 (최댓값 계산 제외)`}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-2.5 shadow-xs">
        <h2 className="text-xs font-medium text-slate-500">깊이 구간별 건수</h2>

        {isLoading ? (
          <p className="text-sm font-medium text-slate-700">확인 중...</p>
        ) : isError ? (
          <p className="text-sm font-medium text-red-700">
            불러오기 실패로 계산할 수 없습니다.
          </p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-slate-600">70 km 미만</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {summary.depthCounts.shallow}건
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-slate-600">70~300 km 미만</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {summary.depthCounts.intermediate}건
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-slate-600">300 km 이상</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {summary.depthCounts.deep}건
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <dt className="text-slate-600">깊이 정보 없음</dt>
              <dd className="font-mono tabular-nums font-semibold text-slate-900">
                {summary.depthCounts.unknown}건
              </dd>
            </div>
          </dl>
        )}
      </div>
    </section>
  );
}

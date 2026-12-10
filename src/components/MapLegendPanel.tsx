import type { EarthquakeItem, FeedStatus } from '../types/earthquake';
import { getDepthStyle, getMaxValidMagnitude } from '../utils/earthquake';
import {
  PLATE_BOUNDARY_CATEGORIES,
  PLATE_BOUNDARY_STYLES,
  USGS_PLATE_BOUNDARIES_SERVICE_URL,
} from '../utils/plateBoundary';

interface MapLegendPanelProps {
  earthquakes: EarthquakeItem[];
  status: FeedStatus;
}

const DEPTH_LEGEND_ITEMS = [
  {
    key: 'shallow' as const,
    colorName: '주황색',
    rangeLabel: '70 km 미만',
    swatchClass: 'bg-orange-500 border-orange-700',
  },
  {
    key: 'intermediate' as const,
    colorName: '파란색',
    rangeLabel: '70 km 이상 ~ 300 km 미만',
    swatchClass: 'bg-blue-600 border-blue-700',
  },
  {
    key: 'deep' as const,
    colorName: '보라색',
    rangeLabel: '300 km 이상',
    swatchClass: 'bg-violet-600 border-violet-800',
  },
  {
    key: 'unknown' as const,
    colorName: '회색',
    rangeLabel: '깊이 정보 없음',
    swatchClass: 'bg-slate-500 border-slate-700',
  },
];

const MAGNITUDE_SAMPLES = [
  { label: '2.5', sub: '4px', sizeClass: 'w-2 h-2' },
  { label: '4.5', sub: '10px', sizeClass: 'w-5 h-5' },
  { label: '6.5', sub: '16px', sizeClass: 'w-8 h-8' },
  { label: '8.5+', sub: '22px', sizeClass: 'w-11 h-11' },
];

export default function MapLegendPanel({
  earthquakes,
  status,
}: MapLegendPanelProps) {
  const depthCounts = {
    shallow: 0,
    intermediate: 0,
    deep: 0,
    unknown: 0,
  };

  let missingMagnitudeCount = 0;
  let negativeDepthCount = 0;

  for (const item of earthquakes) {
    const style = getDepthStyle(item.depthKm);
    depthCounts[style.key] += 1;
    if (item.magnitude === null) {
      missingMagnitudeCount += 1;
    }
    if (item.depthKm !== null && item.depthKm < 0) {
      negativeDepthCount += 1;
    }
  }

  const maxMagnitude = getMaxValidMagnitude(earthquakes);

  return (
    <aside
      aria-label="지도 범례 및 개념 안내"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-5 shadow-xs"
    >
      <section aria-labelledby="legend-depth-heading" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="legend-depth-heading"
            className="text-sm font-semibold text-slate-900"
          >
            지진 깊이 원 색 범례
          </h2>
          <span className="text-xs text-slate-500">색상 구분</span>
        </div>

        <ul className="flex flex-col gap-2.5">
          {DEPTH_LEGEND_ITEMS.map((entry) => (
            <li
              key={entry.key}
              className="flex items-center justify-between gap-3 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 rounded-full border-2 shrink-0 ${entry.swatchClass}`}
                />
                <span className="text-slate-800">
                  <span className="font-medium">{entry.colorName}</span>
                  <span aria-hidden="true" className="text-slate-400 mx-1.5">
                    ·
                  </span>
                  <span>{entry.rangeLabel}</span>
                </span>
              </div>
              {(status === 'success' || status === 'empty') && (
                <span className="font-mono tabular-nums text-xs text-slate-500 shrink-0">
                  {depthCounts[entry.key]}건
                </span>
              )}
            </li>
          ))}
        </ul>

        <p className="text-xs text-slate-600 leading-relaxed">
          깊이 색상은 진원의 깊이 구간만 구분하며 위험 등급을 뜻하지 않습니다.
        </p>

        <p className="text-xs text-slate-600 leading-relaxed">
          {negativeDepthCount > 0
            ? `현재 자료에 음수(-) 깊이 ${negativeDepthCount}건이 포함되어 있습니다. `
            : ''}
          원본의 음수 깊이는 0으로 바꾸지 않고 그대로 표시하며, 기준면 설정이나
          초기 위치 추정값과 관련될 수 있습니다.
        </p>
      </section>

      <div className="border-t border-slate-200" />

      <section aria-labelledby="legend-magnitude-heading" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="legend-magnitude-heading"
            className="text-sm font-semibold text-slate-900"
          >
            지진 규모 원 크기 범례
          </h2>
          <span className="text-xs text-slate-500">원의 반지름</span>
        </div>

        <div className="grid grid-cols-4 gap-2 py-2 px-2 bg-slate-50 border border-slate-200/80 rounded-lg items-end">
          {MAGNITUDE_SAMPLES.map((sample) => (
            <div
              key={sample.label}
              className="flex flex-col items-center justify-end gap-1.5"
            >
              <div className="h-11 flex items-center justify-center">
                <span
                  aria-hidden="true"
                  className={`rounded-full bg-slate-400/45 border border-slate-600 block ${sample.sizeClass}`}
                />
              </div>
              <div className="text-center leading-tight">
                <p className="font-mono tabular-nums text-xs font-semibold text-slate-800">
                  {sample.label}
                </p>
                <p className="font-mono tabular-nums text-[11px] text-slate-500">
                  {sample.sub}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1.5 text-xs text-slate-700">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-slate-600">유효한 규모 최댓값</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {status === 'loading'
                ? '계산 중...'
                : maxMagnitude !== null
                  ? maxMagnitude.toFixed(1)
                  : '해당 없음'}
            </span>
          </div>
          {(status === 'success' || status === 'empty') &&
            missingMagnitudeCount > 0 && (
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-slate-600">규모 정보 없는 항목</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {missingMagnitudeCount}건 (최댓값 제외)
                </span>
              </div>
            )}
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          규모 정보가 없으면 ‘값 없음’으로 표시하며(최소 반지름 4px), 유효한 규모의
          최댓값 계산에는 포함하지 않습니다.
        </p>

        <p className="text-xs text-slate-600 leading-relaxed">
          원의 크기 식은 시각적 비교를 위한 것이며 실제 에너지 비율이나 피해
          반경을 뜻하지 않습니다.
        </p>
      </section>

      <div className="border-t border-slate-200" />

      <section aria-labelledby="legend-plate-heading" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            id="legend-plate-heading"
            className="text-sm font-semibold text-slate-900"
          >
            판 경계 선 범례
          </h2>
          <span className="text-xs text-slate-500">색상 · 선 모양</span>
        </div>

        <ul className="flex flex-col gap-2.5">
          {PLATE_BOUNDARY_CATEGORIES.map((category) => {
            const spec = PLATE_BOUNDARY_STYLES[category];
            return (
              <li
                key={category}
                className="flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <svg
                    width="34"
                    height="10"
                    viewBox="0 0 34 10"
                    className="shrink-0"
                    aria-hidden="true"
                  >
                    <line
                      x1="1"
                      y1="5"
                      x2="33"
                      y2="5"
                      stroke={spec.color}
                      strokeWidth={spec.weight}
                      strokeDasharray={spec.dashArray}
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="font-medium text-slate-800">
                    {spec.translatedLabel}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 shrink-0">
                  {spec.lineDescription}
                </span>
              </li>
            );
          })}
        </ul>

        <p className="text-xs text-slate-600 leading-relaxed">
          판 경계는 참고 모델입니다. 지진은 판 내부에서도 발생할 수 있으며, 이
          지도는 미래 지진을 예측하지 않습니다.
        </p>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          출처:{' '}
          <a
            href={USGS_PLATE_BOUNDARIES_SERVICE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-700 underline hover:text-sky-800"
          >
            USGS Tectonic Plate Boundaries
          </a>{' '}
          (원자료: Peter Bird, 2003)
        </p>
      </section>

      <div className="border-t border-slate-200" />

      <section aria-labelledby="concept-note-heading" className="flex flex-col gap-1.5">
        <h2
          id="concept-note-heading"
          className="text-sm font-semibold text-slate-900"
        >
          규모와 진도의 차이
        </h2>
        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
          규모는 지진의 크기를 나타내는 값이고, 진도는 장소에 따라 달라지는
          흔들림의 정도입니다.
        </p>
      </section>
    </aside>
  );
}

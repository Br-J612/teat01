import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface InquiryActivity {
  id: string;
  numberLabel: string;
  title: string;
  stageLabel: string;
  operationGuide: string;
  studentQuestion: string;
  followUpAction?: string;
  teacherExplanation?: string;
}

const INQUIRY_ACTIVITIES: InquiryActivity[] = [
  {
    id: 'activity-1',
    numberLabel: '활동 1',
    title: '경계 예상하기',
    stageLabel: '관찰 → 예상 → 비교',
    operationGuide:
      '기간을 ‘최근 30일’, 최소 규모를 ‘2.5 이상’, 깊이 구간을 ‘전체’로 설정하고 ‘판 경계 표시’는 꺼 둡니다.',
    studentQuestion:
      '지진이 모여 있는 곳은 어떤 모양인가? 이 분포를 보고 판 경계를 어디에 그릴 수 있을까?',
    followUpAction:
      '비교 활동: 예상한 경계를 떠올린 뒤 ‘판 경계 표시’를 켜고 실제 판 경계 모델과 비교해 보세요.',
  },
  {
    id: 'activity-2',
    numberLabel: '활동 2',
    title: '예외 찾기',
    stageLabel: '관찰 → 비교 → 설명',
    operationGuide:
      '‘판 경계 표시’를 켠 상태에서 지도를 확대해 경계선 부근과 경계에서 떨어진 지역을 함께 살펴봅니다.',
    studentQuestion: '모든 지진이 표시된 판 경계선 위에 있는가?',
    teacherExplanation:
      '판 내부 지진도 있으며 경계 모델의 단순화, 위치 추정과 지도 축척의 영향도 함께 고려해야 합니다.',
  },
  {
    id: 'activity-3',
    numberLabel: '활동 3',
    title: '깊이 비교하기',
    stageLabel: '관찰 → 비교 → 설명',
    operationGuide:
      '‘판 경계 표시’를 켜고 ‘수렴 경계’를 중심으로 관찰하면서 ‘깊이 구간’ 필터를 바꾸어 비교합니다.',
    studentQuestion: '얕은 지진과 깊은 지진은 같은 곳에 분포하는가?',
    teacherExplanation:
      '섭입 지역에서 깊이 분포를 비교할 수 있지만, 최근 자료에 깊은 지진이 충분하지 않을 수 있습니다. 원하는 패턴이 보이지 않는 경우도 관찰 결과로 기록합니다.',
  },
  {
    id: 'activity-4',
    numberLabel: '활동 4',
    title: '규모 조건 바꾸기',
    stageLabel: '관찰 → 비교 → 설명',
    operationGuide:
      '같은 기간을 유지한 채 ‘최소 규모’를 2.5 이상과 4.5 이상으로 바꾸어 지도와 요약을 비교합니다.',
    studentQuestion: '조건을 바꾸니 무엇이 보이고 무엇이 사라지는가?',
    teacherExplanation: '필터 조건은 우리가 관찰하는 자료의 범위를 바꿉니다.',
  },
  {
    id: 'activity-5',
    numberLabel: '활동 5',
    title: '자료의 한계 찾기',
    stageLabel: '비교 → 설명',
    operationGuide:
      '지금까지 관찰한 기간별·조건별 지진 분포와 지도 안내 문구를 함께 검토합니다.',
    studentQuestion:
      '오늘 화면만으로 어느 지역이 가장 안전한지 또는 다음 지진이 어디서 날지 알 수 있는가?',
    teacherExplanation:
      '짧은 기간의 사건 분포만으로 안전도나 미래 지진을 판단할 수 없습니다.',
  },
];

export default function ClassroomInquiryPanel() {
  const [openTeacherIds, setOpenTeacherIds] = useState<Record<string, boolean>>(
    {},
  );

  const toggleTeacherExplanation = (id: string) => {
    setOpenTeacherIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <section
      aria-label="수업에서 탐구하기"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col gap-5 shadow-xs"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pb-4 border-b border-slate-200">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
            수업에서 탐구하기
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            위의 기간·규모·깊이 필터와 판 경계 스위치를 직접 조작하며 아래 순서대로
            탐구해 보세요.
          </p>
        </div>

        <p className="text-xs font-medium text-sky-800 whitespace-nowrap shrink-0">
          탐구 순서: 관찰 → 예상 → 비교 → 설명
        </p>
      </div>

      <ol className="flex flex-col gap-4">
        {INQUIRY_ACTIVITIES.map((activity) => {
          const isOpen = Boolean(openTeacherIds[activity.id]);
          const explanationPanelId = `${activity.id}-teacher-explanation`;

          return (
            <li
              key={activity.id}
              className="border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col gap-3 bg-white"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                  {activity.numberLabel}. {activity.title}
                </h3>
                <span className="text-xs font-medium text-slate-500">
                  {activity.stageLabel}
                </span>
              </div>

              <div className="text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 border border-slate-200/80 rounded-lg px-3.5 py-2.5">
                <span className="font-medium text-slate-800">조작 안내: </span>
                <span>{activity.operationGuide}</span>
              </div>

              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-sky-800">학생용 질문</p>
                <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
                  {activity.studentQuestion}
                </p>
                {activity.followUpAction && (
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed pt-1">
                    {activity.followUpAction}
                  </p>
                )}
              </div>

              {activity.teacherExplanation && (
                <div className="pt-2 border-t border-slate-100 flex flex-col items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleTeacherExplanation(activity.id)}
                    aria-expanded={isOpen}
                    aria-controls={explanationPanelId}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>
                      {isOpen ? '교사용 해설 닫기' : '교사용 해설 펼치기'}
                    </span>
                    {isOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>

                  {isOpen && (
                    <div
                      id={explanationPanelId}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-3 flex flex-col gap-1"
                    >
                      <p className="text-xs font-semibold text-slate-700">
                        교사용 해설
                      </p>
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {activity.teacherExplanation}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

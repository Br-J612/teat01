# 지구는 지금 어디서 흔들릴까?

중학교 과학 수업(‘지권의 변화’ 단원)에서 실제 지진 분포와 판 경계 참고 모델을 함께 탐색할 수 있도록 만든 React + Vite 기반 정적 웹앱입니다. 별도의 백엔드 서버, 데이터베이스, 로그인, 생성형 AI API 키 없이 브라우저에서 공개 데이터를 직접 불러와 동작합니다.

## 주요 기능

- **세계 지도 탐색 (Leaflet + OpenStreetMap)**: 중심 위도 20°·경도 0°, 최소 확대 수준 2(`zoomSnap: 1`)로 안정적인 확대·축소와 이동 지원
- **USGS 지진 데이터 연동**: 최근 24시간·최근 7일·최근 30일(규모 2.5 이상) GeoJSON 데이터를 불러와 규모(원의 반지름)와 깊이 구간(주황·파랑·보라·회색)으로 시각화
- **조건 필터 및 요약·목록**: 기간·최소 규모(2.5~7.0, 0.5 간격)·깊이 구간 필터, 요약 카드(건수·최대 규모·깊이 분포), 정렬(`최신순`/`규모 큰 순`) 및 목록 선택 시 지도 이동·팝업 열기
- **USGS 판 경계 레이어**: 수렴·발산·보존·기타 경계를 선택해 지진 분포와 겹쳐 비교 (기본 꺼짐, 켤 때 1회 로드 후 레이어 재사용)
- **수업에서 탐구하기**: 관찰 → 예상 → 비교 → 설명 흐름의 5단계 탐구 활동 및 접이식 교사용 해설 제공

## 데이터 출처

- **지진 발생 자료**: [USGS Earthquake Hazards Program](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) 공개 GeoJSON 피드 (`2.5_day.geojson`, `2.5_week.geojson`, `2.5_month.geojson`)
- **판 경계 자료**: [USGS Tectonic Plate Boundaries](https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer) 공개 ArcGIS GeoJSON 서비스 (원자료: Peter Bird, 2003)
- **배경 지도 타일**: [OpenStreetMap](https://www.openstreetmap.org/copyright) (`© OpenStreetMap contributors`)

## 빌드 및 로컬 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (포트 3000)
npm run dev

# TypeScript 타입 검사
npm run lint

# 정적 프로덕션 빌드 (dist/ 생성)
npm run build
```

## Netlify 배포 설정

루트의 `netlify.toml`에 정적 배포 설정이 포함되어 있습니다.

- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **환경 변수**: API 키나 서버 비밀 값이 필요하지 않습니다.

GitHub 저장소에 연결해 Netlify에 배포할 때 `node_modules/`와 `dist/`는 `.gitignore`에 의해 제외되며, 소스와 의존성 명세(`package.json`, 잠금 파일)만 관리합니다.

## 자료의 한계 및 주의 사항

- **규모 2.5 이상 기준**: USGS 공개 피드 기준 규모 2.5 이상 자료를 다루며, 전 세계 모든 지진을 빠짐없이 표시하지 않습니다.
- **시각적 비교용 크기**: 지도 위 원의 반지름 식은 시각적 비교를 위한 것이며 실제 지진 에너지 비율이나 피해 반경을 뜻하지 않습니다.
- **깊이와 위험 등급**: 깊이 색상은 진원의 깊이 구간(70km 미만, 70~300km 미만, 300km 이상, 정보 없음)만 구분하며 위험 등급을 의미하지 않습니다. 음수(-) 깊이는 기준면 설정이나 초기 위치 추정값과 관련될 수 있어 임의로 0으로 바꾸지 않습니다.
- **판 경계 참고 모델**: 판 경계는 단순화된 참고 모델이며 지진은 판 내부에서도 발생할 수 있습니다.
- **안전도·예측 불가**: 짧은 기간의 사건 분포만으로 특정 지역의 안전도를 판단하거나 미래 지진을 예측할 수 없습니다.

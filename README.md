# ⛰️ 산악날씨 (weather_m)

국내 주요 산 51곳의 **정상 고도 기준** 날씨, 등고선 지형도와 등산로, 주변 식당·카페·숙박·주차장, 자가용 길찾기를 한 화면에서 보는 웹 앱입니다.
스마트폰 홈 화면에 설치하면 일반 앱처럼 쓸 수 있습니다(PWA).

## 주요 기능

| 탭 | 내용 |
|---|---|
| 🏠 홈 | 오른쪽 위 **내 위치 날씨**(GPS → 동네 이름·기온·체감), 지역 필터, 검색, ★ 즐겨찾기, **지금 산행하기 좋은 산 TOP 3**, 산마다 내 위치에서 거리 표시, **📍 가까운 순** 정렬 |
| 🌦️ 날씨 | 기온·체감온도·강수확률·풍향·풍속·돌풍, 산행지수(0~100), 강풍·한파·강수 경고, 들머리↔정상 기온 차, 미세먼지, 자외선, 하산 권장 시각, 24시간 그래프, 7일 예보 |
| 🌦️ 날씨(추가) | 추천 산행코스 요약 + "해 지기 전에 내려오려면 몇 시 전에 출발" 안내 |
| 🗺️ 지형도 | 등고선 지형도·일반지도·위성사진 전환, 등산로 겹쳐 보기, **◎ 내 위치(실시간, 정상까지 직선거리·GPS 고도)**, 산림청·국립공원 바로가기 |
| 🥾 코스 | 들머리 → 정상 **추천 산행코스 자동 계산**(보라색 선, 1km 표시), 거리·누적 오르막·오르는 시간·왕복 시간·난이도, 고도 그래프, 지도에 등록된 이름 있는 코스(둘레길 등) 목록 |
| 🍲 주변 | 들머리 반경 3km 식당·카페·숙박(대피소·야영장 포함)·주차장 지도와 목록, 지도 중심에서 다시 찾기, 네이버·카카오 검색 연결 |
| 🚗 길찾기 | 출발지(주소 검색 또는 현재 위치) → 들머리, 정상, 주변 가게까지 경로·거리·시간 표시, 네이버지도 앱·카카오맵 길찾기 연결 |
| 🎒 준비물 | 날씨에 맞춘 준비물 체크리스트(저장됨), 119 전화, 내 위치 좌표 확인 |

수록된 산 (51곳)
- 서울(9): 북한산, 도봉산, 수락산, 관악산, 청계산(망경대 618m), 불암산, 인왕산, 아차산, 남산
- 경기(17): 명지산, 용문산, 운악산, 명성산, 축령산, 유명산, 천마산, 예봉산, 감악산, 검단산, 소요산, 광교산, 남한산, 수리산, 영장산, 법화산, 불곡산
  (서울·경기 경계의 산은 '경기' 버튼에도 함께 표시)
- 인천(3): 마니산, 계양산, 백령도 용기원산(끝섬전망대) — 섬이라 길찾기는 인천항 연안여객터미널로 안내
- 강원·충청·전라·경상·제주: 설악산, 지리산, 한라산 등 18곳
- 강원 접경지역(3): 향로봉, 대성산, 건봉산 — 정상 일대는 일반인 출입이 제한됩니다. 앱에 "🚫 등산 불가 · 근무지 날씨 참고" 표시가 나오고, 길찾기는 가장 가까운 개방 장소(진부령 흘리마을·복주산자연휴양림·건봉사)로 안내합니다. 산행 추천(TOP 3)에서는 빠집니다.

좌표 출처(2026년 12월 확인): 정상 = PeakVisor(OpenStreetMap)·위키백과, 들머리 = 한국관광공사 관광정보·위키백과(역·사찰).
화악산(경기 최고봉, 정상 군부대 통제)과 연인산은 들머리 좌표를 확인하지 못해 아직 넣지 않았습니다.

## 사용 데이터 (모두 무료, API 키 불필요)

- 날씨·미세먼지: [Open-Meteo](https://open-meteo.com/) – 기상청(KMA) 모델 포함
- 지형도: [OpenTopoMap](https://opentopomap.org/), 등산로: [Waymarked Trails](https://hiking.waymarkedtrails.org/), 위성: Esri
- 주변 시설·주소 검색: [OpenStreetMap](https://www.openstreetmap.org/) (Overpass, Nominatim)
- 산행코스: OpenStreetMap 등산로(Overpass) + 고도 [Open-Meteo Elevation](https://open-meteo.com/en/docs/elevation-api). 산행 시간은 평지 4km/h, 오르막 400m/h, 내리막 600m/h 기준(휴식 제외). 참고용이며 실제 통제 구간은 국립공원·지자체 안내를 확인하세요. 출입 제한 지역은 코스를 표시하지 않습니다.
- 내 위치 동네 이름: 카카오 키가 있으면 카카오, 없으면 OpenStreetMap
- 자동차 경로: OSRM (실시간 교통정보 미반영 → 실제 운전은 네이버·카카오 버튼 이용)

산림청 등산로 공식 데이터는 공공데이터포털에서 인증키가 필요한 API나 GIS 파일(SHP)로만 제공되어 GitHub Pages에서 바로 쓸 수 없습니다. 그래서 지형도 탭에 산림청 바로가기를 넣었습니다.
OpenStreetMap에 등록되지 않은 작은 가게는 목록에 안 나올 수 있으니 네이버·카카오 검색 버튼을 함께 쓰세요.

## 파일 구조

```
weather_m/                  ← 이 폴더 전체가 GitHub 저장소 루트
├── index.html              앱 화면 (GitHub Pages 시작 파일)
├── manifest.json           홈 화면 설치 정보
├── sw.js                   서비스 워커 (설치·오프라인)
├── .nojekyll               GitHub Pages 설정용 빈 파일
├── README.md               이 설명서
├── css/
│   └── style.css           디자인
├── js/
│   ├── config.js           설정 (카카오 키 넣는 곳)
│   ├── mountains.js        산 목록 (정상 좌표·고도, 들머리) ← 산 추가는 여기서
│   ├── util.js             날씨 코드, 산행지수, 미세먼지 등급, 준비물
│   ├── api.js              날씨·주변시설·주소검색·경로 데이터 불러오기
│   ├── map.js              지도 (지형도·등산로·마커·경로·내 위치)
│   ├── course.js           산행코스 계산 (등산로 최단 경로·고도 그래프·산행 시간)
│   └── app.js              화면 동작
└── icons/
    ├── icon-192.png
    ├── icon-512.png
    └── icon-maskable-512.png
```

---

## 배포 전체 순서

### ① AI 프롬프트로 웹 앱 만들기 ✅ 완료
이 폴더의 파일들이 결과물입니다.

### ② 내 PC 운용 폴더에 파일 정리 ✅ 완료
`바탕화면\weather_m` 폴더에 위 구조대로 저장되어 있습니다.
**PC에서 미리 보기:** `index.html`을 더블클릭해도 열리지만, 설치 기능은 인터넷 주소(⑤)에서만 동작합니다.

### ③ GitHub 계정과 GitHub Desktop 준비
1. https://github.com 접속 → **Sign up** → 이메일, 비밀번호, 사용자 이름(예: `myid`) 입력 → 이메일 인증
2. https://desktop.github.com 에서 **GitHub Desktop** 내려받아 설치
3. GitHub Desktop 실행 → **Sign in to GitHub.com** → 브라우저에서 **Authorize desktop** 클릭
4. 이름·이메일 설정 화면(Configure Git)이 나오면 그대로 **Finish**

### ④ GitHub Desktop으로 저장소 만들고 올리기
1. GitHub Desktop 메뉴 **File → Add local repository…**
2. **Choose…** 눌러 `바탕화면\weather_m` 폴더 선택
3. "This directory does not appear to be a Git repository" 문구 옆 **create a repository** 클릭
4. Name: `weather_m` 확인 → **Create repository**
5. 왼쪽 아래 Summary에 `첫 업로드` 입력 → **Commit to main**
6. 위쪽 **Publish repository** 클릭
   - ⚠️ **Keep this code private 체크를 해제**하세요 (무료 계정은 공개 저장소만 Pages 사용 가능)
   - **Publish repository** 클릭

### ⑤ GitHub Pages 켜서 인터넷 주소 만들기
1. 브라우저에서 `https://github.com/내아이디/weather_m` 접속
   (GitHub Desktop의 **Repository → View on GitHub** 메뉴로도 열 수 있음)
2. **Settings** 탭 → 왼쪽 메뉴 **Pages**
3. Build and deployment
   - Source: **Deploy from a branch**
   - Branch: **main** / 폴더 **/(root)** → **Save**
4. 1~3분 후 새로고침하면 위쪽에 주소가 표시됩니다
   👉 `https://내아이디.github.io/weather_m/`
5. **Visit site**로 열어서 산 목록과 날씨가 나오면 성공

### ⑥ 스마트폰에서 열고 홈 화면에 앱 설치
**안드로이드 (Chrome)**
1. Chrome으로 `https://내아이디.github.io/weather_m/` 열기
2. 오른쪽 위 **⋮** → **홈 화면에 추가** (또는 **앱 설치**) → **설치**
3. 홈 화면의 ⛰️ **산악날씨** 아이콘으로 실행

**아이폰 (Safari)**
1. Safari로 같은 주소 열기
2. 아래쪽 **공유 버튼(□↑)** → **홈 화면에 추가** → **추가**

> 팁: 주소를 카카오톡 "나에게 보내기"로 보내 두면 휴대폰에서 바로 열 수 있습니다.

---

## 카카오 키 넣기 (출발지 주소 검색을 정확하게, 무료)

키가 없어도 앱은 동작합니다. 다만 아파트·집 번지 주소는 **🗺️ 지도에서 출발지 찍기**로 지정해야 합니다.
카카오 키를 넣으면 "정자일로 213번길 5", "상록마을 우성아파트" 같은 주소와 건물 이름이 바로 검색되고, 입력하는 동안 추천 목록이 뜹니다.

1. https://developers.kakao.com 접속 → 카카오 계정으로 로그인
2. **내 애플리케이션 → 애플리케이션 추가하기** → 앱 이름 `산악날씨` 입력 → 저장
3. **[앱] → [제품 설정] → [카카오맵]** 에서 사용 설정 **ON**
4. **[앱 키]** 메뉴에서 **JavaScript 키**를 열고 **JavaScript SDK 도메인**에 아래 주소 등록
   - `https://내아이디.github.io`
   - (PC에서 미리 보기용) `http://localhost:8000`
5. JavaScript 키(영문·숫자 32자리)를 복사 → `js/config.js` 열기(메모장) →
   `KAKAO_JS_KEY: "여기에 붙여넣기"` → 저장
6. `sw.js` 버전 숫자를 올리고 GitHub Desktop에서 Commit → Push

※ JavaScript 키는 웹페이지에 공개되는 키이며, 4번에 등록한 도메인에서만 동작하므로 GitHub에 올려도 됩니다.
   **REST API 키나 Admin 키는 절대 넣지 마세요.**

## 수정 후 다시 올리는 방법
1. 파일 수정 (예: `js/mountains.js`에 산 추가)
2. `sw.js` 맨 위 `weather_m-v6` → `weather_m-v7` 처럼 숫자 올리기 (휴대폰에 새 버전 반영)
3. GitHub Desktop → Summary 입력 → **Commit to main** → **Push origin**
4. 1~2분 뒤 자동으로 사이트 갱신

## 산 추가 예시 (`js/mountains.js`)
```js
{ id: "maisan", name: "마이산", peak: "암마이봉", alt: 687, area: "전라", region: "전북", lat: 35.7637, lon: 127.4097, base: { name: "마이산 남부주차장", lat: 35.7560, lon: 127.4160 } },
```
들머리(base) 좌표는 대표 지점의 근사값입니다. 지도에서 🚩 위치가 어긋나 보이면 네이버지도에서 주차장을 찾아 좌표를 고쳐 주세요.

## 주의
예보는 참고용입니다. 산행 전에는 기상청 특보, 산림청 산악기상정보, 국립공원 탐방로 통제 정보를 꼭 함께 확인하세요.

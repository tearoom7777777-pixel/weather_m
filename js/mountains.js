// 국내 주요 산 데이터
// lat/lon/alt : 정상 좌표와 해발고도(m) → 날씨를 정상 고도로 보정
// base        : 자가용 목적지(주요 들머리·주차장·역) 이름과 좌표 → 길찾기·주변 검색 기준점
// area        : 지역 필터 버튼. region 글자에 들어 있는 지역 버튼에도 함께 나옵니다
//               (예: region "서울·경기" → 서울, 경기 버튼 모두에 표시)
// 좌표 출처(2026.12 확인): 정상 = PeakVisor(OpenStreetMap)·위키백과,
//                         들머리 = 한국관광공사 관광정보·위키백과(역·사찰)
// ※ 기존 산 일부의 들머리는 대표 지점 근사값입니다.
const MOUNTAINS = [
  // ---------- 서울 ----------
  { id: "bukhansan",  name: "북한산", peak: "백운대",   alt: 836, area: "서울", region: "서울·경기", lat: 37.6587, lon: 126.9779, base: { name: "북한산우이역",       lat: 37.6633, lon: 127.0122 } },
  { id: "dobongsan",  name: "도봉산", peak: "자운봉",   alt: 740, area: "서울", region: "서울·경기", lat: 37.6985, lon: 127.0150, base: { name: "도봉산역",           lat: 37.6896, lon: 127.0461 } },
  { id: "suraksan",   name: "수락산", peak: "주봉",     alt: 638, area: "서울", region: "서울·경기", lat: 37.6991, lon: 127.0812, base: { name: "수락산역",           lat: 37.6748, lon: 127.0556 } },
  { id: "gwanaksan",  name: "관악산", peak: "연주대",   alt: 632, area: "서울", region: "서울·경기", lat: 37.4456, lon: 126.9636, base: { name: "관악산공원",         lat: 37.4667, lon: 126.9470 } },
  { id: "cheonggyesan", name: "청계산", peak: "망경대", alt: 618, area: "서울", region: "서울·경기", lat: 37.4156, lon: 127.0414, base: { name: "청계산입구역",       lat: 37.4479, lon: 127.0547 } },
  { id: "buramsan",   name: "불암산", peak: "정상",     alt: 508, area: "서울", region: "서울·경기", lat: 37.6636, lon: 127.0950, base: { name: "불암산공원",         lat: 37.6450, lon: 127.0800 } },
  { id: "inwangsan",  name: "인왕산", peak: "정상",     alt: 338, area: "서울", region: "서울",     lat: 37.5847, lon: 126.9576, base: { name: "사직단",             lat: 37.5760, lon: 126.9680 } },
  { id: "achasan",    name: "아차산", peak: "정상",     alt: 296, area: "서울", region: "서울·경기", lat: 37.5717, lon: 127.1034, base: { name: "아차산생태공원",     lat: 37.5512, lon: 127.1031 } },
  { id: "namsan",     name: "남산",   peak: "N서울타워", alt: 270, area: "서울", region: "서울",     lat: 37.5512, lon: 126.9882, base: { name: "남산케이블카",       lat: 37.5578, lon: 126.9849 } },

  // ---------- 경기 ----------
  { id: "myeongjisan", name: "명지산", peak: "정상",    alt: 1267, area: "경기", region: "경기 가평",      lat: 37.9416, lon: 127.4319, base: { name: "명지산군립공원(익근리)",   lat: 37.9430, lon: 127.4807 } },
  { id: "yongmunsan",  name: "용문산", peak: "가섭봉",  alt: 1157, area: "경기", region: "경기 양평",      lat: 37.5619, lon: 127.5487, base: { name: "용문산 용문사",           lat: 37.5501, lon: 127.5711 } },
  { id: "unaksan",     name: "운악산", peak: "정상",    alt: 935,  area: "경기", region: "경기 가평·포천", lat: 37.8781, lon: 127.3250, base: { name: "국립 운악산자연휴양림",    lat: 37.8831, lon: 127.3065 } },
  { id: "myeongseongsan", name: "명성산", peak: "정상", alt: 923,  area: "경기", region: "경기 포천·강원 철원", lat: 38.1043, lon: 127.3379, base: { name: "포천 산정호수",       lat: 38.0655, lon: 127.3144 } },
  { id: "chungnyeongsan", name: "축령산", peak: "정상", alt: 886,  area: "경기", region: "경기 남양주·가평", lat: 37.7526, lon: 127.3338, base: { name: "축령산자연휴양림",      lat: 37.7548, lon: 127.3132 } },
  { id: "yumyeongsan", name: "유명산", peak: "정상",    alt: 862,  area: "경기", region: "경기 가평·양평", lat: 37.5752, lon: 127.4864, base: { name: "국립 유명산자연휴양림",    lat: 37.5934, lon: 127.4912 } },
  { id: "cheonmasan",  name: "천마산", peak: "정상",    alt: 812,  area: "경기", region: "경기 남양주",    lat: 37.6801, lon: 127.2731, base: { name: "천마산역",                 lat: 37.6578, lon: 127.2872 } },
  { id: "yebongsan",   name: "예봉산", peak: "정상",    alt: 683,  area: "경기", region: "경기 남양주",    lat: 37.5590, lon: 127.2608, base: { name: "팔당역",                   lat: 37.5483, lon: 127.2440 } },
  { id: "gamaksan",    name: "감악산", peak: "정상",    alt: 675,  area: "경기", region: "경기 파주·양주", lat: 37.9409, lon: 126.9697, base: { name: "감악산 출렁다리",          lat: 37.9383, lon: 126.9476 } },
  { id: "geomdansan",  name: "검단산", peak: "정상",    alt: 657,  area: "경기", region: "경기 하남",      lat: 37.5175, lon: 127.2492, base: { name: "하남검단산역",             lat: 37.5398, lon: 127.2236 } },
  { id: "soyosan",     name: "소요산", peak: "의상대",  alt: 587,  area: "경기", region: "경기 동두천",    lat: 37.9384, lon: 127.0878, base: { name: "소요산역",                 lat: 37.9486, lon: 127.0608 } },
  { id: "gwanggyosan", name: "광교산", peak: "시루봉",  alt: 582,  area: "경기", region: "경기 수원·용인", lat: 37.3448, lon: 127.0342, base: { name: "광교(경기대)역",           lat: 37.3021, lon: 127.0431 } },
  { id: "surisan",     name: "수리산", peak: "태을봉",  alt: 489,  area: "경기", region: "경기 군포·안양", lat: 37.3729, lon: 126.9138, base: { name: "수리산역",                 lat: 37.3502, lon: 126.9255 } },
  { id: "namhansan",   name: "남한산", peak: "정상(벌봉 일대)", alt: 522, area: "경기", region: "경기 광주·하남·성남", lat: 37.4805, lon: 127.2039, base: { name: "남한산성 행궁·로터리",  lat: 37.4766, lon: 127.1884 } },
  { id: "yeongjangsan", name: "영장산", peak: "정상",   alt: 414,  area: "경기", region: "경기 성남 분당", lat: 37.3954, lon: 127.1688, base: { name: "율동공원",                 lat: 37.3766, lon: 127.1524 } },
  { id: "beophwasan",  name: "법화산", peak: "정상",    alt: 383,  area: "경기", region: "경기 용인 기흥", lat: 37.3056, lon: 127.1482, base: { name: "구성역",                   lat: 37.3161, lon: 127.1078 } },
  { id: "bulgoksan",   name: "불곡산", peak: "정상",    alt: 335,  area: "경기", region: "경기 성남 분당", lat: 37.3432, lon: 127.1407, base: { name: "불곡산 대광사",            lat: 37.3467, lon: 127.1276 } },

  // ---------- 인천 ----------
  { id: "manisan",     name: "마니산", peak: "정상",    alt: 472,  area: "인천", region: "인천 강화",      lat: 37.6126, lon: 126.4364, base: { name: "마니산 국민관광지",        lat: 37.6325, lon: 126.4238 } },
  { id: "gyeyangsan",  name: "계양산", peak: "정상",    alt: 395,  area: "인천", region: "인천 계양",      lat: 37.5530, lon: 126.7144, base: { name: "계산역",                   lat: 37.5433, lon: 126.7285 } },
  { id: "baengnyeongdo", name: "백령도 용기원산", peak: "끝섬전망대", alt: 136, area: "인천", region: "인천 옹진 백령도", lat: 37.9590, lon: 124.7436,
    base: { name: "백령도 끝섬전망대", lat: 37.9590, lon: 124.7436 },
    note: "서해 최북단 섬입니다. 인천항 연안여객터미널에서 배로 약 4시간 걸리며, 기상에 따라 배가 결항될 수 있습니다. 섬 안에서는 심청각·두무진·사곶해변을 함께 둘러볼 수 있습니다." },

  // ---------- 강원 ----------
  { id: "seoraksan",  name: "설악산", peak: "대청봉",   alt: 1708, area: "강원", region: "강원", lat: 38.1192, lon: 128.4656, base: { name: "설악산 소공원",       lat: 38.1724, lon: 128.4880 } },
  { id: "taebaeksan", name: "태백산", peak: "장군봉",   alt: 1567, area: "강원", region: "강원", lat: 37.0956, lon: 128.9159, base: { name: "태백산 당골광장",     lat: 37.0976, lon: 128.9540 } },
  { id: "odaesan",    name: "오대산", peak: "비로봉",   alt: 1563, area: "강원", region: "강원", lat: 37.7944, lon: 128.5432, base: { name: "오대산 상원사",       lat: 37.7843, lon: 128.5642 } },
  { id: "chiaksan",   name: "치악산", peak: "비로봉",   alt: 1288, area: "강원", region: "강원", lat: 37.3653, lon: 128.0503, base: { name: "치악산 구룡사",       lat: 37.4040, lon: 128.0480 } },
  // 접경지역 산: restricted 문구가 있으면 앱에 '등산 불가 · 근무지 날씨 참고' 표시가 나옵니다.
  // 정상 = PeakVisor, 기준점 = 한국관광공사·위키백과. 정상 대신 일반인이 갈 수 있는 가장 가까운 곳을 길찾기 목적지로 둡니다.
  { id: "hyangnobong", name: "향로봉", peak: "정상",    alt: 1296, area: "강원", region: "강원 고성·인제", lat: 38.3336, lon: 128.3183,
    base: { name: "진부령 흘리마을", lat: 38.2648, lon: 128.3741 },
    restricted: "정상 일대는 일반인 출입이 제한된 지역이라 등산할 수 없습니다." },
  { id: "daeseongsan", name: "대성산", peak: "정상",    alt: 1175, area: "강원", region: "강원 철원·화천", lat: 38.2304, lon: 127.5429,
    base: { name: "국립 복주산자연휴양림", lat: 38.1437, lon: 127.4732 },
    restricted: "일반인 출입이 제한된 지역이라 등산할 수 없습니다. 남쪽 수피령(국도 56호선) 고갯길은 겨울철 상습 결빙 구간입니다." },
  { id: "geonbongsan", name: "건봉산", peak: "정상",    alt: 911,  area: "강원", region: "강원 고성",      lat: 38.4300, lon: 128.3381,
    base: { name: "금강산 건봉사", lat: 38.4033, lon: 128.3781 },
    restricted: "건봉사까지는 방문할 수 있지만, 뒤편 건봉산 정상 일대는 일반인 출입이 제한되어 등산할 수 없습니다." },

  // ---------- 충청 ----------
  { id: "sobaeksan",  name: "소백산", peak: "비로봉",   alt: 1439, area: "충청", region: "충북·경북", lat: 36.9573, lon: 128.4850, base: { name: "소백산 희방사",     lat: 36.9279, lon: 128.4482 } },
  { id: "woraksan",   name: "월악산", peak: "영봉",     alt: 1097, area: "충청", region: "충북",     lat: 36.8876, lon: 128.1068, base: { name: "월악산 덕주사",       lat: 36.8540, lon: 128.0895 } },
  { id: "songnisan",  name: "속리산", peak: "천왕봉",   alt: 1058, area: "충청", region: "충북·경북", lat: 36.5432, lon: 127.8706, base: { name: "속리산 법주사",     lat: 36.5420, lon: 127.8330 } },
  { id: "daedunsan",  name: "대둔산", peak: "마천대",   alt: 878,  area: "충청", region: "충남·전북", lat: 36.1236, lon: 127.3206, base: { name: "대둔산 케이블카",   lat: 36.1190, lon: 127.3220 } },
  { id: "gyeryongsan", name: "계룡산", peak: "천황봉", alt: 845,  area: "충청", region: "충남·대전", lat: 36.3436, lon: 127.2050, base: { name: "계룡산 동학사",     lat: 36.3593, lon: 127.2366 } },

  // ---------- 전라 ----------
  { id: "jirisan",    name: "지리산", peak: "천왕봉",   alt: 1915, area: "전라", region: "경남·전라", lat: 35.3370, lon: 127.7306, base: { name: "지리산 중산리탐방안내소", lat: 35.2797, lon: 127.7376 } },
  { id: "deogyusan",  name: "덕유산", peak: "향적봉",   alt: 1614, area: "전라", region: "전북·경남", lat: 35.8597, lon: 127.7461, base: { name: "무주덕유산리조트",  lat: 35.8910, lon: 127.7360 } },
  { id: "mudeungsan", name: "무등산", peak: "천왕봉",   alt: 1187, area: "전라", region: "광주·전남", lat: 35.1342, lon: 126.9886, base: { name: "무등산 증심사",     lat: 35.1340, lon: 126.9520 } },
  { id: "wolchulsan", name: "월출산", peak: "천황봉",   alt: 809,  area: "전라", region: "전남",     lat: 34.7563, lon: 126.6990, base: { name: "월출산 천황사",       lat: 34.7740, lon: 126.7130 } },
  { id: "naejangsan", name: "내장산", peak: "신선봉",   alt: 763,  area: "전라", region: "전북",     lat: 35.4870, lon: 126.8880, base: { name: "내장산 내장사",       lat: 35.4850, lon: 126.8935 } },

  // ---------- 경상 ----------
  { id: "gayasan",    name: "가야산", peak: "상왕봉",   alt: 1433, area: "경상", region: "경남·경북", lat: 35.8226, lon: 128.1213, base: { name: "가야산 해인사",     lat: 35.8013, lon: 128.0978 } },
  { id: "gajisan",    name: "가지산", peak: "정상",     alt: 1241, area: "경상", region: "울산·경남", lat: 35.6155, lon: 129.0047, base: { name: "가지산 석남사",     lat: 35.6505, lon: 129.0110 } },
  { id: "palgongsan", name: "팔공산", peak: "비로봉",   alt: 1193, area: "경상", region: "대구·경북", lat: 36.0167, lon: 128.6950, base: { name: "팔공산 동화사",     lat: 35.9937, lon: 128.6990 } },
  { id: "geumjeongsan", name: "금정산", peak: "고당봉", alt: 801,  area: "경상", region: "부산",     lat: 35.2843, lon: 129.0570, base: { name: "금정산 범어사",     lat: 35.2834, lon: 129.0682 } },

  // ---------- 제주 ----------
  { id: "hallasan",   name: "한라산", peak: "백록담",   alt: 1947, area: "제주", region: "제주", lat: 33.3617, lon: 126.5292, base: { name: "한라산 성판악탐방안내소", lat: 33.3851, lon: 126.6197 } }
];

const AREAS = ["서울", "경기", "인천", "강원", "충청", "전라", "경상", "제주"];

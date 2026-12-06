// 공통 도우미: 날씨 코드, 풍향, 산행지수, 미세먼지 등급, 준비물

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const r0 = (v) => (v == null || isNaN(v) ? "-" : Math.round(v));
const r1 = (v) => (v == null || isNaN(v) ? "-" : (Math.round(v * 10) / 10).toFixed(1));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

// WMO 날씨 코드 → [아이콘, 설명, 종류]
function wx(code) {
  const m = {
    0: ["☀️", "맑음", "clear"], 1: ["🌤️", "대체로 맑음", "clear"], 2: ["⛅", "구름 조금", "cloud"], 3: ["☁️", "흐림", "cloud"],
    45: ["🌫️", "안개", "fog"], 48: ["🌫️", "상고대 안개", "fog"],
    51: ["🌦️", "약한 이슬비", "rain"], 53: ["🌦️", "이슬비", "rain"], 55: ["🌧️", "강한 이슬비", "rain"],
    56: ["🌧️", "어는 이슬비", "ice"], 57: ["🌧️", "어는 이슬비", "ice"],
    61: ["🌧️", "약한 비", "rain"], 63: ["🌧️", "비", "rain"], 65: ["🌧️", "강한 비", "rain"],
    66: ["🌧️", "어는 비", "ice"], 67: ["🌧️", "강한 어는 비", "ice"],
    71: ["🌨️", "약한 눈", "snow"], 73: ["🌨️", "눈", "snow"], 75: ["❄️", "강한 눈", "snow"], 77: ["🌨️", "싸락눈", "snow"],
    80: ["🌦️", "소나기", "rain"], 81: ["🌧️", "소나기", "rain"], 82: ["⛈️", "강한 소나기", "rain"],
    85: ["🌨️", "눈 소나기", "snow"], 86: ["❄️", "강한 눈 소나기", "snow"],
    95: ["⛈️", "뇌우", "storm"], 96: ["⛈️", "우박 뇌우", "storm"], 99: ["⛈️", "강한 우박 뇌우", "storm"]
  };
  return m[code] || ["❔", "정보 없음", "cloud"];
}

function dirName(deg) {
  if (deg == null) return "-";
  const d = ["북", "북북동", "북동", "동북동", "동", "동남동", "남동", "남남동", "남", "남남서", "남서", "서남서", "서", "서북서", "북서", "북북서"];
  return d[Math.round(deg / 22.5) % 16];
}
// 바람이 불어가는 방향으로 화살표
const windArrow = (deg) => `<i class="warrow" style="transform:rotate(${(deg ?? 0) + 180}deg)">↑</i>`;

// 산행지수 0~100
function hikeScore({ feel, wind, gust, pop, code }) {
  let s = 100;
  if (wind > 4) s -= (wind - 4) * 4.5;
  if (gust > 15) s -= (gust - 15) * 1.5;
  if (feel < -5) s -= (-5 - feel) * 2.2;
  if (feel > 28) s -= (feel - 28) * 4;
  s -= (pop || 0) * 0.35;
  const kind = wx(code)[2];
  if (kind === "storm") s -= 40;
  else if (kind === "ice") s -= 25;
  else if (kind === "snow") s -= code >= 75 ? 20 : 10;
  else if (kind === "rain") s -= code >= 63 ? 15 : 8;
  else if (kind === "fog") s -= 8;
  return Math.max(0, Math.min(100, Math.round(s)));
}
function scoreGrade(s) {
  if (s >= 80) return { label: "산행 좋음", cls: "good" };
  if (s >= 60) return { label: "보통", cls: "fair" };
  if (s >= 40) return { label: "주의", cls: "caution" };
  return { label: "위험", cls: "danger" };
}

// 미세먼지 (환경부 예보 등급 기준)
function pmGrade(v, kind) {
  const t = kind === "pm10" ? [30, 80, 150] : [15, 35, 75];
  if (v == null) return { label: "-", cls: "" };
  if (v <= t[0]) return { label: "좋음", cls: "good" };
  if (v <= t[1]) return { label: "보통", cls: "fair" };
  if (v <= t[2]) return { label: "나쁨", cls: "caution" };
  return { label: "매우나쁨", cls: "danger" };
}

// 날씨에 맞춘 준비물
function gearList(sum) {
  const items = [
    ["water", "물 (1인 1L 이상)"], ["snack", "행동식·간식"], ["lamp", "헤드랜턴"],
    ["battery", "보조배터리"], ["aid", "구급약·반창고"], ["map", "등산 지도·앱 (오프라인 저장)"], ["id", "신분증·카드·현금 약간"]
  ];
  if (sum.minFeel <= 5) items.push(["layer", "보온 중간층 (플리스)"]);
  if (sum.minFeel <= 0) items.push(["down", "우모(패딩) 재킷"], ["glove", "방한 장갑·넥워머·비니"]);
  if (sum.minTemp <= 0 || sum.snow) items.push(["crampon", "아이젠 (체인젠)"], ["gaiter", "스패츠(게이터)"], ["pole", "등산 스틱"]);
  if (sum.maxWind >= 7) items.push(["shell", "방풍 재킷"]);
  if (sum.maxPop >= 40) items.push(["rain", "우비·방수 재킷"], ["bag", "배낭 커버"]);
  if (sum.maxTemp >= 25) items.push(["water2", "물 추가 (총 2L 이상)·이온음료"], ["hat", "챙 모자"], ["sun", "자외선 차단제"]);
  if (sum.uv >= 6) items.push(["sunglass", "선글라스"]);
  if (sum.hot) items.push(["towel", "쿨토시·수건"]);
  return items;
}

const fmtDist = (m) => (m >= 1000 ? (m / 1000).toFixed(m >= 10000 ? 0 : 1) + "km" : Math.round(m) + "m");
function fmtDur(s) {
  const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
  return h ? `${h}시간 ${m}분` : `${m}분`;
}
const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
// 산행 시간(시간 단위) → "2시간 30분" (10분 단위 반올림)
function fmtH(h) {
  const t = Math.max(10, Math.round((h * 60) / 10) * 10), hh = Math.floor(t / 60), mm = t % 60;
  return hh ? `${hh}시간${mm ? " " + mm + "분" : ""}` : `${mm}분`;
}

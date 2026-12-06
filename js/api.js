// 외부 데이터 호출 모음 (모두 무료, API 키 불필요)
// - 날씨: Open-Meteo (기상청 KMA 모델 포함)
// - 미세먼지: Open-Meteo Air Quality
// - 주변 식당·카페·숙박·주차장: OpenStreetMap Overpass API
// - 주소 → 좌표: OpenStreetMap Nominatim
// - 자동차 경로: OSRM

const API = {
  weather: "https://api.open-meteo.com/v1/forecast",
  air: "https://air-quality-api.open-meteo.com/v1/air-quality",
  overpass: ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"],
  nominatim: "https://nominatim.openstreetmap.org/search",
  osrm: "https://router.project-osrm.org/route/v1/driving/"
};

async function getJSON(url, opts = {}, timeoutMs = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...opts, signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

// 여러 산의 현재 날씨를 한 번에
async function fetchAllCurrent(list) {
  const p = new URLSearchParams({
    latitude: list.map((m) => m.lat).join(","),
    longitude: list.map((m) => m.lon).join(","),
    elevation: list.map((m) => m.alt).join(","),
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
    hourly: "precipitation_probability",
    forecast_days: "1",
    wind_speed_unit: "ms",
    timezone: "Asia/Seoul"
  });
  let data = await getJSON(`${API.weather}?${p}`);
  if (!Array.isArray(data)) data = [data];
  return data.map((d) => {
    const i = Math.max(d.hourly.time.findIndex((t) => t >= d.current.time.slice(0, 13)), 0);
    return { ...d.current, pop: d.hourly.precipitation_probability[i] ?? 0 };
  });
}

// 한 산의 상세 예보 (정상 고도 기준)
function fetchDetail(m) {
  const p = new URLSearchParams({
    latitude: m.lat, longitude: m.lon, elevation: m.alt,
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility",
    hourly: "temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_min,precipitation_probability_max,precipitation_sum,snowfall_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset,uv_index_max",
    forecast_days: "7", wind_speed_unit: "ms", timezone: "Asia/Seoul"
  });
  return getJSON(`${API.weather}?${p}`);
}

// 들머리(산 아래) 현재 기온 – 정상과 비교용
async function fetchBaseTemp(m) {
  const p = new URLSearchParams({
    latitude: m.base.lat, longitude: m.base.lon,
    current: "temperature_2m,apparent_temperature", timezone: "Asia/Seoul"
  });
  const d = await getJSON(`${API.weather}?${p}`);
  return d.current;
}

// 미세먼지
async function fetchAir(m) {
  const p = new URLSearchParams({
    latitude: m.base.lat, longitude: m.base.lon,
    current: "pm10,pm2_5", timezone: "Asia/Seoul"
  });
  const d = await getJSON(`${API.air}?${p}`);
  return d.current;
}

// 주변 시설 (반경 m)
const POI_TYPES = {
  food:    { label: "식당",   icon: "🍲", color: "#e4572e" },
  cafe:    { label: "카페",   icon: "☕", color: "#8a5a44" },
  stay:    { label: "숙박",   icon: "🛏️", color: "#3a6ea5" },
  parking: { label: "주차장", icon: "🅿️", color: "#2e8b57" }
};

function poiType(tags) {
  if (tags.amenity === "cafe") return "cafe";
  if (tags.amenity === "parking") return "parking";
  if (["restaurant", "fast_food", "food_court"].includes(tags.amenity)) return "food";
  if (tags.tourism) return "stay";
  return null;
}

async function fetchPOIs(lat, lon, radius = 3000) {
  const a = `(around:${radius},${lat},${lon})`;
  const q = `[out:json][timeout:25];(
    nwr["amenity"~"^(restaurant|fast_food|food_court|cafe)$"]${a};
    nwr["tourism"~"^(hotel|motel|guest_house|hostel|chalet|apartment|camp_site|alpine_hut|wilderness_hut)$"]${a};
    nwr["amenity"="parking"]["access"!="private"]${a};
  );out center tags 400;`;
  let lastErr;
  for (const url of API.overpass) {
    try {
      const d = await getJSON(url, { method: "POST", body: "data=" + encodeURIComponent(q),
        headers: { "Content-Type": "application/x-www-form-urlencoded" } }, 30000);
      return d.elements.map((e) => {
        const type = poiType(e.tags || {});
        const la = e.lat ?? e.center?.lat, lo = e.lon ?? e.center?.lon;
        if (!type || la == null) return null;
        const t = e.tags;
        const name = t["name:ko"] || t.name || (type === "parking" ? "주차장" : POI_TYPES[type].label);
        const sub = t.tourism === "alpine_hut" || t.tourism === "wilderness_hut" ? "대피소"
          : t.tourism === "camp_site" ? "야영장" : t.cuisine ? t.cuisine.replace(/;/g, ", ") : "";
        return { id: e.type + e.id, type, name, sub, lat: la, lon: lo, phone: t.phone || t["contact:phone"] || "",
                 named: !!(t.name || t["name:ko"]), dist: distanceM(lat, lon, la, lo) };
      }).filter(Boolean).sort((x, y) => x.dist - y.dist);
    } catch (e) { lastErr = e; }
  }
  throw lastErr;
}

/* ---------- 주소·장소 검색 → 좌표 ----------
   1순위: 카카오 (config.js에 키가 있을 때) – 도로명·지번·아파트·상호 모두 정확
   2순위: OpenStreetMap – 번지가 없으면 도로·동 단위까지 줄여서 다시 찾음 */
const Kakao = (() => {
  let ready = null;
  function load() {
    if (!CONFIG.KAKAO_JS_KEY) return Promise.resolve(false);
    if (ready) return ready;
    ready = new Promise((ok) => {
      const s = document.createElement("script");
      s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(CONFIG.KAKAO_JS_KEY)}&libraries=services&autoload=false`;
      s.onload = () => window.kakao?.maps ? kakao.maps.load(() => ok(true)) : ok(false);
      s.onerror = () => ok(false);
      document.head.appendChild(s);
      setTimeout(() => ok(false), 8000);
    });
    return ready;
  }
  const wrap = (fn) => new Promise((ok) => fn((data, status) => ok(status === kakao.maps.services.Status.OK ? data : [])));

  async function search(text) {
    if (!(await load())) return null;
    const geo = new kakao.maps.services.Geocoder(), places = new kakao.maps.services.Places();
    const [addr, kw] = await Promise.all([
      wrap((cb) => geo.addressSearch(text, cb, { size: 5 })),
      wrap((cb) => places.keywordSearch(text, cb, { size: 8 }))
    ]);
    const out = [
      ...addr.map((a) => ({ name: a.road_address?.address_name || a.address_name,
        detail: a.road_address ? "지번 " + a.address?.address_name : "", lat: +a.y, lon: +a.x, kind: "주소" })),
      ...kw.map((p) => ({ name: p.place_name, detail: p.road_address_name || p.address_name,
        lat: +p.y, lon: +p.x, kind: p.category_group_name || "장소" }))
    ];
    const seen = new Set();
    return out.filter((r) => { const k = r.lat.toFixed(5) + r.lon.toFixed(5); return !seen.has(k) && seen.add(k); });
  }
  async function reverse(lat, lon) {
    if (!(await load())) return null;
    const geo = new kakao.maps.services.Geocoder();
    const r = await wrap((cb) => geo.coord2Address(lon, lat, cb));
    return r[0] ? (r[0].road_address?.address_name || r[0].address?.address_name) : null;
  }
  async function region(lat, lon) {
    if (!(await load())) return null;
    const geo = new kakao.maps.services.Geocoder();
    const r = await wrap((cb) => geo.coord2RegionCode(lon, lat, cb));
    const h = r.find((x) => x.region_type === "H") || r[0];
    return h ? { full: [h.region_1depth_name, h.region_2depth_name, h.region_3depth_name].filter(Boolean).join(" "),
                 short: [h.region_2depth_name, h.region_3depth_name].filter(Boolean).join(" ") } : null;
  }
  return { load, search, reverse, region };
})();

async function nominatim(q) {
  const p = new URLSearchParams({ q, format: "json", limit: "6", countrycodes: "kr", "accept-language": "ko", addressdetails: "0" });
  const d = await getJSON(`${API.nominatim}?${p}`);
  return d.map((x) => {
    const parts = x.display_name.split(",").map((s) => s.trim()).filter((s) => s !== "대한민국" && !/^\d{5}$/.test(s));
    return { name: parts[0], detail: parts.slice(1, 5).join(" "), lat: +x.lat, lon: +x.lon, kind: "장소" };
  });
}

async function geocode(text) {
  const k = await Kakao.search(text);
  if (k) return { list: k, source: "kakao" };

  // OpenStreetMap: 그대로 → 번지 빼고 → 길 이름만 → 앞 단어만 순서로 다시 시도
  const tries = [text];
  const noNum = text.replace(/\s*\d+(-\d+)?\s*(번지)?\s*$/, "").trim();
  if (noNum && noNum !== text) tries.push(noNum);
  const road = noNum.replace(/\s*\d+번?길$/, "").trim();
  if (road && !tries.includes(road)) tries.push(road);
  const words = text.split(/\s+/);
  if (words.length > 1 && !tries.includes(words[0])) tries.push(words[0]);
  for (let i = 0; i < tries.length; i++) {
    const r = await nominatim(tries[i]);
    if (r.length) return { list: r, source: "osm", approx: i > 0 ? tries[i] : null };
  }
  return { list: [], source: "osm" };
}

async function reverseGeocode(lat, lon) {
  const k = await Kakao.reverse(lat, lon).catch(() => null);
  if (k) return k;
  try {
    const p = new URLSearchParams({ lat, lon, format: "json", "accept-language": "ko", zoom: "17" });
    const d = await getJSON(`https://nominatim.openstreetmap.org/reverse?${p}`, {}, 8000);
    return d.display_name ? d.display_name.split(",").slice(0, 3).map((s) => s.trim()).reverse().join(" ") : null;
  } catch { return null; }
}

// 내 위치 동네 이름 (예: "분당구 정자동")
async function regionName(lat, lon) {
  const k = await Kakao.region(lat, lon).catch(() => null);
  if (k) return k;
  const p = new URLSearchParams({ lat, lon, format: "json", "accept-language": "ko", zoom: "16", addressdetails: "1" });
  const d = await getJSON(`https://nominatim.openstreetmap.org/reverse?${p}`, {}, 10000);
  const a = d.address || {};
  const city = a.city || a.county || a.province || a.state || "";
  const gu = a.borough || a.city_district || a.district || "";
  const dong = a.quarter || a.suburb || a.neighbourhood || a.village || a.town || a.hamlet || "";
  const parts = [city, gu, dong].filter((x, i, arr) => x && arr.indexOf(x) === i);
  if (!parts.length) return null;
  return { full: parts.join(" "), short: parts.slice(-2).join(" ") };
}

// 한 지점(내 위치)의 현재 날씨 – 지면 기준
async function fetchPointWeather(lat, lon) {
  const p = new URLSearchParams({
    latitude: lat, longitude: lon,
    current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m",
    hourly: "precipitation_probability", forecast_days: "1",
    wind_speed_unit: "ms", timezone: "Asia/Seoul"
  });
  const d = await getJSON(`${API.weather}?${p}`, {}, 12000);
  const i = Math.max(d.hourly.time.findIndex((t) => t >= d.current.time.slice(0, 13)), 0);
  return { ...d.current, pop: d.hourly.precipitation_probability[i] ?? 0 };
}

// 자동차 경로
async function fetchRoute(from, to) {
  const url = `${API.osrm}${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson&steps=false`;
  const d = await getJSON(url);
  if (!d.routes?.length) throw new Error("경로 없음");
  const r = d.routes[0];
  return { distance: r.distance, duration: r.duration, coords: r.geometry.coordinates.map(([lo, la]) => [la, lo]) };
}

function distanceM(lat1, lon1, lat2, lon2) {
  const R = 6371000, toR = (x) => (x * Math.PI) / 180;
  const dLat = toR(lat2 - lat1), dLon = toR(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// 산악날씨 weather_m – 화면 제어
const S = {
  now: {},                         // 산별 현재 날씨
  favs: store.get("wm_favs", []),
  area: "",
  m: null,                         // 상세 화면의 산
  detail: null,                    // 상세 예보
  pois: [], poiType: "all", poiLoaded: null,
  from: null, routeTarget: null, tab: "weather",
  myLoc: null,                     // 내 위치 {lat, lon, name, full, wx}
  sort: store.get("wm_sort", ""),
  course: null
};

/* ------------------------------ 홈 ------------------------------ */
function initHome() {
  const d = new Date();
  $("#today").textContent = d.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "long" });
  $("#areaChips").innerHTML = ["", ...AREAS].map((a) =>
    `<button data-area="${a}" class="${a === S.area ? "on" : ""}">${a || "전체"}</button>`).join("");
  $("#areaChips").onclick = (e) => {
    const b = e.target.closest("[data-area]"); if (!b) return;
    S.area = b.dataset.area;
    $$("#areaChips button").forEach((x) => x.classList.toggle("on", x === b));
    renderList();
  };
  $("#search").oninput = renderList;
  $("#mountainList").onclick = $("#best").onclick = (e) => {
    const f = e.target.closest("[data-fav]");
    if (f) { e.stopPropagation(); toggleFav(f.dataset.fav); return; }
    const c = e.target.closest("[data-id]");
    if (c) location.hash = "m=" + c.dataset.id;
  };
  $("#refreshBtn").onclick = () => { loadAll(); if (S.myLoc) loadMyWeather(); };

  // 내 위치 날씨
  $("#myWx").onclick = () => loadMyWeather();
  $$("#sortSeg button").forEach((b) => b.classList.toggle("on", b.dataset.sort === S.sort));
  $("#sortSeg").onclick = (e) => {
    const b = e.target.closest("[data-sort]"); if (!b) return;
    S.sort = b.dataset.sort; store.set("wm_sort", S.sort);
    $$("#sortSeg button").forEach((x) => x.classList.toggle("on", x === b));
    if (S.sort === "near" && !S.myLoc) loadMyWeather(); else renderList();
  };
  // 이미 위치를 허용한 적이 있으면 자동으로 표시
  const auto = () => loadMyWeather(true);
  if (store.get("wm_loc_ok", false)) auto();
  else navigator.permissions?.query({ name: "geolocation" }).then((r) => r.state === "granted" && auto()).catch(() => {});
}

let myBusy = false;
async function loadMyWeather(silent) {
  if (myBusy) return;
  myBusy = true;
  const btn = $("#myWx");
  btn.classList.add("busy");
  if (!S.myLoc) btn.innerHTML = `<span class="mw-ic">📍</span><span class="mw-t"><b>위치 찾는 중…</b><small>GPS 확인</small></span>`;
  try {
    const p = await getPosition({ enableHighAccuracy: false, maximumAge: 300000, timeout: 15000 });
    store.set("wm_loc_ok", true);
    const [w, rg] = await Promise.all([fetchPointWeather(p.lat, p.lon), regionName(p.lat, p.lon).catch(() => null)]);
    S.myLoc = { ...p, name: rg?.short || "내 위치", full: rg?.full || "", wx: w };
    renderMyWx();
    renderList();
  } catch (e) {
    const denied = e && e.code === 1;
    if (denied) store.set("wm_loc_ok", false);
    if (!S.myLoc) btn.innerHTML = `<span class="mw-ic">📍</span><span class="mw-t"><b>내 위치 날씨</b><small>${denied ? "위치 권한을 켜 주세요" : silent ? "눌러서 GPS 켜기" : "다시 눌러 주세요"}</small></span>`;
    if (S.sort === "near" && !S.myLoc) { S.sort = ""; $$("#sortSeg button").forEach((x) => x.classList.toggle("on", x.dataset.sort === "")); }
  } finally {
    myBusy = false;
    btn.classList.remove("busy");
  }
}
function renderMyWx() {
  const L = S.myLoc, w = L.wx, [ic, desc] = wx(w.weather_code);
  const btn = $("#myWx");
  btn.title = `${L.full || L.name} · ${desc} · 체감 ${r1(w.apparent_temperature)}° · 바람 ${r1(w.wind_speed_10m)}m/s · 강수확률 ${r0(w.pop)}% (누르면 새로고침)`;
  btn.innerHTML = `<span class="mw-ic">${ic}</span><span class="mw-t"><b>${r0(w.temperature_2m)}°<i>체감 ${r0(w.apparent_temperature)}°</i></b><small>📍 ${esc(L.name)}</small></span>`;
}

async function loadAll() {
  $("#mountainList").innerHTML = skeleton(6);
  $("#best").innerHTML = skeleton(3);
  try {
    const res = await fetchAllCurrent(MOUNTAINS);
    res.forEach((c, i) => {
      c.score = hikeScore({ feel: c.apparent_temperature, wind: c.wind_speed_10m, gust: c.wind_gusts_10m, pop: c.pop, code: c.weather_code });
      S.now[MOUNTAINS[i].id] = c;
    });
    $("#updated").textContent = "· 업데이트 " + new Date().toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
  } catch {
    $("#best").innerHTML = "";
    $("#mountainList").innerHTML = `<div class="empty">날씨를 불러오지 못했어요. 인터넷 연결을 확인하고 ⟳ 를 눌러 주세요.</div>`;
    return;
  }
  renderList();
}

const skeleton = (n) => Array.from({ length: n }, () => `<div class="mcard sk"></div>`).join("");

function filtered() {
  const q = $("#search").value.trim().replace(/\s/g, "");
  return MOUNTAINS.filter((m) =>
    (!S.area || m.area === S.area || m.region.includes(S.area)) &&
    (!q || (m.name + m.peak + m.region + m.area).replace(/\s/g, "").includes(q)));
}

function renderList() {
  const near = S.sort === "near" && S.myLoc;
  const dist = (m) => (S.myLoc ? distanceM(S.myLoc.lat, S.myLoc.lon, m.lat, m.lon) : 0);
  const list = filtered().sort((a, b) => (S.favs.includes(b.id) - S.favs.includes(a.id)) || (near ? dist(a) - dist(b) : 0));
  $("#listTitle").textContent = (S.area || "전체") + ` 산 · ${list.length}곳`;

  const scored = list.filter((m) => S.now[m.id] && !m.restricted).sort((a, b) => S.now[b.id].score - S.now[a.id].score).slice(0, 3);
  $("#bestSection").hidden = !scored.length;
  $("#best").innerHTML = scored.map((m, i) => {
    const c = S.now[m.id], g = scoreGrade(c.score);
    return `<button class="bcard" data-id="${m.id}">
      <span class="rank">${i + 1}</span>
      <span class="b-name">${m.name}<small>${m.region}</small></span>
      <span class="b-score ${g.cls}">${c.score}<small>${g.label}</small></span>
      <span class="b-wx">${wx(c.weather_code)[0]} ${r0(c.temperature_2m)}° · 바람 ${r1(c.wind_speed_10m)}m/s</span>
    </button>`;
  }).join("");

  $("#mountainList").innerHTML = list.map(cardHTML).join("") || `<div class="empty">검색 결과가 없어요.</div>`;
}

function cardHTML(m) {
  const c = S.now[m.id], fav = S.favs.includes(m.id);
  if (!c) return `<article class="mcard" data-id="${m.id}"><div class="m-top"><div><h3>${m.name}</h3><p>${m.peak} ${m.alt.toLocaleString()}m · ${m.region}${distTag(m)}</p></div></div></article>`;
  const [ic, desc, kind] = wx(c.weather_code), g = scoreGrade(c.score);
  return `<article class="mcard wx-${kind}" data-id="${m.id}">
    <div class="m-top">
      <div><h3>${m.name} <button class="star ${fav ? "on" : ""}" data-fav="${m.id}" aria-label="즐겨찾기">${fav ? "★" : "☆"}</button></h3>
        <p>${m.peak} ${m.alt.toLocaleString()}m · ${m.region}${distTag(m)}${m.restricted ? '<br><span class="ban">🚫 등산 불가 · 근무지 날씨 참고</span>' : ""}</p></div>
      <div class="m-temp"><span class="ic">${ic}</span><b>${r0(c.temperature_2m)}°</b></div>
    </div>
    <div class="m-desc">${desc}</div>
    <div class="m-stats">
      <span><small>체감</small><b class="${c.apparent_temperature <= -10 ? "cold" : ""}">${r0(c.apparent_temperature)}°</b></span>
      <span><small>강수확률</small><b>${r0(c.pop)}%</b></span>
      <span><small>바람</small><b class="${c.wind_speed_10m >= 14 ? "warn" : ""}">${windArrow(c.wind_direction_10m)}${r1(c.wind_speed_10m)}<i>m/s</i></b></span>
    </div>
    <div class="score ${g.cls}"><div class="bar"><i style="width:${c.score}%"></i></div><span>산행지수 ${c.score} · ${g.label}</span></div>
  </article>`;
}

function distTag(m) {
  return S.myLoc ? ` <span class="dist">📍 ${fmtDist(distanceM(S.myLoc.lat, S.myLoc.lon, m.lat, m.lon))}</span>` : "";
}

function toggleFav(id) {
  const i = S.favs.indexOf(id);
  i >= 0 ? S.favs.splice(i, 1) : S.favs.push(id);
  store.set("wm_favs", S.favs);
  renderList();
  if (S.m) $("#dFav").textContent = S.favs.includes(S.m.id) ? "★" : "☆";
}

/* ------------------------------ 상세 ------------------------------ */
function initDetail() {
  $("#backBtn").onclick = () => { location.hash = ""; };
  $("#dFav").onclick = () => toggleFav(S.m.id);
  $("#tabs").onclick = (e) => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); };

  $("#layerSeg").onclick = (e) => {
    const b = e.target.closest("[data-layer]"); if (!b) return;
    $$("#layerSeg [data-layer]").forEach((x) => x.classList.toggle("on", x === b));
    MapView.setBase(b.dataset.layer);
  };
  $("#trailToggle").onchange = (e) => MapView.setTrails(e.target.checked);

  $("#poiSeg").onclick = (e) => {
    const b = e.target.closest("[data-type]"); if (!b) return;
    S.poiType = b.dataset.type;
    $$("#poiSeg button").forEach((x) => x.classList.toggle("on", x === b));
    renderPOIs();
  };
  $("#poiHere").onclick = () => { const c = MapView.center(); loadPOIs(c.lat, c.lng, "지도 중심"); };
  $("#poiList").onclick = (e) => {
    const r = e.target.closest("[data-route]");
    if (r) { routeToPOI(S.pois.find((p) => p.id === r.dataset.route)); return; }
    const li = e.target.closest("[data-poi]");
    if (li) MapView.focusPOI(li.dataset.poi);
  };

  $("#fromSearch").onclick = searchFrom;
  $("#fromInput").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); searchFrom(); } };
  // 카카오 키가 있으면 입력하는 동안 자동으로 추천 목록 표시
  let typing;
  $("#fromInput").oninput = () => {
    if (!CONFIG.KAKAO_JS_KEY) return;
    clearTimeout(typing);
    typing = setTimeout(() => { if ($("#fromInput").value.trim().length >= 2) searchFrom(); }, 350);
  };
  $("#myLoc").onclick = useMyLocation;
  $("#pickMap").onclick = pickOnMap;
  $("#fromResults").onclick = (e) => {
    const li = e.target.closest("[data-i]"); if (!li) return;
    const r = S.fromCandidates[+li.dataset.i];
    setFrom({ name: r.name, lat: r.lat, lon: r.lon });
    $("#fromResults").innerHTML = "";
    doRoute();
  };
  $("#searchHint").innerHTML = CONFIG.KAKAO_JS_KEY
    ? "카카오 검색 사용 중 · 아파트 이름, 도로명+번지, 지번 모두 검색됩니다."
    : "💡 아파트·집 주소가 검색되지 않으면 <b>지도에서 출발지 찍기</b>를 누르고 지도에서 집 위치를 한 번 누르세요.";
  $("#toSelect").onchange = () => { S.routeTarget = null; };
  $("#routeBtn").onclick = doRoute;

  $("#gearReset").onclick = () => { store.set("wm_gear_" + S.m.id, []); renderGear(); };
  $("#gear").onchange = (e) => {
    const ids = $$("#gear input:checked").map((x) => x.value);
    store.set("wm_gear_" + S.m.id, ids);
    e.target.closest("li").classList.toggle("done", e.target.checked);
  };
  $("#sosLoc").onclick = () => {
    $("#sosOut").textContent = "위치 확인 중…";
    getPosition().then((p) => {
      $("#sosOut").innerHTML = `위도 ${p.lat.toFixed(5)}, 경도 ${p.lon.toFixed(5)}<br><small>119 상황실에 이 숫자를 불러 주세요.</small>`;
    }).catch(() => ($("#sosOut").textContent = "위치를 가져오지 못했어요. 휴대폰 위치(GPS) 권한을 켜 주세요."));
  };
}

async function openDetail(id) {
  const m = MOUNTAINS.find((x) => x.id === id);
  if (!m) { location.hash = ""; return; }
  const changed = S.m?.id !== id;
  S.m = m;
  $("#home").hidden = true; $("#detail").hidden = false;
  $("#dName").textContent = m.name;
  $("#dSub").textContent = `${m.peak} · 해발 ${m.alt.toLocaleString()}m · ${m.region}`;
  $("#dFav").textContent = S.favs.includes(m.id) ? "★" : "☆";
  window.scrollTo(0, 0);
  if (!changed) return;

  // 초기화
  S.pois = []; S.poiLoaded = null; S.from = S.from || null; S.routeTarget = null;
  $("#routeResult").innerHTML = ""; $("#poiList").innerHTML = ""; $("#poiStatus").textContent = "";
  fillToSelect();
  renderLinks();
  setTab("weather");
  $("#dNow").innerHTML = `<div class="d-loading">불러오는 중…</div>`;
  $("#alerts").innerHTML = $("#compare").innerHTML = $("#hourly").innerHTML = $("#daily").innerHTML = "";
  S.detail = null;
  MapView.clearCourse(); MapView._courseFor = null;
  loadCourse(m);

  try {
    const [d, base, air] = await Promise.all([fetchDetail(m), fetchBaseTemp(m).catch(() => null), fetchAir(m).catch(() => null)]);
    if (S.m !== m) return;
    S.detail = d;
    renderWeather(m, d, base, air);
    renderCourseCard();
    renderGear();
  } catch {
    $("#dNow").innerHTML = `<div class="d-loading">예보를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</div>`;
  }
}

function setTab(tab) {
  S.tab = tab;
  if (tab !== "route") MapView.cancelPick();
  if (tab !== "course") MapView.drawRelation(null);
  $$("#tabs [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  $$(".panel").forEach((p) => (p.hidden = p.dataset.panel !== tab));
  if (["terrain", "course", "nearby", "route"].includes(tab)) {
    const first = !document.querySelector(".leaflet-container");
    MapView.attach($("#slot-" + tab));
    if (first || MapView._shown !== S.m.id) { MapView.showMountain(S.m); MapView._shown = S.m.id; }
    drawCourseIfReady();
    if (tab === "course" && S.course?.ok) MapView.fitCourse(S.course);
    if (tab === "nearby" && !S.poiLoaded) loadPOIs(S.m.base.lat, S.m.base.lon, S.m.base.name);
    MapView.showPOIs(tab === "nearby" ? visiblePOIs() : [], routeToPOI);
  }
  const t = $("#tabs");
  if (t.getBoundingClientRect().top < 0) t.scrollIntoView({ block: "start" });
}

/* ---------- 날씨 탭 ---------- */
function renderWeather(m, d, base, air) {
  const c = d.current, h = d.hourly, dl = d.daily;
  const start = Math.max(h.time.findIndex((t) => t >= c.time.slice(0, 13)), 0);
  const pop = h.precipitation_probability[start] ?? 0;
  const [ic, desc, kind] = wx(c.weather_code);
  const score = hikeScore({ feel: c.apparent_temperature, wind: c.wind_speed_10m, gust: c.wind_gusts_10m, pop, code: c.weather_code });
  const g = scoreGrade(score);
  $("#dHero").className = "d-hero wx-" + kind;

  const circ = 2 * Math.PI * 34;
  $("#dNow").innerHTML = `
    <div class="d-main">
      <div>
        <div class="d-temp"><span>${ic}</span>${r1(c.temperature_2m)}<sup>°C</sup></div>
        <div class="d-desc">${desc} · 체감 <b>${r1(c.apparent_temperature)}°</b></div>
      </div>
      <div class="ring ${g.cls}">
        <svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34" class="bg"/><circle cx="40" cy="40" r="34" class="fg"
          stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - score / 100)}"/></svg>
        <div><b>${score}</b><small>${g.label}</small></div>
      </div>
    </div>
    <div class="d-stats">
      <div><small>강수확률</small><b>${r0(pop)}%</b></div>
      <div><small>바람</small><b>${windArrow(c.wind_direction_10m)} ${dirName(c.wind_direction_10m)} ${r1(c.wind_speed_10m)}<i>m/s</i></b></div>
      <div><small>순간돌풍</small><b>${r1(c.wind_gusts_10m)}<i>m/s</i></b></div>
      <div><small>습도</small><b>${r0(c.relative_humidity_2m)}%</b></div>
    </div>`;

  // 위험 알림 (24시간)
  const nx = (a) => a.slice(start, start + 24).map((v) => v ?? 0);
  const maxWind = Math.max(...nx(h.wind_speed_10m)), maxGust = Math.max(...nx(h.wind_gusts_10m));
  const minFeel = Math.min(...nx(h.apparent_temperature)), maxPop = Math.max(...nx(h.precipitation_probability));
  const al = [];
  if (maxWind >= 14) al.push(["danger", "💨", "강풍 위험", `24시간 내 최대 풍속 ${r1(maxWind)}m/s (돌풍 ${r1(maxGust)}m/s). 능선·정상 산행을 피하세요.`]);
  else if (maxWind >= 9) al.push(["caution", "💨", "바람 주의", `최대 풍속 ${r1(maxWind)}m/s. 방풍 재킷을 챙기세요.`]);
  if (minFeel <= -15) al.push(["danger", "🥶", "한파 위험", `최저 체감온도 ${r1(minFeel)}°C. 동상·저체온증에 유의하세요.`]);
  else if (minFeel <= -5) al.push(["caution", "🧤", "추위 주의", `최저 체감온도 ${r1(minFeel)}°C. 보온 장비를 챙기세요.`]);
  if (maxPop >= 60) al.push(["caution", "☔", "강수 가능성 높음", `최대 강수확률 ${r0(maxPop)}%. 우의를 준비하세요.`]);
  if (!al.length) al.push(["good", "✅", "기상 위험 없음", "향후 24시간 특별한 위험 요소가 예보되지 않았어요."]);
  if (m.note) al.unshift(["fair", "⛴️", "섬 여행 안내", m.note]);
  if (m.restricted) al.unshift(["danger", "🚫", "등산 불가 · 근무지 날씨 참고",
    `${m.restricted} 이 화면의 날씨는 정상 고도 기준이라 근무 지역 날씨 참고용으로 볼 수 있습니다.`]);
  $("#alerts").innerHTML = al.map(([cls, i, t, b]) => `<div class="alert ${cls}"><span>${i}</span><div><b>${t}</b><p>${b}</p></div></div>`).join("");

  // 비교 타일: 들머리 vs 정상, 미세먼지, 일출·일몰
  const sunrise = dl.sunrise[0].slice(11), sunset = dl.sunset[0].slice(11);
  const [sh, sm] = sunset.split(":").map(Number);
  const down = new Date(0, 0, 0, sh, sm - 120);
  const pm10 = air ? pmGrade(air.pm10, "pm10") : null, pm25 = air ? pmGrade(air.pm2_5, "pm25") : null;
  $("#compare").innerHTML = `
    ${base ? `<div class="tile"><small>들머리 → 정상 기온</small>
      <b>${r0(base.temperature_2m)}° <span class="arrow">→</span> ${r0(c.temperature_2m)}°</b>
      <p>정상이 <b>${r1(base.temperature_2m - c.temperature_2m)}°</b> 더 낮아요</p></div>` : ""}
    <div class="tile"><small>하산 시작 권장</small><b>${down.toTimeString().slice(0, 5)} 이전</b>
      <p>일출 ${sunrise} · 일몰 ${sunset}</p></div>
    ${air ? `<div class="tile"><small>미세먼지 · 초미세먼지</small>
      <b><span class="pm ${pm10.cls}">${pm10.label}</span> <span class="pm ${pm25.cls}">${pm25.label}</span></b>
      <p>PM10 ${r0(air.pm10)} · PM2.5 ${r0(air.pm2_5)} ㎍/㎥</p></div>` : ""}
    <div class="tile"><small>자외선 지수(최고)</small><b>${r1(dl.uv_index_max?.[0])}</b>
      <p>${(dl.uv_index_max?.[0] ?? 0) >= 6 ? "선글라스·선크림 필수" : "보통 이하"}</p></div>`;

  renderHourly(h, start);

  // 7일
  const W = ["일", "월", "화", "수", "목", "금", "토"];
  const lo = Math.min(...dl.temperature_2m_min), hi = Math.max(...dl.temperature_2m_max);
  $("#daily").innerHTML = dl.time.map((t, i) => {
    const dt = new Date(t + "T00:00:00");
    const lab = i === 0 ? "오늘" : i === 1 ? "내일" : `${W[dt.getDay()]}`;
    const [ic2, ds] = wx(dl.weather_code[i]);
    const a = ((dl.temperature_2m_min[i] - lo) / (hi - lo || 1)) * 100, b = ((dl.temperature_2m_max[i] - lo) / (hi - lo || 1)) * 100;
    const sc = hikeScore({ feel: dl.apparent_temperature_min[i] + 4, wind: dl.wind_speed_10m_max[i] * 0.8, gust: dl.wind_gusts_10m_max[i], pop: dl.precipitation_probability_max[i] * 0.8, code: dl.weather_code[i] });
    return `<li>
      <span class="dd"><b>${lab}</b><small>${dt.getMonth() + 1}/${dt.getDate()}</small></span>
      <span class="di" title="${ds}">${ic2}</span>
      <span class="dp">💧${r0(dl.precipitation_probability_max[i])}%</span>
      <span class="dt"><b class="lo">${r0(dl.temperature_2m_min[i])}°</b><span class="trk"><i style="left:${a}%;width:${Math.max(b - a, 4)}%"></i></span><b class="hi">${r0(dl.temperature_2m_max[i])}°</b></span>
      <span class="dw ${dl.wind_speed_10m_max[i] >= 14 ? "warn" : ""}">💨${r1(dl.wind_speed_10m_max[i])}</span>
      <span class="dot-score ${scoreGrade(sc).cls}" title="산행지수 ${sc}"></span>
    </li>`;
  }).join("");
}

function renderHourly(h, start) {
  const idx = [...Array(24).keys()].map((i) => start + i).filter((i) => i < h.time.length);
  const COL = 58, H = 110, PAD = 22;
  const temps = idx.flatMap((i) => [h.temperature_2m[i], h.apparent_temperature[i]]);
  const mn = Math.min(...temps), mx = Math.max(...temps);
  const y = (v) => PAD + (1 - (v - mn) / (mx - mn || 1)) * (H - PAD * 2);
  const pts = (arr) => idx.map((i, k) => `${k * COL + COL / 2},${y(arr[i]).toFixed(1)}`).join(" ");
  const W = idx.length * COL;

  $("#hourly").style.width = W + "px";
  $("#hourly").innerHTML = `
    <div class="h-row h-time">${idx.map((i) => `<span>${h.time[i].slice(11, 13) === "00" ? `<b>${+h.time[i].slice(8, 10)}일</b>` : h.time[i].slice(11, 13) + "시"}</span>`).join("")}</div>
    <div class="h-row h-ic">${idx.map((i) => `<span>${wx(h.weather_code[i])[0]}</span>`).join("")}</div>
    <div class="h-chart">
      <div class="h-pop">${idx.map((i) => `<span><i style="height:${h.precipitation_probability[i] ?? 0}%"></i></span>`).join("")}</div>
      <svg width="${W}" height="${H}">
        <polyline class="lf" points="${pts(h.apparent_temperature)}"/>
        <polyline class="lt" points="${pts(h.temperature_2m)}"/>
        ${idx.map((i, k) => `<circle cx="${k * COL + COL / 2}" cy="${y(h.temperature_2m[i])}" r="3.5"/>
          <text x="${k * COL + COL / 2}" y="${y(h.temperature_2m[i]) - 9}">${r0(h.temperature_2m[i])}°</text>`).join("")}
      </svg>
    </div>
    <div class="h-row h-feel">${idx.map((i) => `<span>${r0(h.apparent_temperature[i])}°</span>`).join("")}</div>
    <div class="h-row h-p">${idx.map((i) => `<span>💧${r0(h.precipitation_probability[i])}%</span>`).join("")}</div>
    <div class="h-row h-w">${idx.map((i) => `<span class="${h.wind_speed_10m[i] >= 14 ? "warn" : ""}">${windArrow(h.wind_direction_10m[i])}<b>${r1(h.wind_speed_10m[i])}</b><small>돌풍 ${r0(h.wind_gusts_10m[i])}</small></span>`).join("")}</div>`;
}

/* ---------- 산행코스 ---------- */
async function loadCourse(m) {
  S.course = null;
  $("#relCard").hidden = true; $("#relList").innerHTML = "";
  const q = encodeURIComponent;
  $("#courseLinks").innerHTML = `
    <a href="https://map.naver.com/p/search/${q(m.name + " 등산로")}" target="_blank" rel="noopener">🟢 네이버지도 등산로</a>
    <a href="https://map.kakao.com/?q=${q(m.name + " 등산로")}" target="_blank" rel="noopener">🟡 카카오맵 등산로</a>
    <a href="https://www.knps.or.kr/" target="_blank" rel="noopener">🏞️ 국립공원 탐방로·통제</a>
    <a href="https://www.forest.go.kr/" target="_blank" rel="noopener">🌳 산림청 숲길</a>`;
  const loading = `<div class="card muted"><span class="spin"></span> ${esc(m.base.name)} → ${esc(m.peak)} 등산로를 찾는 중… (10초 정도 걸릴 수 있어요)</div>`;
  $("#courseInfo").innerHTML = loading;
  $("#courseCard").hidden = false;
  $("#courseCard").innerHTML = `<p class="muted small" style="margin:0"><span class="spin"></span> 산행코스 계산 중…</p>`;
  let c;
  try { c = await Course.load(m); }
  catch { c = { error: true }; }
  if (S.m !== m) return;
  S.course = c;
  renderCourseInfo();
  renderCourseCard();
  drawCourseIfReady();
  if (S.tab === "course" && c.ok) MapView.fitCourse(c);
}

function drawCourseIfReady() {
  const c = S.course;
  if (!c?.ok || MapView._shown !== S.m.id || MapView._courseFor === S.m.id) return;
  MapView.drawCourse(c);
  MapView._courseFor = S.m.id;
}

function courseSummaryHTML(c, m) {
  const [lv, cls] = c.level;
  return `<div class="course-head"><h3>🥾 추천 산행코스</h3><span class="lvl ${cls}">${lv}</span></div>
    <p class="course-path"><b>🚩 ${esc(m.base.name)}</b> → <b>⛰️ ${esc(m.peak)} ${m.alt.toLocaleString()}m</b></p>
    <div class="course-sum">
      <div><small>편도 거리</small><b>${fmtDist(c.dist)}</b></div>
      <div><small>누적 오르막</small><b>${c.estimated ? "약 " : ""}${r0(c.up)}<i>m</i></b></div>
      <div><small>오르는 시간</small><b>${fmtH(c.upH)}</b></div>
      <div><small>왕복(같은 길)</small><b>${fmtH(c.totalH)}</b></div>
    </div>`;
}

function courseWarnHTML(c) {
  const w = [];
  if (c.baseSnap > 250) w.push(`들머리에서 등산로 시작점까지 약 ${fmtDist(c.baseSnap)} 떨어져 있어 그 구간은 직선으로 표시했어요.`);
  if (c.peakSnap > 200) w.push(`정상 바로 앞 ${fmtDist(c.peakSnap)}은 지도에 길이 없어 직선으로 이었어요.`);
  if (c.estimated) w.push("고도 자료를 받지 못해 오르막은 정상 높이로 추정했어요.");
  return w.length ? `<p class="course-warn">⚠️ ${w.join(" ")}</p>` : "";
}

function renderCourseInfo() {
  const c = S.course, m = S.m;
  if (c.blocked) {
    $("#courseInfo").innerHTML = `<div class="alert danger"><span>🚫</span><div><b>등산 불가</b><p>일반인 출입이 제한된 지역이라 산행 코스를 표시하지 않습니다.</p></div></div>`;
  } else if (c.short) {
    $("#courseInfo").innerHTML = `<div class="card"><p>🚗 ${esc(m.name)}은(는) 전망대 바로 앞까지 차로 갈 수 있어 따로 산행 코스가 없어요. <b>길찾기</b> 탭을 이용하세요.</p></div>`;
  } else if (c.error || c.none) {
    $("#courseInfo").innerHTML = `<div class="card"><p>${c.error ? "등산로 자료 서버가 바빠서 코스를 불러오지 못했어요." : "이 산은 지도에 등록된 등산로가 연결되어 있지 않아 코스를 자동으로 그리지 못했어요."}</p>
      <p class="muted small">지도의 빨강·파랑 등산로 선과 아래 네이버·카카오 등산로 검색을 이용하세요.</p>
      ${c.error ? `<button class="btn primary" id="courseRetry">↻ 다시 시도</button>` : ""}</div>`;
    const rb = $("#courseRetry"); if (rb) rb.onclick = () => loadCourse(m);
  } else {
    $("#courseInfo").innerHTML = `<div class="card">${courseSummaryHTML(c, m)}${Course.profileSVG(c, m)}
      <p class="muted small" style="margin:6px 0 0"><span class="course-line"></span> 보라색 선이 추천 코스예요 (숫자 = km). 지도 왼쪽 위 ◎ 를 누르면 내 위치가 함께 보여요.</p>
      ${courseWarnHTML(c)}</div>`;
  }
  const rels = c.rels || [];
  $("#relCard").hidden = !rels.length;
  $("#relList").innerHTML = rels.map((r, i) => `<li data-rel="${i}">
      <span class="sw" style="background:${/^#?[0-9a-f]{3,6}$/i.test(r.colour) ? (r.colour[0] === "#" ? r.colour : "#" + r.colour) : "#0b8a7a"}"></span>
      <span class="pn"><b>${esc(r.name)}</b><small>${[r.ref && "번호 " + esc(r.ref), r.distance && esc(r.distance) + (/km|m$/.test(r.distance) ? "" : "km")].filter(Boolean).join(" · ") || "지도에서 보기"}</small></span>
      <span class="btn sm ghost">지도</span></li>`).join("");
  $("#relList").onclick = (e) => {
    const li = e.target.closest("[data-rel]"); if (!li) return;
    const on = li.classList.contains("on");
    $$("#relList li").forEach((x) => x.classList.remove("on"));
    if (on) { MapView.drawRelation(null); if (c.ok) MapView.fitCourse(c); return; }
    li.classList.add("on");
    MapView.attach($("#slot-course"));
    MapView.drawRelation(rels[+li.dataset.rel]);
    $("#slot-course").scrollIntoView({ behavior: "smooth", block: "center" });
  };
}

// 날씨 탭의 코스 요약 + 일몰 기준 늦어도 출발 시각
function renderCourseCard() {
  const c = S.course, m = S.m, el = $("#courseCard");
  if (!c) return;
  if (!c.ok) { el.hidden = true; return; }
  el.hidden = false;
  let tip = "";
  const ss = S.detail?.daily?.sunset?.[0];
  if (ss) {
    const [h, mi] = ss.slice(11).split(":").map(Number);
    const latest = new Date(0, 0, 0, h, mi - Math.round(c.totalH * 60) - 30);
    tip = `<p class="muted small" style="margin:8px 0 0">🌇 오늘 일몰 ${ss.slice(11)} · 해 지기 전에 내려오려면 <b>${latest.toTimeString().slice(0, 5)}</b> 전에는 출발하세요 (휴식 30분 포함).</p>`;
  }
  el.innerHTML = courseSummaryHTML(c, m) + tip + `<button class="btn ghost sm" id="goCourse">🗺️ 코스 지도·고도 그래프 보기</button>`;
  $("#goCourse").onclick = () => setTab("course");
}

/* ---------- 링크 ---------- */
function renderLinks() {
  const m = S.m, q = (s) => encodeURIComponent(s);
  $("#terrainLinks").innerHTML = `
    <a href="https://www.forest.go.kr/" target="_blank" rel="noopener">🌳 산림청 (등산로·숲길 정보)</a>
    <a href="https://mtweather.nifos.go.kr/" target="_blank" rel="noopener">🌲 산림청 산악기상정보</a>
    <a href="https://www.knps.or.kr/" target="_blank" rel="noopener">🏞️ 국립공원 탐방로·통제</a>
    <a href="https://map.naver.com/p/search/${q(m.name + " 등산로")}" target="_blank" rel="noopener">🟢 네이버지도 등산로</a>
    <a href="https://map.kakao.com/?q=${q(m.name)}" target="_blank" rel="noopener">🟡 카카오맵</a>`;
  $("#poiLinks").innerHTML = ["맛집", "카페", "숙박", "주차장"].map((k) =>
    `<a href="https://map.naver.com/p/search/${q(m.name + " " + k)}" target="_blank" rel="noopener">🟢 네이버 ${k}</a>`).join("") +
    `<a href="https://map.kakao.com/?q=${q(m.name + " 맛집")}" target="_blank" rel="noopener">🟡 카카오 맛집</a>`;
}

/* ---------- 주변 탭 ---------- */
async function loadPOIs(lat, lon, label) {
  S.poiLoaded = { lat, lon, label };
  $("#poiStatus").innerHTML = `<span class="spin"></span> ${esc(label)} 반경 3km 안의 시설을 찾는 중…`;
  $("#poiList").innerHTML = "";
  try {
    const list = await fetchPOIs(lat, lon, 3000);
    if (S.poiLoaded?.lat !== lat) return;
    S.pois = list;
    renderPOIs();
  } catch {
    $("#poiStatus").textContent = "주변 시설을 불러오지 못했어요. 잠시 후 '다시 찾기'를 눌러 주세요.";
  }
}
const visiblePOIs = () => S.pois.filter((p) => S.poiType === "all" || p.type === S.poiType);

function renderPOIs() {
  const list = visiblePOIs();
  const count = (t) => S.pois.filter((p) => p.type === t).length;
  $$("#poiSeg [data-type]").forEach((b) => {
    const t = b.dataset.type;
    b.dataset.count = t === "all" ? S.pois.length : count(t);
  });
  $("#poiStatus").textContent = S.poiLoaded
    ? `${S.poiLoaded.label} 기준 반경 3km · ${list.length}곳 (가까운 순)` : "";
  if (S.tab === "nearby") MapView.showPOIs(list, routeToPOI);
  const named = list.filter((p) => p.named || p.type === "parking").slice(0, 60);
  $("#poiList").innerHTML = named.map((p) => {
    const t = POI_TYPES[p.type];
    return `<li data-poi="${p.id}">
      <span class="pi ${p.type}">${t.icon}</span>
      <span class="pn"><b>${esc(p.name)}</b><small>${t.label}${p.sub ? " · " + esc(p.sub) : ""} · ${fmtDist(p.dist)}</small></span>
      <button class="btn sm ghost" data-route="${p.id}">길찾기</button>
    </li>`;
  }).join("") || `<li class="empty">이 범위의 등록된 시설이 적어요. 지도를 옮겨 '다시 찾기'를 하거나 아래 네이버·카카오 검색을 이용하세요.</li>`;
}

function routeToPOI(p) {
  S.routeTarget = { name: p.name, lat: p.lat, lon: p.lon };
  const sel = $("#toSelect");
  [...sel.options].filter((o) => o.value === "poi").forEach((o) => o.remove());
  sel.add(new Option(`📍 ${p.name}`, "poi", true, true));
  setTab("route");
  if (S.from) doRoute();
}

/* ---------- 길찾기 탭 ---------- */
function fillToSelect() {
  const m = S.m;
  $("#toSelect").innerHTML = `
    <option value="base">🚩 ${esc(m.base.name)} (${m.restricted ? "가장 가까운 개방 장소" : "주요 들머리·추천"})</option>
    ${m.restricted ? "" : `<option value="peak">⛰️ ${esc(m.name)} ${esc(m.peak)} (정상 근처 도로까지)</option>`}`;
  if (S.from) $("#fromInput").value = S.from.name;
}
function targetPoint() {
  const v = $("#toSelect").value, m = S.m;
  if (v === "poi" && S.routeTarget) return S.routeTarget;
  if (v === "peak") return { name: `${m.name} ${m.peak}`, lat: m.lat, lon: m.lon };
  return { name: m.base.name, lat: m.base.lat, lon: m.base.lon };
}

let searchSeq = 0;
async function searchFrom() {
  const q = $("#fromInput").value.trim();
  if (!q) return;
  const seq = ++searchSeq;
  $("#fromResults").innerHTML = `<li class="muted"><span class="spin"></span> 검색 중…</li>`;
  const pickBtn = `<button class="btn ghost sm" data-pick>🗺️ 지도에서 출발지 찍기</button>`;
  try {
    const res = await geocode(q);
    if (seq !== searchSeq) return;
    S.fromCandidates = res.list;
    const note = res.approx
      ? `<li class="note">⚠️ "${esc(q)}" 정확한 번지는 없어서 <b>${esc(res.approx)}</b> 근처로 찾았어요. 아래에서 고른 뒤 지도의 🏠 핀을 끌어 집 위치로 옮기세요.</li>` : "";
    $("#fromResults").innerHTML = res.list.length
      ? note + res.list.map((r, i) => `<li data-i="${i}"><span class="rk">${esc(r.kind)}</span>
          <span><b>${esc(r.name)}</b>${r.detail ? `<small>${esc(r.detail)}</small>` : ""}</span></li>`).join("")
      : `<li class="note">찾지 못했어요. 아파트 단지 이름(예: "정자동 상록마을")이나 가까운 역 이름으로 검색하거나, ${pickBtn}</li>`;
  } catch {
    $("#fromResults").innerHTML = `<li class="note">검색에 실패했어요. 잠시 후 다시 시도하거나 ${pickBtn}</li>`;
  }
  const pb = $("#fromResults [data-pick]");
  if (pb) pb.onclick = pickOnMap;
}

// 지도에서 출발지 한 번 누르기
function pickOnMap() {
  MapView.attach($("#slot-route"));
  $("#slot-route").scrollIntoView({ behavior: "smooth", block: "center" });
  $("#fromResults").innerHTML = `<li class="note pick-note">👆 지도에서 <b>출발할 위치(집·아파트)</b>를 한 번 누르세요. 확대(+)해서 정확히 찍을 수 있어요.</li>`;
  if (S.from) MapView.goTo(S.from.lat, S.from.lon, 14);
  MapView.pick(async (p) => {
    $("#fromResults").innerHTML = "";
    setFrom({ name: "지도에서 선택한 위치", ...p });
    const name = await reverseGeocode(p.lat, p.lon);
    if (name && S.from && S.from.lat === p.lat) { S.from.name = name; $("#fromInput").value = name; }
    doRoute();
  });
}
function getPosition(opts) {
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no();
    navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude }), no,
      opts || { enableHighAccuracy: true, timeout: 15000 });
  });
}
async function useMyLocation() {
  $("#fromInput").value = "현재 위치 확인 중…";
  try {
    const p = await getPosition();
    setFrom({ name: "현재 위치", ...p });
    doRoute();
  } catch {
    $("#fromInput").value = "";
    $("#fromResults").innerHTML = `<li class="muted">위치 권한이 꺼져 있어요. 출발지를 직접 입력해 주세요.</li>`;
  }
}
function setFrom(p) {
  S.from = p;
  $("#fromInput").value = p.name;
  MapView.attach($("#slot-route"));
  // 🏠 출발 핀을 끌어서 위치를 바로잡을 수 있음
  const mk = MapView.setStart(p);
  mk.on("dragend", () => {
    const ll = mk.getLatLng();
    S.from = { name: "지도에서 조정한 위치", lat: ll.lat, lon: ll.lng };
    $("#fromInput").value = S.from.name;
    reverseGeocode(ll.lat, ll.lng).then((n) => { if (n && S.from.lat === ll.lat) { S.from.name = n; $("#fromInput").value = n; } });
    doRoute();
  });
}

async function doRoute() {
  if (S.m?.note && /배로/.test(S.m.note)) {
    $("#routeResult").innerHTML = `<div class="card"><p>⛴️ ${esc(S.m.name)}은(는) 섬이라 자동차로 바로 갈 수 없습니다. 인천항 연안여객터미널까지 길찾기를 이용한 뒤 배를 타세요.</p>
      <a class="btn kakao" href="https://map.kakao.com/link/search/${encodeURIComponent("인천항연안여객터미널")}" target="_blank" rel="noopener">🟡 카카오맵: 인천항 연안여객터미널</a></div>`;
    return;
  }
  if (!S.from) { $("#fromInput").focus(); $("#routeResult").innerHTML = `<div class="card muted">출발지를 먼저 검색하거나 '현재 위치'를 눌러 주세요.</div>`; return; }
  const to = targetPoint(), from = S.from;
  $("#routeResult").innerHTML = `<div class="card muted"><span class="spin"></span> 경로 계산 중…</div>`;
  const ext = extLinks(from, to);
  try {
    const r = await fetchRoute(from, to);
    MapView.attach($("#slot-route"));
    MapView.showRoute(from, to, r.coords);
    const arrive = new Date(Date.now() + r.duration * 1000);
    $("#routeResult").innerHTML = `<div class="card route-sum">
      <div class="rs-main"><div><small>예상 소요</small><b>${fmtDur(r.duration)}</b></div>
        <div><small>거리</small><b>${fmtDist(r.distance)}</b></div>
        <div><small>도착 예정</small><b>${arrive.toTimeString().slice(0, 5)}</b></div></div>
      <p class="muted small">${esc(from.name)} → ${esc(to.name)} · 실시간 교통정보 미반영 (참고용)</p>
      ${ext}</div>`;
  } catch {
    $("#routeResult").innerHTML = `<div class="card"><p class="muted">앱 안에서 경로를 그리지 못했어요. 아래 버튼으로 네이버·카카오 길찾기를 이용하세요.</p>${ext}</div>`;
  }
}

// 네이버지도·카카오맵 길찾기 연결 (실시간 교통 반영 내비)
function extLinks(from, to) {
  const e = encodeURIComponent;
  const host = location.hostname || "weather_m";
  const kakaoWeb = from.name === "현재 위치"
    ? `https://map.kakao.com/link/to/${e(to.name)},${to.lat},${to.lon}`
    : `https://map.kakao.com/link/from/${e(from.name)},${from.lat},${from.lon}/to/${e(to.name)},${to.lat},${to.lon}`;
  const naverApp = `nmap://route/car?slat=${from.lat}&slng=${from.lon}&sname=${e(from.name)}&dlat=${to.lat}&dlng=${to.lon}&dname=${e(to.name)}&appname=${e(host)}`;
  const naverWeb = `https://map.naver.com/p/search/${e(to.name)}`;
  return `<div class="nav-btns">
    ${isMobile() ? `<a class="btn naver" href="${naverApp}">🟢 네이버지도 앱 길찾기</a>` : `<a class="btn naver" href="${naverWeb}" target="_blank" rel="noopener">🟢 네이버지도에서 보기</a>`}
    <a class="btn kakao" href="${kakaoWeb}" target="_blank" rel="noopener">🟡 카카오맵 길찾기</a>
  </div>
  ${isMobile() ? `<p class="muted small">네이버지도 앱이 설치되어 있어야 열립니다.</p>` : `<p class="muted small">PC에서는 카카오맵이 출발지·도착지가 입력된 상태로 열립니다.</p>`}`;
}

/* ---------- 준비물 ---------- */
function renderGear() {
  const d = S.detail; if (!d) return;
  const h = d.hourly, dl = d.daily;
  const n = 12;
  const sum = {
    minFeel: Math.min(...h.apparent_temperature.slice(0, 24 + n)),
    minTemp: dl.temperature_2m_min[0], maxTemp: dl.temperature_2m_max[0],
    maxWind: dl.wind_speed_10m_max[0], maxPop: dl.precipitation_probability_max[0],
    snow: (dl.snowfall_sum?.[0] ?? 0) > 0 || [71, 73, 75, 77, 85, 86].includes(dl.weather_code[0]),
    uv: dl.uv_index_max?.[0] ?? 0, hot: dl.temperature_2m_max[0] >= 28
  };
  const done = store.get("wm_gear_" + S.m.id, []);
  $("#gear").innerHTML = gearList(sum).map(([id, t]) =>
    `<li class="${done.includes(id) ? "done" : ""}"><label><input type="checkbox" value="${id}" ${done.includes(id) ? "checked" : ""}><span>${t}</span></label></li>`).join("");
}

/* ------------------------------ 라우팅 ------------------------------ */
function route() {
  const id = new URLSearchParams(location.hash.slice(1)).get("m");
  if (id) openDetail(id);
  else { $("#detail").hidden = true; $("#home").hidden = false; MapView.stopLocate(); }
}

initHome();
initDetail();
renderList();
loadAll();
route();
window.addEventListener("hashchange", route);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

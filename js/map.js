// 지도 (Leaflet) : 지형도 · 등산로 · 주변 시설 · 길찾기 경로
const MapView = (() => {
  let map, baseLayers, trails, peakMarker, baseMarker, poiLayer, routeLayer, startMarker, courseLayer, relLayer, curM;

  const pin = (emoji, cls = "") =>
    L.divIcon({ className: "pin " + cls, html: `<span>${emoji}</span>`, iconSize: [34, 42], iconAnchor: [17, 42], popupAnchor: [0, -30] });

  function init() {
    if (map) return map;
    map = L.map("map", { zoomControl: true, attributionControl: true });

    baseLayers = {
      "지형도(등고선)": L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxZoom: 17, subdomains: "abc",
        attribution: '지도 © <a href="https://opentopomap.org">OpenTopoMap</a> · <a href="https://www.openstreetmap.org/copyright">OSM</a>'
      }),
      "일반지도": L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }),
      "위성사진": L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
        maxZoom: 18, attribution: "Imagery © Esri"
      })
    };
    trails = L.tileLayer("https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png", {
      maxZoom: 18, opacity: 0.85, attribution: '등산로 © <a href="https://hiking.waymarkedtrails.org">Waymarked Trails</a>'
    });

    baseLayers["지형도(등고선)"].addTo(map);
    trails.addTo(map);
    L.control.layers(baseLayers, { "등산로 표시": trails }, { position: "topright", collapsed: true }).addTo(map);
    L.control.scale({ imperial: false }).addTo(map);

    courseLayer = L.layerGroup().addTo(map);
    relLayer = L.layerGroup().addTo(map);
    poiLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
    addLocateControl();
    return map;
  }

  function showMountain(m) {
    init();
    curM = m;
    updateInfo();
    poiLayer.clearLayers();
    routeLayer.clearLayers();
    if (peakMarker) peakMarker.remove();
    if (baseMarker) baseMarker.remove();
    peakMarker = L.marker([m.lat, m.lon], { icon: pin("⛰️", "peak"), zIndexOffset: 1000 })
      .bindPopup(`<b>${esc(m.name)} ${esc(m.peak)}</b><br>해발 ${m.alt.toLocaleString()}m`).addTo(map);
    baseMarker = L.marker([m.base.lat, m.base.lon], { icon: pin("🚩", "base"), zIndexOffset: 900 })
      .bindPopup(`<b>${esc(m.base.name)}</b><br>주요 들머리(자가용 목적지)`).addTo(map);
    fitMountain(m);
  }

  function fitMountain(m) {
    map.fitBounds(L.latLngBounds([[m.lat, m.lon], [m.base.lat, m.base.lon]]).pad(0.6), { maxZoom: 14 });
  }

  // 지도를 다른 탭 칸으로 옮겨 붙이기
  function attach(slot) {
    const el = document.getElementById("map");
    if (el.parentElement !== slot) slot.appendChild(el);
    setTimeout(() => map && map.invalidateSize(), 50);
  }

  function setBase(name) {
    Object.entries(baseLayers).forEach(([k, l]) => (k === name ? l.addTo(map) : map.removeLayer(l)));
  }
  function setTrails(on) { on ? trails.addTo(map) : map.removeLayer(trails); }

  function showPOIs(list, onRoute) {
    poiLayer.clearLayers();
    list.forEach((p) => {
      const t = POI_TYPES[p.type];
      const mk = L.marker([p.lat, p.lon], { icon: pin(t.icon, "poi " + p.type) });
      mk.bindPopup(`<b>${esc(p.name)}</b><br><small>${t.label}${p.sub ? " · " + esc(p.sub) : ""} · 들머리에서 ${fmtDist(p.dist)}</small>
        ${p.phone ? `<br><a href="tel:${esc(p.phone)}">📞 ${esc(p.phone)}</a>` : ""}
        <div class="pop-actions"><button data-route-poi="${p.id}">🚗 여기로 길찾기</button></div>`);
      mk.on("popupopen", (e) => {
        const b = e.popup.getElement().querySelector("[data-route-poi]");
        if (b) b.onclick = () => onRoute(p);
      });
      mk.poiId = p.id;
      mk.addTo(poiLayer);
    });
  }
  function focusPOI(id) {
    poiLayer.eachLayer((l) => { if (l.poiId === id) { map.setView(l.getLatLng(), 16); l.openPopup(); } });
  }

  function showRoute(from, to, coords) {
    routeLayer.clearLayers();
    L.polyline(coords, { color: "#0b3d2e", weight: 8, opacity: 0.35 }).addTo(routeLayer);
    const line = L.polyline(coords, { color: "#f4a52a", weight: 5 }).addTo(routeLayer);

    map.fitBounds(line.getBounds().pad(0.1));
  }
  const center = () => map.getCenter();

  // 지도에서 출발지 찍기
  let pickCb = null;
  function onPickClick(e) {
    const f = pickCb;
    cancelPick();
    if (f) f({ lat: e.latlng.lat, lon: e.latlng.lng });
  }
  function pick(cb) {
    cancelPick();
    pickCb = cb;
    map.getContainer().classList.add("picking");
    map.on("click", onPickClick);
  }
  function cancelPick() {
    pickCb = null;
    if (!map) return;
    map.off("click", onPickClick);
    map.getContainer().classList.remove("picking");
  }
  function setStart(p) {
    if (startMarker) startMarker.remove();
    startMarker = L.marker([p.lat, p.lon], { icon: pin("🏠", "start"), draggable: true, zIndexOffset: 1100 })
      .bindPopup("출발: " + esc(p.name)).addTo(map);
    return startMarker;
  }
  function goTo(lat, lon, z = 15) { map.setView([lat, lon], z); }

  /* ---------- 산행코스 ---------- */
  function drawCourse(c) {
    init();
    courseLayer.clearLayers();
    if (!c?.ok) return;
    L.polyline(c.coords, { color: "#fff", weight: 9, opacity: 0.9 }).addTo(courseLayer);
    const line = L.polyline(c.coords, { color: "#7b2ff7", weight: 5, opacity: 0.95 }).addTo(courseLayer);
    line.bindPopup(`<b>🥾 추천 코스</b><br>편도 ${fmtDist(c.dist)} · 오르막 약 ${r0(c.up)}m<br>오르기 ${fmtH(c.upH)} · 왕복 ${fmtH(c.totalH)}`);
    // 1km 마다 표시
    let acc = 0, next = 1000;
    for (let i = 1; i < c.coords.length; i++) {
      const [a, b] = [c.coords[i - 1], c.coords[i]];
      const d = distanceM(a[0], a[1], b[0], b[1]);
      while (acc + d >= next && next < c.dist - 150) {
        const r = (next - acc) / d;
        L.marker([a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r], {
          icon: L.divIcon({ className: "km-mk", html: `<span>${next / 1000}</span>`, iconSize: [22, 22], iconAnchor: [11, 11] }),
          interactive: false }).addTo(courseLayer);
        next += 1000;
      }
      acc += d;
    }
  }
  function fitCourse(c) {
    if (c?.ok) map.fitBounds(L.latLngBounds(c.coords).pad(0.15), { maxZoom: 15 });
  }
  function drawRelation(rel) {
    if (!relLayer) return;
    relLayer.clearLayers();
    if (!rel) return;
    const lines = L.polyline(rel.lines, { color: "#0b8a7a", weight: 6, opacity: 0.85, dashArray: "1 9", lineCap: "round" }).addTo(relLayer);
    L.polyline(rel.lines, { color: "#0b8a7a", weight: 3, opacity: 0.9 }).addTo(relLayer);
    map.fitBounds(lines.getBounds().pad(0.1), { maxZoom: 15 });
  }
  function clearCourse() { if (courseLayer) { courseLayer.clearLayers(); relLayer.clearLayers(); } }

  /* ---------- 내 위치 (실시간) ---------- */
  let watchId = null, meMarker = null, meCircle = null, locBtn = null, infoEl = null, firstFix = false, me = null, locMsg = "";
  function addLocateControl() {
    const Loc = L.Control.extend({
      options: { position: "topleft" },
      onAdd() {
        const d = L.DomUtil.create("div", "leaflet-bar loc-ctl");
        locBtn = L.DomUtil.create("a", "", d);
        locBtn.href = "#"; locBtn.title = "내 위치"; locBtn.setAttribute("role", "button"); locBtn.setAttribute("aria-label", "내 위치 보기");
        locBtn.innerHTML = "◎";
        L.DomEvent.on(locBtn, "click", (e) => { L.DomEvent.preventDefault(e); L.DomEvent.stopPropagation(e); toggleLocate(); });
        L.DomEvent.disableClickPropagation(d);
        return d;
      }
    });
    const Info = L.Control.extend({
      options: { position: "bottomleft" },
      onAdd() { infoEl = L.DomUtil.create("div", "loc-info"); L.DomEvent.disableClickPropagation(infoEl); return infoEl; }
    });
    new Loc().addTo(map);
    new Info().addTo(map);
  }
  function updateInfo() {
    if (!infoEl) return;
    if (locMsg) { infoEl.innerHTML = locMsg; return; }
    if (!me) { infoEl.innerHTML = ""; return; }
    let h = "";
    if (curM) {
      const d = distanceM(me.lat, me.lon, curM.lat, curM.lon);
      h += `⛰️ 정상까지 직선 ${fmtDist(d)}`;
      if (me.alt != null) {
        const gap = curM.alt - me.alt;
        h += `<br>🧭 현재 고도 약 ${r0(me.alt)}m` + (gap > 20 ? ` · 정상까지 ${r0(gap)}m 더` : "");
      }
    } else h += "📍 내 위치";
    h += `<small>정확도 ±${r0(me.acc)}m${me.alt == null ? " · 고도는 GPS가 잡히면 표시" : " · 고도는 GPS 추정값"}</small>`;
    infoEl.innerHTML = h;
  }
  function onPos(p) {
    const c = p.coords;
    me = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, alt: c.altitude };
    locMsg = "";
    locBtn.classList.remove("busy"); locBtn.classList.add("on");
    const ll = [me.lat, me.lon];
    if (!meMarker) {
      meCircle = L.circle(ll, { radius: me.acc, color: "#1a73e8", weight: 1, fillColor: "#1a73e8", fillOpacity: 0.12, interactive: false }).addTo(map);
      meMarker = L.marker(ll, { icon: L.divIcon({ className: "me-dot", html: "<span></span>", iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1200, keyboard: false })
        .bindPopup("📍 내 위치").addTo(map);
    } else { meMarker.setLatLng(ll); meCircle.setLatLng(ll).setRadius(me.acc); }
    if (!firstFix) {
      firstFix = true;
      if (curM && distanceM(me.lat, me.lon, curM.lat, curM.lon) < 30000)
        map.fitBounds(L.latLngBounds([ll, [curM.lat, curM.lon]]).pad(0.25), { maxZoom: 16 });
      else map.setView(ll, 15);
    }
    updateInfo();
  }
  function onErr(e) {
    locMsg = e && e.code === 1
      ? "📵 위치 권한이 꺼져 있어요.<small>휴대폰 설정 → 위치 켜기, 브라우저(크롬) 위치 허용 후 다시 눌러 주세요.</small>"
      : "📡 위치를 찾는 중이에요…<small>하늘이 트인 곳에서 더 정확해져요.</small>";
    updateInfo();
    if (e && e.code === 1) stopLocate(true);
  }
  function toggleLocate() {
    init();
    if (watchId != null) {                 // 켜져 있으면: 내 위치로 이동, 한 번 더 누르면 끄기
      if (me && !map.getBounds().contains([me.lat, me.lon])) { map.setView([me.lat, me.lon], Math.max(map.getZoom(), 15)); return; }
      stopLocate(); return;
    }
    if (!navigator.geolocation) { locMsg = "이 기기는 위치 기능을 지원하지 않아요."; updateInfo(); return; }
    firstFix = false; locMsg = "📡 내 위치 찾는 중…"; updateInfo();
    locBtn.classList.add("busy");
    watchId = navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }
  function stopLocate(keepMsg) {
    if (watchId != null && navigator.geolocation) navigator.geolocation.clearWatch(watchId);
    watchId = null; me = null;
    if (!keepMsg) locMsg = "";
    if (meMarker) { meMarker.remove(); meCircle.remove(); meMarker = meCircle = null; }
    if (locBtn) locBtn.classList.remove("on", "busy");
    updateInfo();
  }

  return { drawCourse, fitCourse, drawRelation, clearCourse, stopLocate, init, showMountain, fitMountain, attach, setBase, setTrails, showPOIs, focusPOI, showRoute, center, pick, cancelPick, setStart, goTo };
})();

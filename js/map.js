// 지도 (Leaflet) : 지형도 · 등산로 · 주변 시설 · 길찾기 경로
const MapView = (() => {
  let map, baseLayers, trails, peakMarker, baseMarker, poiLayer, routeLayer, startMarker;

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

    poiLayer = L.layerGroup().addTo(map);
    routeLayer = L.layerGroup().addTo(map);
    return map;
  }

  function showMountain(m) {
    init();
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

  return { init, showMountain, fitMountain, attach, setBase, setTrails, showPOIs, focusPOI, showRoute, center, pick, cancelPick, setStart, goTo };
})();

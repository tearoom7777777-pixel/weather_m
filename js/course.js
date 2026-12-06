// 산행코스 : 들머리 → 정상 등산로를 OpenStreetMap 길 자료로 자동 계산
// 1) Overpass 로 들머리·정상 주변의 등산로(path/footway/steps/track…)와 작은 도로를 받아
// 2) 길 그물망(그래프)을 만들고 최단 경로(다익스트라)를 찾은 뒤
// 3) Open-Meteo 고도 API 로 고도 그래프·누적 오르막을 계산해 산행 시간을 추정합니다.
const Course = (() => {
  const cache = {};
  const ELEV = "https://api.open-meteo.com/v1/elevation";
  const TRAIL = "^(path|footway|steps|track|bridleway|pedestrian)$";
  const ROAD = "^(service|residential|unclassified|living_street|tertiary)$";

  async function overpass(q, timeout = 40000) {
    let lastErr;
    for (const url of API.overpass) {
      try {
        return await getJSON(url, { method: "POST", body: "data=" + encodeURIComponent(q),
          headers: { "Content-Type": "application/x-www-form-urlencoded" } }, timeout);
      } catch (e) { lastErr = e; }
    }
    throw lastErr;
  }

  // 아주 작은 이진 힙 (다익스트라용)
  class Heap {
    constructor() { this.a = []; }
    push(k, v) {
      const a = this.a; a.push([k, v]);
      let i = a.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
    }
    pop() {
      const a = this.a, top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last; let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < a.length && a[l][0] < a[m][0]) m = l;
          if (r < a.length && a[r][0] < a[m][0]) m = r;
          if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m;
        }
      }
      return top;
    }
    get size() { return this.a.length; }
  }

  function bbox(m) {
    const s = Math.min(m.lat, m.base.lat), n = Math.max(m.lat, m.base.lat);
    const w = Math.min(m.lon, m.base.lon), e = Math.max(m.lon, m.base.lon);
    const pad = 0.008 + Math.max(n - s, e - w) * 0.2;
    return [s - pad, w - pad, n + pad, e + pad].map((x) => +x.toFixed(5));
  }

  // 길 그물망 만들기
  function buildGraph(ways) {
    const pos = new Map(), adj = new Map();
    const add = (a, b, w) => { (adj.get(a) || adj.set(a, []).get(a)).push([b, w]); };
    for (const w of ways) {
      if (!w.nodes || !w.geometry || w.nodes.length !== w.geometry.length) continue;
      const t = w.tags || {};
      const hw = t.highway || "";
      let f = new RegExp(TRAIL).test(hw) ? 1 : 1.3;            // 등산로 우선, 도로는 약간 불리하게
      if (hw === "steps") f = 1.1;
      if (/demanding_alpine|difficult_alpine/.test(t.sac_scale || "")) f *= 1.6;
      const oneway = false;                                      // 산길은 양방향
      for (let i = 0; i < w.nodes.length; i++) {
        const id = w.nodes[i], g = w.geometry[i];
        if (!g) continue;
        if (!pos.has(id)) pos.set(id, [g.lat, g.lon]);
        if (i) {
          const pid = w.nodes[i - 1], pg = w.geometry[i - 1];
          if (!pg) continue;
          const d = distanceM(pg.lat, pg.lon, g.lat, g.lon);
          add(pid, id, d * f);
          if (!oneway) add(id, pid, d * f);
        }
      }
    }
    return { pos, adj };
  }

  function nearest(pos, lat, lon, k, maxM) {
    const out = [];
    for (const [id, [la, lo]] of pos) {
      const d = distanceM(lat, lon, la, lo);
      if (d <= maxM) out.push([d, id]);
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.slice(0, k);
  }

  // 정상 근처 여러 점에서 출발하는 다익스트라 → 들머리 근처 점 중 가장 싼 곳 선택
  function shortest(g, m) {
    let src = nearest(g.pos, m.lat, m.lon, 10, 450);
    if (!src.length) src = nearest(g.pos, m.lat, m.lon, 3, 1500);
    let dst = nearest(g.pos, m.base.lat, m.base.lon, 30, 700);
    if (!dst.length) dst = nearest(g.pos, m.base.lat, m.base.lon, 5, 2000);
    if (!src.length || !dst.length) return null;

    const dist = new Map(), prev = new Map(), h = new Heap();
    for (const [d, id] of src) { const c = d * 1.5; if (!(dist.get(id) <= c)) { dist.set(id, c); h.push(c, id); } }
    while (h.size) {
      const [c, u] = h.pop();
      if (c > dist.get(u)) continue;
      for (const [v, w] of g.adj.get(u) || []) {
        const nc = c + w;
        if (nc < (dist.get(v) ?? Infinity)) { dist.set(v, nc); prev.set(v, u); h.push(nc, v); }
      }
    }
    let best = null;
    for (const [d, id] of dst) {
      if (!dist.has(id)) continue;
      const c = dist.get(id) + d * 1.5;
      if (!best || c < best.c) best = { c, id, snap: d };
    }
    if (!best) return null;
    const ids = [];
    for (let u = best.id; u !== undefined; u = prev.get(u)) ids.push(u);  // 들머리 쪽 → 정상 쪽
    const coords = ids.map((id) => g.pos.get(id));
    const peakSnap = distanceM(coords[coords.length - 1][0], coords[coords.length - 1][1], m.lat, m.lon);
    return { coords, baseSnap: best.snap, peakSnap };
  }

  function lengthOf(coords) {
    let s = 0;
    for (let i = 1; i < coords.length; i++) s += distanceM(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
    return s;
  }

  // 경로를 일정 간격(최대 100점)으로 나누기
  function sample(coords, n) {
    const cum = [0];
    for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + distanceM(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]));
    const total = cum[cum.length - 1], out = [];
    let j = 0;
    for (let k = 0; k < n; k++) {
      const t = (total * k) / (n - 1);
      while (j < cum.length - 2 && cum[j + 1] < t) j++;
      const seg = cum[j + 1] - cum[j] || 1, r = Math.min(Math.max((t - cum[j]) / seg, 0), 1);
      out.push({ d: t, lat: coords[j][0] + (coords[j + 1][0] - coords[j][0]) * r, lon: coords[j][1] + (coords[j + 1][1] - coords[j][1]) * r });
    }
    return out;
  }

  async function elevations(pts) {
    const p = new URLSearchParams({ latitude: pts.map((x) => x.lat.toFixed(5)).join(","), longitude: pts.map((x) => x.lon.toFixed(5)).join(",") });
    const d = await getJSON(`${ELEV}?${p}`, {}, 15000);
    return d.elevation;
  }

  // 산행 시간 (휴식 제외) : 수평 4km/h, 오르막 400m/h, 내리막 600m/h 를 합성
  function hikeHours(km, up, down) {
    const h = km / 4, v = up / 400 + down / 600;
    return Math.max(h, v) + Math.min(h, v) / 2;
  }
  function level(up, km) {
    if (up < 300 && km < 4) return ["쉬움", "good"];
    if (up < 650 && km < 7) return ["보통", "fair"];
    if (up < 1100) return ["어려움", "caution"];
    return ["매우 어려움", "danger"];
  }

  function parseRelations(els) {
    return els.filter((e) => e.type === "relation").map((r) => {
      const t = r.tags || {};
      const lines = (r.members || []).filter((x) => x.type === "way" && x.geometry?.length > 1)
        .map((x) => x.geometry.filter(Boolean).map((g) => [g.lat, g.lon]));
      return { id: r.id, name: t["name:ko"] || t.name || t.ref || "이름 없는 코스", ref: t.ref || "",
               network: t.network || "", distance: t.distance || "", colour: t.colour || "", lines };
    }).filter((r) => r.lines.length).sort((a, b) => a.name.localeCompare(b.name, "ko")).slice(0, 15);
  }

  async function load(m) {
    if (cache[m.id]) return cache[m.id];
    if (m.restricted) return (cache[m.id] = { blocked: true });
    const gap = distanceM(m.lat, m.lon, m.base.lat, m.base.lon);
    if (gap < 300) return (cache[m.id] = { short: true });

    const [s, w, n, e] = bbox(m), bb = `(${s},${w},${n},${e})`;
    const acc = `["access"!~"^(no|private)$"]`;
    const q = `[out:json][timeout:40];
      (way["highway"~"${TRAIL}"]${acc}${bb};way["highway"~"${ROAD}"]${acc}${bb};);out geom qt;
      relation["route"="hiking"](around:2500,${m.lat},${m.lon});out geom${bb};`;
    const data = await overpass(q);
    const els = data.elements || [];
    const g = buildGraph(els.filter((x) => x.type === "way"));
    const rels = parseRelations(els);
    const sp = shortest(g, m);
    if (!sp) return (cache[m.id] = { none: true, rels });

    const coords = [[m.base.lat, m.base.lon], ...sp.coords, [m.lat, m.lon]];
    const dist = lengthOf(coords);
    const N = Math.min(100, Math.max(12, Math.round(dist / 40)));
    const pts = sample(coords, N);
    let prof = null, up = null, down = null;
    try {
      const el = await elevations(pts);
      prof = pts.map((p, i) => ({ d: p.d, z: el[i] }));
      up = 0; down = 0;
      for (let i = 1; i < prof.length; i++) { const dz = prof[i].z - prof[i - 1].z; dz > 0 ? (up += dz) : (down -= dz); }
    } catch { /* 고도 API 실패 시 아래 추정값 사용 */ }
    const estUp = up ?? Math.max(m.alt * 0.8, 50), estDown = down ?? 0;
    const km = dist / 1000;
    const upH = hikeHours(km, estUp, estDown), downH = hikeHours(km, estDown, estUp);
    const res = {
      ok: true, coords, dist, prof, up: estUp, down: estDown, estimated: up == null,
      upH, downH, totalH: upH + downH, level: level(estUp, km),
      baseSnap: sp.baseSnap, peakSnap: sp.peakSnap, rels
    };
    return (cache[m.id] = res);
  }

  // 고도 그래프 SVG
  function profileSVG(c, m) {
    if (!c.prof) return "";
    const W = 600, H = 120, L = 34, B = 18, T = 10;
    const zs = c.prof.map((p) => p.z), lo = Math.min(...zs), hi = Math.max(...zs, lo + 50);
    const X = (d) => L + (d / c.dist) * (W - L - 6), Y = (z) => T + (1 - (z - lo) / (hi - lo)) * (H - T - B);
    const line = c.prof.map((p) => `${X(p.d).toFixed(1)},${Y(p.z).toFixed(1)}`).join(" ");
    const km = c.dist / 1000, step = km > 6 ? 2 : km > 2.5 ? 1 : 0.5;
    const ticks = []; for (let k = 0; k <= km + 1e-9; k += step) ticks.push(k);
    return `<svg class="profile" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="고도 그래프">
      <defs><linearGradient id="pfGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c6a54" stop-opacity=".45"/><stop offset="1" stop-color="#2c6a54" stop-opacity=".05"/></linearGradient></defs>
      <line class="grid-l" x1="${L}" x2="${W}" y1="${Y(hi)}" y2="${Y(hi)}"/><line class="grid-l" x1="${L}" x2="${W}" y1="${Y(lo)}" y2="${Y(lo)}"/>
      <text x="2" y="${Y(hi) + 4}">${r0(hi)}m</text><text x="2" y="${Y(lo) + 4}">${r0(lo)}m</text>
      <polygon class="pa" points="${X(0)},${Y(lo)} ${line} ${X(c.dist)},${Y(lo)}"/>
      <polyline class="pl" points="${line}"/>
      ${ticks.map((k) => `<text x="${X(k * 1000)}" y="${H - 3}" text-anchor="middle">${k}km</text>`).join("")}
    </svg>`;
  }

  return { load, profileSVG, cached: (id) => cache[id] };
})();

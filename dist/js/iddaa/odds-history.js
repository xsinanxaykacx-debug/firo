const STORAGE_KEY = "exor_iddaa_odds_history_v1";
const MAX_MATCHES = 300;
const MAX_POINTS_PER_MATCH = 240;
const SVG_NS = "http://www.w3.org/2000/svg";
const SERIES = [
  ["MS1", "MS 1", "#16A36A"],
  ["MSX", "MS X", "#D69E2E"],
  ["MS2", "MS 2", "#4385D1"],
  ["A25Alt", "2,5 Alt", "#A66AD1"],
  ["A25Ust", "2,5 Üst", "#D66A82"]
];

function storageOrDefault(storage) {
  if (storage) return storage;
  try { return globalThis.localStorage; } catch { return null; }
}

function readStore(storage) {
  const target = storageOrDefault(storage);
  if (!target) return {};
  try {
    const parsed = JSON.parse(target.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

function normalizeOdds(value) {
  const odds = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return odds;
  for (const [key, raw] of Object.entries(value)) {
    const odd = Number(String(raw ?? "").replace(",", "."));
    if (key && Number.isFinite(odd) && odd > 1 && odd < 10000) odds[key] = Number(odd.toFixed(2));
  }
  return odds;
}

function normalizeMinute(value) {
  if (value === null || value === undefined || value === "") return null;
  const match = String(value).match(/\d+/);
  if (!match) return null;
  const minute = Number(match[0]);
  return Number.isFinite(minute) && minute >= 0 ? minute : null;
}

export function getOddsHistory(matchId, { storage } = {}) {
  const id = String(matchId ?? "");
  if (!id) return [];
  const rows = readStore(storage)[id];
  return Array.isArray(rows) ? rows.filter(row => row && String(row.matchId) === id) : [];
}

export function recordOddsSnapshot(match, { storage, timestamp = Date.now() } = {}) {
  const id = String(match?.id ?? match?.matchId ?? "");
  if (!id) return { saved: false, reason: "missing-match-id" };

  const odds = normalizeOdds(match.odds);
  if (!Object.keys(odds).length) return { saved: false, reason: "missing-odds" };

  const target = storageOrDefault(storage);
  if (!target) return { saved: false, reason: "storage-unavailable" };

  const all = readStore(target);
  const history = Array.isArray(all[id]) ? all[id] : [];
  const previous = history[history.length - 1];
  const score = String(match.score ?? "").trim();
  const minute = normalizeMinute(match.minute ?? match.label);

  const oddsChanged = !previous || JSON.stringify(previous.odds || {}) !== JSON.stringify(odds);
  const scoreChanged = !!previous && String(previous.score ?? "") !== score;
  if (previous && !oddsChanged && !scoreChanged) {
    return { saved: false, reason: "unchanged", record: previous };
  }

  const requestedTime = Number(timestamp);
  const safeTime = Number.isFinite(requestedTime) ? requestedTime : Date.now();
  const record = {
    matchId: id,
    timestamp: previous ? Math.max(safeTime, Number(previous.timestamp) + 1) : safeTime,
    odds,
    score,
    minute
  };

  all[id] = [...history, record].slice(-MAX_POINTS_PER_MATCH);
  const ids = Object.keys(all).sort((a, b) => {
    const ta = Number(all[a]?.[all[a].length - 1]?.timestamp) || 0;
    const tb = Number(all[b]?.[all[b].length - 1]?.timestamp) || 0;
    return tb - ta;
  });
  for (const oldId of ids.slice(MAX_MATCHES)) delete all[oldId];

  try {
    target.setItem(STORAGE_KEY, JSON.stringify(all));
    return { saved: true, record };
  } catch {
    return { saved: false, reason: "storage-write-failed" };
  }
}

export function clearOddsHistory(matchId, { storage } = {}) {
  const target = storageOrDefault(storage);
  if (!target) return false;
  const all = readStore(target);
  if (matchId === undefined || matchId === null || matchId === "") {
    try { target.removeItem(STORAGE_KEY); return true; } catch { return false; }
  }
  delete all[String(matchId)];
  try { target.setItem(STORAGE_KEY, JSON.stringify(all)); return true; } catch { return false; }
}

function svgElement(name, attrs = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

export function renderOddsHistoryChart(container, records = []) {
  if (!container) return null;
  container.replaceChildren();
  const rows = Array.isArray(records) ? records.filter(row => row && Number.isFinite(Number(row.timestamp))) : [];
  if (!rows.length) return null;

  const width = 760, height = 260, left = 48, right = 18, top = 30, bottom = 42;
  const plotWidth = width - left - right, plotHeight = height - top - bottom;
  const values = SERIES.flatMap(([key]) => rows.map(row => Number(row.odds?.[key])).filter(value => Number.isFinite(value) && value > 1));
  if (!values.length) return null;
  let min = Math.floor(Math.min(...values) * 10) / 10;
  let max = Math.ceil(Math.max(...values) * 10) / 10;
  if (max - min < 0.2) { min = Math.max(1, min - 0.1); max += 0.1; }
  const minTime = Number(rows[0].timestamp);
  const maxTime = Number(rows[rows.length - 1].timestamp);
  const x = time => left + (maxTime === minTime ? plotWidth / 2 : (Number(time) - minTime) / (maxTime - minTime) * plotWidth);
  const y = odd => top + (max - odd) / (max - min) * plotHeight;
  const svg = svgElement("svg", { viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": "Canlı oran geçmişi çizgi grafiği", class: "odds-history-svg" });
  let legendX = left;
  for (const [key, label, color] of SERIES) {
    if (!rows.some(row => Number.isFinite(Number(row.odds?.[key])) && Number(row.odds?.[key]) > 1)) continue;
    svg.append(svgElement("line", { x1: legendX, y1: 12, x2: legendX + 11, y2: 12, stroke: color, "stroke-width": 2.5 }));
    const legendLabel = svgElement("text", { x: legendX + 15, y: 15, fill: "currentColor", "font-size": 9 });
    legendLabel.textContent = label;
    svg.append(legendLabel);
    legendX += 66;
  }

  for (let i = 0; i <= 4; i++) {
    const value = min + (max - min) * i / 4;
    const yy = y(value);
    svg.append(svgElement("line", { x1: left, y1: yy, x2: width - right, y2: yy, stroke: "currentColor", "stroke-opacity": 0.14, "stroke-dasharray": "3 4" }));
    const label = svgElement("text", { x: left - 8, y: yy + 4, "text-anchor": "end", fill: "currentColor", "font-size": 10 });
    label.textContent = value.toFixed(2);
    svg.append(label);
  }

  for (const [key, label, color] of SERIES) {
    const points = rows.map(row => ({ row, value: Number(row.odds?.[key]) })).filter(item => Number.isFinite(item.value) && item.value > 1);
    if (!points.length) continue;
    const path = points.map((point, index) => `${index ? "L" : "M"} ${x(point.row.timestamp).toFixed(2)} ${y(point.value).toFixed(2)}`).join(" ");
    svg.append(svgElement("path", { d: path, fill: "none", stroke: color, "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    for (const point of points) {
      const circle = svgElement("circle", { cx: x(point.row.timestamp), cy: y(point.value), r: 3.5, fill: color, stroke: "var(--surface)", "stroke-width": 1.2 });
      const title = svgElement("title");
      const time = new Date(Number(point.row.timestamp)).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      title.textContent = `${label}: ${point.value.toFixed(2)} · ${time} · ${point.row.score || "Skor yok"} · ${point.row.minute === null ? "Dakika yok" : point.row.minute + "'"}`;
      circle.append(title);
      svg.append(circle);
    }
  }

  const start = svgElement("text", { x: left, y: height - 13, fill: "currentColor", "font-size": 10 });
  start.textContent = new Date(minTime).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const end = svgElement("text", { x: width - right, y: height - 13, "text-anchor": "end", fill: "currentColor", "font-size": 10 });
  end.textContent = new Date(maxTime).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  svg.append(start, end);
  container.append(svg);
  return svg;
}

export const ODDS_HISTORY_STORAGE_KEY = STORAGE_KEY;

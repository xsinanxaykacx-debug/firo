import { parseCSVAsync } from "./csv-parser.js";
import { CSV_ROWS, CSV_COLS, CSV_META, setCSVRows, setCSVCols, setCSVMeta, futbolMacimiMi } from "./csv-loader.js?v=20261211-12";
import { buildIndexes } from "./indexes.js";
import { invalidateArchiveDatabaseCache } from "./sqlite.js?v=20261211-11";
import { cleanArchiveRows, buildBacktestSamples } from "./archive-cleanup.js";

function parseDelimitedSync(source, delimiter) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else field += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) { row.push(field); field = ""; }
    else if (char === "\n") { row.push(field); rows.push(row); row = []; field = ""; }
    else if (char !== "\r") field += char;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}

async function parseDelimited(source) {
  const firstLine = source.slice(0, source.indexOf("\n") < 0 ? source.length : source.indexOf("\n"));
  const delimiter = (firstLine.match(/;/g) || []).length > (firstLine.match(/,/g) || []).length ? ";" : ",";
  if (delimiter === ",") return parseCSVAsync(source);
  const workerCode = `self.onmessage = function(event) {
    const source = event.data.source, delimiter = event.data.delimiter;
    const rows = []; let row = [], field = "", quoted = false;
    for (let i = 0; i < source.length; i++) {
      const char = source[i];
      if (quoted) {
        if (char === '"') { if (source[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
        else field += char;
      } else if (char === '"') quoted = true;
      else if (char === delimiter) { row.push(field); field = ""; }
      else if (char === "\\n") { row.push(field); rows.push(row); row = []; field = ""; }
      else if (char !== "\\r") field += char;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    self.postMessage(rows);
  };`;
  if (typeof Worker === "undefined" || typeof Blob === "undefined" || typeof URL.createObjectURL !== "function") {
    return parseDelimitedSync(source, delimiter);
  }
  let workerUrl;
  return new Promise(resolve => {
    let worker;
    const fallback = () => resolve(parseDelimitedSync(source, delimiter));
    try {
      workerUrl = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));
      worker = new Worker(workerUrl);
    } catch (_) {
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      fallback();
      return;
    }
    const cleanup = () => { worker.terminate(); URL.revokeObjectURL(workerUrl); };
    worker.onmessage = event => { cleanup(); resolve(event.data); };
    worker.onerror = () => { cleanup(); fallback(); };
    worker.postMessage({ source, delimiter });
  });
}

function normalizeHeader(value) {
  return String(value ?? "").replace(/^\uFEFF/, "").trim();
}

function isFootballArchiveRow(row) {
  if (futbolMacimiMi(row)) return true;
  const league = String(row["Lig/Sezon"] ?? "").toLocaleLowerCase("tr-TR");
  if (/basket|nba|wnba|euroleague|basketbol|tennis|tenis|volleyball|voleybol|hockey|nhl|baseball|mlb|rugby|handball|esport/.test(league)) return false;
  const hasMatchIdentity = ["Maç ID", "Tarih", "Ev Sahibi", "Deplasman", "Skor"].every(key => String(row[key] ?? "").trim());
  return hasMatchIdentity && /^\d{1,2}\s*[-:]\s*\d{1,2}$/.test(String(row["Skor"] ?? "").trim());
}
function matchKey(row, index) {
  const id = String(row["Maç ID"] ?? row["Maç Id"] ?? row["Maç id"] ?? "").trim();
  if (id) return "id:" + id;
  const fields = ["Tarih", "Saat", "Lig/Sezon", "Ev Sahibi", "Deplasman"];
  const value = fields.map(field => String(row[field] ?? "").trim().toLocaleLowerCase("tr-TR")).join("|");
  return value.replace(/\|+$/, "") ? "match:" + value : "row:" + index;
}

function calculateMeta(rows) {
  const dates = rows.map(row => String(row["Tarih"] ?? "").trim()).filter(value => /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/.test(value)).sort();
  const validScore = rows.reduce((count, row) => count + (/^\d+\s*[-:]\s*\d+$/.test(String(row["Skor"] ?? "").trim()) ? 1 : 0), 0);
  return {
    toplam: rows.length,
    futbolDisiKayit: 0,
    kaynakToplam: rows.length,
    gecerliSkor: validScore,
    ilkTarih: dates[0] || "-",
    sonTarih: dates[dates.length - 1] || "-",
    guncelleme: new Date().toISOString()
  };
}

function makeCell(text, className = "") {
  const element = document.createElement("div");
  element.className = className;
  element.textContent = text;
  return element;
}

export function auditArchive(rows) {
  const source = Array.isArray(rows) ? rows : [];
  const identities = new Set();
  let validScores = 0, missingScores = 0, missingHalfScores = 0;
  let complete1X2 = 0, completeTotals = 0, completeKg = 0, completeIY1X2 = 0;
  let iy1 = 0, iyx = 0, iy2 = 0, ms1 = 0, msx = 0, ms2 = 0, under25 = 0, over25 = 0, kgYes = 0, kgNo = 0;
  let validHalfScores = 0;
  const years = new Map(), seasons = new Set(), leagues = new Set(), teams = new Set();
  const normalizeLeague = value => {
    let league = String(value ?? "").trim();
    if (!league) return "";
    league = league.replace(/\s*[—–]\s*(?:19|20)\d{2}(?:[./-](?:19|20)?\d{2})?\s*$/u, "").trim();
    league = league.replace(/\s+(?:19|20)\d{2}(?:[./-](?:19|20)?\d{2})?\s*$/u, "").trim();
    league = league.replace(/\s*\((?:19|20)\d{2}(?:[./-](?:19|20)?\d{2})?\)\s*$/u, "").trim();
    return league;
  };
  const scoreResult = score => {
    const match = String(score ?? "").trim().match(/^(\d{1,2})\s*[-:]\s*(\d{1,2})$/);
    return match ? [Number(match[1]), Number(match[2])] : null;
  };
  const odds = key => {
    const value = String(key ?? "").trim().replace(",", ".");
    const parsed = Number(value);
    return value && Number.isFinite(parsed) && parsed > 1;
  };
  source.forEach((row, index) => {
    identities.add(matchKey(row, index));
    const score = String(row["Skor"] ?? "").trim();
    const result = scoreResult(score);
    if (result) validScores++;
    else missingScores++;
    const halfScore = scoreResult(row["İY Skor"]);
    if (halfScore) validHalfScores++;
    else if (!String(row["İY Skor"] ?? "").trim()) missingHalfScores++;
    if (result) {
      const [homeGoals, awayGoals] = result;
      if (homeGoals > awayGoals) ms1++;
      else if (homeGoals === awayGoals) msx++;
      else ms2++;
      const total = homeGoals + awayGoals;
      if (total < 2.5) under25++;
      else over25++;
      if (homeGoals > 0 && awayGoals > 0) kgYes++;
      else kgNo++;
    }
    if (halfScore) {
      const [homeGoals, awayGoals] = halfScore;
      if (homeGoals > awayGoals) iy1++;
      else if (homeGoals === awayGoals) iyx++;
      else iy2++;
    }
    if (["Maç Sonucu | 1", "Maç Sonucu | X", "Maç Sonucu | 2"].every(key => odds(row[key]))) complete1X2++;
    if (["2,5 Alt/Üst | Alt", "2,5 Alt/Üst | Üst"].every(key => odds(row[key]))) completeTotals++;
    if (["Karşılıklı Gol | Var", "Karşılıklı Gol | Yok"].every(key => odds(row[key]))) completeKg++;
    if (["1. Yarı Sonucu | 1", "1. Yarı Sonucu | X", "1. Yarı Sonucu | 2"].every(key => odds(row[key]))) completeIY1X2++;
    const date = String(row["Tarih"] ?? "").trim();
    const ymd = date.match(/^(\d{4})[-/.]\d{1,2}[-/.]\d{1,2}$/);
    const dmy = date.match(/^\d{1,2}[./-]\d{1,2}[./-](\d{4})$/);
    const year = ymd ? ymd[1] : dmy ? dmy[1] : "";
    if (year) years.set(year, (years.get(year) || 0) + 1);
    const season = String(row["Lig/Sezon"] ?? "").trim();
    if (season) {
      seasons.add(season);
      const league = normalizeLeague(season);
      if (league) leagues.add(league);
    }
    const homeTeam = String(row["Ev Sahibi"] ?? "").trim();
    const awayTeam = String(row["Deplasman"] ?? "").trim();
    if (homeTeam) teams.add(homeTeam.toLocaleLowerCase("tr-TR"));
    if (awayTeam) teams.add(awayTeam.toLocaleLowerCase("tr-TR"));
  });
  const percent = (count, total) => total ? count / total * 100 : 0;
  return {
    total: source.length,
    unique: identities.size,
    duplicates: source.length - identities.size,
    validScores,
    missingScores,
    missingHalfScores,
    complete1X2,
    completeTotals,
    completeKg,
    completeIY1X2,
    seasons: seasons.size,
    leagues: leagues.size,
    teams: teams.size,
    validHalfScores,
    marketPercent: {
      iy1: percent(iy1, validHalfScores),
      iyx: percent(iyx, validHalfScores),
      iy2: percent(iy2, validHalfScores),
      ms1: percent(ms1, validScores),
      msx: percent(msx, validScores),
      ms2: percent(ms2, validScores),
      under25: percent(under25, validScores),
      over25: percent(over25, validScores),
      kgYes: percent(kgYes, validScores),
      kgNo: percent(kgNo, validScores)
    },
    years: Array.from(years, ([year, count]) => ({ year, count })).sort((a, b) => a.year.localeCompare(b.year))
  };
}

export function renderArchiveAudit(container, rows) {
  if (!container) return;
  container.replaceChildren();
  const audit = auditArchive(rows);
  const grid = document.createElement("div");
  grid.className = "archive-audit-grid";
  const marketPercent = audit.marketPercent || {};
  const formatPercent = value => Number(value || 0).toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";
  const cards = [
    ["Toplam maç", audit.total.toLocaleString("tr-TR")],
    ["Sezon sayısı", audit.seasons.toLocaleString("tr-TR")],
    ["Lig sayısı", audit.leagues.toLocaleString("tr-TR")],
    ["Farklı takım sayısı", audit.teams.toLocaleString("tr-TR")],
    ["İY 1 / İY X / İY 2", formatPercent(marketPercent.iy1) + " · " + formatPercent(marketPercent.iyx) + " · " + formatPercent(marketPercent.iy2)],
    ["MS 1 / MS X / MS 2", formatPercent(marketPercent.ms1) + " · " + formatPercent(marketPercent.msx) + " · " + formatPercent(marketPercent.ms2)],
    ["2,5 Alt / 2,5 Üst", formatPercent(marketPercent.under25) + " · " + formatPercent(marketPercent.over25)],
    ["KG Var / KG Yok", formatPercent(marketPercent.kgYes) + " · " + formatPercent(marketPercent.kgNo)]
  ];
  cards.forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "archive-audit-card";
    if (label.includes("Sezon sayısı") || label.includes("Lig sayısı") || label.includes("Takım sayısı")) {
      card.classList.add("archive-audit-card-count");
    } else if (label.includes("İY")) {
      card.classList.add("archive-audit-card-iy");
    } else if (label.includes("MS")) {
      card.classList.add("archive-audit-card-ms");
    } else if (label.includes("2,5")) {
      card.classList.add("archive-audit-card-au");
    } else if (label.includes("KG")) {
      card.classList.add("archive-audit-card-kg");
    } else if (label.includes("Toplam maç")) {
      card.classList.add("archive-audit-card-total");
    }
    card.append(makeCell(label, "archive-audit-label"), makeCell(value, "archive-audit-value"));
    grid.appendChild(card);
  });
  container.appendChild(grid);

}

async function readCsvFile(file) {
  const buffer = typeof file.arrayBuffer === "function" ? await file.arrayBuffer() : new TextEncoder().encode(await file.text()).buffer;
  let text = new TextDecoder("utf-8").decode(buffer);
  if (text.includes("\uFFFD")) text = new TextDecoder("windows-1254").decode(buffer);
  return text;
}
export async function mergeArchiveFile(file) {
  if (!file) throw new Error("İçe aktarılacak CSV dosyası seçilmedi.");
  if (!Array.isArray(CSV_ROWS) || !Array.isArray(CSV_COLS)) throw new Error("Önce mevcut arşivi yükleyin.");
  const parsed = await parseDelimited(await readCsvFile(file));
  if (parsed.length < 2) throw new Error("CSV dosyasında aktarılacak kayıt bulunamadı.");
  const incomingCols = parsed[0].map(normalizeHeader);
  if (!incomingCols.some(Boolean)) throw new Error("CSV başlık satırı okunamadı.");

  const previousColumns = CSV_COLS;
  const columns = [...new Set([...CSV_COLS, ...incomingCols.filter(Boolean)])];
  const merged = [];
  const byKey = new Map();
  let imported = 0, enriched = 0, ignored = 0, duplicatesRemoved = 0, duplicateIncoming = 0;

  const addOrMerge = (row, isIncoming, sourceIndex) => {
    if (isIncoming && !isFootballArchiveRow(row)) { ignored++; return; }
    const key = matchKey(row, sourceIndex);
    const existing = byKey.get(key);
    if (existing) {
      let changed = false;
      for (const column of columns) {
        if (!String(existing[column] ?? "").trim() && String(row[column] ?? "").trim()) {
          existing[column] = row[column];
          changed = true;
        }
      }
      if (isIncoming) { if (changed) enriched++; else duplicateIncoming++; }
      else duplicatesRemoved++;
      return;
    }
    const normalized = {};
    columns.forEach(column => { normalized[column] = String(row[column] ?? ""); });
    byKey.set(key, normalized);
    merged.push(normalized);
    if (isIncoming) imported++;
  };

  CSV_ROWS.forEach((row, index) => {
    const sourceRow = row?.__exorCompact
      ? Object.fromEntries(CSV_COLS.map(column => [column, row[column] ?? ""]))
      : row;
    addOrMerge(sourceRow, false, index);
  });
  for (let index = 1; index < parsed.length; index++) {
    const values = parsed[index];
    if (!values || !values.some(value => String(value ?? "").trim())) continue;
    const row = {};
    incomingCols.forEach((column, columnIndex) => { if (column) row[column] = String(values[columnIndex] ?? "").trim(); });
    addOrMerge(row, true, index);
  }

  const cleanup = cleanArchiveRows(merged);
  setCSVCols(columns);
  setCSVRows(cleanup.rows);
  window.exorArchiveCleanupReport = cleanup.report;
  window.exorBacktestSamples = buildBacktestSamples(CSV_ROWS);
  buildIndexes(CSV_ROWS, columns);
  setCSVMeta({ ...calculateMeta(cleanup.rows), cleanup: cleanup.report });
  try { await invalidateArchiveDatabaseCache(); } catch (error) { console.warn("[EXOR] Eski SQLite önbelleği temizlenemedi:", error); }
  if (columns.length !== previousColumns.length && typeof window.filtreMatrisiniKur === "function") window.filtreMatrisiniKur(columns);
  if (typeof window.veriKapsaminiGoster === "function") window.veriKapsaminiGoster();
  return { imported, enriched, ignored, duplicatesRemoved, duplicateIncoming, total: cleanup.rows.length, columns: columns.length, cleanup: cleanup.report };
}

export async function downloadFullArchive() {
  if (!Array.isArray(CSV_ROWS) || !Array.isArray(CSV_COLS)) throw new Error("Arşiv henüz yüklenmedi.");
  const escape = value => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const chunks = ["\uFEFF" + CSV_COLS.map(escape).join(",")];
  let rowBuffer = [];
  const flushRows = () => {
    if (!rowBuffer.length) return;
    chunks.push("\r\n", rowBuffer.join("\r\n"));
    rowBuffer = [];
  };
  for (let index = 0; index < CSV_ROWS.length; index++) {
    const row = CSV_ROWS[index];
    rowBuffer.push(CSV_COLS.map(column => escape(row[column])).join(","));
    if (rowBuffer.length >= 1000) flushRows();
    if ((index + 1) % 5000 === 0) {
      flushRows();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  flushRows();
  const blob = new Blob(chunks, { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "firo-birlesik-arsiv-genisletilmis.csv";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function initArchiveTools() {
  const input = document.getElementById("archiveCsvInput");
  const importButton = document.getElementById("archiveImportButton");
  const exportButton = document.getElementById("archiveExportButton");
  const auditHost = document.getElementById("archiveAudit");
  if (!input || !importButton || !exportButton) return;

  const refresh = () => {
    if (Array.isArray(CSV_ROWS)) renderArchiveAudit(auditHost, CSV_ROWS);
  };
  window.exorArsivDenetiminiGuncelle = refresh;
  importButton.addEventListener("click", async () => {
    try {
      if (!Array.isArray(CSV_ROWS)) await window.csvYukle();
      input.click();
    } catch (error) {
      alert(error?.message || String(error));
    }
  });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    if (!file) return;
    importButton.disabled = true;
    importButton.textContent = "CSV birleştiriliyor...";
    try {
      const result = await mergeArchiveFile(file);
      renderArchiveAudit(auditHost, CSV_ROWS);
      if (typeof window.arsivTablosunuYukle === "function") await window.arsivTablosunuYukle();
      alert(`Arşiv güncellendi. Yeni maç: ${result.imported.toLocaleString("tr-TR")} · Eksik alanı tamamlanan tekrar: ${result.enriched.toLocaleString("tr-TR")} · Atlanan: ${result.ignored.toLocaleString("tr-TR")} · Veri eklemeyen tekrar: ${result.duplicateIncoming.toLocaleString("tr-TR")} · Toplam: ${result.total.toLocaleString("tr-TR")}. Birleşik CSV'yi indirmek için "Birleşik arşivi indir" düğmesini kullan.`);
    } catch (error) {
      alert(error?.message || String(error));
    } finally {
      importButton.disabled = false;
      importButton.textContent = "CSV ile Arşivi Genişlet";
      input.value = "";
    }
  });
  exportButton.addEventListener("click", async () => {
    exportButton.disabled = true;
    exportButton.textContent = "Arşiv dışa aktarılıyor…";
    try { await downloadFullArchive(); }
    catch (error) { alert(error?.message || String(error)); }
    finally {
      exportButton.disabled = false;
      exportButton.textContent = "Birleşik Arşivi İndir";
    }
  });
  refresh();
  document.getElementById("arsivYukleBtn")?.addEventListener("click", () => setTimeout(refresh, 0));
}

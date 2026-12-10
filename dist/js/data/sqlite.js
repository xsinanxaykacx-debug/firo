let database = null;
let sqlModulePromise = null;
let databaseMeta = null;
const BATCH_SIZE = 500;

function sqlIdentifier(value) {
  return '"' + String(value).replace(/"/g, '""') + '"';
}
function sqlValue(value) {
  return value == null ? null : String(value);
}
async function loadSqlJs() {
  if (typeof window.initSqlJs !== "function") throw new Error("sql.js yüklenemedi. CDN veya internet bağlantısını kontrol edin.");
  if (!sqlModulePromise) sqlModulePromise = window.initSqlJs({ locateFile: file => "https://cdn.jsdelivr.net/npm/sql.js@1.10.2/dist/" + file });
  return sqlModulePromise;
}
export async function createArchiveDatabase(rows, columns, onProgress = () => {}) {
  if (!Array.isArray(rows) || !Array.isArray(columns) || !columns.length) throw new Error("SQLite için yüklenmiş arşiv ve kolonlar gerekli.");
  const started = performance.now();
  const SQL = await loadSqlJs();
  const nextDb = new SQL.Database();
  try {
    const definitions = columns.map(col => sqlIdentifier(col) + " TEXT").join(",");
    nextDb.run("CREATE TABLE archive (" + definitions + ")");
    const insert = nextDb.prepare("INSERT INTO archive VALUES (" + columns.map(() => "?").join(",") + ")");
    nextDb.run("BEGIN TRANSACTION");
    for (let offset = 0; offset < rows.length; offset += BATCH_SIZE) {
      const end = Math.min(offset + BATCH_SIZE, rows.length);
      for (let i = offset; i < end; i++) insert.run(columns.map(col => sqlValue(rows[i]?.[col])));
      if (offset && offset % 10000 === 0) { onProgress(offset, rows.length); await new Promise(resolve => setTimeout(resolve, 0)); }
    }
    insert.free();
    nextDb.run("COMMIT");
    const indexes = ["Tarih","Lig/Sezon","Ev Sahibi","Deplasman","Skor"].filter(col => columns.includes(col));
    for (const col of indexes) nextDb.run("CREATE INDEX " + sqlIdentifier("idx_archive_" + col) + " ON archive (" + sqlIdentifier(col) + ")");
    const check = nextDb.exec("SELECT COUNT(*) AS count FROM archive");
    const count = Number(check?.[0]?.values?.[0]?.[0] || 0);
    if (count !== rows.length) throw new Error("SQLite satır doğrulaması başarısız: CSV " + rows.length + ", SQLite " + count);
    if (database) database.close();
    database = nextDb;
    databaseMeta = { rowCount: count, columnCount: columns.length, durationMs: performance.now() - started, indexes };
    onProgress(rows.length, rows.length);
    return { ...databaseMeta };
  } catch (error) {
    try { nextDb.close(); } catch (_) {}
    throw error;
  }
}
export function queryArchiveSql(sql, params = []) {
  if (!database) throw new Error("SQLite veritabanı henüz oluşturulmadı.");
  const statement = database.prepare(sql);
  try {
    statement.bind(params);
    const rows = [];
    while (statement.step()) rows.push(statement.getAsObject());
    return rows;
  } finally { statement.free(); }
}
export function queryCandidates({ marketColumn, columns = [] } = {}) {
  if (!database) throw new Error("SQLite veritabanı henüz oluşturulmadı.");
  const market = String(marketColumn || "").trim();
  if (!market) throw new TypeError("Aday sorgusu için market kolonu gerekli.");
  const selectedColumns = [...new Set(["Tarih", "Saat", "Lig/Sezon", "Ev Sahibi", "Deplasman", "Skor", "Maç ID", ...columns, market])];
  const where = [
    sqlIdentifier(market) + " IS NOT NULL",
    "TRIM(" + sqlIdentifier(market) + ") <> ''",
    sqlIdentifier("Tarih") + " IS NOT NULL",
    "TRIM(" + sqlIdentifier("Tarih") + ") <> ''",
    sqlIdentifier("Skor") + " IS NOT NULL",
    "TRIM(" + sqlIdentifier("Skor") + ") <> ''"
  ].join(" AND ");
  return queryArchiveSql("SELECT " + selectedColumns.map(sqlIdentifier).join(",") + " FROM archive WHERE " + where);
}

export function queryArchiveByFilters(filters = {}) {
  const clauses = [], params = [];
  if (filters.dateStart) { clauses.push(sqlIdentifier("Tarih") + " >= ?"); params.push(filters.dateStart); }
  if (filters.dateEnd) { clauses.push(sqlIdentifier("Tarih") + " <= ?"); params.push(filters.dateEnd); }
  for (const [key,col] of [["league","Lig/Sezon"],["homeTeam","Ev Sahibi"],["awayTeam","Deplasman"],["score","Skor"]]) {
    if (filters[key]) { clauses.push(sqlIdentifier(col) + " LIKE ?"); params.push("%" + filters[key] + "%"); }
  }
  const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
  return queryArchiveSql("SELECT * FROM archive" + where + " LIMIT ?", [...params, Math.max(1, Math.min(10000, Number(filters.limit) || 1000))]);
}
export function compareArchiveQuery(rows, filters = {}) {
  const start = performance.now();
  const expected = rows.filter(row =>
    (!filters.dateStart || String(row.Tarih || "") >= filters.dateStart) &&
    (!filters.dateEnd || String(row.Tarih || "") <= filters.dateEnd) &&
    (!filters.league || String(row["Lig/Sezon"] || "").toLocaleLowerCase("tr").includes(filters.league.toLocaleLowerCase("tr"))) &&
    (!filters.homeTeam || String(row["Ev Sahibi"] || "").toLocaleLowerCase("tr").includes(filters.homeTeam.toLocaleLowerCase("tr"))) &&
    (!filters.awayTeam || String(row.Deplasman || "").toLocaleLowerCase("tr").includes(filters.awayTeam.toLocaleLowerCase("tr"))) &&
    (!filters.score || String(row.Skor || "") === filters.score)
  ).length;
  const csvDurationMs = performance.now() - start;
  const sqlStart = performance.now();
  const clauses = [], params = [];
  for (const [key,col] of [["dateStart","Tarih"],["dateEnd","Tarih"]]) if (filters[key]) { clauses.push(sqlIdentifier(col) + (key === "dateStart" ? " >= ?" : " <= ?")); params.push(filters[key]); }
  for (const [key,col] of [["league","Lig/Sezon"],["homeTeam","Ev Sahibi"],["awayTeam","Deplasman"]]) if (filters[key]) { clauses.push("LOWER(" + sqlIdentifier(col) + ") LIKE LOWER(?)"); params.push("%" + filters[key] + "%"); }
  if (filters.score) { clauses.push(sqlIdentifier("Skor") + " = ?"); params.push(filters.score); }
  const sqlRows = queryArchiveSql("SELECT COUNT(*) AS count FROM archive" + (clauses.length ? " WHERE " + clauses.join(" AND ") : ""), params);
  const sqlDurationMs = performance.now() - sqlStart;
  return { csvCount: expected, sqliteCount: Number(sqlRows[0]?.count || 0), csvDurationMs, sqliteDurationMs: sqlDurationMs, equal: expected === Number(sqlRows[0]?.count || 0) };
}
export function getArchiveDatabaseMeta() { return databaseMeta ? { ...databaseMeta } : null; }
export function closeArchiveDatabase() { if (database) database.close(); database = null; databaseMeta = null; }

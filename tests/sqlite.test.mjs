import test from "node:test";
import assert from "node:assert/strict";

class FakeDatabase {
  static lastSql = "";
  constructor() { this.rows = []; this.closed = false; }
  run() {}
  prepare(sql) {
    FakeDatabase.lastSql = sql;
    const db = this;
    let stepped = false, params = [];
    return {
      run(values) { db.rows.push(values); },
      bind(values) { params = values || []; },
      step() { if (stepped) return false; stepped = true; return true; },
      getAsObject() {
        let count = db.rows.length;
        if (sql.includes('"Lig/Sezon"') && params[0]) {
          const needle = String(params[0]).replace(/%/g, "").toLocaleLowerCase("tr");
          count = db.rows.filter(row => String(row[1]).toLocaleLowerCase("tr").includes(needle)).length;
        }
        return { count };
      },
      free() {}
    };
  }
  exec() { return [{ values: [[this.rows.length]] }]; }
  close() { this.closed = true; }
}
globalThis.window = { initSqlJs: async () => ({ Database: FakeDatabase }) };
const sqlite = await import("../dist/js/data/sqlite.js");

test("SQLite import batches rows, creates metadata and verifies row count", async () => {
  const rows = [
    { Tarih:"2024-01-01", "Lig/Sezon":"Lig A", "Ev Sahibi":"Ev", Deplasman:"Dep", Skor:"1-0" },
    { Tarih:"2024-01-02", "Lig/Sezon":"Lig B", "Ev Sahibi":"Ev2", Deplasman:"Dep2", Skor:"0-0" }
  ];
  const columns = Object.keys(rows[0]);
  const meta = await sqlite.createArchiveDatabase(rows, columns);
  assert.equal(meta.rowCount, 2);
  assert.equal(meta.columnCount, 5);
  assert.deepEqual(meta.indexes, ["Tarih","Lig/Sezon","Ev Sahibi","Deplasman","Skor"]);
  assert.equal(sqlite.queryArchiveSql("SELECT COUNT(*) AS count FROM archive")[0].count, 2);
  const comparison = sqlite.compareArchiveQuery(rows, { league: "Lig A" });
  assert.equal(comparison.csvCount, 1);
  assert.equal(comparison.sqliteCount, 1);
  assert.equal(comparison.equal, true);
  const candidates = sqlite.queryCandidates({ marketColumn: "Maç Sonucu | 1", columns: ["Tarih", "Skor"] });
  assert.equal(candidates.length, 1);
  assert.match(FakeDatabase.lastSql, /"Maç Sonucu \| 1"/);
  assert.match(FakeDatabase.lastSql, /"Tarih"/);
  assert.match(FakeDatabase.lastSql, /"Skor"/);
  assert.equal(sqlite.getArchiveDatabaseMeta().rowCount, 2);
  sqlite.closeArchiveDatabase();
  assert.equal(sqlite.getArchiveDatabaseMeta(), null);
  assert.throws(() => sqlite.queryCandidates({ marketColumn: "Maç Sonucu | 1" }), /henüz oluşturulmadı/);
});

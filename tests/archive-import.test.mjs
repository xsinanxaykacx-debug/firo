import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = {};
const loader = await import("../dist/js/data/csv-loader.js");
const { auditArchive, mergeArchiveFile } = await import("../dist/js/data/archive-import.js");

test("archive audit counts duplicates, scores, odds coverage and seasons", () => {
  const rows = [
    { "Maç ID": "1", Tarih: "2024-01-01", "Lig/Sezon": "Lig A", Skor: "1-0", "İY Skor": "1-0", "Maç Sonucu | 1": "2.0", "Maç Sonucu | X": "3.0", "Maç Sonucu | 2": "4.0" },
    { "Maç ID": "1", Tarih: "2024-01-01", "Lig/Sezon": "Lig A", Skor: "-", "İY Skor": "", "Maç Sonucu | 1": "", "Maç Sonucu | X": "", "Maç Sonucu | 2": "" },
    { "Maç ID": "2", Tarih: "2025-02-01", "Lig/Sezon": "Lig B", Skor: "2-2", "İY Skor": "", "Maç Sonucu | 1": "1.8", "Maç Sonucu | X": "3.4", "Maç Sonucu | 2": "4.2" }
  ];
  const audit = auditArchive(rows);
  assert.equal(audit.total, 3);
  assert.equal(audit.unique, 2);
  assert.equal(audit.duplicates, 1);
  assert.equal(audit.validScores, 2);
  assert.equal(audit.missingScores, 1);
  assert.equal(audit.complete1X2, 2);
  assert.equal(audit.leagues, 2);
  assert.deepEqual(audit.years.map(item => item.year), ["2024", "2025"]);
});

test("archive CSV merge appends new matches and fills only missing duplicate fields", async () => {
  const initialColumns = ["Maç ID", "Tarih", "Saat", "Lig/Sezon", "Ev Sahibi", "Deplasman", "Skor", "Maç Sonucu | 1"];
  loader.setCSVCols(initialColumns);
  loader.setCSVRows([{
    "Maç ID": "100",
    Tarih: "2024-01-01",
    Saat: "15:00",
    "Lig/Sezon": "Test Lig",
    "Ev Sahibi": "Ev",
    Deplasman: "Dep",
    Skor: "1-0",
    "Maç Sonucu | 1": ""
  }]);

  const csv = [
    "Maç ID,Tarih,Saat,Lig/Sezon,Ev Sahibi,Deplasman,Skor,Maç Sonucu | 1",
    "100,2024-01-01,15:00,Test Lig,Ev,Dep,1-0,2.10",
    "101,2024-01-02,17:00,Test Lig,Ev2,Dep2,0-1,3.20"
  ].join("\n");

  const result = await mergeArchiveFile({ text: async () => csv, arrayBuffer: async () => new TextEncoder().encode(csv).buffer });
  const merged = loader.getCSVRows();
  assert.equal(result.imported, 1);
  assert.equal(result.enriched, 1);
  assert.equal(result.total, 2);
  assert.equal(merged[0]["Maç Sonucu | 1"], "2.10");
  assert.equal(merged[1]["Maç ID"], "101");
});

test("archive import keeps scored football matches even when all odds are missing", async () => {
  const columns = ["Maç ID", "Tarih", "Lig/Sezon", "Ev Sahibi", "Deplasman", "Skor", "Maç Sonucu | 1"];
  loader.setCSVCols(columns);
  loader.setCSVRows([]);
  const csv = [
    columns.join(","),
    "300,2025-03-01,Test Futbol Ligi,Ev,Dep,1-0,"
  ].join("\n");
  const file = { text: async () => csv, arrayBuffer: async () => new TextEncoder().encode(csv).buffer };
  const first = await mergeArchiveFile(file);
  const second = await mergeArchiveFile(file);
  assert.equal(first.imported, 1);
  assert.equal(second.imported, 0);
  assert.equal(second.duplicateIncoming, 1);
  assert.equal(loader.getCSVRows().length, 1);
});

test("archive import accepts semicolon-delimited Turkish CSV with decimal commas", async () => {
  const columns = ["Maç ID", "Tarih", "Lig/Sezon", "Ev Sahibi", "Deplasman", "Skor", "Maç Sonucu | 1"];
  loader.setCSVCols(columns);
  loader.setCSVRows([]);
  const csv = [
    columns.join(";"),
    "500;2025-04-01;Test Ligi;Ev;Dep;2-1;2,35"
  ].join("\n");
  const file = { text: async () => csv, arrayBuffer: async () => new TextEncoder().encode(csv).buffer };
  const result = await mergeArchiveFile(file);
  assert.equal(result.imported, 1);
  assert.equal(loader.getCSVRows()[0]["Maç Sonucu | 1"], "2,35");
});

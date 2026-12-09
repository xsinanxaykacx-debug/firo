import test from "node:test";
import assert from "node:assert/strict";

class FakeElement {
  constructor() {
    this.children = []; this.style = {}; this.dataset = {}; this.attributes = {}; this.textContent = "";
    this.classList = { add() {}, remove() {}, toggle() {} }; this.isConnected = true;
  }
  appendChild(child) { this.children.push(child); return child; }
  append(...children) { this.children.push(...children); }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  addEventListener() {}
}
const coverage = new FakeElement();
globalThis.document = {
  body: new FakeElement(),
  createElement: () => new FakeElement(),
  getElementById: id => id === "veriKapsami" ? coverage : null
};
globalThis.window = {
  EXOR: { score: { gecerliGolSkoruMu: (home, away) => Number.isInteger(home) && Number.isInteger(away) && home >= 0 && away >= 0 && home <= 15 && away <= 15 } },
  filtreMatrisiniKur: cols => { window.matrixColumns = cols; }
};
const { csvYukle, setCSVRows, getCSVRows, getCSVCols, getCSVMeta } = await import("../dist/js/data/csv-loader.js");

test("csvYukle parses, filters football rows, builds indexes and records metadata", async () => {
  setCSVRows(null);
  const source = [
    "Tarih,Lig/Sezon,Ev Sahibi,Deplasman,Skor,Maç Sonucu | 1",
    "2025-01-01,Test Lig,Ev A,Dep A,1-0,2.10",
    "2025-01-02,Test Lig,Ev B,Dep B,0-0,",
    "2025-01-03,Test Lig,Ev C,Dep C,2-1,3.20"
  ].join("\n");
  globalThis.fetch = async () => ({
    ok: true, text: async () => source, headers: { get: () => "Wed, 01 Jan 2025 00:00:00 GMT" }
  });
  await csvYukle();
  assert.equal(getCSVRows().length, 2);
  assert.equal(getCSVCols().length, 6);
  assert.equal(getCSVMeta().toplam, 2);
  assert.equal(getCSVMeta().kaynakToplam, 3);
  assert.equal(getCSVMeta().gecerliSkor, 2);
  assert.equal(window.__indexesMeta.rowCount, 2);
  assert.deepEqual(window.matrixColumns, getCSVCols());
  assert.match(coverage.textContent, /2 futbol maçı/);
});
test("csvYukle rejects an unsuccessful HTTP response and still closes progress", async () => {
  setCSVRows(null);
  globalThis.fetch = async () => ({ ok: false, status: 503, headers: { get: () => null } });
  await assert.rejects(csvYukle(), /503/);
  const progress = document.body.children.find(item => item.id === "exor-progress");
  assert.equal(progress.style.display, "none");
});

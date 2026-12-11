import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><body></body>", { url: "http://localhost" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;

const historyApi = await import("../dist/js/iddaa/odds-history.js");
const { recordOddsSnapshot, getOddsHistory, clearOddsHistory, renderOddsHistoryChart, ODDS_HISTORY_STORAGE_KEY } = historyApi;

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

test("first live snapshot stores match ID, timestamp, odds, score and minute", () => {
  const storage = createStorage();
  const result = recordOddsSnapshot({
    id: "match-101",
    odds: { MS1: "2.10", MSX: "3.20", MS2: "4.10", invalid: "0" },
    score: "0-0",
    minute: "12'"
  }, { storage, timestamp: 1000 });

  assert.equal(result.saved, true);
  assert.deepEqual(result.record, {
    matchId: "match-101",
    timestamp: 1000,
    odds: { MS1: 2.1, MSX: 3.2, MS2: 4.1 },
    score: "0-0",
    minute: 12
  });
  assert.deepEqual(getOddsHistory("match-101", { storage }), [result.record]);
  assert.ok(storage.getItem(ODDS_HISTORY_STORAGE_KEY));
});

test("unchanged odds and score are not duplicated when only the minute advances", () => {
  const storage = createStorage();
  recordOddsSnapshot({ id: "m1", odds: { MS1: 2.1 }, score: "0-0", minute: 10 }, { storage, timestamp: 1000 });
  const result = recordOddsSnapshot({ id: "m1", odds: { MS1: 2.1 }, score: "0-0", minute: 11 }, { storage, timestamp: 15000 });
  assert.equal(result.saved, false);
  assert.equal(result.reason, "unchanged");
  assert.equal(getOddsHistory("m1", { storage }).length, 1);
});

test("odds movement and score changes create timestamped snapshots", () => {
  const storage = createStorage();
  recordOddsSnapshot({ id: "m2", odds: { MS1: 2.1 }, score: "0-0", minute: 30 }, { storage, timestamp: 1000 });
  const oddsChange = recordOddsSnapshot({ id: "m2", odds: { MS1: 1.85 }, score: "0-0", minute: 31 }, { storage, timestamp: 2000 });
  const goalChange = recordOddsSnapshot({ id: "m2", odds: { MS1: 1.85 }, score: "1-0", minute: 32 }, { storage, timestamp: 3000 });

  assert.equal(oddsChange.saved, true);
  assert.equal(goalChange.saved, true);
  const rows = getOddsHistory("m2", { storage });
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(row => row.timestamp), [1000, 2000, 3000]);
  assert.deepEqual(rows.map(row => row.score), ["0-0", "0-0", "1-0"]);
});

test("history is isolated by match ID and invalid snapshots are ignored", () => {
  const storage = createStorage();
  assert.equal(recordOddsSnapshot({ odds: { MS1: 2 } }, { storage }).reason, "missing-match-id");
  assert.equal(recordOddsSnapshot({ id: "empty", odds: { MS1: "0" } }, { storage }).reason, "missing-odds");
  recordOddsSnapshot({ id: "a", odds: { MS1: 2.2 } }, { storage, timestamp: 10 });
  recordOddsSnapshot({ id: "b", odds: { MS1: 3.1 } }, { storage, timestamp: 20 });
  assert.equal(getOddsHistory("a", { storage }).length, 1);
  assert.equal(getOddsHistory("b", { storage }).length, 1);
});

test("timestamps remain strictly increasing for out-of-order refresh responses", () => {
  const storage = createStorage();
  recordOddsSnapshot({ id: "m3", odds: { MS1: 2.1 } }, { storage, timestamp: 5000 });
  const result = recordOddsSnapshot({ id: "m3", odds: { MS1: 2.0 } }, { storage, timestamp: 4000 });
  assert.equal(result.record.timestamp, 5001);
});

test("SVG history chart draws odds series and data points", () => {
  const host = document.createElement("div");
  const rows = [
    { matchId: "m", timestamp: 1000, odds: { MS1: 2.1, MSX: 3.2 }, score: "0-0", minute: 10 },
    { matchId: "m", timestamp: 2000, odds: { MS1: 1.9, MSX: 3.3 }, score: "1-0", minute: 20 },
    { matchId: "m", timestamp: 3000, odds: { MS1: 1.8, MSX: 3.1 }, score: "1-0", minute: 30 }
  ];
  const svg = renderOddsHistoryChart(host, rows);
  assert.ok(svg);
  assert.equal(svg.tagName.toLowerCase(), "svg");
  assert.equal(svg.querySelectorAll("path").length, 2);
  assert.equal(svg.querySelectorAll("circle").length, 6);
  assert.match(svg.textContent, /MS 1/);
  assert.match(svg.textContent, /MS X/);
  assert.match(svg.getAttribute("aria-label"), /oran geçmişi/i);
});

test("clearOddsHistory removes one match or the complete history", () => {
  const storage = createStorage();
  recordOddsSnapshot({ id: "a", odds: { MS1: 2.2 } }, { storage, timestamp: 1 });
  recordOddsSnapshot({ id: "b", odds: { MS1: 3.2 } }, { storage, timestamp: 2 });
  assert.equal(clearOddsHistory("a", { storage }), true);
  assert.equal(getOddsHistory("a", { storage }).length, 0);
  assert.equal(getOddsHistory("b", { storage }).length, 1);
  assert.equal(clearOddsHistory(undefined, { storage }), true);
  assert.equal(getOddsHistory("b", { storage }).length, 0);
});

test("Maç Merkezi refresh records live odds and exposes the Oran Geçmişi tab", async () => {
  const html = await readFile(new URL("../dist/oran-merkezi.html", import.meta.url), "utf8");
  assert.match(html, /recordMatchOddsSnapshot/);
  assert.match(html, /updatedLiveMatches\.map\(recordMatchOddsSnapshot\)/);
  assert.match(html, /Oran Ge\\u00e7mi\\u015fi/);
  assert.match(html, /renderOddsHistoryChart/);
  assert.match(html, /iddaa\/odds-history\.js/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM(`<!doctype html><body>
  <div id="bulletinStatus"></div>
  <div id="bulletinList"></div>
  <select id="bulletinLeagueFilter"><option value="">All</option></select>
  <section id="comparePanel" hidden></section>
</body>`, { url: "http://localhost" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const bulletin = await import("../dist/js/mackolik/bulletin.js");

test("live bulletin render highlights live matches and shows odds movement", () => {
  bulletin.setMackolikBultenMaclari([{
    id: "live-1", home: "Home FC", away: "Away FC", league: "Test League", date: "09/12/2026", time: "14:32",
    live: true, odds: { MS1: "2.05", MSX: "3.20", MS2: "4.10" },
    oddsChanges: { MS1: { direction: "down", from: "2.10", to: "2.05" }, MSX: { direction: "up", from: "3.10", to: "3.20" } }
  }]);
  bulletin.mackolikBulteniniGoster();
  const row = document.querySelector(".bulletin-match");
  assert.ok(row.classList.contains("is-live"));
  assert.equal(row.querySelector(".bulletin-match-live").textContent, "Canl\u0131");
  const changes = [...row.querySelectorAll(".bulletin-odds-change")];
  assert.equal(changes.length, 2);
  assert.match(changes[0].textContent, /2\.10.*2\.05/);
  assert.ok(changes[0].classList.contains("odds-down"));
  assert.ok(changes[1].classList.contains("odds-up"));
});

test("bulletin odds history is matched by event ID and does not invent first-load movements", () => {
  const result = bulletin.mackolikOranDegisimleriniHesapla(
    [{ id: "a", odds: { MS1: "2.10" } }],
    [{ id: "a", odds: { MS1: "2.05" } }, { id: "b", odds: { MS1: "1.90" } }]
  );
  assert.deepEqual(result[0].oddsChanges.MS1, { direction: "down", from: "2.10", to: "2.05" });
  assert.deepEqual(result[1].oddsChanges, {});
});

test("live-only preset filters the bulletin list to live fixtures", () => {
  window.FIRO_BULTEN_CANLI_ONLY = true;
  bulletin.setMackolikBultenMaclari([
    { id: "live-only-1", home: "Live Home", away: "Live Away", league: "Test", time: "14:00", live: true, odds: {} },
    { id: "not-live-1", home: "Future Home", away: "Future Away", league: "Test", time: "18:00", live: false, odds: {} }
  ]);
  bulletin.mackolikBulteniniGoster();
  assert.equal(document.querySelectorAll(".bulletin-match").length, 1);
  assert.match(document.querySelector(".bulletin-match").textContent, /Live Home/);
  window.FIRO_BULTEN_CANLI_ONLY = false;
});


test("bulletin compare buttons open a two-match comparison and close resets selection", () => {
  window.FIRO_BULTEN_CANLI_ONLY = false;
  bulletin.setMackolikBultenMaclari([
    { id: "cmp-1", home: "First Home", away: "First Away", league: "Test", time: "10:00", odds: { MS1: "2.10", MSX: "3.20" } },
    { id: "cmp-2", home: "Second Home", away: "Second Away", league: "Test", time: "11:00", odds: { MS1: "2.50", MS2: "4.00" } }
  ]);
  bulletin.mackolikBulteniniGoster();
  const buttons = [...document.querySelectorAll(".compare-match-button")];
  assert.equal(buttons.length, 2);
  buttons[0].click();
  assert.equal(buttons[0].textContent, "1. Maç");
  assert.equal(document.getElementById("comparePanel").hidden, true);
  buttons[1].click();
  const panel = document.getElementById("comparePanel");
  assert.equal(panel.hidden, false);
  assert.match(panel.textContent, /First Home - First Away/);
  assert.match(panel.textContent, /Second Home - Second Away/);
  panel.querySelector(".compare-close").click();
  assert.equal(panel.hidden, true);
  assert.equal(document.querySelectorAll(".compare-match-button.is-selected").length, 0);
});

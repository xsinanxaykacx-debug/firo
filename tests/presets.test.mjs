import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM(`<!doctype html><body>
  <div id="presetBar">
    <button data-preset="today" aria-pressed="false"></button>
    <button data-preset="weekend" aria-pressed="false"></button>
    <button data-preset="live" aria-pressed="false"></button>
    <button data-preset="last7" aria-pressed="false"></button>
    <button data-preset="highOdds" aria-pressed="false"></button>
  </div>
  <input id="dateStart"><input id="dateEnd"><input id="filterMinOdds">
  <input id="filterLig"><input id="filterEvSahibi">
  <input id="csv_kutu_1"><input id="ref-check-1" class="ref-check" type="checkbox">
  <input id="presetCustomName"><button id="presetSaveCustom"></button>
  <select id="presetCustomSelect"></select><button id="presetApplyCustom"></button>
  <div id="presetStatus"></div>
</body>`, { url: "http://localhost" });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
window.CSV_KUTU_MAP = new Map([["csv_kutu_1", "Maç Sonucu | 1"]]);
window.MACKOLIK_BULTEN_MACLARI = [];
let bulletinFetches = 0;
window.mackolikBulteniniCek = () => { bulletinFetches += 1; };
const presets = await import("../dist/js/filters/presets.js");

const fixedDate = new Date(2026, 11, 9, 12, 0, 0);

test("today preset applies the exact local calendar day", () => {
  assert.equal(presets.applyPreset("today", fixedDate), true);
  assert.equal(document.getElementById("dateStart").value, "2026-12-09");
  assert.equal(document.getElementById("dateEnd").value, "2026-12-09");
  assert.equal(document.querySelector('[data-preset="today"]').getAttribute("aria-pressed"), "true");
});

test("weekend preset selects the upcoming Saturday and Sunday", () => {
  presets.applyPreset("weekend", fixedDate);
  assert.equal(document.getElementById("dateStart").value, "2026-12-12");
  assert.equal(document.getElementById("dateEnd").value, "2026-12-13");
});

test("weekend preset on Sunday includes the current Saturday and Sunday", () => {
  presets.applyPreset("weekend", new Date(2026, 11, 13, 10));
  assert.equal(document.getElementById("dateStart").value, "2026-12-12");
  assert.equal(document.getElementById("dateEnd").value, "2026-12-13");
});

test("last 7 days preset includes today and the previous six calendar days", () => {
  presets.applyPreset("last7", fixedDate);
  assert.equal(document.getElementById("dateStart").value, "2026-12-03");
  assert.equal(document.getElementById("dateEnd").value, "2026-12-09");
});

test("high odds preset sets the 2.50 minimum odds filter", () => {
  presets.applyPreset("highOdds", fixedDate);
  assert.equal(document.getElementById("filterMinOdds").value, "2.50");
});

test("live preset activates live-only bulletin and requests data when not loaded", () => {
  presets.applyPreset("live", fixedDate);
  assert.equal(window.FIRO_BULTEN_CANLI_ONLY, true);
  assert.equal(bulletinFetches, 1);
});

test("custom preset saves and restores filter fields, CSV values and market checkboxes", () => {
  document.getElementById("dateStart").value = "2026-12-01";
  document.getElementById("dateEnd").value = "2026-12-08";
  document.getElementById("filterMinOdds").value = "2.75";
  document.getElementById("filterLig").value = "Süper Lig";
  document.getElementById("csv_kutu_1").value = "2.10";
  document.getElementById("ref-check-1").checked = true;
  const saved = presets.saveCustomPreset("Akşam filtresi");
  assert.ok(saved);
  document.getElementById("dateStart").value = "";
  document.getElementById("dateEnd").value = "";
  document.getElementById("filterMinOdds").value = "";
  document.getElementById("filterLig").value = "";
  document.getElementById("csv_kutu_1").value = "";
  document.getElementById("ref-check-1").checked = false;
  assert.equal(presets.applyCustomPreset(saved.id), true);
  assert.equal(document.getElementById("dateStart").value, "2026-12-01");
  assert.equal(document.getElementById("dateEnd").value, "2026-12-08");
  assert.equal(document.getElementById("filterMinOdds").value, "2.75");
  assert.equal(document.getElementById("filterLig").value, "Süper Lig");
  assert.equal(document.getElementById("csv_kutu_1").value, "2.10");
  assert.equal(document.getElementById("ref-check-1").checked, true);
});

test("custom preset requires a name and invalid preset IDs are rejected", () => {
  assert.equal(presets.saveCustomPreset("  "), null);
  assert.equal(presets.applyPreset("missing", fixedDate), false);
  assert.equal(presets.applyCustomPreset("missing"), false);
});

test("preset bar binds built-in and custom controls and refreshes saved choices", () => {
  presets.initPresetBar();
  document.querySelector('[data-preset="today"]').click();
  assert.equal(document.querySelector('[data-preset="today"]').classList.contains("active"), true);
  document.getElementById("presetCustomName").value = "Kayıtlı";
  document.getElementById("presetSaveCustom").click();
  assert.equal(document.getElementById("presetCustomSelect").options.length, 3);
  document.getElementById("presetApplyCustom").click();
  assert.match(document.getElementById("presetStatus").textContent, /Özel preset uygulandı/);
  assert.equal(document.getElementById("presetCustomSelect").classList.contains("active"), true);
});

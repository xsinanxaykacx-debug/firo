import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const html=readFileSync(new URL("../dist/oran-merkezi.html",import.meta.url),"utf8");
const page=readFileSync(new URL("../dist/oran.html",import.meta.url),"utf8");
const main=readFileSync(new URL("../dist/js/main.js",import.meta.url),"utf8");
const bulletin=readFileSync(new URL("../dist/js/mackolik/bulletin.js",import.meta.url),"utf8");
test("Maç Merkezi yüklemesi tarihi yalnızca başlamamış maçlara uygular",()=>{
 assert.match(html,/!m\.live&&normalizeMatchDate\(m\.date\)!==selectedDate/);
});
test("Canlı filtresi tarih kontrolü olmadan canlı durumunu esas alır",()=>{
 assert.ok(html.includes('if(state==="live"&&(!m.live||m.finished))return false;'));
 assert.doesNotMatch(html,/state==="live"[^\n]*normalizeMatchDate/);
});
test("Preset UI kaldırıldı, Kayıtlı Filtreler korunuyor",()=>{
 assert.doesNotMatch(page,/presetBar|presetCustomName|presetSaveCustom|presets\.css/);
 assert.doesNotMatch(main,/filterPresets|presets\.js|initPresetBar/);
 assert.doesNotMatch(bulletin,/FIRO_BULTEN_CANLI_ONLY/);
 assert.match(page,/id="savedFilterSelect"/);
 assert.match(page,/kayitliFiltreKaydet\(\)/);
 assert.equal(existsSync(new URL("../dist/js/filters/presets.js",import.meta.url)),false);
 assert.equal(existsSync(new URL("../dist/css/presets.css",import.meta.url)),false);
});

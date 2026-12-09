import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../dist/oran-merkezi.html", import.meta.url), "utf8");

test("Maç Merkezi yüklemesi seçili tarihi yalnızca başlamamış maçlara uygular", () => {
  assert.match(html, /if\(!m\|\|\(!m\.live&&normalizeMatchDate\(m\.date\)!==selectedDate\)\)continue;/);
});

test("Canlı filtresi dünkü tarihli canlı maçları da gösterir", () => {
  assert.match(html, /if\(state===\"live\"&&\(!m\.live\|\|m\.finished\)\)return false;/);
  assert.doesNotMatch(html, /state===\"live\"[^\n]{0,180}normalizeMatchDate\(m\.date\)/);
});

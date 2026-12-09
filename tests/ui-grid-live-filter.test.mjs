import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../dist/css/bulletin.css",import.meta.url),"utf8");
const oran=readFileSync(new URL("../dist/oran.html",import.meta.url),"utf8");
const center=readFileSync(new URL("../dist/oran-merkezi.html",import.meta.url),"utf8");
test("bulletin grid has three odds and three independent action columns",()=>{
 assert.match(css,/grid-template-columns:\s*60px minmax\(180px, 1fr\) repeat\(3, 55px\) 85px 60px 40px/);
 assert.match(css,/\.bulletin-select-wrap\s*\{\s*display:\s*contents/);
 assert.match(css,/\.bulletin-match \.compare-match-button\s*\{[^}]*grid-column:\s*6/);
 assert.match(css,/\.bulletin-match \.bulletin-select-wrap > button:first-child\s*\{[^}]*grid-column:\s*7/);
 assert.match(css,/\.bulletin-match \.bulletin-pick\s*\{[^}]*grid-column:\s*8/);
 assert.match(css,/grid-template-columns:\s*52px minmax\(150px, 1fr\) repeat\(3, 48px\) 72px 54px 32px/);
 assert.match(oran,/css\/bulletin\.css\?v=20261210-grid-live/);
});
test("live badge is displayed in a separate vertical row from team names",()=>{
 assert.match(css,/\.bulletin-meta\s*\{[^}]*flex-direction:\s*column/);
 assert.match(css,/\.bulletin-meta \.bulletin-match-live/);
});
test("Maç Merkezi keeps live matches regardless of selected date",()=>{
 assert.ok(center.includes('if(!m||(!m.live&&normalizeMatchDate(m.date)!==selectedDate))continue;'));
 assert.ok(center.includes('if(state==="live"&&(!m.live||m.finished))return false;'));
 assert.doesNotMatch(center,/state==="live"[^\n]*normalizeMatchDate/);
});

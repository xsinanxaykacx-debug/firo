import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../dist/css/bulletin.css",import.meta.url),"utf8");
const finalLayout=css.slice(css.lastIndexOf("/* Final bulletin row layout"));
const oran=readFileSync(new URL("../dist/oran.html",import.meta.url),"utf8");
const center=readFileSync(new URL("../dist/oran-merkezi.html",import.meta.url),"utf8");
test("bulletin grid keeps teams, three odds, select, compare and checkbox in distinct cells",()=>{
 assert.match(finalLayout,/grid-template-columns:\s*58px minmax\(180px, 1fr\) repeat\(3, minmax\(48px, 56px\)\) 58px 92px 24px/);
 assert.match(finalLayout,/\.bulletin-odds,\s*\.bulletin-select-wrap\s*\{\s*display:\s*contents/);
 assert.match(finalLayout,/\.bulletin-select-wrap > button:first-child\s*\{\s*grid-column:\s*6/);
 assert.match(finalLayout,/\.bulletin-select-wrap > \.compare-match-button\s*\{\s*grid-column:\s*7/);
 assert.match(finalLayout,/\.bulletin-select-wrap > \.bulletin-pick\s*\{\s*grid-column:\s*8/);
 assert.match(finalLayout,/grid-template-columns:\s*46px minmax\(0, 1fr\) repeat\(3, 46px\) 54px 88px 24px/);
 assert.match(finalLayout,/"meta teams teams teams teams teams teams teams"\s+"meta \. odd1 oddX odd2 select compare pick"/);
 assert.match(oran,/css\/bulletin\.css\?v=20261210-grid-live/);
});
test("live badge is displayed in a separate vertical row from team names",()=>{
 assert.match(finalLayout,/\.bulletin-meta\s*\{[^}]*flex-direction:\s*column/);
 assert.match(finalLayout,/\.bulletin-meta \.bulletin-match-live/);
 assert.match(finalLayout,/\.bulletin-meta \.bulletin-match-live\s*\{[^}]*position:\s*static/);
});
test("Maç Merkezi keeps live matches regardless of selected date",()=>{
 assert.ok(center.includes('if(!m||(!m.live&&normalizeMatchDate(m.date)!==selectedDate))continue;'));
 assert.ok(center.includes('if(state==="live"&&(!m.live||m.finished))return false;'));
 assert.doesNotMatch(center,/state==="live"[^\n]*normalizeMatchDate/);
});

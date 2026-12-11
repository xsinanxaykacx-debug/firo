import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../dist/oran-merkezi.html", import.meta.url), "utf8");
const start = html.indexOf("function parseIddaaEvent(");
const end = html.indexOf("\nasync function iddaaJson(", start);
assert.ok(start >= 0 && end > start, "parser function must exist");
const sandbox = {
  num(value) {
    const number = Number(String(value ?? "").replace(",", "."));
    return Number.isFinite(number) && number > 1 ? number.toFixed(2) : "";
  },
  iddaaCountryName(value) { return String(value ?? ""); }
};
vm.runInNewContext(html.slice(start, end) + "\nglobalThis.parseIddaaEvent = parseIddaaEvent;", sandbox);
const parse = sandbox.parseIddaaEvent;
const event = markets => ({
  sid: 1, i: 3372991, hn: "Hamburg", an: "Schalke 04", ci: 1,
  d: Math.floor(Date.UTC(2026, 11, 11, 18, 0) / 1000), s: 1,
  sc: { min: 45, ht: { r: 0 }, at: { r: 3 } }, m: markets
});
const parseMarkets = markets => parse(event(markets), new Map());
const expected = (one, draw, two) => ({ one, draw, two, under: "", over: "" });
const handicap = { t: 4, st: 23, sov: "0:3", o: [{ n: "1", odd: 2.03 }, { n: "X", odd: 2.18 }, { n: "2", odd: 3.61 }] };

test("t=1, st=2 gerçek Maç Sonucu marketi varsa kullanılır", () => {
  const parsed = parseMarkets([
    { t: 4, st: 4, o: [{ n: "1", odd: 1.51 }, { n: "X", odd: 3.52 }, { n: "2", odd: 5.20 }] },
    { t: 1, st: 2, o: [{ n: "1", odd: 17.25 }, { n: "X", odd: 14.10 }, { n: "2", odd: 2.44 }] }
  ]);
  assert.deepEqual({ ...parsed.odds }, expected("17.25", "14.10", "2.44"));
});

test("t=1, st=2 yoksa t=4, st=4 Taraf marketinin 1/X/2 oranları kullanılır", () => {
  const parsed = parseMarkets([
    { t: 4, st: 4, o: [{ n: "1", odd: 1.81 }, { n: "X", odd: 3.25 }, { n: "2", odd: 4.10 }] }
  ]);
  assert.deepEqual({ ...parsed.odds }, expected("1.81", "3.25", "4.10"));
});

test("Handikaplı st=23 ve Kalan Maç st=759 marketleri MS olarak alınmaz", () => {
  const parsed = parseMarkets([
    handicap,
    { t: 4, st: 759, o: [{ n: "1", odd: 2.11 }, { n: "X", odd: 3.14 }, { n: "2", odd: 3.75 }] }
  ]);
  assert.deepEqual({ ...parsed.odds }, expected("", "", ""));
});

test("iki geçerli market kimliği de yoksa MS oranları boş kalır", () => {
  const parsed = parseMarkets([
    { t: 4, st: 14, sov: "0:0", o: [{ n: "1", odd: 2.01 }, { n: "X", odd: 3.01 }, { n: "2", odd: 4.01 }] },
    { t: 2, st: 113, sov: "1:0", o: [{ n: "1", odd: 4.99 }, { n: "X", odd: 3.27 }, { n: "2", odd: 1.38 }] }
  ]);
  assert.deepEqual({ ...parsed.odds }, expected("", "", ""));
});
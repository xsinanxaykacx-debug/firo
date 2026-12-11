import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../dist/oran-merkezi.html", import.meta.url), "utf8");
const start = html.indexOf("function parseIddaaEvent(");
const end = html.indexOf("\nasync function iddaaJson(", start);
assert.ok(start >= 0 && end > start, "parseIddaaEvent kaynakta bulunmalı");

const sandbox = {
  num(value) {
    const number = Number(String(value ?? "").replace(",", "."));
    return Number.isFinite(number) && number > 1 ? number.toFixed(2) : "";
  },
  iddaaCountryName(value) {
    return String(value ?? "");
  }
};
vm.runInNewContext(
  html.slice(start, end) + "\nglobalThis.parseIddaaEvent = parseIddaaEvent;",
  sandbox
);
const parseIddaaEvent = sandbox.parseIddaaEvent;

const event = markets => ({
  sid: 1,
  i: 3372991,
  hn: "Hamburg",
  an: "Schalke 04",
  ci: 1,
  d: Math.floor(Date.UTC(2026, 11, 11, 18, 0) / 1000),
  s: 1,
  sc: { min: 45, ht: { r: 0 }, at: { r: 2 } },
  m: markets
});
const result = markets => parseIddaaEvent(event(markets), new Map());

const handicap = {
  t: 2, st: 113, sov: "1:0",
  o: [{ n: "1", odd: 4.99 }, { n: "0", odd: 3.27 }, { n: "2", odd: 1.38 }]
};
const actualMatchResult = {
  t: 1, st: 2,
  o: [{ n: "1", odd: 15.75 }, { n: "0", odd: 6.29 }, { n: "2", odd: "-" }]
};
const wrongGoals25 = {
  t: 2, st: 101, sov: "2.5",
  o: [{ n: "Alt", odd: 5.75 }, { n: "Üst", odd: 7.30 }]
};
const actualGoals25 = {
  t: 4, st: 20, sov: "2.5",
  o: [{ n: "Alt", odd: 4.24 }, { n: "Üst", odd: "-" }]
};

test("gerçek Maç Sonucu ve Alt/Üst marketleri kimlikleriyle seçilir; handikap marketleri dışarıda kalır", () => {
  const parsed = result([handicap, wrongGoals25, actualMatchResult, actualGoals25]);
  assert.deepEqual(
    { ...parsed.odds },
    { one: "15.75", draw: "6.29", two: "", under: "4.24", over: "" }
  );
  assert.equal(parsed.score, "0-2");
  assert.equal(parsed.label, "45'");
});

test("market sırası değişse de yanlış marketler standart oranları ezemez", () => {
  const first = result([handicap, wrongGoals25, actualMatchResult, actualGoals25]);
  const reordered = result([actualGoals25, actualMatchResult, wrongGoals25, handicap]);
  assert.deepEqual({ ...reordered.odds }, { ...first.odds });
});

test("Maç Sonucu ve 2.5 Alt/Üst seçimlerinden biri kapalıysa açık seçimler korunur", () => {
  const parsed = result([
    { t: 1, st: 2, o: [{ n: "1", odd: 2.10 }, { n: "0", odd: 3.20 }, { n: "2", odd: null }] },
    { t: 4, st: 20, sov: "2.5", o: [{ n: "Alt", odd: 1.85 }, { n: "Üst", odd: null }] }
  ]);
  assert.deepEqual(
    { ...parsed.odds },
    { one: "2.10", draw: "3.20", two: "", under: "1.85", over: "" }
  );
});

test("aynı kimlikte birden fazla market varsa ilk gelen market kullanılır", () => {
  const parsed = result([
    { t: 1, st: 2, o: [{ n: "1", odd: 2.01 }, { n: "X", odd: 3.01 }] },
    { t: 1, st: 2, o: [{ n: "1", odd: 9.01 }, { n: "X", odd: 9.02 }, { n: "2", odd: 9.03 }] },
    { t: 4, st: 20, sov: "2.5", o: [{ n: "Alt", odd: 1.91 }] },
    { t: 4, st: 20, sov: "2.5", o: [{ n: "Alt", odd: 8.91 }, { n: "Üst", odd: 8.92 }] }
  ]);
  assert.deepEqual(
    { ...parsed.odds },
    { one: "2.01", draw: "3.01", two: "", under: "1.91", over: "" }
  );
});

test("Handikaplı Maç Sonucu ve başka Alt/Üst kimlikleri tek başına standart market olarak alınmaz", () => {
  const parsed = result([handicap, wrongGoals25]);
  assert.deepEqual(
    { ...parsed.odds },
    { one: "", draw: "", two: "", under: "", over: "" }
  );
});

test("2.5 Alt/Üst marketinde Üst seçimi doğru okunur", () => {
  const parsed = result([{
    t: 4, st: 20, sov: "2.5",
    o: [{ n: "Alt", odd: 4.24 }, { n: String.fromCharCode(220) + "st", odd: 1.54 }]
  }]);
  assert.deepEqual(
    { ...parsed.odds },
    { one: "", draw: "", two: "", under: "4.24", over: "1.54" }
  );
});

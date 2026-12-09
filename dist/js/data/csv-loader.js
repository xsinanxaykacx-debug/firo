import { showProgress, updateProgress, hideProgress } from "../ui/progress.js";
import { buildIndexes } from "./indexes.js";
import { parseCSVAsync } from "./csv-parser.js";

const CSV_URL = "birlesik.csv";

export let CSV_ROWS = null;
export let CSV_COLS = null;
export let CSV_META = null;

window.CSV_ROWS = null;
window.CSV_COLS = null;
window.CSV_META = null;

export function setCSVRows(rows) { CSV_ROWS = rows; window.CSV_ROWS = rows; }
export function setCSVCols(cols) { CSV_COLS = cols; window.CSV_COLS = cols; }
export function setCSVMeta(meta) { CSV_META = meta; window.CSV_META = meta; }

const CSV_KUTU_MAP = new Map()

const FUTBOL_TANIMA_SUTUNLARI = [
  "Maç Sonucu | 1",
  "Karşılıklı Gol | Var",
  "Toplam Gol Aralığı | 0-1 Gol",
  "İlk Gol | 1",
  "1. Yarı Sonucu | 1",
  "Maç Sonucu ve (2,5) Alt/Üst | 1 ve Alt",
  "(7,5) Korner Alt/Üst | Alt",
  "(1,5) Kart Alt/Üst | Alt"
]

function futbolMacimiMi(row) {
  return FUTBOL_TANIMA_SUTUNLARI.some(baslik =>
    String(row[baslik] ?? "").trim() !== ""
  );
}

function satirSutunDegeriAl(row, anahtar) {
  if (row && Object.prototype.hasOwnProperty.call(row, anahtar)) {
    return row[anahtar];
  }
  const hedef = window.EXOR.score.trLower(anahtar);
  if (row) {
    for (const k of Object.keys(row)) {
      if (window.EXOR.score.trLower(k) === hedef) return row[k];
    }
  }
  return "";
}

function aktifCsvKutulariniAl() {
  const aktifler = [];
  for (const [inputId, baslik] of CSV_KUTU_MAP.entries()) {
    const el = document.getElementById(inputId);
    if (!el) continue;
    const raw = el.value.trim().replace(",", ".");
    if (raw !== "") {
      aktifler.push({
        baslik,
        deger: window.EXOR.score.trLower(raw),
        sayi: parseFloat(raw)
      });
    }
  }
  return aktifler;
}

function veriKapsaminiGoster() {
  const el = document.getElementById("veriKapsami");
  if (!el || !CSV_META) return;
  const guncelleme = CSV_META.guncelleme ? new Date(CSV_META.guncelleme).toLocaleString("tr-TR") : "Sunucu tarihi paylaşmadı";
  const futbolDisiBilgi = CSV_META.futbolDisiKayit ? ` · ${CSV_META.futbolDisiKayit.toLocaleString("tr-TR")} futbol dışı kayıt atlandı` : "";
  el.textContent = `Veri kapsamı: ${CSV_META.toplam.toLocaleString("tr-TR")} futbol maçı · ${CSV_META.gecerliSkor.toLocaleString("tr-TR")} geçerli skor · ${CSV_META.ilkTarih} – ${CSV_META.sonTarih}${futbolDisiBilgi} · Dosya güncellemesi: ${guncelleme}`;
  el.style.display = "block";
}

async function csvYukle() {
  if (CSV_ROWS) return;
  showProgress("CSV yükleniyor...", 100);
  try {
  const res = await fetch(CSV_URL);
  await updateProgress(15, 100, "Dosya indiriliyor...");
  if (!res.ok) throw new Error("CSV yüklenemedi: " + CSV_URL + " (" + res.status + ")");
  const text = await res.text();
  await updateProgress(35, 100, "CSV ayrıştırılıyor...");
  const rows = await parseCSVAsync(text);
  await updateProgress(65, 100, "Kayıtlar hazırlanıyor...");
  if (!rows.length || !rows[0].length) throw new Error("CSV dosyası boş veya başlık satırı okunamadı.");
  setCSVCols(rows[0].map(c => c.trim()));
  window.filtreMatrisiniKur(CSV_COLS);
  const hamKayitlar = rows.slice(1).filter(r => r.length === CSV_COLS.length).map(r => {
    const o = {}; for (let i = 0; i < CSV_COLS.length; i++) o[CSV_COLS[i]] = r[i]; return o;
  });
  setCSVRows(hamKayitlar.filter(futbolMacimiMi));
  await updateProgress(85, 100, "Arama indeksleri oluşturuluyor...");
  buildIndexes(CSV_ROWS, CSV_COLS);
  const futbolDisiKayit = hamKayitlar.length - CSV_ROWS.length;
  const tarihler = CSV_ROWS.map(r => String(r["Tarih"] || "").trim()).filter(Boolean).sort();
  const gecerliSkor = CSV_ROWS.reduce((n, r) => {
    const m = String(r["Skor"] || "").trim().match(/^(\d+)\s*[-–—:]\s*(\d+)$/);
    return n + (m && window.EXOR.score.gecerliGolSkoruMu(Number(m[1]), Number(m[2])) ? 1 : 0);
  }, 0);
  setCSVMeta({ toplam: CSV_ROWS.length, futbolDisiKayit, kaynakToplam: hamKayitlar.length, gecerliSkor, ilkTarih: tarihler[0] || "-", sonTarih: tarihler[tarihler.length - 1] || "-", guncelleme: res.headers.get("Last-Modified") || "" });
  veriKapsaminiGoster();
  await updateProgress(100, 100, "CSV hazırlandı");
  } finally {
    hideProgress();
  }
}

export { csvYukle, futbolMacimiMi, veriKapsaminiGoster, satirSutunDegeriAl, aktifCsvKutulariniAl, CSV_KUTU_MAP, FUTBOL_TANIMA_SUTUNLARI };
export const getCSVRows = () => CSV_ROWS;
export const getCSVCols = () => CSV_COLS;
export const getCSVMeta = () => CSV_META;
window.CSV_KUTU_MAP = CSV_KUTU_MAP;
window.FUTBOL_TANIMA_SUTUNLARI = FUTBOL_TANIMA_SUTUNLARI;

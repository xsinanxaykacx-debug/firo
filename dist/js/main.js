// EXOR Faz 1 — ortak çekirdek ve eski global API köprüleri
import * as stats from "./core/stats.js";
import * as score from "./core/score.js";
import * as dom from "./core/dom.js";
import * as storage from "./core/storage.js";
import * as csvParser from "./data/csv-parser.js";
import * as csvLoader from "./data/csv-loader.js";
import * as archive from "./data/archive.js";

window.EXOR = { ...(window.EXOR || {}), stats, score, dom, storage, csvParser, csvLoader, archive };

// Inline onclick ve klasik script uyumluluğu: Faz 6'ya kadar korunacak.
window.parseCSV = csvParser.parseCSV;
window.parseCSVAsync = csvParser.parseCSVAsync;
window.futbolBaslikMi = csvParser.futbolBaslikMi;
window.HARIC_TUTULAN_SUTUNLAR = csvParser.HARIC_TUTULAN_SUTUNLAR;
window.FUTBOL_CSV_BASLIKLARI = csvParser.FUTBOL_CSV_BASLIKLARI;
window.csvYukle = csvLoader.csvYukle;
window.futbolMacimiMi = csvLoader.futbolMacimiMi;
window.veriKapsaminiGoster = csvLoader.veriKapsaminiGoster;
window.satirSutunDegeriAl = csvLoader.satirSutunDegeriAl;
window.aktifCsvKutulariniAl = csvLoader.aktifCsvKutulariniAl;
window.arsivTablosunuYukle = archive.arsivTablosunuYukle;
window.arsivFiltreleriniTemizle = archive.arsivFiltreleriniTemizle;
window.arsivCSVIndir = archive.arsivCSVIndir;
window.arsivSayfaDegistir = archive.arsivSayfaDegistir;

window.skorNormalize = score.skorNormalize;
window.skorSonucKodu = score.skorSonucKodu;
window.skorGolBilgisi = score.skorGolBilgisi;
window.gecerliGolSkoruMu = score.gecerliGolSkoruMu;
window.skorParcala = score.skorParcala;
window.sonucKodu = score.skorSonucKodu;
window.trLower = score.trLower;
window.customRound = stats.customRound;
window.wilsonAltSiniri = stats.wilsonLower;
window.wilsonAraligi = stats.wilsonInterval;

console.info("[EXOR] core modülleri yüklendi");

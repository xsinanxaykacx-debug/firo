// EXOR Faz 1 — ortak çekirdek ve eski global API köprüleri
import * as stats from "./core/stats.js";
import * as score from "./core/score.js";
import * as dom from "./core/dom.js";
import * as storage from "./core/storage.js";
import * as csvParser from "./data/csv-parser.js";
import * as csvLoader from "./data/csv-loader.js";
import * as archive from "./data/archive.js";
import * as filterMatrix from "./filters/matrix.js";
import * as filterSaved from "./filters/saved.js";

window.EXOR = { ...(window.EXOR || {}), stats, score, dom, storage, csvParser, csvLoader, archive, filterMatrix, filterSaved };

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
filterMatrix.setCSVKutuMap(csvLoader.CSV_KUTU_MAP);
window.CSV_KUTU_MAP = filterMatrix.CSV_KUTU_MAP;
window.filtreMatrisiniKur = filterMatrix.filtreMatrisiniKur;
window.aktifCsvKutulariniAl = filterMatrix.aktifCsvKutulariniAl;
window.kategoriToggle = filterMatrix.kategoriToggle;
window.tumKategorileriAcKapat = filterMatrix.tumKategorileriAcKapat;
window.tumMarketTikleriniSec = filterMatrix.tumMarketTikleriniSec;
window.tumMarketTikleriniTemizle = filterMatrix.tumMarketTikleriniTemizle;
window.isaretliMarketleriTemizle = filterMatrix.isaretliMarketleriTemizle;
window.ustFiltreleriTemizle = filterMatrix.ustFiltreleriTemizle;
window.ORAN_CEKIM_MARKETLERI = filterMatrix.ORAN_CEKIM_MARKETLERI;
window.FUTBOL_CSV_BASLIKLARI = filterMatrix.FUTBOL_CSV_BASLIKLARI;
window.HARIC_TUTULAN_SUTUNLAR = filterMatrix.HARIC_TUTULAN_SUTUNLAR;
window.futbolBaslikMi = filterMatrix.futbolBaslikMi;
window.kayitliFiltreleriOku = filterSaved.kayitliFiltreleriOku;
window.kayitliFiltreyiBul = filterSaved.kayitliFiltreyiBul;
window.kayitliFiltreDurumunuTopla = filterSaved.kayitliFiltreDurumunuTopla;
window.kayitliFiltreListesiniGuncelle = filterSaved.kayitliFiltreListesiniGuncelle;
window.kayitliFiltreKaydet = filterSaved.kayitliFiltreKaydet;
window.kayitliFiltreUygula = filterSaved.kayitliFiltreUygula;
window.kayitliFiltreSil = filterSaved.kayitliFiltreSil;
Object.defineProperty(window, "AKTIF_KAYITLI_FILTR", { configurable: true, get: () => filterSaved.AKTIF_KAYITLI_FILTR, set: value => filterSaved.setAktifKayitliFiltre(value) });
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

// EXOR Faz 1 — ortak çekirdek ve eski global API köprüleri
import * as stats from "./core/stats.js";
import * as score from "./core/score.js";
import * as dom from "./core/dom.js";
import * as storage from "./core/storage.js";
import * as csvParser from "./data/csv-parser.js";
import * as csvLoader from "./data/csv-loader.js";
import { buildIndexes, queryCandidates } from "./data/indexes.js";
import * as archive from "./data/archive.js?v=20261210-27";
import * as filterMatrix from "./filters/matrix.js";
import * as filterSaved from "./filters/saved.js";
import * as filterPresets from "./filters/presets.js";
import * as scraper from "./mackolik/scraper.js";
import * as bulletin from "./mackolik/bulletin.js?v=20261210-1";
import * as analysisGroups from "./analysis/groups.js";
import * as analysisCompare from "./analysis/compare.js";
import * as analysisMatcher from "./analysis/matcher.js?v=20261209-1";
import * as analysisStepped from "./analysis/stepped.js?v=20261209-2";
import * as analysisRecommendations from "./analysis/recommendations.js";
import * as uiCards from "./ui/render-cards.js";
import * as uiTable from "./ui/render-table.js";
import * as uiDashboard from "./ui/render-dashboard.js";
import * as uiHistory from "./ui/render-history.js";
import { enableSwipe } from "./ui/swipe.js";
import * as uiTheme from "./ui/theme.js";
import { eslestir } from "./analysis/eslestir.js?v=20261210-1";
import { initForwardValidationPanel } from "./analysis/forward-validation-ui.js?v=20261209-7";
import { initArchiveTools } from "./data/archive-import.js?v=20261210-27";
import { createArchiveDatabase, compareArchiveQuery, getArchiveDatabaseMeta, queryArchiveSql, queryArchiveByFilters } from "./data/sqlite.js";
import { analyzeArchiveQuality, isMissingOddsRow } from "./data/archive-quality.js";

window.EXOR = { ...(window.EXOR || {}), stats, score, dom, storage, csvParser, csvLoader, archive, filterMatrix, filterSaved, filterPresets, scraper, bulletin, analysisGroups, analysisCompare, analysisMatcher, analysisStepped, analysisRecommendations };

// Inline onclick ve klasik script uyumluluğu: Faz 6'ya kadar korunacak.
window.parseCSV = csvParser.parseCSV;
window.parseCSVAsync = csvParser.parseCSVAsync;
window.futbolBaslikMi = csvParser.futbolBaslikMi;
window.HARIC_TUTULAN_SUTUNLAR = csvParser.HARIC_TUTULAN_SUTUNLAR;
window.FUTBOL_CSV_BASLIKLARI = csvParser.FUTBOL_CSV_BASLIKLARI;
window.csvYukle = csvLoader.csvYukle;
window.buildIndexes = buildIndexes;
window.queryCandidates = queryCandidates;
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
window.PRESETS = filterPresets.PRESETS;
window.applyPreset = filterPresets.applyPreset;
window.saveCustomPreset = filterPresets.saveCustomPreset;
window.applyCustomPreset = filterPresets.applyCustomPreset;
window.initPresetBar = filterPresets.initPresetBar;
window.kayitliFiltreUygula = filterSaved.kayitliFiltreUygula;
window.kayitliFiltreSil = filterSaved.kayitliFiltreSil;
Object.defineProperty(window, "AKTIF_KAYITLI_FILTR", { configurable: true, get: () => filterSaved.AKTIF_KAYITLI_FILTR, set: value => filterSaved.setAktifKayitliFiltre(value) });
window.referansCek = scraper.referansCek;
window.durumMesajiGoster = scraper.durumMesajiGoster;
window.takimAdiTemizle = scraper.takimAdiTemizle;
window.takimIsimleriniAyikla = scraper.takimIsimleriniAyikla;
window.referansMacOzetiAyikla = scraper.referansMacOzetiAyikla;
window.referansOzetGoster = scraper.referansOzetGoster;
window.mackolikProxyJson = scraper.mackolikProxyJson;
window.mackolikTarihFormatla = scraper.mackolikTarihFormatla;
window.mackolikSayi = scraper.mackolikSayi;
window.mackolikTopluOranOku = bulletin.mackolikTopluOranOku;
window.mackolikTopluXlsxIndir = bulletin.mackolikTopluXlsxIndir;
window.mackolikSatirMaciniHazirla = bulletin.mackolikSatirMaciniHazirla;
window.mackolikSaatNormalize = bulletin.mackolikSaatNormalize;
window.mackolikBultenFiltreleriniKur = bulletin.mackolikBultenFiltreleriniKur;
window.mackolikBulteniniGoster = bulletin.mackolikBulteniniGoster;
window.mackolikBulteniniCek = bulletin.mackolikBulteniniCek;
window.mackolikCanliGuncellemeyiDegistir = bulletin.mackolikCanliGuncellemeyiDegistir;
window.mackolikBultenSecimDegistir = bulletin.mackolikBultenSecimDegistir;
window.mackolikBultenMaciniSec = bulletin.mackolikBultenMaciniSec;
window.mackolikSecilenleriTopluAnalizEt = bulletin.mackolikSecilenleriTopluAnalizEt;
window.mackolikTopluAnalizTemizle = bulletin.mackolikTopluAnalizTemizle;

window.arsivTablosunuYukle = archive.arsivTablosunuYukle;
window.arsivFiltreleriniTemizle = archive.arsivFiltreleriniTemizle;
window.arsivCSVIndir = archive.arsivCSVIndir;
window.arsivSayfaDegistir = archive.arsivSayfaDegistir;
window.exorArchiveQuality = analyzeArchiveQuality;
window.exorIsMissingOddsRow = isMissingOddsRow;
window.exorSQLiteMeta = getArchiveDatabaseMeta;
window.exorQueryArchiveSql = queryArchiveSql;
window.exorQueryArchiveByFilters = queryArchiveByFilters;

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

// Faz 5: analiz mod�lleri ve klasik inline onclick uyumluluk k�pr�leri.
window.cols = analysisGroups.cols;
window.gruplar = analysisGroups.gruplar;
window.ORAN_SUTUNLARI = analysisGroups.ORAN_SUTUNLARI;
window.FUTBOL_TANIMA_SUTUNLARI = analysisGroups.FUTBOL_TANIMA_SUTUNLARI;
Object.defineProperty(window, "aktifGruplar", { configurable: true, get: () => analysisGroups.aktifGruplar });
window.ortakOranAnalizi = analysisMatcher.ortakOranAnalizi;
window.aktifCsvKutulariniAl = analysisMatcher.aktifCsvKutulariniAl;
window.temelUygun = analysisMatcher.temelUygun;
window.alanEslesiyorMu = analysisMatcher.alanEslesiyorMu;
window.oranUygunMu = analysisMatcher.oranUygunMu;
window.sayiAl = analysisMatcher.sayiAl;
window.skorAl = analysisMatcher.skorAl;
window.golAraligi = analysisMatcher.golAraligi;
window.altSinir = analysisMatcher.altSinir;
window.ustSinir = analysisMatcher.ustSinir;
window.marjdanArindirilmisOlasiliklar = analysisMatcher.marjdanArindirilmisOlasiliklar;
window.oranFarki = analysisMatcher.oranFarki;
window.altKombinasyonlariTara = analysisStepped.altKombinasyonlariTara;
window.kayitSonucuOlustur = analysisStepped.kayitSonucuOlustur;
Object.defineProperty(window, "kademeliSonuclar", { configurable: true, get: () => analysisStepped.kademeliSonuclar });
Object.defineProperty(window, "arsivSatirlari", { configurable: true, get: () => analysisStepped.arsivSatirlari });
Object.defineProperty(window, "arsivTekil", { configurable: true, get: () => analysisStepped.arsivTekil });
window.tekilMarketEslestirmeleri = analysisRecommendations.tekilMarketEslestirmeleri;
window.onerileriHavuzaEkle = analysisRecommendations.onerileriHavuzaEkle;
Object.defineProperty(window, "grupByKey", { configurable: true, get: () => analysisStepped.grupByKey });
Object.defineProperty(window, "oranIndeksleri", { configurable: true, get: () => analysisStepped.oranIndeksleri });
window.beklenenSonuc = analysisStepped.beklenenSonuc;
window.kesisim = analysisStepped.kesisim;
window.kademeliMacKimligi = analysisStepped.kademeliMacKimligi;
window.normMacKey = analysisStepped.normMacKey;
window.taraMarketKombinasyonlari = analysisStepped.taraMarketKombinasyonlari;

// Faz 6: UI render mod?lleri ve klasik inline onclick uyumluluk k?pr?leri.
window.EXOR = { ...(window.EXOR || {}), uiCards, uiTable, uiDashboard, uiHistory, uiTheme };
window.kartlariGoster = uiCards.kartlariGoster;
window.firoMarketTone = uiCards.firoMarketTone;
window.firoProbabilityTone = uiCards.firoProbabilityTone;
window.cizSayfa = uiTable.cizSayfa;
window.sayfaDegistir = uiTable.sayfaDegistir;
window.enableSwipe = enableSwipe;
window.sutunSirala = uiTable.sutunSirala;
window.compareMatches = analysisCompare.compareMatches;
window.renderComparePanel = analysisCompare.renderComparePanel;
window.kartFiltrele = uiTable.kartFiltrele;
window.kartFiltreSifirla = uiTable.kartFiltreSifirla;
window.satirKartFiltreyeUygunMu = uiTable.satirKartFiltreyeUygunMu;
window.istatistikKutulariniRenklendir = uiTable.istatistikKutulariniRenklendir;
window.oranRenkSinifiBul = uiTable.oranRenkSinifiBul;
window.temizle = () => {
  uiTable.temizle();
  bulletin.mackolikBultenSecimleriniTemizle();
};
window.eslesenMaclariTemizle = uiTable.eslesenMaclariTemizle;
window.indirCSV = uiTable.indirCSV;
window.analizPaneliniGuncelle = uiDashboard.analizPaneliniGuncelle;
window.hesaplaIstatistik = uiDashboard.hesaplaIstatistik;
window.analizOzetiniTemizle = uiDashboard.analizOzetiniTemizle;
window.exorPerformansRaporunuGuncelle = uiDashboard.exorPerformansRaporunuGuncelle;
window.oranFrekansiniGoster = uiDashboard.oranFrekansiniGoster;
window.drawBars = uiDashboard.drawBars;
window.veriKapsaminiGoster = uiDashboard.veriKapsaminiGoster;
window.exorAnalizGecmisiniOku = uiHistory.exorAnalizGecmisiniOku;
window.exorAnalizGecmisiniDiskeYaz = uiHistory.exorAnalizGecmisiniDiskeYaz;
window.exorAnalizGecmisiSil = uiHistory.exorAnalizGecmisiSil;
window.exorAnalizDurumunuTopla = uiHistory.exorAnalizDurumunuTopla;
window.exorAnalizGecmisiniDiskeYaz = uiHistory.exorAnalizGecmisiniDiskeYaz;
window.exorAnalizGecmisiniCiz = uiHistory.exorAnalizGecmisiniCiz;
window.exorAnalizTopluGecmisineEkle = uiHistory.exorAnalizTopluGecmisineEkle;
window.exorAnalizGecmisineEkle = uiHistory.exorAnalizGecmisineEkle;
window.exorAnalizGecmisiniTekrarla = uiHistory.exorAnalizGecmisiniTekrarla;
window.exorAnalizGecmisiSil = uiHistory.exorAnalizGecmisiSil;
window.exorAnalizGecmisiniTemizle = uiHistory.exorAnalizGecmisiniTemizle;
window.exorAnalizDurumunuTopla = uiHistory.exorAnalizDurumunuTopla;
Object.defineProperties(window,{EXOR_ANALIZ_GECMISI_KEY:{configurable:true,value:uiHistory.EXOR_ANALIZ_GECMISI_KEY},EXOR_ANALIZ_GECMISI_CACHE:{configurable:true,get:()=>uiHistory.EXOR_ANALIZ_GECMISI_CACHE,set:value=>{uiHistory.EXOR_ANALIZ_GECMISI_CACHE=value;}}});
window.temaDegistir = uiTheme.temaDegistir;
window.temaUygula = uiTheme.temaUygula;
let initialThemePreference="light";
try { initialThemePreference=localStorage.getItem("exor-theme") || localStorage.getItem("oranEsle?tiriciTema") || "light"; } catch (_) {}
uiTheme.temaUygula(initialThemePreference === "dark");

// Faz 7: e?le?tirme mod?l? i?in klasik onclick k?pr?s?.
window.eslestir = eslestir;

const resultTableSwipeTarget = document.querySelector("#sonucTablosu")?.closest(".table-wrap");
if (resultTableSwipeTarget) enableSwipe(
  resultTableSwipeTarget,
  () => { const total = Math.ceil((window.GORUNEN_ESLESENLER?.length || 0) / (window.SAYFA_BASI || 25)) || 1; if (window.GUNCEL_SAYFA < total) uiTable.sayfaDegistir(1); },
  () => { if (window.GUNCEL_SAYFA > 1) uiTable.sayfaDegistir(-1); }
);
initForwardValidationPanel(document.getElementById("ovForwardTest"));
initArchiveTools();
const sqliteBuildButton = document.getElementById("archiveSqliteBuild");
const sqliteStatus = document.getElementById("archiveSqliteStatus");
sqliteBuildButton?.addEventListener("click", async () => {
  if (!Array.isArray(csvLoader.CSV_ROWS) || !Array.isArray(csvLoader.CSV_COLS)) { if (sqliteStatus) sqliteStatus.textContent = "Önce arşivi yükleyin."; return; }
  sqliteBuildButton.disabled = true;
  if (sqliteStatus) sqliteStatus.textContent = "SQLite hazırlanıyor: " + csvLoader.CSV_ROWS.length.toLocaleString("tr-TR") + " maç aktarılacak. Bu işlem bellek kullanır.";
  try {
    const meta = await createArchiveDatabase(csvLoader.CSV_ROWS, csvLoader.CSV_COLS, (done,total) => { if (sqliteStatus && (done === total || done % 10000 === 0)) sqliteStatus.textContent = "SQLite aktarımı: " + done.toLocaleString("tr-TR") + " / " + total.toLocaleString("tr-TR"); });
    const sampleLeague = csvLoader.CSV_ROWS.find(row => row["Lig/Sezon"]?.trim())?.["Lig/Sezon"] || "";
    const benchmark = compareArchiveQuery(csvLoader.CSV_ROWS, sampleLeague ? { league: sampleLeague } : {});
    if (sqliteStatus) sqliteStatus.textContent = "SQLite hazır · " + meta.rowCount.toLocaleString("tr-TR") + " maç · " + meta.columnCount + " kolon · " + meta.durationMs.toFixed(0) + " ms kurulum. Kontrol: CSV " + benchmark.csvCount + " / SQLite " + benchmark.sqliteCount + " (" + (benchmark.equal ? "eşleşiyor" : "FARK VAR") + "). Sorgu süresi: CSV " + benchmark.csvDurationMs.toFixed(2) + " ms / SQLite " + benchmark.sqliteDurationMs.toFixed(2) + " ms.";
  } catch (error) {
    if (sqliteStatus) sqliteStatus.textContent = "SQLite oluşturulamadı: " + (error?.message || error);
  } finally { sqliteBuildButton.disabled = false; }
});
document.getElementById("archiveMissingOddsOnly")?.addEventListener("change", () => archive.arsivFiltreleVeCiz());
filterPresets.initPresetBar();

// A dedicated copy of this page owns long-running bulk analysis so navigation
// in the original tab cannot tear down the analysis loop.
if (new URLSearchParams(window.location.search).get("bulkRunner") === "1") {
  document.title = "EXOR | Arka Plan Toplu Analiz";
  (async () => {
    const jobKey = "exor_bulk_analysis_job_v1";
    const status = document.getElementById("bulkStatus");
    try {
      const rawJob = localStorage.getItem(jobKey);
      if (!rawJob) throw new Error("Başlatılmış toplu analiz işi bulunamadı.");
      const job = JSON.parse(rawJob);
      if (job.version !== 1 || !Array.isArray(job.matches) || !job.matches.length) {
        throw new Error("Toplu analiz işi geçersiz veya boş.");
      }

      bulletin.setMackolikBultenMaclari(job.matches);
      bulletin.setMackolikSeciliMaclar(new Set((job.matchIds || []).map(String)));
      const refIds = new Set(job.refCheckIds || []);
      document.querySelectorAll(".ref-check").forEach(box => {
        box.checked = refIds.has(box.id);
      });
      const marketKeys = new Set(job.marketKeys || []);
      document.querySelectorAll(".market-fetch-check").forEach(box => {
        box.checked = marketKeys.has(box.dataset.marketId);
      });

      const banner = document.createElement("div");
      banner.className = "card";
      banner.setAttribute("role", "status");
      banner.style.margin = "12px auto";
      banner.style.maxWidth = "1200px";
      banner.textContent = "Arka plan toplu analiz sekmesi · " + job.matches.length +
        " maç sırayla analiz edilecek. Bu sekmeyi kapatmayın; diğer sekmelerde gezinmeye devam edebilirsiniz.";
      document.querySelector(".app-shell")?.prepend(banner);

      if (status) status.textContent = "Arka plan toplu analiz başlatılıyor · " + job.matches.length + " maç";
      await bulletin.mackolikSecilenleriTopluAnalizEt();
    } catch (error) {
      if (status) status.textContent = "Arka plan toplu analiz başlatılamadı: " + error.message;
      console.error("[EXOR] Arka plan toplu analiz hatası:", error);
    }
  })();
}

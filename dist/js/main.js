// EXOR Faz 1 — ortak çekirdek ve eski global API köprüleri
import * as stats from "./core/stats.js";
import * as score from "./core/score.js";
import * as dom from "./core/dom.js";
import * as storage from "./core/storage.js";

window.EXOR = { ...(window.EXOR || {}), stats, score, dom, storage };

// Inline onclick ve klasik script uyumluluğu: Faz 6'ya kadar korunacak.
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

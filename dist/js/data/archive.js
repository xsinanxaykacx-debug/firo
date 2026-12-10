import { CSV_ROWS, CSV_COLS, csvYukle } from "./csv-loader.js";
import { isMissingOddsRow } from "./archive-quality.js";

let ARSIV_FILTRI = {};
let ARSIV_SIRALAMA = "";
let ARSIV_SIRALAMA_YON = 1;
let ARSIV_SAYFA = 1;
const ARSIV_SAYFA_BOYUTU = 500;
let ARSIV_GORUNEN = [];
let ARSIV_FILTER_TIMER = null;
const EXOR_ARCHIVE_STATE_KEY = "exor_archive_view_v1";

function arsivDurumunuKaydet(){
  try{localStorage.setItem(EXOR_ARCHIVE_STATE_KEY,JSON.stringify({open:true,filters:ARSIV_FILTRI,sort:ARSIV_SIRALAMA,sortDir:ARSIV_SIRALAMA_YON,page:ARSIV_SAYFA}));}catch(_){}
}

function arsivDurumunuGeriYukle(){
  try{const v=JSON.parse(localStorage.getItem(EXOR_ARCHIVE_STATE_KEY)||"null");if(v&&v.open){ARSIV_FILTRI=v.filters&&typeof v.filters==="object"?v.filters:{};ARSIV_SIRALAMA=String(v.sort||"");ARSIV_SIRALAMA_YON=Number(v.sortDir)||1;ARSIV_SAYFA=Math.max(1,Number(v.page)||1);return true;}}catch(_){}
  return false;
}

async function arsivTablosunuYukle(){
  const btn=document.getElementById("arsivYukleBtn");
  const info=document.getElementById("arsivBilgi");
  if(btn){btn.disabled=true;btn.textContent="Arşiv yükleniyor…";}
  try{
    arsivDurumunuGeriYukle();
    arsivDurumunuKaydet();
    await csvYukle();
    if(typeof window.exorArsivDenetiminiGuncelle==="function") window.exorArsivDenetiminiGuncelle();
    arsivFiltreSatiriniKur();
    arsivFiltreleVeCiz();
  }catch(e){
    info.textContent="Arşiv yüklenemedi: "+(e?.message||e);
  }finally{
    if(btn){btn.disabled=false;btn.textContent="Arşivi Yenile";}
  }
}

function arsivFiltreSatiriniKur(){
  const area=document.getElementById("arsivTabloAlani");
  if(!area||!Array.isArray(CSV_COLS)||!CSV_ROWS)return;
  const table=document.createElement("table");
  table.id="arsivVeriTablosu";
  const thead=document.createElement("thead");
  const head=document.createElement("tr");
  CSV_COLS.forEach((col,i)=>{
    const th=document.createElement("th");
    th.textContent=col+" ↕";
    th.title="Sıralamak için tıkla";
    th.addEventListener("click",()=>arsivSirala(col));
    head.appendChild(th);
  });
  thead.appendChild(head);
  const filters=document.createElement("tr");
  filters.className="archive-filter-row";
  CSV_COLS.forEach(col=>{
    const th=document.createElement("th");
    const input=document.createElement("input");
    input.type="search";input.className="archive-filter";
    input.placeholder="Filtrele…";input.setAttribute("aria-label",col+" filtresi");
    input.dataset.column=col;
    input.value=ARSIV_FILTRI[col]||"";
    input.addEventListener("input",()=>{
      ARSIV_FILTRI[col]=input.value;
      ARSIV_SAYFA=1;
      arsivDurumunuKaydet();
      clearTimeout(ARSIV_FILTER_TIMER);
      ARSIV_FILTER_TIMER=setTimeout(arsivFiltreleVeCiz,160);
    });
    th.appendChild(input);filters.appendChild(th);
  });
  thead.appendChild(filters);
  const tbody=document.createElement("tbody");
  table.append(thead,tbody);
  area.replaceChildren(table);
}

function arsivFiltreleVeCiz(){
  if(!CSV_ROWS||!CSV_COLS)return;
  const filters=Object.entries(ARSIV_FILTRI).filter(([,v])=>String(v||"").trim());
  const missingOnly = Boolean(document.getElementById("archiveMissingOddsOnly")?.checked);
  let rows=CSV_ROWS.filter(row=>(!missingOnly || isMissingOddsRow(row)) && filters.every(([col,raw])=>{
    const value=String(row[col]??"").toLocaleLowerCase("tr-TR");
    const q=String(raw).trim().toLocaleLowerCase("tr-TR");
    const numeric=q.match(/^(>=|<=|>|<|=)\s*(-?\d+(?:[.,]\d+)?)$/);
    if(numeric){
      const n=Number(value.replace(",","."));
      const target=Number(numeric[2].replace(",","."));
      if(!Number.isFinite(n))return false;
      if(numeric[1]===">")return n>target;
      if(numeric[1]===">=")return n>=target;
      if(numeric[1]==="<")return n<target;
      if(numeric[1]==="<=")return n<=target;
      return n===target;
    }
    return value.includes(q);
  }));
  if(ARSIV_SIRALAMA){
    const col=ARSIV_SIRALAMA,dir=ARSIV_SIRALAMA_YON;
    rows=rows.slice().sort((a,b)=>{
      const av=String(a[col]??""),bv=String(b[col]??"");
      const an=Number(av.replace(",",".")),bn=Number(bv.replace(",","."));
      if(av.trim()&&bv.trim()&&Number.isFinite(an)&&Number.isFinite(bn))return (an-bn)*dir;
      return av.localeCompare(bv,"tr-TR",{numeric:true,sensitivity:"base"})*dir;
    });
  }
  ARSIV_GORUNEN=rows;
  const total=rows.length,pages=Math.max(1,Math.ceil(total/ARSIV_SAYFA_BOYUTU));
  ARSIV_SAYFA=Math.min(ARSIV_SAYFA,pages);
  const start=(ARSIV_SAYFA-1)*ARSIV_SAYFA_BOYUTU;
  const tbody=document.querySelector("#arsivVeriTablosu tbody");
  if(!tbody)return;
  const frag=document.createDocumentFragment();
  rows.slice(start,start+ARSIV_SAYFA_BOYUTU).forEach(row=>{
    const tr=document.createElement("tr");
    CSV_COLS.forEach(col=>{const td=document.createElement("td");td.textContent=row[col]??"";tr.appendChild(td);});
    frag.appendChild(tr);
  });
  tbody.replaceChildren(frag);
  document.getElementById("arsivBilgi").textContent=
    "Tüm arşiv: "+CSV_ROWS.length.toLocaleString("tr-TR")+" maç · Filtre sonucu: "+total.toLocaleString("tr-TR")+" maç · "+CSV_COLS.length+" kolon · Sayfada "+Math.min(ARSIV_SAYFA_BOYUTU,total)+" satır";
  const pager=document.getElementById("arsivSayfalama");
  pager.hidden=total<=ARSIV_SAYFA_BOYUTU;
  document.getElementById("arsivSayfaBilgi").textContent="Sayfa "+ARSIV_SAYFA+" / "+pages;
  pager.querySelector("button:first-child").disabled=ARSIV_SAYFA===1;
  pager.querySelector("button:last-child").disabled=ARSIV_SAYFA===pages;
}

function arsivSirala(col){
  if(ARSIV_SIRALAMA===col)ARSIV_SIRALAMA_YON*=-1;
  else{ARSIV_SIRALAMA=col;ARSIV_SIRALAMA_YON=1;}
  arsivDurumunuKaydet();
  arsivFiltreleVeCiz();
}

function arsivSayfaDegistir(dir){ARSIV_SAYFA+=dir;arsivDurumunuKaydet();arsivFiltreleVeCiz();}

function arsivFiltreleriniTemizle(){
  ARSIV_FILTRI={};ARSIV_SAYFA=1;arsivDurumunuKaydet();
  document.querySelectorAll("#arsivTablosu .archive-filter").forEach(input=>input.value="");
  const missingOnly=document.getElementById("archiveMissingOddsOnly");if(missingOnly)missingOnly.checked=false;
  if(CSV_ROWS)arsivFiltreleVeCiz();
}

function arsivCSVIndir(){
  if(!ARSIV_GORUNEN.length){alert("Aktarılacak maç yok.");return;}
  const esc=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
  const lines=[CSV_COLS.map(esc).join(";")];
  for(const row of ARSIV_GORUNEN)lines.push(CSV_COLS.map(col=>esc(row[col])).join(";"));
  const blob=new Blob(["\uFEFF"+lines.join("\n")],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download="firo_tarihsel_arsiv_filtrelenmis.csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export { arsivTablosunuYukle, arsivFiltreleriniTemizle, arsivCSVIndir, arsivSayfaDegistir, arsivDurumunuKaydet, arsivDurumunuGeriYukle, arsivFiltreSatiriniKur, arsivFiltreleVeCiz, arsivSirala };
try { const savedArchive = JSON.parse(localStorage.getItem(EXOR_ARCHIVE_STATE_KEY) || "null"); if (savedArchive && savedArchive.open) setTimeout(() => arsivTablosunuYukle(), 0); } catch (_) {}

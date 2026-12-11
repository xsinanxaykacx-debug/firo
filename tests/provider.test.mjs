import test from "node:test";
import assert from "node:assert/strict";
const stamp = Math.floor(Date.UTC(2026,0,5,12,30)/1000);
const event = (id, overrides={}) => ({sid:1,i:id,hn:"Ev "+id,an:"Dep "+id,ci:10,d:stamp,s:0,mbc:3,m:[],...overrides});
let calls=[];
globalThis.fetch=async url=>{
 calls.push(String(url));
 const path=new URL(String(url),"http://localhost").searchParams.get("path")||"";
 let data;
 if(path.includes("/competitions")) data=[{i:10,n:"Süper Lig",cid:"TR"}];
 else if(path.includes("/events?st=1&type=0")) data={events:[event(1),event(2,{sid:2}),event(3,{i:0}),event(4,{hn:""})]};
 else if(path.includes("/events?st=1&type=1")) data={events:[event(1,{s:1,hn:"Canlı Ev"}),event(5,{s:0}),event(6,{s:1})]};
 else if(path.includes("/event/77")) data={event:event(77)};
 else if(path.includes("/event/78")) data={event:{sid:0}};
 else return {ok:false,status:503,json:async()=>({})};
 return {ok:true,json:async()=>({isSuccess:true,data})};
};
const provider=await import("../dist/js/iddaa/provider.js");
test("fetchBulletin bülteni normalize eder, canlı tekrarı seçer ve tarihi filtreler",async()=>{
 provider.clearCache(); const rows=await provider.fetchBulletin();
 assert.equal(rows.length,2); const live=rows.find(row=>row.id==="1");
 assert.equal(live.live,true);assert.equal(live.home,"Canlı Ev");assert.equal(live.league,"Süper Lig");assert.equal(live.source,"iddaa.com");
 const d=new Date(stamp*1000);const date=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
 assert.equal((await provider.fetchBulletin({date})).length,2);assert.equal((await provider.fetchBulletin({date:"2026-01-06"})).length,0);
});
test("fetchEvent detayı cache eder ve geçersiz maçta hata verir",async()=>{
 provider.clearCache();const before=calls.length;const first=await provider.fetchEvent(77);const second=await provider.fetchEvent("77");
 assert.equal(first,second);assert.equal(first.id,"77");assert.equal(first.home,"Ev 77");
 assert.equal(calls.length-before,1);
 await assert.rejects(()=>provider.fetchEvent(78),/maç detayı bulunamadı/);
});
test("başarısız HTTP ve API hata yanıtları reddedilir",async()=>{
 const old=globalThis.fetch;
 globalThis.fetch=async()=>({ok:false,status:502,json:async()=>({})});
 await assert.rejects(()=>provider.fetchBulletin(),/HTTP 502/);
 globalThis.fetch=async()=>({ok:true,json:async()=>({isSuccess:false,message:"bakım"})});
 await assert.rejects(()=>provider.fetchBulletin(),/bakım/);
 globalThis.fetch=old;
});
test("normalizeMarkets bütün desteklenen market tiplerini ve geçersiz oranları işler",async()=>{
 const markets=[
  {t:1,st:1,o:[{n:"1",odd:1.85},{n:"0",odd:3.2},{n:"2",odd:4.1},{n:"?",odd:2.0}]},
  {t:2,st:101,sov:"2.5",o:[{n:"Alt",odd:1.75},{n:"Üst",odd:1.95}]},
  {t:2,st:60,sov:"0.5",o:[{n:"Alt",odd:1.45},{n:"Üst",odd:2.5}]},
  {t:2,st:89,o:[{n:"Var",odd:1.8},{n:"Yok",odd:2.1}]},
  {t:2,st:88,o:[{n:"1",odd:2},{n:"0",odd:2.8},{n:"2",odd:3.5}]},
  {t:2,st:90,o:[{n:"1 / 1",odd:5.5}]},
  {t:2,st:4,o:[{n:"0-1 gol",odd:3.2},{n:"2-3 gol",odd:2.1},{n:"4-5 gol",odd:4.2},{n:"6+ gol",odd:8}]},
  {t:1,st:1,o:[{n:"1",odd:1},{n:"2",odd:10000},{n:"0",odd:"bad"}]}
 ];
 globalThis.fetch=async url=>({ok:true,json:async()=>({isSuccess:true,data:{event:{sid:1,i:88,hn:"A",an:"B",ci:10,d:stamp,s:0,m:markets}}})});
 provider.clearCache();const result=await provider.fetchEvent(88);
 assert.deepEqual(result.odds,{MS1:"1.85",MSX:"3.20",MS2:"4.10",A25Alt:"1.75",A25Ust:"1.95",IY05Alt:"1.45",IY05Ust:"2.50",KGVar:"1.80",KGYok:"2.10",IY1:"2.00",IYX:"2.80",IY2:"3.50",IYMS11:"5.50",TGA01:"3.20",TGA23:"2.10",TGA45:"4.20",TGA6:"8.00"});
});
test("seçilen 11 Aralık bülteninde 13 Aralık maçları bulunmaz",async()=>{
 const day11=Math.floor(Date.UTC(2026,11,11,12,0)/1000);
 const day13=Math.floor(Date.UTC(2026,11,13,12,0)/1000);
 const originalFetch=globalThis.fetch;
 globalThis.fetch=async url=>{
  const path=new URL(String(url),"http://localhost").searchParams.get("path")||"";
  let data;
  if(path.includes("/competitions")) data=[{i:10,n:"Süper Lig",cid:"TR"}];
  else if(path.includes("/events?st=1&type=0")) data={events:[event(11,{d:day11}),event(13,{d:day13})]};
  else if(path.includes("/events?st=1&type=1")) data={events:[]};
  else return {ok:false,status:404,json:async()=>({})};
  return {ok:true,json:async()=>({isSuccess:true,data})};
 };
 try {
  provider.clearCache();
  const rows=await provider.fetchBulletin({date:"2026-12-11"});
  assert.deepEqual(rows.map(row=>row.id),["11"]);
  assert.equal(rows[0].date,"11/12/2026");
 } finally { globalThis.fetch=originalFetch; provider.clearCache(); }
});

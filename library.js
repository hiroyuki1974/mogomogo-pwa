'use strict';
const MB=(()=>{
 const DB='mogomogo-independent-v1'; let db,active,activeIndex;
 const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const done=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no(t.error||Error('保存が中断されました'));t.onerror=()=>no(t.error)});
 async function open(){if(db)return db;let r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('meta')};db=await req(r);return db;}
 async function get(store,key){return req((await open()).transaction(store).objectStore(store).get(key));}
 async function init(){active=await get('meta','active');activeIndex=active?await get('files',active+':@index'):null;return active;}
 async function read(path){const p=decodeURIComponent(path);if(!active||! /^(data\/[^/]+\.json|audio\/[^/]+\.mp3)$/.test(p))return new Response(null,{status:404});let b;if(activeIndex){const x=activeIndex[p];if(x){const chunk=await get('files',active+':@chunk:'+x[0]);if(chunk instanceof Blob)b=chunk.slice(x[1],x[1]+x[2],p.startsWith('audio/')?'audio/mpeg':'application/json');}}else b=await get('files',active+':'+p);return b instanceof Blob?new Response(b,{headers:{'Content-Type':p.startsWith('audio/')?'audio/mpeg':'application/json'}}):new Response(null,{status:404});}
 async function clearGeneration(g){if(!g)return;const d=await open();const t=d.transaction('files','readwrite');const completed=done(t);t.objectStore('files').delete(IDBKeyRange.bound(g+':',g+':\uffff'));await completed;}
 async function importPack(f,progress){
  if(f.size<12)throw Error('教材ファイル形式が違います');const h=await f.slice(0,12).arrayBuffer();if(new TextDecoder().decode(h.slice(0,8))!=='MBPACK1\n')throw Error('教材ファイル形式が違います');const n=new DataView(h).getUint32(8,true);if(n<1||n>2000000||12+n>f.size)throw Error('教材の目録が不正です');const m=JSON.parse(await f.slice(12,12+n).text());if(m.version!==1||!Array.isArray(m.entries)||m.entries.length!==1737)throw Error('教材の件数が違います');
  let at=0;const seen=new Set();for(const x of m.entries){if(!/^(data\/[^/]+\.json|audio\/[^/]+\.mp3)$/.test(x.path)||seen.has(x.path)||x.offset!==at||!Number.isSafeInteger(x.size)||x.size<1||!/^[a-f0-9]{64}$/.test(x.sha256))throw Error('教材の目録が不正です');seen.add(x.path);at+=x.size;}if(at+12+n!==f.size||!seen.has('data/catalog.json')||!seen.has('data/official-emphasis.json'))throw Error('教材が不足しています');
  for(let i=0;i<42;i++)if(!seen.has('data/lesson-'+String(i).padStart(2,'0')+'.json'))throw Error('レッスン不足');
  const d=await open(),g=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),old=active;
  try{const stale=await get('meta','staging');if(stale&&stale!==old)await clearGeneration(stale);let tx=d.transaction('meta','readwrite'),finish=done(tx);tx.objectStore('meta').put(g,'staging');await finish;
   const index=Object.create(null);let i=0,chunkNo=0;
   while(i<m.entries.length){
    const start=i,offset=m.entries[i].offset;let end=offset;
    do{const x=m.entries[i];end=x.offset+x.size;i++;}while(i<m.entries.length&&i-start<96&&m.entries[i].offset+m.entries[i].size-offset<=4*1024*1024);
    const bytes=await f.slice(12+n+offset,12+n+end).arrayBuffer();
    await Promise.all(m.entries.slice(start,i).map(async x=>{const rel=x.offset-offset;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes,rel,x.size))),v=>v.toString(16).padStart(2,'0')).join('');if(hash!==x.sha256)throw Error('教材破損: '+x.path);index[x.path]=[chunkNo,rel,x.size];}));
    const t=d.transaction('files','readwrite'),p=done(t);t.objectStore('files').put(new Blob([bytes]),g+':@chunk:'+chunkNo);await p;chunkNo++;progress(i,m.entries.length);
   }
   {const t=d.transaction('files','readwrite'),p=done(t);t.objectStore('files').put(index,g+':@index');await p;}

   let t=d.transaction('meta','readwrite'),p=done(t);t.objectStore('meta').put(g,'active');t.objectStore('meta').delete('staging');await p;active=g;activeIndex=index;try{await clearGeneration(old)}catch{};
  }catch(e){try{await clearGeneration(g)}catch{};throw e;}
 }
 return {init,read,importPack};
})();
const $=id=>document.getElementById(id);let hasData=false,appStarted=false;
function openSetup(){ $('setup').hidden=false;$('study').hidden=true;$('backToStudy').hidden=!hasData; }
function study(){ $('setup').hidden=true;$('study').hidden=false;if(!appStarted){appStarted=true;const s=document.createElement('script');s.src='app.js';document.body.append(s);} }
$('managePack').onclick=openSetup;$('backToStudy').onclick=study;
$('pack').onchange=async e=>{const f=e.target.files[0];if(!f)return;e.target.disabled=true;$('backToStudy').disabled=true;try{if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);await MB.importPack(f,(i,n)=>{$('importProgress').max=n;$('importProgress').value=i;$('importStatus').textContent=`保存中 ${i} / ${n}（${Math.floor(i/n*100)}%）`});hasData=true;$('importStatus').textContent='全教材・音声の保存完了';if(appStarted)location.reload();else study();}catch(e){$('importStatus').textContent='保存失敗: '+e.message;$('backToStudy').hidden=!hasData;}finally{$('pack').disabled=false;$('backToStudy').disabled=false;$('pack').value='';}};
(async()=>{try{if('serviceWorker' in navigator){void navigator.serviceWorker.register('./sw.js').then(r=>r.update().catch(()=>{})).catch(()=>{ $('setupHint').textContent='オフライン起動の準備に失敗しました。オンラインで再起動してください。'; });}else $('setupHint').textContent='このブラウザはオフライン起動に対応していません。';hasData=!!await MB.init();hasData?study():openSetup();}catch(e){openSetup();$('setupHint').textContent='初期化失敗: '+e.message;}})();

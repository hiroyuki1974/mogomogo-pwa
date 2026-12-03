'use strict';
/* mogomogo-build:v2.8 */
const MB=(()=>{
 const DB='mogomogo-independent-v1'; let db,active,activeIndex,external=null;
 const req=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
 const done=t=>new Promise((ok,no)=>{t.oncomplete=ok;t.onabort=()=>no(t.error||Error('保存が中断されました'));t.onerror=()=>no(t.error)});
 async function open(){if(db)return db;let r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('files');r.result.createObjectStore('meta')};db=await req(r);return db;}
 async function get(store,key){return req((await open()).transaction(store).objectStore(store).get(key));}
 async function init(){active=await get('meta','active');activeIndex=active?await get('files',active+':@index'):null;external=active?await get('meta','external'):null;if(external?.generation!==active)external=null;return active;}
 async function digest(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');}
 function externalError(reason='ファイルを読み込めません'){const e=Error('外部メモリ：'+reason+'。再生ボタンからアクセスを許可してください。解消しない場合は設定 → 教材データ管理 → 教材パックを再指定。');e.name='ExternalAudioError';return e;}
 async function externalPermission(){if(!external)return 'internal';try{return await external.handle.queryPermission({mode:'read'});}catch{return 'denied';}}
 // Call directly from a user gesture. Do not await queryPermission before requesting.
 async function authorizeAudio(){
  if(!external)return true;
  try{const p=await external.handle.requestPermission({mode:'read'});if(p!=='granted')throw externalError('アクセスが許可されていません');return true;}
  catch(e){if(e.name==='ExternalAudioError')throw e;throw externalError('アクセス許可を取得できません（'+(e.name||'Error')+'）');}
 }
 async function checkedFile(){let f;try{f=await external.handle.getFile();}catch(e){throw externalError('カード上のファイルを開けません（'+(e.name||'Error')+'）');}if(f.size!==external.size)throw externalError('教材パックの容量が違います');return f;}
 async function reconnect(){if(!external)return false;await authorizeAudio();await checkedFile();return true;}
 async function relink(handle){
  if(!external)throw Error('外部メモリ方式ではありません');
  const current=external,f=await handle.getFile();if(f.size!==current.size)throw Error('教材パックの容量が違います');
  const h=await f.slice(0,12).arrayBuffer();if(h.byteLength!==12||new TextDecoder().decode(h.slice(0,8))!=='MBPACK1\n')throw Error('教材パックの形式が違います');
  const n=new DataView(h).getUint32(8,true);if(n<1||n>2000000||12+n!==current.start)throw Error('異なる教材パックです');
  const m=JSON.parse(await f.slice(12,12+n).text());
  if(m.version!==1||!Array.isArray(m.entries)||m.entries.length!==1737)throw Error('異なる教材パックです');
  const audio=m.entries.filter(x=>typeof x.path==='string'&&x.path.startsWith('audio/')), keys=Object.keys(current.entries),seen=new Set();
  if(audio.length!==keys.length)throw Error('音声件数が違います');
  for(const x of audio){const prev=current.entries[x.path];if(seen.has(x.path)||!prev||prev.offset!==x.offset||prev.size!==x.size||prev.sha256!==x.sha256)throw Error('異なる音声パックです');seen.add(x.path);}
  const next={...current,handle,lastModified:f.lastModified};
  if(external!==current)throw Error('教材が切り替わりました');
  const d=await open(),t=d.transaction('meta','readwrite'),p=done(t);t.objectStore('meta').put(next,'external');await p;external=next;
  return true;
 }
 function mode(){return external?'external':'internal';}
 async function readExternal(p){
  const x=external.entries[p];if(!x)return new Response(null,{status:404});
  if(await externalPermission()!=='granted')throw externalError('アクセス許可が必要です');
  const file=await checkedFile();let bytes;
  try{bytes=await file.slice(external.start+x.offset,external.start+x.offset+x.size).arrayBuffer();}catch(e){throw externalError('音声の読み込みに失敗しました（'+(e.name||'Error')+'）');}
  if(bytes.byteLength!==x.size||await digest(bytes)!==x.sha256)throw externalError('音声の整合性が一致しません');
  return new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}});
 }
 async function read(path){const p=decodeURIComponent(path);if(!active||! /^(data\/[^/]+\.json|audio\/[^/]+\.mp3)$/.test(p))return new Response(null,{status:404});if(external&&p.startsWith('audio/'))return readExternal(p);let b;if(activeIndex){const x=activeIndex[p];if(x){const chunk=await get('files',active+':@chunk:'+x[0]);if(chunk instanceof Blob)b=chunk.slice(x[1],x[1]+x[2],p.startsWith('audio/')?'audio/mpeg':'application/json');}}else b=await get('files',active+':'+p);return b instanceof Blob?new Response(b,{headers:{'Content-Type':p.startsWith('audio/')?'audio/mpeg':'application/json'}}):new Response(null,{status:404});}
 async function clearGeneration(g){if(!g)return;const d=await open();const t=d.transaction('files','readwrite');const completed=done(t);t.objectStore('files').delete(IDBKeyRange.bound(g+':',g+':\uffff'));await completed;}
 async function importPack(f,progress,handle=null){
  if(f.size<12)throw Error('教材ファイル形式が違います');const h=await f.slice(0,12).arrayBuffer();if(new TextDecoder().decode(h.slice(0,8))!=='MBPACK1\n')throw Error('教材ファイル形式が違います');const n=new DataView(h).getUint32(8,true);if(n<1||n>2000000||12+n>f.size)throw Error('教材の目録が不正です');const m=JSON.parse(await f.slice(12,12+n).text());if(m.version!==1||!Array.isArray(m.entries)||m.entries.length!==1737)throw Error('教材の件数が違います');
  let at=0;const seen=new Set();for(const x of m.entries){if(!/^(data\/[^/]+\.json|audio\/[^/]+\.mp3)$/.test(x.path)||seen.has(x.path)||x.offset!==at||!Number.isSafeInteger(x.size)||x.size<1||!/^[a-f0-9]{64}$/.test(x.sha256))throw Error('教材の目録が不正です');seen.add(x.path);at+=x.size;}if(at+12+n!==f.size||!seen.has('data/catalog.json')||!seen.has('data/official-emphasis.json'))throw Error('教材が不足しています');
  for(let i=0;i<42;i++)if(!seen.has('data/lesson-'+String(i).padStart(2,'0')+'.json'))throw Error('レッスン不足');
  const d=await open(),g=crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random(),old=active;
  try{const stale=await get('meta','staging');if(stale&&stale!==old)await clearGeneration(stale);let tx=d.transaction('meta','readwrite'),finish=done(tx);tx.objectStore('meta').put(g,'staging');await finish;
   const index=Object.create(null),audioEntries=Object.create(null);let i=0,chunkNo=0;
   while(i<m.entries.length){
    const start=i,offset=m.entries[i].offset;let end=offset;
    do{const x=m.entries[i];end=x.offset+x.size;i++;}while(i<m.entries.length&&i-start<96&&m.entries[i].offset+m.entries[i].size-offset<=4*1024*1024);
    const bytes=await f.slice(12+n+offset,12+n+end).arrayBuffer();
    const group=m.entries.slice(start,i);
    await Promise.all(group.map(async x=>{const rel=x.offset-offset;const hash=await digest(new Uint8Array(bytes,rel,x.size));if(hash!==x.sha256)throw Error('教材破損: '+x.path);if(!handle)index[x.path]=[chunkNo,rel,x.size];else if(x.path.startsWith('audio/'))audioEntries[x.path]={offset:x.offset,size:x.size,sha256:x.sha256};}));
    if(!handle){const t=d.transaction('files','readwrite'),p=done(t);t.objectStore('files').put(new Blob([bytes]),g+':@chunk:'+chunkNo);await p;chunkNo++;}
    else {const data=group.filter(x=>x.path.startsWith('data/'));if(data.length){const t=d.transaction('files','readwrite'),p=done(t);for(const x of data){const rel=x.offset-offset;index[x.path]=[chunkNo,0,x.size];t.objectStore('files').put(new Blob([bytes.slice(rel,rel+x.size)]),g+':@chunk:'+chunkNo);chunkNo++;}await p;}}
    progress(i,m.entries.length);
   }
   {const t=d.transaction('files','readwrite'),p=done(t);t.objectStore('files').put(index,g+':@index');await p;}

   const nextExternal=handle?{generation:g,handle,start:12+n,size:f.size,lastModified:f.lastModified,entries:audioEntries}:null;
   let t=d.transaction('meta','readwrite'),p=done(t);t.objectStore('meta').put(g,'active');if(nextExternal)t.objectStore('meta').put(nextExternal,'external');else t.objectStore('meta').delete('external');t.objectStore('meta').delete('staging');await p;active=g;activeIndex=index;external=nextExternal;try{await clearGeneration(old)}catch{};
  }catch(e){try{await clearGeneration(g)}catch{};throw e;}
 }
 return {init,read,importPack,mode,externalPermission,reconnect,authorizeAudio,relink};
})();
const $=id=>document.getElementById(id);let hasData=false,appStarted=false;
function detectDisplay(ua,width,height){
 if(/palma/i.test(ua))return 'standard';
 if(/(boox|onyx|go.?7)/i.test(ua))return 'go7';
 if(/android/i.test(ua)){const w=Math.min(width,height),h=Math.max(width,height);if(w>=450||w/Math.max(1,h)>=.62)return 'go7';}
 return 'standard';
}
const deviceDisplay=$('deviceDisplay'),displayKey='mogomogo-device-display';
try{const saved=localStorage.getItem(displayKey);if(['auto','standard','go7'].includes(saved))deviceDisplay.value=saved;}catch{}
function applyDeviceDisplay(){
 const profile=deviceDisplay.value==='auto'?detectDisplay(navigator.userAgent||'',screen.width||innerWidth,screen.height||innerHeight):deviceDisplay.value;
 document.documentElement.dataset.display=profile;
 $('deviceDisplayStatus').textContent='現在：'+(profile==='go7'?'BOOX Go 7（拡大）':'標準表示');
}
deviceDisplay.addEventListener('change',()=>{try{localStorage.setItem(displayKey,deviceDisplay.value);}catch{}applyDeviceDisplay();});
applyDeviceDisplay();

function openSetup(){ $('setup').hidden=false;$('study').hidden=true;$('backToStudy').hidden=!hasData; }
function study(){ $('setup').hidden=true;$('study').hidden=false;void refreshStorageMode();if(!appStarted){appStarted=true;const s=document.createElement('script');s.src='app.js';document.body.append(s);} }
$('managePack').onclick=openSetup;$('backToStudy').onclick=study;
$('externalSetup').hidden=typeof window.showOpenFilePicker!=='function';
async function refreshStorageMode(){
 const ext=MB.mode()==='external';$('storageMode').textContent=ext?'保存方式：外部メモリ（本文のみ本体保存）':'保存方式：本体に教材・音声を保存';
 $('reconnectExternal').hidden=!ext;$('relinkExternal').hidden=!ext||typeof window.showOpenFilePicker!=='function';$('externalStatus').hidden=!ext;
 if(ext)$('externalStatus').textContent=await MB.externalPermission()==='granted'?'外部メモリのアクセス許可あり（再生時にファイルを確認します）':'外部メモリへのアクセス許可が必要です。';
}
$('reconnectExternal').onclick=async()=>{try{const ok=await MB.reconnect();$('externalStatus').textContent=ok?'外部メモリに接続しました。音声ボタンから再生してください。':'アクセスが許可されませんでした。';}catch(e){$('externalStatus').textContent=e.message;}};
$('relinkExternal').onclick=async()=>{try{const [handle]=await window.showOpenFilePicker({multiple:false});if(handle){await MB.relink(handle);$('externalStatus').textContent='外部メモリを再接続しました。教材・進捗の再登録は不要です。';}}catch(e){if(e.name!=='AbortError')$('externalStatus').textContent='再接続失敗：'+e.message;}};
let importing=false;
async function registerPack(f,handle=null){
 if(importing)return;importing=true;$('pack').disabled=true;$('chooseExternal').disabled=true;$('backToStudy').disabled=true;
 try{if(navigator.storage?.persist)await navigator.storage.persist().catch(()=>false);await MB.importPack(f,(i,n)=>{$('importProgress').max=n;$('importProgress').value=i;$('importStatus').textContent=(handle?'教材検証・本文保存中 ':'保存中 ')+i+' / '+n+'（'+Math.floor(i/n*100)+'%）';},handle);hasData=true;$('importStatus').textContent=handle?'本文保存完了・外部メモリ音声登録完了':'全教材・音声の保存完了';if(appStarted)location.reload();else study();}
 catch(e){$('importStatus').textContent='保存失敗: '+e.message;$('backToStudy').hidden=!hasData;}
 finally{importing=false;$('pack').disabled=false;$('chooseExternal').disabled=false;$('backToStudy').disabled=false;$('pack').value='';}
}
$('pack').onchange=e=>{const f=e.target.files[0];if(f)void registerPack(f);};
$('chooseExternal').onclick=async()=>{if(importing)return;try{const [handle]=await window.showOpenFilePicker({multiple:false});if(handle)await registerPack(await handle.getFile(),handle);}catch(e){if(e.name!=='AbortError')$('importStatus').textContent='外部メモリを選択できませんでした: '+e.message;}};

(async()=>{try{if('serviceWorker' in navigator){void navigator.serviceWorker.register('./sw.js').then(r=>r.update().catch(()=>{})).catch(()=>{ $('setupHint').textContent='オフライン起動の準備に失敗しました。オンラインで再起動してください。'; });}else $('setupHint').textContent='このブラウザはオフライン起動に対応していません。';hasData=!!await MB.init();hasData?study():openSetup();}catch(e){openSetup();$('setupHint').textContent='初期化失敗: '+e.message;}})();

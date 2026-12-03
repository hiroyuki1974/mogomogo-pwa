(()=>{'use strict';
const $=id=>document.getElementById(id);
const els={select:$('lessonSelect'),stats:$('introStats'),progress:$('progressFill'),sections:$('sectionLinks'),body:$('lesson'),player:$('player'),audioStatus:$('audioStatus'),saveStatus:$('saveStatus'),resume:$('resumeTop'),allAnswers:$('showAnswers'),plain:$('plainMode')};
let catalog=[],currentLesson=2,currentData=null,currentAudio=null,save={version:1,lessons:{},last:{lesson:2,item:null,scrollY:0,audio:null,seconds:0}};
const audioAliases={"01-ref2.mp3": "01-Ref2.mp3"};
const supplementalAudio={"1": ["01-12.mp3", "01-22r.mp3", "01-23r.mp3", "01-24r.mp3", "01-25r.mp3"], "3": ["03-09.mp3", "03-10.mp3", "03-11.mp3", "03-12.mp3", "03-13.mp3", "03-23r.mp3"], "4": ["04-27r.mp3", "04-28r.mp3", "04-29r.mp3", "04-30r.mp3", "04-31r.mp3"], "6": ["06-07.mp3", "06-08.mp3", "06-09.mp3", "06-10.mp3", "06-11.mp3"], "7": ["07-10.mp3", "07-11.mp3", "07-12.mp3", "07-13.mp3", "07-14.mp3", "07-15.mp3"], "8": ["08-17r.mp3", "08-18r.mp3", "08-19r.mp3"], "15": ["15-08.mp3", "15-09.mp3", "15-10.mp3", "15-11.mp3", "15-12.mp3", "15-13.mp3"], "23": ["23-09.mp3", "23-10.mp3", "23-11.mp3", "23-12.mp3", "23-13.mp3", "23-14.mp3"], "24": ["24-07.mp3", "24-08.mp3", "24-09.mp3", "24-10.mp3"], "28": ["28-01r.mp3", "28-02r.mp3", "28-03r.mp3", "28-04r.mp3", "28-05r.mp3", "28-06r.mp3", "28-07r.mp3", "28-08r.mp3", "28-09r.mp3", "28-10r.mp3", "28-11r.mp3", "28-12r.mp3"], "29": ["29-10.mp3", "29-11.mp3", "29-12.mp3", "29-13.mp3"], "30": ["30-08.mp3", "30-09.mp3", "30-11.mp3", "30-12.mp3"]};
const storeKey='mogomogo-private-v1';
const themeSelect = $('themeSelect');
const textSize = $('textSize');
const themeColors = {light:'#f7f8fa', dark:'#141414', sepia:'#f1e7d2'};
const darkPreference = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const theme = themeSelect.value === 'auto' ? (darkPreference.matches ? 'dark' : 'light') : themeSelect.value;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = themeColors[theme];
}
function displayPreference(control, key, apply) {
  try {
    const value = localStorage.getItem(key);
    if ([...control.options].some(option => option.value === value)) control.value = value;
  } catch {}
  apply();
  control.addEventListener('change', () => {
    try { localStorage.setItem(key, control.value); } catch {}
    apply();
  });
}
displayPreference(themeSelect, 'mogomogo-theme', applyTheme);
displayPreference(textSize, 'mogomogo-text-size', () => {
  els.body.style.setProperty('--text-scale', String(Number(textSize.value) / 100));
});
if (darkPreference.addEventListener) darkPreference.addEventListener('change', applyTheme);
else darkPreference.addListener(applyTheme);
function readStore(){try{const s=localStorage.getItem(storeKey);if(s){const d=JSON.parse(s);if(d&&d.lessons&&d.last)save=d}}catch(e){els.saveStatus.textContent='このブラウザでは進捗の読み込みが制限されています。バックアップをご利用ください。'}}
function writeStore(){try{localStorage.setItem(storeKey,JSON.stringify(save));els.saveStatus.textContent='この端末のブラウザ内に進捗を保存しています。'}catch(e){els.saveStatus.textContent='進捗を自動保存できません。進捗の書き出しでバックアップしてください。'}}
function lessonState(n){return save.lessons[n]||(save.lessons[n]={done:{},review:{},answers:{},scrollY:0})}
function latestCompletion() {
  let latest = null;
  for (const [lessonNo, state] of Object.entries(save.lessons)) {
    const lesson = Number(lessonNo);
    if (!Number.isInteger(lesson) || lesson < 0 || lesson > 41) continue;
    for (const [id, record] of Object.entries(state?.doneMeta || {})) {
      const order = record?.order;
      if (state.done?.[id] !== true || !Number.isSafeInteger(order) || order < 1) continue;
      if (!latest || order > latest.order) latest = {lesson, id, uid:record.uid, order};
    }
  }
  return latest;
}

const prepCompletionIds=['prep-A-1','prep-B-1','prep-C-1','prep-D-1','prep-A-2','prep-B-2','prep-C-2','prep-D-2'];
const lessonEndId='@lesson-end';

/* Quick study: numerical ranges calculated from the registered 2026-11-28 pack.
   No text/audio assets are copied into the public shell. End indices are exclusive. */
const quickPlan="2:223,3:251;8:322,17:293,27:321,41:329,47:206,50:173,56:326,60:276,76:278,79:181;9:334,23:284,37:287,43:318,48:328,51:148;10:289,27:336,45:314,54:334,58:327,63:354,74:166;9:288,22:302,37:279,58:299,69:279,77:303,82:276,99:300,105:283;8:260,17:411;7:285,17:294,36:267,45:325,53:272,58:313,74:333;7:300,11:288,20:294,26:202,32:313,42:306,47:204,51:287,56:328,60:274,67:274,76:285;7:263,12:321,20:332,28:295,40:293,45:306,57:280,61:319,67:359;9:291,18:359;7:302,11:306,16:285,19:306,26:296,34:291,41:336,47:283,52:281,59:310,65:288;10:309,20:271,28:299,44:325,53:309,58:314,62:249;10:309,19:308,29:302,50:286,61:278,78:313,91:299,95:281,100:281,102:150;9:303,18:402;7:312,11:324,18:293,26:264,34:332,43:282,52:281,60:290,69:319,73:285,79:290,82:292,87:412;6:288,10:271,16:279,22:302,38:315,46:279,54:327,58:284,62:295,69:349,78:192;17:298,26:293,30:155;9:337,16:306,21:168;7:310,13:266,20:277,26:292,35:292,40:302,46:270,51:317,53:167;7:292,15:316,29:301,35:261,45:308,50:290,57:352,60:213;8:304,17:320,27:292,36:300,42:324,49:306,53:143;7:269,14:324,24:297,31:278,37:298,43:309,50:347;8:329,13:317,20:317,25:149;7:299,16:317,24:290,34:317,44:271,53:301,58:295,63:286,73:208;7:277,15:327,23:281,29:277,35:259,39:291,43:287,50:241;7:273,15:280,23:280,32:264,37:318,46:369;7:258,12:321,24:297,34:316,41:296,46:282,48:134;7:285,14:298,22:277,31:299,38:308,43:290,47:260;31:288,36:264,42:283,47:301;7:297,12:326,23:339,33:297,43:314,51:302,55:281,62:328,71:358;8:324,18:281,26:324,40:327,50:303,54:266,61:284,68:215;7:321,12:339,20:300,28:279,40:330,47:293,51:269,57:275,60:162;7:296,12:333,21:285,29:342,38:273,43:334,55:327;6:276,9:301,14:321,21:332,33:337,39:273,45:314,49:307,52:294,55:282,60:312;5:272,9:290,14:333,21:304,25:324,30:289;7:303,12:273,16:298,21:308,27:336;5:277,10:326,15:278,21:316,26:314,30:174;8:285,16:316,20:202;9:302,19:398;10:300,19:308;9:324,16:291,18:123;9:321,17:307,21:338,22:357,24:179".split(';').map(line=>line.split(',').map(x=>x.split(':').map(Number)));
function quickLimit(n){return quickPlan[n]?.at(-1)?.[0]||0;}
function quickNormalize(p){
 if(!p||!Number.isInteger(p.lesson)||!Number.isInteger(p.index)||p.lesson<0||p.lesson>42||p.index<0)return null;
 if(p.lesson===42)return p.index===0?p:null;
 const limit=quickLimit(p.lesson);
 if(p.index>limit)return null;
 return p.index===limit?{lesson:p.lesson+1,index:0}:{lesson:p.lesson,index:p.index};
}
function quickLater(a,b){return !a?b:!b?a:(a.lesson>b.lesson||a.lesson===b.lesson&&a.index>=b.index?a:b);}
function quickRange(p){
 p=quickNormalize(p);if(!p||p.lesson===42)return null;
 let start=0;
 for(const [end,seconds] of quickPlan[p.lesson]){
  if(p.index<end)return {lesson:p.lesson,start:p.index,end,seconds,partial:p.index!==start};
  start=end;
 }
 return null;
}
function quickAfter(lesson,uid,data){
 if(uid==='lesson-end')return {lesson:lesson+1,index:0};
 if(lesson===0){
  const i=prepCompletionIds.indexOf(uid);
  // Prep explanations may follow an audio example; safely resume its section.
  return i<0?null:{lesson:0,index:i<4?0:2};
 }
 const i=data?.blocks.findIndex(b=>b.uid===uid);
 return i>=0?quickNormalize({lesson,index:i+1}):null;
}

let quickActive=null,quickBusy=false,quickPreview=null,quickReadSeq=0;
const quickBtn=$('quickStart'),quickSummary=$('quickSummary'),modeCard=$('quickCard'),normalBtn=$('normalStart');
let quickInitDone=false,pendingQuickNotice=false;
function showModeCard(scroll=false){
 captureQuickViewport();modeCard.hidden=false;void updateQuickCard();
 if(scroll)modeCard.scrollIntoView({block:'start',behavior:'instant'});
}
function hideModeCard(){modeCard.hidden=true;}
normalBtn.addEventListener('click',()=>{
 if(quickBusy||!quickInitDone)return;
 quickClear(true);
 hideModeCard();
});

function quickLabel(n){return n===0?'準備レッスン':'Lesson '+n;}
function quickDuration(range){
 const minutes=Math.max(1,Math.round(range.seconds/60));
 return range.partial?'残り（元の範囲：約'+minutes+'分）':'約'+minutes+'分';
}
async function quickPosition(){
 const saved=quickNormalize(save.quickCursor);
 if(saved)return saved;
 // Initial migration: use existing explicit completion only, never viewport/review.
 // Choose the furthest recorded lesson and completed anchor within that lesson.
 for(let n=41;n>=0;n--){
  const state=save.lessons[n];
  if(!state)continue;
  if(state.finished||state.done?.[lessonEndId])return {lesson:n+1,index:0};
  if(!Object.values(state.done||{}).some(v=>v===true))continue;
  if(n===0){
   const uid=[...prepCompletionIds].reverse().find(id=>state.done[id]===true);
   if(uid)return quickAfter(0,uid,null);
   continue;
  }
  let d=currentLesson===n?currentData:null;
  if(!d){const r=await MB.read('data/lesson-'+String(n).padStart(2,'0')+'.json');if(!r.ok)throw Error('前回位置の確認に失敗');d=await r.json();}
  const q=[...d.blocks].reverse().find(b=>b.kind==='question'&&state.done[b.id]===true);
  if(q)return quickAfter(n,q.uid,d)||{lesson:n,index:0};
 }
 return {lesson:0,index:0};
}
async function updateQuickCard(){
 const seq=++quickReadSeq;
 try{
  const pos=await quickPosition();
  if(seq!==quickReadSeq)return;
  quickPreview=quickRange(pos);
  quickBtn.disabled=quickBusy||!quickPreview;normalBtn.disabled=quickBusy||!quickInitDone;
  quickSummary.textContent=quickPreview?quickLabel(pos.lesson)+'・'+quickDuration(quickPreview):'全範囲の学習完了';
 }catch(e){if(seq===quickReadSeq){quickPreview=null;quickBtn.disabled=true;quickSummary.textContent='範囲を確認できません。通常学習は利用できます。';}}
}
function noteQuickCompletion(uid){
 // Keep original cumulative completion, review, viewport and playback data intact.
 // A forward-only cursor records the exact next block when explanations/audio have no done ID.
 const pos=quickAfter(currentLesson,uid,currentData);
 const previous=quickNormalize(save.quickCursor);
 if(previous&&pos)save.quickCursor=quickLater(previous,pos);
 void updateQuickCard();
}
function quickExpected(data,lesson){
 if(lesson===0)return data?.practice_audio&&data.blocks?.length===2?3:0;
 if(lesson===41)return data.blocks.length-1+data.blocks.at(-1).text.split('\n\n').length;
 return data.blocks.length+(supplementalAudio[lesson]?.length||0);
}
function quickAnchor(i){
 if(i===quickLimit(currentLesson))return $('item-lesson-end');
 if(currentLesson===0&&i>0)return $('prep-section-'+(i+1));
 return els.body.querySelector('[data-quick-index="'+i+'"]');
}
function removeQuickMarkers(){for(const el of els.body.querySelectorAll('.quickMarker'))el.remove();}
// An unfinished session is independent of the completion cursor. Keep it
// across reloads, but discard it on explicit normal study or completion.
function storedQuickSession(){
 const s=save.quickSession;
 if(!s||!Number.isInteger(s.lesson)||!Number.isInteger(s.start)||!Number.isInteger(s.end))return null;
 const r=quickRange({lesson:s.lesson,index:s.start});
 if(!r||r.lesson!==s.lesson||r.start!==s.start||r.end!==s.end)return null;
 return {range:r,scrollY:Number.isFinite(s.scrollY)&&s.scrollY>=0?s.scrollY:null,allAnswers:s.allAnswers===true};
}
function captureQuickViewport(){
 if(!quickActive||quickActive.lesson!==currentLesson||!modeCard.hidden||els.plain.checked||!$('quickBeginMarker'))return;
 save.quickSession={lesson:quickActive.lesson,start:quickActive.start,end:quickActive.end,scrollY:window.scrollY,allAnswers:els.allAnswers.checked};
}
function quickClear(forget=false){
 quickActive=null;removeQuickMarkers();
 if(forget&&save.quickSession){delete save.quickSession;writeStore();}
}
function quickMarkerPaint(){
 if(!quickActive||quickActive.lesson!==currentLesson||els.plain.checked)return false;
 removeQuickMarkers();
 const r=quickActive;
 const first=quickAnchor(r.start),after=quickAnchor(r.end);
 if(!first||!after)return false;
 // Open supplemental-audio details only if they are actually in today's range.
 for(let i=r.start;i<r.end;i++){const a=quickAnchor(i);const panel=a?.closest('details');if(panel)panel.open=true;}
 const start=textEl('div','quickMarker quickBoundary','今日の学習開始｜'+quickDuration(r));
 start.id='quickBeginMarker';first.before(start);
 const end=textEl('div','quickMarker quickBoundary');
 end.id='quickEndMarker';
 end.append(textEl('strong','','今日の学習はここまで'));
 end.append(button('今日の5分を完了','mini primary quickFinish',()=>finishQuick(r)));
 // If the next range begins at the first supplemental audio, put the end
 // outside its collapsed details, not in a hidden panel.
 const panel=after.closest('details');
 if(panel&&after===panel.querySelector('[data-quick-index]')&&r.end===currentData.blocks.length)panel.before(end);
 else after.before(end);
 return true;
}
function finishQuick(r){
 if(quickActive!==r||currentLesson!==r.lesson||!currentData)return;
 const state=lessonState(currentLesson);
 if(r.end===quickLimit(currentLesson))completeLesson(state);
 else if(currentLesson===0){
  if(r.end>=2)completePrep(state,'prep-D-1');
 }else{
  const upto=Math.min(r.end,currentData.blocks.length);
  for(let i=upto-1;i>=r.start;i--)if(currentData.blocks[i].kind==='question'){completeThrough(state,currentData.blocks[i],i);break;}
 }
 save.quickCursor=quickLater(quickNormalize(save.quickCursor),quickNormalize({lesson:r.lesson,index:r.end}));
 for(const ctl of els.body.querySelectorAll('.doneButton'))paintCompletion(ctl,state);
 delete save.quickSession;
 progress();recordStudy();quickActive=null;
 $('quickBeginMarker')?.remove();
 const end=$('quickEndMarker');
 if(end){
  end.replaceChildren(textEl('strong','','今日の学習完了'));
  const actions=textEl('div','quickFinishActions');
  actions.append(button('今日は終了する','mini primary',endQuickSession));
  if(quickNormalize(save.quickCursor)?.lesson!==42)actions.append(button('続けてもう5分学習する','mini',startQuick));
  end.append(actions);
 }
 void updateQuickCard();
}
function endQuickSession(){
 audioAction++;endTen();cancelAudioLoad();els.player.pause();saveOnExit();writeStore();
 const dialog=$('quickExitDialog');
 const stored=(()=>{try{return JSON.parse(localStorage.getItem(storeKey))?.quickCursor?.lesson===save.quickCursor?.lesson&&JSON.parse(localStorage.getItem(storeKey))?.quickCursor?.index===save.quickCursor?.index;}catch{return false;}})();
 $('quickExitMessage').textContent=stored?'学習記録を保存しました。明日は続きから始められます。ホーム画面に戻ってください。':'学習記録の保存を確認できません。設定から進捗を書き出してください。';
 if(!dialog.open)dialog.showModal();
}
$('quickExitBack').addEventListener('click',()=>{
 $('quickExitDialog').close();quickClear();showModeCard(true);
});
async function startQuick(){
 if(quickBusy)return;
 if(quickActive&&modeCard.hidden&&$('quickBeginMarker')&&$('quickEndMarker'))return;
 if($('quickExitDialog').open)$('quickExitDialog').close();
 quickBusy=true;quickBtn.disabled=true;normalBtn.disabled=true;
 let failed=false;
 try{
  const suspended=storedQuickSession();
  const pos=suspended?{lesson:suspended.range.lesson,index:suspended.range.start}:await quickPosition(),r=suspended?.range||quickRange(pos);
  if(!r){showModeCard(true);quickSummary.textContent='全範囲の学習完了';return;}
  quickClear();
  els.plain.checked=false;
  if(suspended)els.allAnswers.checked=suspended.allAnswers;
  if(currentLesson!==r.lesson||!currentData){if(!await chooseLesson(r.lesson))throw Error('教材を開けません');}
  if(quickExpected(currentData,r.lesson)!==quickLimit(r.lesson))throw Error('教材版が異なります');
  quickActive=r;render();
  if(!$('quickBeginMarker')||!$('quickEndMarker')){quickClear();render();throw Error('範囲を表示できません');}
  if(!quickNormalize(save.quickCursor))save.quickCursor=pos;
  hideModeCard();
  if(suspended?.scrollY!=null)window.scrollTo({top:suspended.scrollY,behavior:'instant'});
  else $('quickBeginMarker').scrollIntoView({block:'start',behavior:'instant'});
  clearTimeout(scrollTimeout);savedViewport=window.scrollY;viewportChanged=false;
  captureQuickViewport();writeStore();
 }catch(e){failed=true;quickClear();modeCard.hidden=false;quickSummary.textContent='5分学習を開けません。通常学習は利用できます。';modeCard.scrollIntoView({block:'start',behavior:'instant'});}
 finally{quickBusy=false;normalBtn.disabled=!quickInitDone;if(failed)quickBtn.disabled=false;else void updateQuickCard();}
}
quickBtn.addEventListener('click',startQuick);

function markThrough(state,ids,id,uid,finish=false){
  const pending=ids.filter(key=>!state.done[key]);
  if(!pending.length&&(!finish||state.finished===true))return false;
  delete save.resumeLesson;
  const counter=Number.isSafeInteger(save.completionCounter)?save.completionCounter:0;
  save.completionCounter=Math.max(counter,latestCompletion()?.order||0)+1;
  for(const key of pending)state.done[key]=true;
  if(finish){state.finished=true;state.done[lessonEndId]=true;}
  state.doneMeta||={};
  state.doneMeta[id]={uid,order:save.completionCounter};
  return true;
}
function completeThrough(state,question,index){
  return markThrough(state,currentData.blocks.slice(0,index+1).filter(block=>block.kind==='question').map(block=>block.id),question.id,question.uid);
}
function completePrep(state,uid){
  const i=prepCompletionIds.indexOf(uid);
  return i>=0&&markThrough(state,prepCompletionIds.slice(0,i+1),uid,uid);
}
function completeLesson(state){
  const ids=currentLesson===0?prepCompletionIds:currentData.blocks.filter(b=>b.kind==='question').map(b=>b.id);
  return markThrough(state,ids,lessonEndId,'lesson-end',true);
}

let reminderIndex;
let syncedRevision = -1;

function nextStudyTarget(completed, questionIndex) {
  const start = Number.isInteger(save.resumeLesson) ? save.resumeLesson :
    completed?.lesson ?? save.last.lesson;
  if (start === 0) return {lesson:0,question:null};
  if (!Number.isInteger(start) || start < 1 || start > 41) return null;
  for (let lesson = start; lesson <= 41; lesson++) {
    const ids = questionIndex[lesson];
    const startAt = lesson === start && completed?.lesson === lesson && save.resumeLesson == null
      ? ids.indexOf(completed.id) + 1 : 0;
    const question = ids.slice(startAt).find(id => !save.lessons[lesson]?.done?.[id]);
    if (question) return {lesson,question};
  }
  // A completed final question can still have earlier unfinished work.
  for (let lesson = 1; lesson <= start; lesson++) {
    const question = questionIndex[lesson].find(id => !save.lessons[lesson]?.done?.[id]);
    if (question) return {lesson,question};
  }
  return null;
}

async function syncReminder() { $('reminderStatus').textContent='学習記録は端末内に保存されます。通知設定は「設定」から変更できます。'; }

function recordStudy(isStudy = true) {
  const revision = Math.max(Date.now(),(save.reminderRevision || 0) + 1);
  save.reminderRevision = revision;
  if (isStudy) save.lastStudyAt = new Date(revision).toISOString();
  writeStore();
  void syncReminder();
}

function textEl(tag,className,txt){const e=document.createElement(tag);if(className)e.className=className;if(txt!==undefined)e.textContent=txt;return e}
function button(label,cls,fn){const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;b.addEventListener('click',fn);return b}
let lessonRequest = 0;
let scrollTimeout;
let viewportChanged = false;
let savedViewport = 0;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

function savePosition(item, audioFile, anchor = true) {
  const previous = save.last;
  const keepAudio = previous.lesson === currentLesson && previous.item === item;
  save.last = {
    lesson: currentLesson,
    item,
    anchor,
    scrollY: window.scrollY,
    plain: els.plain.checked,
    audio: audioFile || (keepAudio ? previous.audio : null),
    seconds: keepAudio && (!audioFile || audioFile === previous.audio) ? previous.seconds : 0,
  };
  savedViewport = window.scrollY;
  viewportChanged = false;
  lessonState(currentLesson).scrollY = savedViewport;
  captureQuickViewport();writeStore();
}

function saveViewport() {
  if (!currentData || !viewportChanged) return;
  let item = null;
  for (const card of els.body.querySelectorAll('[data-item]')) {
    if (card.getBoundingClientRect().top < window.innerHeight * 0.38) item = card.dataset.item;
  }
  savePosition(item, null, false);
}

const needsAudioBlob = /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const silentAudio = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
let audioBlobUrl = null;
let audioRequest = 0;
let loadedAudio = null;
let selectedAudio = null;

function cancelAudioLoad() {
  audioRequest++;
  loadedAudio = null;
  if (audioBlobUrl) URL.revokeObjectURL(audioBlobUrl);
  audioBlobUrl = null;
}

async function loadAudio(file, fromTap, seconds = 0) {
  cancelAudioLoad();
  paintPlayback();
  const request = audioRequest;
  const path = 'audio/' + encodeURIComponent(file);
  let source = path;
  {
    if (fromTap) {
      els.player.src = silentAudio;
      els.player.play().catch(() => {});
    }
    if(fromTap && MB.mode()==='external')await MB.authorizeAudio();
    if(request!==audioRequest)return false;
    const response = await MB.read(path);
    if (request !== audioRequest) return false;
    if (!response.ok || !response.headers.get('Content-Type')?.includes('audio/mpeg')) {
      throw Error('MP3を取得できませんでした');
    }
    const blob = await response.blob();
    if (request !== audioRequest) return false;
    audioBlobUrl = URL.createObjectURL(blob);
    source = audioBlobUrl;
  }
  els.player.addEventListener('loadedmetadata', () => {
    if (request !== audioRequest) return;
    if (Number.isFinite(seconds) && seconds > 0 && seconds < els.player.duration) {
      els.player.currentTime = seconds;
    }
  }, {once:true});
  els.player.src = source;
  loadedAudio = file;
  els.player.load();
  paintPlayback();
  return true;
}

let ten = null;
let finishedTenUid = null;
let audioAction = 0;

function fixAudioRate() {
  if (els.player.defaultPlaybackRate !== 1) els.player.defaultPlaybackRate = 1;
  if (els.player.playbackRate !== 1) els.player.playbackRate = 1;
}

function playbackActive() {
  return !!loadedAudio && !els.player.paused && !els.player.ended;
}

function paintTrackButton(control) {
  const {trackUid,trackFile,trackMode} = control.dataset;
  const practice = trackMode === 'practice';
  const active = !ten && playbackActive() && selectedAudio?.uid === trackUid
    && selectedAudio.file === trackFile && selectedAudio.mode === trackMode;
  control.textContent = active ? '⏸ 停止' : practice ? '練習' : '▶ 再生';
  control.setAttribute('aria-label', active ? (practice ? '練習音声を一時停止' : '通常音声を一時停止')
    : practice ? '練習音声を再生' : '通常音声を再生');
  control.dataset.playing = String(active);
}

function placeAudioStatus() {
  const uid = CSS.escape(selectedAudio?.uid || '');
  const control = els.body.querySelector(`[data-track-uid="${uid}"]`);
  if (control && els.audioStatus.parentNode !== control.parentNode) {
    control.parentNode.append(els.audioStatus);
  }
}

function paintPlayback() {
  for (const control of els.body.querySelectorAll('[data-track-uid]')) paintTrackButton(control);
}

function paintTenButton(control, uid) {
  const selected = !!ten && ten.uid === uid;
  const finished = finishedTenUid === uid;
  control.textContent = selected ? `${ten.paused ? '▶' : '⏸'} ${ten.count}/10` :
    finished ? '✓ 10/10' : '10回';
  control.setAttribute('aria-label', selected ?
    `${ten.paused ? '再開' : '一時停止'}、${ten.count}回目／10回` :
    finished ? '10回再生完了、もう一度再生' : '10回再生');
  control.setAttribute('aria-pressed', String(selected));
}

function showTenProgress() {
  for (const control of els.body.querySelectorAll('[data-ten-uid]')) {
    paintTenButton(control, control.dataset.tenUid);
  }
}

function endTen(finished = false) {
  finishedTenUid = finished ? ten.uid : null;
  ten = null;
  showTenProgress();
}

async function playTen(session) {
  if (!session.ready || session.paused || ten !== session) return;
  try {
    fixAudioRate();
    await els.player.play();
  } catch (error) {
    if (ten !== session || error.name === 'AbortError') return;
    session.paused = true;
    showTenProgress();
    els.audioStatus.textContent = 'この設問の10回ボタンをもう一度タップすると再開します。';
  }
}

async function audioPlay(file, id, isRepeat, uid, tenTimes = false) {
  if (!file) return;
  file = audioAliases[file] || file;
  const mode = isRepeat ? 'practice' : 'normal';
  if (tenTimes && ten?.uid === uid && ten.file === file) {
    ten.paused = !ten.paused;
    showTenProgress();
    if (ten.paused) els.player.pause();
    else {
      els.audioStatus.textContent = '';
      await playTen(ten);
    }
    return;
  }
  if (!tenTimes && !ten && playbackActive() && selectedAudio?.uid === uid
      && selectedAudio.file === file && selectedAudio.mode === mode) {
    els.player.pause();
    return;
  }
  const action = ++audioAction;
  const wasTen = !!ten;
  const same = loadedAudio === file;
  els.audioStatus.textContent = '';
  if (!same || wasTen || tenTimes) els.player.pause();
  endTen();
  currentAudio = file;
  selectedAudio = {file, uid, mode};
  if (tenTimes) {
    ten = {file, uid, count:1, ready:false, paused:false};
    showTenProgress();
  }
  const session = ten;
  placeAudioStatus();
  savePosition(uid || id, file);
  try {
    if (!same && !await loadAudio(file, true)) return;
    if (action !== audioAction) return;
    fixAudioRate();
    if (session && session === ten) {
      els.player.currentTime = 0;
      session.ready = true;
      await playTen(session);
    } else if (!session) {
      await els.player.play();
    }
  } catch (error) {
    if (action !== audioAction || error.name === 'AbortError') return;
    if (session === ten && session) endTen();
    paintPlayback();
    els.audioStatus.textContent = error.name === 'ExternalAudioError' ? error.message : error.name === 'NotAllowedError'
      ? '音声ボタンをもう一度タップすると再生します。'
      : '音声を再生できませんでした。もう一度タップしてください。';
  }
}

function appendTrackButtons(parent, entry, audioIsRepeat = false, fixedSlots = false) {
  const normal = audioIsRepeat ? null : entry.audio;
  const practice = audioIsRepeat ? entry.audio : entry.repeat;
  function trackButton(file, isPractice) {
    const control = button('',isPractice ? 'audioBtn repeat' : 'audioBtn',
      () => audioPlay(file,entry.id,isPractice,entry.uid));
    control.dataset.trackUid = entry.uid;
    control.dataset.trackFile = audioAliases[file] || file || '';
    control.dataset.trackMode = isPractice ? 'practice' : 'normal';
    control.disabled = !file;
    paintTrackButton(control);
    return control;
  }
  if (normal || fixedSlots) {
    const tenControl = button('','audioBtn tenTimesBtn',
      () => audioPlay(normal,entry.id,false,entry.uid,true));
    tenControl.dataset.tenUid = entry.uid;
    tenControl.disabled = !normal;
    paintTenButton(tenControl,entry.uid);
    parent.append(trackButton(normal,false),tenControl);
  }
  if (practice || fixedSlots) parent.append(trackButton(practice,true));
}

function renderAudioBtns(parent,entry,audioIsRepeat = false) {
  const buttons = textEl('div','audioButtons');
  appendTrackButtons(buttons,entry,audioIsRepeat);
  if (!entry.audio && !entry.repeat) buttons.append(textEl('span','small muted','対応音声なし'));
  parent.append(buttons);
}
function progress(){if(!currentData)return;const state=lessonState(currentLesson);const prep=currentLesson===0;const ids=prep?prepCompletionIds:currentData.blocks.filter(x=>x.kind==='question').map(x=>x.id);const done=ids.filter(id=>state.done[id]).length;els.stats.textContent=prep?`${done} / ${ids.length} 音声を完了`:`${done} / ${ids.length} 問を完了　・　見直し ${ids.filter(id=>state.review[id]).length} 問`;if(state.finished)els.stats.textContent+='　・　レッスン完了';els.progress.style.width=ids.length?`${done/ids.length*100}%`:(state.finished?'100%':'0%')}
const majorSectionLabels = new Map([
  ['EXAMPLES','EXAMPLES'],
  ['解説','解説'],
  ['EXERCISES','EXERCISES'],
  ['REVIEW','復習'],
  ['REVIEWS','復習'],
]);
const prepSectionLabels = new Map([
  ['1','英語のリズム'],
  ['2','強音部'],
  ['3','リズムトレーニング'],
]);

function addSectionLink(label, heading) {
  if (!label || [...els.sections.children].some(link => link.textContent === label)) return;
  const link = textEl('a','',label);
  link.href = '#' + heading.id;
  els.sections.append(link);
}

let lessonEmphasis = {};
const officialEmphasis = MB.read('data/official-emphasis.json', {cache:'no-cache'})
  .then(response => response.ok ? response.json() : {})
  .catch(() => ({}));

function appendEmphasizedText(parent, text, ranges, from = 0, to = text.length) {
  let cursor = from;
  for (const [begin,end,style] of ranges || []) {
    if (end <= from) continue;
    if (begin >= to) break;
    const start = Math.max(begin,from);
    const stop = Math.min(end,to);
    if (start < cursor || stop <= start || stop > text.length) continue;
    parent.append(document.createTextNode(text.slice(cursor,start)));
    const span = textEl(style.b ? 'mark' : 'span','official-emphasis',text.slice(start,stop));
    if (style.f) span.dataset.ink = style.f;
    if (style.b) span.dataset.highlight = style.b;
    if (style.w === 700 || style.w === 900) span.style.fontWeight = String(style.w);
    if (style.i) span.style.fontStyle = 'italic';
    if (style.u) span.style.textDecoration = 'underline';
    parent.append(span);
    cursor = stop;
  }
  parent.append(document.createTextNode(text.slice(cursor,to)));
}

function emphasizedElement(tag, className, text, key) {
  const element = textEl(tag,className);
  appendEmphasizedText(element,text,lessonEmphasis[key]);
  return element;
}

function sectionHeading(block,index) {
  const h = emphasizedElement(block.kind === 'heading' ? 'h2' : 'h3',
    block.kind === 'heading' ? 'chapterHead' : 'sectionHead', block.text, index+'.text');
  h.id = 'section-' + index;
  els.body.append(h);
  addSectionLink(majorSectionLabels.get(block.text.trim().toUpperCase()),h);
}

function paintCompletion(control,state) {
  const done = !!state.done[control.dataset.question];
  control.setAttribute('aria-pressed',String(done));
  control.setAttribute('aria-label','ここまで完了');
  if(control.classList.contains('lessonComplete'))control.textContent=done?'✓ ここまで完了':'ここまで完了';
  else control.replaceChildren('ここまで', textEl('br'), '完了');
}
function refreshCompletion(state,uid){
 for(const control of els.body.querySelectorAll('.doneButton'))paintCompletion(control,state);
 progress();noteQuickCompletion(uid);savePosition(uid);recordStudy();
}

function questionBlock(b,index) {
  const state = lessonState(currentLesson);
  const card = textEl('article','questionCard');
  card.id = 'item-' + encodeURIComponent(b.uid);
  card.dataset.item = b.uid;
  card.append(textEl('strong','qNumber',b.id));
  if (b.hint) card.append(emphasizedElement('div','prompt',b.hint,index+'.hint'));

  const actions = textEl('div','questionActions');
  actions.setAttribute('role','group');
  actions.setAttribute('aria-label',b.id + ' の操作');
  appendTrackButtons(actions,b,false,true);
  const doneBtn = button('', 'markButton doneButton', () => {
    if (!completeThrough(state,b,index)) return;
    refreshCompletion(state,b.uid);
  });
  doneBtn.dataset.question = b.id;
  paintCompletion(doneBtn,state);

  const revBtn = button('', 'markButton reviewButton', () => {
    state.review[b.id] = !state.review[b.id];
    paintReview();
    progress();
    savePosition(b.uid);
  });
  function paintReview() {
    const marked = !!state.review[b.id];
    revBtn.setAttribute('aria-pressed',String(marked));
    revBtn.setAttribute('aria-label','あとで見直す');
    revBtn.replaceChildren('あとで', textEl('br'), '見直す');
  }
  paintReview();
  actions.append(doneBtn,revBtn);
  card.append(actions);

  const details = textEl('details','answer');
  details.open = !!(els.allAnswers.checked || state.answers[b.id]);
  const summary = textEl('summary','','答え・和訳・注釈を見る');
  details.append(summary,emphasizedElement('div','answerBody',b.answer || b.verbatim || '',index+'.answer'));
  summary.addEventListener('click',() => {
    if (els.allAnswers.checked) return;
    state.answers[b.id] = !details.open;
    savePosition(b.uid);
    if (!details.open) recordStudy();
  });
  card.append(details);
  els.body.append(card);
}
function mediaBlock(b,parent=els.body){const r=textEl('div','audioRow');r.id='item-'+encodeURIComponent(b.uid);r.dataset.item=b.uid;r.append(textEl('strong','',b.id));if(b.audio){renderAudioBtns(r,b,b.audio.endsWith('r.mp3'))}else{r.append(textEl('span','small muted','この番号の音声は同梱されていません'))}parent.append(r)}
function lessonText(text, className, practiceAudio, key) {
  const ranges = lessonEmphasis[key];
  const block = textEl('div', className);
  if (!practiceAudio) {
    appendEmphasizedText(block,text,ranges);
    return block;
  }
  const examples = /^(?:\[([ABCD])\]\n([^\n]+)|[ \t]*([1-3])\.[ \t]*(?:英語のリズムとは？|強音部は、ほぼ等間隔であらわれる|リズムトレーニング))$/gm;
  const occurrences = {};
  let start = 0;
  for (const match of text.matchAll(examples)) {
    const [, label, sentence, section] = match;
    if (section) {
      appendEmphasizedText(block,text,ranges,start,match.index);
      const heading = textEl('span','prepSectionAnchor');
      appendEmphasizedText(heading,text,ranges,match.index,match.index+match[0].length);
      heading.id = 'prep-section-' + section;
      block.append(heading);
      addSectionLink(prepSectionLabels.get(section),heading);
      start = match.index + match[0].length;
      continue;
    }
    const track = practiceAudio[label];
    if (!track || sentence.toLowerCase() !== track.text.toLowerCase()) continue;
    const end = match.index + match[0].length;
    appendEmphasizedText(block,text,ranges,start,end);
    const count = occurrences[label] = (occurrences[label] || 0) + 1;
    const uid = `prep-${label}-${count}`;
    const controls = textEl('div', 'practiceAudio');
    controls.id = 'item-' + uid;
    controls.dataset.item = uid;
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', `[${label}] の音声`);
    renderAudioBtns(controls, {id:`[${label}]`, uid, audio:track.audio, repeat:track.repeat});
    if(currentLesson===0){
      const state=lessonState(0);
      const complete=button('','markButton doneButton',()=>{if(completePrep(state,uid))refreshCompletion(state,uid);});
      complete.dataset.question=uid;paintCompletion(complete,state);
      controls.querySelector('.audioButtons').append(complete);
    }
    block.append(controls);
    start = end;
  }
  appendEmphasizedText(block,text,ranges,start);
  return block;
}

function renderLessonEnd() {
  const end = textEl('nav','lessonNavigation lessonEnd');
  end.setAttribute('aria-label','レッスン末尾');
  end.id='item-lesson-end';end.dataset.item='lesson-end';
  const state=lessonState(currentLesson);
  const complete=button('','mini markButton doneButton lessonComplete',()=>{if(completeLesson(state))refreshCompletion(state,'lesson-end');});
  complete.dataset.question=lessonEndId;paintCompletion(complete,state);end.append(complete);
  if (currentLesson < 41) {
    end.append(button('次のレッスンへ →','mini primary',
      () => chooseLesson(currentLesson + 1,'navigation')));
  } else {
    end.append(textEl('strong','','全レッスン終了'));
    end.append(button('レッスン一覧へ戻る','mini',() => {
      $('lessonPicker').scrollIntoView({block:'start',behavior:'instant'});
      els.select.focus({preventScroll:true});
    }));
  }
  els.body.append(end);
}

function render(){const d=currentData;if(!d)return;els.body.replaceChildren();els.sections.replaceChildren();const title=textEl('h1','lessonTitle',d.title);els.body.append(title);
 if(currentLesson>0){
   const nav=textEl('nav','lessonNavigation');
   nav.setAttribute('aria-label','レッスン冒頭');
   nav.append(button('← 前のレッスンへ','mini',()=>chooseLesson(currentLesson-1,'navigation')));
   els.body.append(nav);
 }
 if(els.plain.checked){els.body.append(lessonText(d.source_text,'sourceBox',d.practice_audio,'source'));renderLessonEnd();placeAudioStatus();progress();return}
 d.blocks.forEach((b,i)=>{
  if(b.kind==='text'&&currentLesson===41&&i===d.blocks.length-1&&quickActive){
   const box=textEl('div','textBlock');let offset=0;const parts=b.text.split('\n\n');
   parts.forEach((part,j)=>{const span=textEl('span','');span.dataset.quickIndex=String(i+j);const end=offset+part.length+(j<parts.length-1?2:0);appendEmphasizedText(span,b.text,lessonEmphasis[i+'.text'],offset,end);box.append(span);offset=end;});
   els.body.append(box);return;
  }
  if(b.kind==='heading'||b.kind==='heading2')sectionHeading(b,i);
  else if(b.kind==='text')els.body.append(lessonText(b.text,'textBlock',d.practice_audio,i+'.text'));
  else if(b.kind==='question')questionBlock(b,i);
  else if(b.kind==='audio')mediaBlock(b);
  if(els.body.lastElementChild)els.body.lastElementChild.dataset.quickIndex=String(i);
 });
 const extras=supplementalAudio[currentLesson];
 if(extras?.length){
   const list=textEl('details','answer');
   list.append(textEl('summary','','このレッスンの追加音声'));
   extras.forEach((name,i)=>{mediaBlock({id:name,uid:'extra-'+name,audio:name},list);list.lastElementChild.dataset.quickIndex=String(d.blocks.length+i);});
   els.body.append(list);
 }
 renderLessonEnd();
 placeAudioStatus();
 progress();
 quickMarkerPaint();
}
async function chooseLesson(n, remember = false) {
  if (!Number.isInteger(n) || n < 0 || n > 41) return false;
  quickClear(!!remember);
  clearTimeout(scrollTimeout);
  saveViewport();
  const request = ++lessonRequest;
  currentData = null;
  currentLesson = n;
  els.select.value = String(n);
  els.audioStatus.textContent = '';
  audioAction++;
  endTen();
  els.player.pause();
  currentAudio = null;
  selectedAudio = null;
  cancelAudioLoad();
  els.player.removeAttribute('src');
  els.player.load();
  paintPlayback();
  els.body.replaceChildren(textEl('p', '', '教材を読み込んでいます…'));
  try {
    const resp = await MB.read(`data/lesson-${String(n).padStart(2, '0')}.json`, {cache:'no-cache'});
    if (!resp.ok) throw Error('HTTP ' + resp.status);
    const data = await resp.json();
    const styles = await officialEmphasis;
    if (request !== lessonRequest) return false;
    lessonEmphasis = styles[n] || {};
    window.scrollTo({top:0, behavior:'instant'});
    savedViewport = window.scrollY;
    viewportChanged = false;
    currentData = data;
    render();
    if (remember === 'navigation') save.resumeLesson = n;
    if (remember) savePosition(null, null);
    if (remember === 'navigation') recordStudy(false);
    return true;
  } catch (e) {
    if (request !== lessonRequest) return false;
    els.body.replaceChildren(textEl('p', '', '教材の読み込みに失敗しました：' + e.message));
    return false;
  }
}

async function resume() {
  quickClear();
  if (Number.isInteger(save.resumeLesson) && save.resumeLesson >= 0 && save.resumeLesson <= 41) {
    await chooseLesson(save.resumeLesson);
    return;
  }
  const completed = latestCompletion();
  if (completed) {
    if ((currentLesson !== completed.lesson || !currentData) && !await chooseLesson(completed.lesson)) return;
    if (els.plain.checked) {
      els.plain.checked = false;
      render();
    }
    const uid = completed.uid || currentData.blocks.find(
      block => block.kind === 'question' && block.id === completed.id
    )?.uid;
    const card = uid && document.getElementById('item-' + encodeURIComponent(uid));
    if (card) {
      els.body.querySelector('.questionCard.current')?.classList.remove('current');
      card.classList.add('current');
      card.scrollIntoView({block:'start', behavior:'instant'});
      clearTimeout(scrollTimeout);
      savedViewport = window.scrollY;
      viewportChanged = false;
      return;
    }
  }
  const last = {...save.last};
  if ((currentLesson !== last.lesson || !currentData) && !await chooseLesson(last.lesson)) return;
  els.plain.checked = !!last.plain;
  render();
  const el = last.item && document.getElementById('item-' + encodeURIComponent(last.item));
  if (el && last.anchor !== false) {
    const panel = el.closest('details');
    if (panel) panel.open = true;
    el.scrollIntoView({block:'start', behavior:'instant'});
  } else {
    window.scrollTo({top:last.scrollY || 0, behavior:'instant'});
  }
  savedViewport = window.scrollY;
  viewportChanged = false;
  if (!last.audio) return;
  audioAction++;
  endTen();
  els.player.pause();
  currentAudio = audioAliases[last.audio] || last.audio;
  selectedAudio = {file:currentAudio, uid:last.item, mode:currentAudio.endsWith('r.mp3') ? 'practice' : 'normal'};
  placeAudioStatus();
  try {
    await loadAudio(currentAudio, false, last.seconds);
  } catch (error) {
    els.audioStatus.textContent = error.name==='ExternalAudioError'?error.message:'前回の音声を読み込めませんでした。設問の再生ボタンをお試しください。';
  }
}

function saveOnExit() {
  clearTimeout(scrollTimeout);
  saveViewport();
  if(quickActive&&modeCard.hidden){captureQuickViewport();writeStore();}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveOnExit();
});
window.addEventListener('pagehide', saveOnExit);
window.addEventListener('scroll', () => {
  if (!currentData || window.scrollY === savedViewport) return;
  viewportChanged = true;
  clearTimeout(scrollTimeout);
  scrollTimeout = setTimeout(saveViewport, 350);
}, {passive:true});
function saveAudioTime() {
  if (els.player.src !== silentAudio && currentAudio && save.last.lesson === currentLesson && save.last.audio === currentAudio) {
    save.last.seconds = els.player.currentTime || 0;
    writeStore();
  }
}
let audioSecond = null;
els.player.addEventListener('timeupdate', () => {
  const stamp = currentAudio + ':' + Math.floor(els.player.currentTime);
  if (stamp === audioSecond) return;
  audioSecond = stamp;
  saveAudioTime();
});
els.player.addEventListener('pause', () => {
  paintPlayback();
  saveAudioTime();
  if (ten?.ready && els.player.paused && !els.player.ended) {
    ten.paused = true;
    showTenProgress();
  }
});
els.player.addEventListener('play', () => {
  paintPlayback();
  if (ten?.ready) {
    ten.paused = false;
    showTenProgress();
  }
});
els.player.addEventListener('ratechange', fixAudioRate);
let lastRecordedAudioAction = -1;
els.player.addEventListener('playing', () => {
  if (!currentAudio || els.player.src === silentAudio || lastRecordedAudioAction === audioAction) return;
  lastRecordedAudioAction = audioAction;
  recordStudy();
});
window.addEventListener('online', () => void syncReminder());
els.player.addEventListener('error',()=>{if(els.player.error)els.audioStatus.textContent='MP3の読み込みに失敗しました（コード '+els.player.error.code+'）。サイトの音声ファイル配信設定を確認してください。'});
els.player.addEventListener('ended', () => {
  paintPlayback();
  writeStore();
  if (!ten?.ready || !els.player.ended || els.player.src === silentAudio) return;
  if (ten.count === 10) {
    endTen(true);
    return;
  }
  ten.count++;
  els.player.currentTime = 0;
  showTenProgress();
  void playTen(ten);
});
els.resume.addEventListener('click',()=>{if(storedQuickSession())void startQuick();else void resume();});
els.select.addEventListener('change',()=>chooseLesson(Number(els.select.value),true));els.allAnswers.addEventListener('change',render);els.plain.addEventListener('change',()=>{if(els.plain.checked)quickClear(true);render();});
$('downloadSave').addEventListener('click',()=>{const blob=new Blob([JSON.stringify(save,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='モゴモゴ進捗_'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$('importSave').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!d||!d.lessons||!d.last||!Number.isInteger(d.last.lesson))throw Error('形式が違います');clearTimeout(scrollTimeout);viewportChanged=false;save=d;syncedRevision=-1;quickClear();delete save.quickSession;showModeCard();void updateQuickCard();writeStore();void syncReminder();await chooseLesson(save.last.lesson);await resume();els.saveStatus.textContent='保存した学習記録を読み込みました。';}catch(e){els.saveStatus.textContent='進捗を読み込めませんでした：'+e.message}e.target.value=''});
async function init(){readStore();try{const res=await MB.read('data/catalog.json');if(!res.ok)throw Error('HTTP '+res.status);catalog=await res.json();for(const l of catalog){const o=document.createElement('option');o.value=l.number;o.textContent=(l.number===0?'準備':`L.${l.number}`)+' '+l.title.replace(/^Lesson\s*\d+[:：\s]*/i,'').replace(/\(\d+\)\s*$/,'');els.select.append(o)}const suspended=storedQuickSession();const initLesson=suspended?.range.lesson??(Number.isInteger(save.last.lesson)?save.last.lesson:2);await chooseLesson(initLesson);quickInitDone=true;await updateQuickCard();const launchURL=new URL(location.href);const fromReminder=launchURL.searchParams.has('reminder');if(fromReminder){launchURL.searchParams.delete('reminder');try{history.replaceState(history.state,'',launchURL.href)}catch{}}if(fromReminder||pendingQuickNotice||suspended){pendingQuickNotice=false;await startQuick();}void syncReminder();els.saveStatus.textContent='進捗はこの端末内に保存されます。';}catch(e){els.body.replaceChildren(textEl('p','','端末の教材データが読み込めません：'+e.message));els.saveStatus.textContent='教材ファイルを再登録してください。'}}
navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='mogomogo:notification'){if(!quickInitDone)pendingQuickNotice=true;else void startQuick();}});
init();

/* mogomogo-build:v2.8 */
{
 const panel=$('appSettings'),toggle=$('settingsToggle'),close=$('settingsClose'),button=$('checkAppUpdate'),status=$('appUpdateStatus');
 const toolbar=document.querySelector('.toolbar');
 function syncToolbarHeight(){const height=toolbar.getBoundingClientRect().height;if(height>0)document.documentElement.style.setProperty('--toolbar-height',Math.ceil(height)+'px');}
 syncToolbarHeight();
 if(typeof ResizeObserver!=='undefined')new ResizeObserver(syncToolbarHeight).observe(toolbar);
 window.addEventListener('resize',syncToolbarHeight);
 function showSettings(open){syncToolbarHeight();panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));}
 toggle.addEventListener('click',()=>showSettings(panel.hidden));
 close.addEventListener('click',()=>{showSettings(false);toggle.focus();});
 $('chooseStudyMode').addEventListener('click',()=>{showSettings(false);showModeCard(true);});
 function waitForActivation(worker){
  if(!worker||worker.state==='activated')return Promise.resolve();
  return new Promise((resolve,reject)=>{
   let timer;
   const finish=err=>{clearTimeout(timer);worker.removeEventListener('statechange',check);err?reject(err):resolve();};
   function check(){if(worker.state==='activated')finish();else if(worker.state==='redundant')finish(new Error('更新の取得に失敗しました'));}
   timer=setTimeout(()=>finish(new Error('更新処理が完了しませんでした。再度お試しください')),45000);
   worker.addEventListener('statechange',check);check();
  });
 }
 button.addEventListener('click',async()=>{
  if(!navigator.onLine){status.textContent='オンラインに接続してから更新してください。';return;}
  button.disabled=true;status.textContent='最新版を確認しています…';
  try{
   if(!navigator.serviceWorker)throw new Error('この環境はアプリ更新に対応していません');
   const reg=await navigator.serviceWorker.getRegistration(location.href);
   if(!reg)throw new Error('オフライン起動の準備中です。再度お試しください');
   await reg.update();
   const pending=reg.installing||reg.waiting;
   if(pending){status.textContent='最新版を準備しています…';await waitForActivation(pending);}
   status.textContent='確認完了。アプリを再読み込みします。';
   saveOnExit();location.reload();
  }catch(e){status.textContent='更新できませんでした：'+e.message;button.disabled=false;}
 });
}

})();

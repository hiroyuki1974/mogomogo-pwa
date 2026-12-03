import json, pathlib, subprocess, time, sys, base64
from playwright.sync_api import sync_playwright

# Synthetic text and audio only: no purchased textbook data in CI.
counts=[2,74,51,68,100,17,69,70,64,18,65,62,102,18,87,72,30,21,53,60,53,50,25,67,46,46,48,47,35,67,64,60,55,60,30,27,30,20,19,19,18,19]
prep="Intro\n 1. 英語のリズムとは？\n"+"".join(f"[{c}]\nExample {c}.\n" for c in "ABCD")+" 2.強音部は、ほぼ等間隔であらわれる\nSection two.\n 3.リズムトレーニング\n"+"".join(f"[{c}]\nExample {c}.\n" for c in "ABCD")+"Last paragraph."
def data(n):
    if n==0: return {"number":0,"title":"Synthetic prep","blocks":[{"kind":"heading","text":"Preparation"},{"kind":"text","text":prep}],"source_text":prep,"practice_audio":{c:{"text":f"Example {c}.","audio":f"{c}.mp3","repeat":f"{c}r.mp3"} for c in "ABCD"}}
    blocks=[{"kind":"heading","text":"EXAMPLES"}]
    for i in range(1,counts[n]):
        if n==41 and i==18: blocks.append({"kind":"text","text":"\n\n".join(f"Synthetic paragraph {j}" for j in range(6))})
        elif i%4==0: blocks.append({"kind":"text","text":f"Explanation {i}"})
        elif i%4==1: blocks.append({"kind":"audio","id":str(i),"uid":f"a{i}","audio":"test.mp3"})
        else: blocks.append({"kind":"question","id":f"q{i}","uid":f"q{i}","audio":"test.mp3","hint":f"Question {i}","answer":"Synthetic answer"})
    return {"number":n,"title":f"Lesson {n}","blocks":blocks,"source_text":"Synthetic original"}
fixtures={"data/catalog.json":[{"number":i,"title":f"Lesson {i}"} for i in range(42)],"data/official-emphasis.json":{}}
fixtures.update({f"data/lesson-{i:02}.json":data(i) for i in range(42)})
stub="window.MB={read:async p=>new Response(JSON.stringify(("+json.dumps(fixtures,ensure_ascii=False)+")[p]??{}),{status:200}),mode:()=> 'internal'};document.getElementById('study').hidden=false;const s=document.createElement('script');s.src='app.js';document.body.append(s);"
server=subprocess.Popen([sys.executable,"-m","http.server","8765"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(.5)
try:
 with sync_playwright() as p:
  browser=getattr(p,sys.argv[1]).launch()
  page=browser.new_page(viewport={"width":390,"height":844})
  page.route("**/library.js",lambda r:r.fulfill(content_type="application/javascript",body=stub))
  page.route("**/push.js",lambda r:r.fulfill(content_type="application/javascript",body=""))
  errors=[]; page.on("pageerror",lambda e:errors.append(str(e)))
  page.goto("http://127.0.0.1:8765/index.html")
  page.wait_for_function("!document.querySelector('#quickStart').disabled")
  def saved():return page.evaluate("JSON.parse(localStorage.getItem('mogomogo-private-v1'))")
  def show_modes():
   if not page.locator("#quickCard").is_visible():
    page.locator("#settingsToggle").click()
    page.locator("#chooseStudyMode").click()
   page.wait_for_function("!document.querySelector('#quickStart').disabled")
  def start():
   show_modes()
   page.locator("#quickStart").click()
   page.wait_for_selector("#quickBeginMarker")
   page.wait_for_selector("#quickEndMarker")
   assert not page.locator("#quickCard").is_visible()
  def finish(expected):
   page.locator("#quickEndMarker .quickFinish").click()
   page.wait_for_function("document.querySelector('#quickEndMarker')?.textContent.includes('今日の学習完了')")
   assert saved()["quickCursor"]==expected,(saved()["quickCursor"],expected)
  # Ordinary reading hides the chooser and leaves the original reader available.
  page.locator("#normalStart").click()
  assert not page.locator("#quickCard").is_visible()
  assert page.locator("#lessonPicker").is_visible()
  assert page.locator("#quickBeginMarker").count()==0
  start()
  assert "準備レッスン" in page.locator("#quickSummary").text_content()
  assert page.locator("#quickEndMarker").evaluate("(e)=>e.nextElementSibling.id")=="prep-section-3"
  # Background/OS eviction: a reload must restore the same unfinished range.
  page.locator("#item-prep-B-1").evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
  page.wait_for_timeout(400)
  expected_scroll=page.evaluate("window.scrollY")
  page.evaluate("window.dispatchEvent(new Event('pagehide'))")
  assert saved()["quickSession"]["start"]==0 and saved()["quickSession"]["end"]==2
  assert abs(saved()["quickSession"]["scrollY"]-expected_scroll)<3
  page.reload()
  page.wait_for_selector("#quickBeginMarker")
  page.wait_for_function("document.querySelector('#quickCard').hidden")
  assert page.locator("#quickEndMarker").evaluate("(e)=>e.nextElementSibling.id")=="prep-section-3"
  assert abs(page.evaluate("window.scrollY")-expected_scroll)<5
  finish({"lesson":0,"index":2})
  assert "quickSession" not in saved()
  assert saved()["lessons"]["0"]["done"]["prep-D-1"]
  assert page.get_by_role("button",name="続けてもう5分学習する",exact=True).is_visible()
  page.get_by_role("button",name="今日は終了する",exact=True).click()
  assert page.locator("#quickExitDialog").evaluate("(el)=>el.open")
  assert "学習記録を保存しました" in page.locator("#quickExitMessage").inner_text()
  assert saved()["quickCursor"]=={"lesson":0,"index":2}
  page.locator("#quickExitBack").click()
  assert not page.locator("#quickExitDialog").evaluate("(el)=>el.open")
  start(); finish({"lesson":1,"index":0})
  assert saved()["lessons"]["0"]["finished"]
  start()
  assert page.locator("#quickEndMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="8"
  finish({"lesson":1,"index":8})
  assert saved()["lessons"]["1"]["done"]["q7"]
  page.reload();page.wait_for_function("!document.querySelector('#quickStart').disabled");start()
  assert page.locator("#quickBeginMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="8"
  # Restore older records and a cursor ahead of them, then mark an earlier uncompleted question.
  def restore_cursor(lesson,index):
   record=saved()
   record["quickCursor"]={"lesson":lesson,"index":index}
   page.locator("#importSave").set_input_files({"name":"record.json","mimeType":"application/json","buffer":json.dumps(record).encode()})
   page.wait_for_function("document.querySelector('#saveStatus')?.textContent.includes('保存した学習記録を読み込みました')")
   assert saved()["quickCursor"]=={"lesson":lesson,"index":index},saved()["quickCursor"]
  restore_cursor(28,36)
  page.locator("#lessonSelect").select_option("1");page.wait_for_selector("[data-question='q10']")
  page.locator("[data-question='q10']").click()
  assert saved()["quickCursor"]=={"lesson":28,"index":36},saved()["quickCursor"]
  start()
  assert page.locator("#quickBeginMarker").evaluate("(e)=>e.closest('details').open") is True
  finish({"lesson":28,"index":42})
  # Last lesson's long note is divided at existing paragraph boundaries.
  restore_cursor(41,21)
  start()
  assert page.locator("#quickBeginMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="21"
  assert "Synthetic paragraph 5" in page.locator("#lesson").inner_text()
  finish({"lesson":41,"index":22})
  start();finish({"lesson":42,"index":0})
  assert saved()["lessons"]["41"]["finished"]
  # Warm notification event: launch directly at the next quick range.
  restore_cursor(1,8)
  page.evaluate("navigator.serviceWorker.dispatchEvent(new MessageEvent('message',{data:{type:'mogomogo:notification'}}))")
  page.wait_for_selector("#quickBeginMarker")
  assert not page.locator("#quickCard").is_visible()
  assert page.locator("#quickBeginMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="8"
  # Cold notification: consume the one-shot URL and keep records on reload.
  page.goto("http://127.0.0.1:8765/index.html?reminder=1")
  page.wait_for_selector("#quickBeginMarker")
  assert not page.locator("#quickCard").is_visible()
  assert "reminder" not in page.url
  page.reload()
  page.wait_for_selector("#quickBeginMarker")
  page.wait_for_function("document.querySelector('#quickCard').hidden")
  assert page.locator("#quickBeginMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="8"
  assert saved()["quickCursor"]=={"lesson":1,"index":8}
  # A manual completion during the quick session may advance the cursor,
  # but must not change the displayed five-minute boundary after reload.
  page.locator("[data-question='q11']").click()
  assert saved()["quickCursor"]=={"lesson":1,"index":12}
  page.reload()
  page.wait_for_selector("#quickBeginMarker")
  assert page.locator("#quickBeginMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="8"
  assert page.locator("#quickEndMarker").evaluate("(e)=>e.nextElementSibling.dataset.quickIndex")=="17"
  show_modes()
  page.locator("#normalStart").click()
  assert "quickSession" not in saved()
  page.reload()
  page.wait_for_selector("#quickCard")
  assert page.locator("#quickBeginMarker").count()==0
  assert saved()["quickCursor"]=={"lesson":1,"index":12}
  assert not errors,errors
  print("PASS "+sys.argv[1]+" quick prep, lesson, reload, monotonic progress, supplemental audio, long notes, final completion")
  browser.close()
finally:server.terminate()

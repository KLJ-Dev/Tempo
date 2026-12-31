// Vite 실행 후: TEMPO_URL=http://127.0.0.1:5173 CHROMIUM_PATH=... node tests/browser/momentDirectEdit.mjs
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
try {
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.TEMPO_URL||'http://127.0.0.1:5173');
  await page.locator('#chapterName').waitFor();
  await page.evaluate(async()=>{
    const {make}=await import('/src/hybrid/documents.js');
    const key='tempo:workspace:hybrid:v2',w=JSON.parse(localStorage.getItem(key));
    w.chapters[0].doc={...w.chapters[0].doc,canvasVersion:1,story:{id:'story',kind:'markdown',text:''},cards:[
      {id:'test-text',kind:'markdown',title:'글',text:'테스트 일반 텍스트',textFormat:'text',placement:{x:1,y:1,w:10,h:24}},
      {id:'test-md',kind:'markdown',title:'글',text:'## 테스트 제목',textFormat:'markdown',placement:{x:1,y:40,w:10,h:40}},
      {...make('databox',1,0,0,100,240),id:'test-table',columns:['내용'],rows:[[false,'첫 행']],placement:{x:0,y:140,w:12,h:80}},
      {...make('calendar',1,0,0,100,290),id:'test-calendar',placement:{x:12,y:140,w:12,h:100}},
      {...make('image',1,0,0,100,200),id:'test-image',placement:{x:0,y:250,w:10,h:60}}
    ]};
    w.pinned=0;localStorage.setItem(key,JSON.stringify(w));
  });
  await page.reload();
  await page.locator('[data-act=gui]').waitFor();
  assert.equal(await page.locator('[data-act=gui]').getAttribute('aria-pressed'),'true');
  assert.equal(await page.locator('[data-act=finish]').count(),0);
  const item=page.locator('[data-object=test-text]'),pen=item.locator('[data-act=edit]');
  await page.mouse.move(1,1);await page.waitForTimeout(200);
  assert.equal(await pen.evaluate(el=>getComputedStyle(el.closest('.wActions')).opacity),'0');
  await item.hover();await page.waitForTimeout(200);
  assert.equal(await pen.evaluate(el=>getComputedStyle(el.closest('.wActions')).opacity),'1');
  assert.equal(await pen.evaluate(el=>getComputedStyle(el).pointerEvents),'auto');
  assert.equal(await item.locator('.moveEdge.e-n').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  assert.equal(await item.locator('.resizeCorner.e-se').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  assert.equal(await page.locator('.activeTemplate').count(),0);
  await page.mouse.move(1,1);await page.waitForTimeout(200);
  assert.equal(await pen.evaluate(el=>getComputedStyle(el.closest('.wActions')).opacity),'0');
  await item.hover();await pen.click();assert(await page.locator('#pop').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('#chapterName').click();
  await item.click();await page.waitForTimeout(200);
  assert.equal(await pen.evaluate(el=>getComputedStyle(el.closest('.wActions')).opacity),'1');
  assert.equal(await item.locator('.moveEdge.e-n').evaluate(el=>getComputedStyle(el).pointerEvents),'auto');
  assert.equal(await page.locator('.selectedTemplate').count(),0);
  assert(await page.locator('[data-act=deleteSelection]').isHidden());
  await page.locator('#chapterName').click();await page.waitForTimeout(200);
  assert.equal(await pen.evaluate(el=>getComputedStyle(el.closest('.wActions')).opacity),'0');
  await item.click();await page.waitForTimeout(200);
  await pen.click();assert(await page.locator('#pop').isVisible());await page.keyboard.press('Escape');
  await item.locator('.rowText').fill('직접 입력 검증');
  await page.waitForTimeout(800);
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tempo:workspace:hybrid:v2')).chapters[0].doc.cards.find(x=>x.id==='test-text'));
  assert.equal((await stored()).text,'직접 입력 검증');
  const gesture=async(selector,dx,dy,cursor)=>{
    const edge=item.locator(selector);
    assert.equal(await edge.evaluate(el=>getComputedStyle(el).cursor),cursor);
    const r=await edge.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:12});await page.mouse.up();
    await page.waitForTimeout(200);
  };
  const before=(await stored()).placement;
  await gesture('.moveEdge.e-n',90,8,'move');
  const moved=(await stored()).placement;assert.notEqual(moved.x,before.x);
  await gesture('.resizeCorner.e-se',60,30,'nwse-resize');
  const resized=(await stored()).placement;assert(resized.w>moved.w&&resized.h>moved.h);
  await page.keyboard.press('Control+z');assert.deepEqual((await stored()).placement,moved);
  assert(await page.locator('[data-act=deleteSelection]').isHidden());
  const bounds=()=>page.locator('#paper .canvasItem').evaluateAll(items=>items.map(el=>({id:el.dataset.object,x:el.style.left,y:el.style.top,w:el.style.width,h:el.style.height})));
  const positions=await bounds();
  await page.locator('[data-act=raw]').click();
  assert.equal(await page.locator('.momentMarkdown').count(),0);
  assert.deepEqual(await bounds(),positions);
  await item.hover();await page.waitForTimeout(200);
  assert.equal(await pen.evaluate(el=>getComputedStyle(el.closest('.wActions')).opacity),'1');
  assert.equal(await item.locator('.moveEdge.e-n').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
  assert(await page.locator('[data-object=test-calendar] .wBody').isVisible());
  assert(await page.locator('[data-object=test-image] .photoSlot').isVisible());
  const tableCell=page.locator('[data-object=test-table] [data-field="1"]').first();
  await tableCell.fill('Markdown에서도 표 편집');
  assert.equal(await tableCell.inputValue(),'Markdown에서도 표 편집');
  assert.equal(await item.locator('.rawInput').inputValue(),'직접 입력 검증');
  await page.locator('[data-object=test-md] .rawInput').fill('## 원문 수정');
  await page.locator('[data-act=gui]').click();
  assert.deepEqual(await bounds(),positions);
  assert((await page.locator('[data-object=test-md]').innerText()).includes('원문 수정'));
  assert.equal(await tableCell.inputValue(),'Markdown에서도 표 편집');
  await page.locator('[data-act=chapterMenu]').click();
  assert.equal(await page.locator('#pop [data-act=begin]').count(),0);
  await page.locator('#pop [data-act=chapterSettings]').click();assert(await page.locator('#chapterRename').isVisible());
  await page.keyboard.press('Escape');
  await page.locator('[data-object=test-md] .rowText').dblclick();
  await page.locator('.rawInput').fill('## Markdown 변경');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.locator('[data-act=gui]').waitFor();
  assert((await page.locator('#paper').innerText()).includes('직접 입력 검증'));
  assert((await page.locator('#paper').innerText()).includes('Markdown 변경'));
  // 실제 터치 에뮬레이션: 연필과 조작 영역은 선택된 템플릿에만 표시한다.
  const storage=await page.evaluate(()=>localStorage.getItem('tempo:workspace:hybrid:v2'));
  const touch=await browser.newPage({viewport:{width:1000,height:900},hasTouch:true,isMobile:true});
  touch.on('pageerror',e=>errors.push(e.message));
  await touch.goto(process.env.TEMPO_URL||'http://127.0.0.1:5173');
  await touch.evaluate(value=>localStorage.setItem('tempo:workspace:hybrid:v2',value),storage);
  await touch.reload();
  await touch.locator('[data-act=gui]').waitFor();
  const a=touch.locator('[data-object=test-text]'),b=touch.locator('[data-object=test-md]');
  const opacity=el=>el.locator('.wActions').evaluate(n=>getComputedStyle(n).opacity);
  assert.equal(await opacity(a),'0');assert.equal(await opacity(b),'0');
  await a.tap();await touch.waitForTimeout(200);
  assert.equal(await opacity(a),'1');assert.equal(await opacity(b),'0');
  assert.equal(await touch.locator('.selectedTemplate').count(),0);
  assert(await touch.locator('[data-act=deleteSelection]').isHidden());
  await b.tap();await touch.waitForTimeout(200);
  assert.equal(await opacity(a),'0');assert.equal(await opacity(b),'1');
  await touch.locator('#chapterName').tap();await touch.waitForTimeout(200);
  assert.equal(await opacity(a),'0');assert.equal(await opacity(b),'0');
  assert.equal(await touch.locator('.activeTemplate').count(),0);
  await touch.close();
  assert.deepEqual(errors,[]);
  console.log('PASS: PC 연필 호버 및 터치 클릭 활성화, 바깥 해제, 이동, 크기, 자동 저장, 실행 취소, 보기 전환, Markdown 원문, 재접속');
} finally {await browser.close();}

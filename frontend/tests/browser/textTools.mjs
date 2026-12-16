// Optional real Chromium smoke test against a running Vite preview.
// Install playwright-core separately; set CHROMIUM_PATH to the Chromium executable.
// Run: TEMPO_URL=http://127.0.0.1:4173 CHROMIUM_PATH=... node tests/browser/textTools.mjs
import assert from 'node:assert/strict';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browser=await chromium.launch({
  ...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),
  headless:true,args:['--no-sandbox','--disable-dev-shm-usage'],
});
try {
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  page.setDefaultTimeout(6000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.TEMPO_URL || 'http://127.0.0.1:4173/');
  await page.locator('[data-act=choose]').nth(1).click();
  const row=page.locator('.rowText').filter({hasText:'작은 목표를 세우고'});
  const toolbar=page.locator('.contextTextTools'),popup=page.locator('.contextTextPopup');
  assert.equal(await toolbar.isVisible(),false,'읽기 모드에서는 숨김');
  await row.dblclick({position:{x:17,y:10}});
  await toolbar.waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>window.getSelection().toString()),'작은');
  await toolbar.locator('[data-text-tool=emoji]').click();
  await popup.waitFor({state:'visible'});
  await popup.locator('input').fill('축구');
  // A keyboard-sized viewport resize must retain the picker and search focus.
  await page.setViewportSize({width:720,height:420});
  await page.waitForTimeout(200);
  assert(await popup.isVisible(),'resize must not dismiss popup');
  assert(await popup.locator('input').evaluate(el=>el===document.activeElement));
  const bounds=await popup.boundingBox();
  assert(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=720&&bounds.y+bounds.height<=420);
  await page.evaluate(()=>window.scrollBy(0,100));
  await page.waitForTimeout(100);
  assert(await popup.isVisible(),'scroll must not dismiss picker');
  await popup.locator('[data-emoji="⚽"]').click();
  await popup.waitFor({state:'hidden'});
  assert(await page.locator('.rowText[contenteditable]').evaluateAll(els=>els.some(e=>e.textContent.includes('작은⚽'))));
  await page.setViewportSize({width:1280,height:800});
  const raw=page.locator('.rawInput').first();
  await raw.scrollIntoViewIfNeeded();
  await raw.focus();
  await raw.evaluate(el=>el.setSelectionRange(2,4)); // Heading text, not Markdown marker
  await toolbar.waitFor({state:'visible'});
  await toolbar.locator('[data-text-tool=bold]').click();
  assert((await raw.inputValue()).includes('**학습**'));
  await raw.press('End');
  await raw.press('Space');
  await page.keyboard.insertText(':soccer');
  await popup.waitFor({state:'visible'});
  await raw.press('Enter');
  assert((await raw.inputValue()).includes('⚽'));
  assert(!(await raw.inputValue()).includes(':soccer'));
  await raw.press('End');
  await raw.press('Space');
  await page.keyboard.insertText('/emoji');
  await popup.waitFor({state:'visible'});
  await popup.locator('input').fill('calendar');
  await popup.locator('[data-emoji="📅"]').click();
  assert((await raw.inputValue()).includes('📅'));
  assert(!(await raw.inputValue()).includes('/emoji'));
  // Read mode and persistence.
  await page.locator('[data-act=finish]').click();
  await toolbar.waitFor({state:'hidden'});
  await popup.waitFor({state:'hidden'});
  await page.reload();
  await page.locator('[data-act=choose]').nth(1).click();
  assert((await page.locator('#paper').innerText()).includes('작은⚽'));
  assert((await page.locator('#paper').innerText()).includes('📅'));
  assert.deepEqual(errors,[]);
  console.log('PASS: double-click, text and Markdown selection, emoji search, viewport resize, :command, /emoji, persistence and read-mode dismissal');
} finally {await browser.close();}

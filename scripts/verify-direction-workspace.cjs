// Local-only browser verification against an existing system Chrome CDP port.
const fs = require('node:fs'); const path = require('node:path'); const assert = require('node:assert/strict');
const port = Number(process.argv[2]); const live = process.argv.includes('--live');
const dir = path.resolve('.aviram/direction-workspace-20261128');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find(t => t.type === 'page' && t.url.startsWith('http://127.0.0.1:3000/'));
  if (!target) throw new Error('Open the local Copylab test tab first.');
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject });
  let id = 0; const pending = new Map();
  ws.onmessage = event => { const msg = JSON.parse(event.data); const item = pending.get(msg.id); if (!item) return; clearTimeout(item.timer); pending.delete(msg.id); msg.error ? item.reject(new Error(JSON.stringify(msg.error))) : item.resolve(msg.result) };
  const send = (method, params = {}) => new Promise((resolve, reject) => { const requestId = ++id; pending.set(requestId, { resolve, reject, timer: setTimeout(() => { pending.delete(requestId); reject(new Error(`Timeout: ${method}`)) }, 15000) }); ws.send(JSON.stringify({ id: requestId, method, params })) });
  const evaluate = async expression => { const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (response.exceptionDetails) throw new Error(JSON.stringify(response.exceptionDetails)); return response.result.value };
  const until = async (expression, timeout = 12000) => { const start = Date.now(); while (Date.now() - start < timeout) { if (await evaluate(expression)) return; await wait(100) } throw new Error(`Condition timed out: ${expression}`) };
  const clickExpression = async expression => {
    const point = await evaluate(`(()=>{const e=${expression};if(!e)throw Error('Element missing');if(e.disabled)throw Error('Element disabled');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point }); await wait(80);
  };
  const button = name => clickExpression(`[...document.querySelectorAll('button')].find(e=>e.textContent.replace(/↗/g,'').trim()===${JSON.stringify(name)})`);
  const click = selector => clickExpression(`document.querySelector(${JSON.stringify(selector)})`);
  const fill = async (selector, value) => { await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.focus();e.select()})()`); await send('Input.insertText', { text: value }); await wait(60) };
  const getProject = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(live ? 'copylab-project-v1' : 'copylab-workspace-fixture-v1')}))`);
  const status = text => until(`document.querySelector('.workspace-message')?.textContent.includes(${JSON.stringify(text)})`, live ? 110000 : 12000);
  const shot = async name => { const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(path.join(dir, name), Buffer.from(data, 'base64')) };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  try {
    if (live) {
      const stage = process.argv[process.argv.indexOf('--live') + 1];
      const receiptPath = path.join(dir, 'live-submissions.json');
      const receipts = fs.existsSync(receiptPath) ? JSON.parse(fs.readFileSync(receiptPath, 'utf8')) : [];
      const reserve = () => {
        if (receipts.length >= 4 || receipts.some(r => r.stage === stage)) throw new Error('Four-call cap or duplicate stage: no automatic paid retries.');
        receipts.push({ stage, reservedAt: new Date().toISOString(), status: 'reserved' });
        fs.writeFileSync(receiptPath, JSON.stringify(receipts, null, 2));
      };
      await until(`document.querySelector('.project-toolbar p')?.textContent==='Saved in this browser'`);
      if (stage === 'source') {
        if ((await getProject()).source) throw new Error('Existing live project present; refusing to replace it.');
        reserve(); await fill('#page-url', 'https://voicealign.xyz/'); await button('Get started'); await status('Check the product');
        const original = 'Getting deep input from users and your team is hard. With VoiceAlign they just talk, and you get clear next steps.';
        const source = (await getProject()).source;
        assert(source.replace(/\s+/g, ' ').includes(original));
        await clickExpression(`[...document.querySelectorAll('summary')].find(e=>e.textContent==='Original copy for comparison')`);
        await fill('#original-copy', original);
      } else if (stage === 'directions') {
        await click('.check-label input'); reserve(); await button('Find three directions'); await status('Choose the idea');
      } else if (stage === 'draft') {
        const requested = process.argv[process.argv.indexOf('--direction') + 1];
        assert(['D1', 'D2', 'D3'].includes(requested), 'Choose an observed direction explicitly.');
        await click(`input[name=direction][value=${requested}]`); reserve(); await button('Develop this direction'); await status('Your draft is ready');
      } else if (stage === 'revision') {
        await fill('#revision-note', 'Keep this idea, but make the product action clearer. Avoid invented promises and stock sales phrasing.');
        reserve(); await button('Propose a revision'); await status('A revision is ready');
      } else throw new Error('Unknown live stage.');
      receipts.at(-1).status = 'complete'; receipts.at(-1).completedAt = new Date().toISOString();
      fs.writeFileSync(receiptPath, JSON.stringify(receipts, null, 2));
      const project = await getProject();
      assert.equal(project.preference, ''); assert.equal(project.ready, false);
      fs.writeFileSync(path.join(dir, `live-${stage}.json`), JSON.stringify(project, null, 2));
      await evaluate('window.scrollTo(0,0)'); await shot(`live-${stage}.png`);
      console.log(JSON.stringify({ stage, brief: project.brief, directions: project.directions, draft: project.draft, proposal: project.proposal, paidCallsReserved: receipts.length }, null, 2));
      return;
    }
    await evaluate(`localStorage.removeItem('copylab-workspace-fixture-v1')`);
    await send('Page.reload'); await until(`document.querySelector('.project-toolbar p')?.textContent==='Saved in this browser'`);
    await fill('#page-url', 'voicealign.xyz');
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    await status('Check the product');
    assert.equal(await evaluate(`document.body.textContent.includes('1 imports · 1 reads')`), true);
    await clickExpression(`[...document.querySelectorAll('summary')].find(e=>e.textContent==='Original copy for comparison')`);
    await fill('#original-copy', 'Share a link. People speak their thoughts.');
    assert.equal((await getProject()).brief.facts.length, 3);
    await click('.check-label input'); await button('Find three directions'); await status('Choose the idea');
    assert.equal(await evaluate(`document.querySelectorAll('input[name=direction]').length`), 3);
    await evaluate('window.scrollTo(0,0)'); await shot('fixture-directions-desktop.png');
    await click('input[name=direction]'); await button('Develop this direction'); await status('Your draft is ready');
    const baseline = await getProject(); assert.equal(baseline.versions.length, 1);
    await fill('#draft-headline', 'A manually edited headline '); await click('#revision-note');
    const manuallyEdited = (await getProject()).draft;
    await fill('#revision-note', 'Be direct');
    const position = await evaluate(`document.querySelector('#draft-headline').getBoundingClientRect().top+scrollY`);
    await button('Propose a revision'); await status('A revision is ready');
    assert.deepEqual((await getProject()).draft, manuallyEdited);
    assert.equal(await evaluate(`document.querySelector('#draft-headline').getBoundingClientRect().top+scrollY`), position);
    await send('Page.reload'); await status('Your project is restored');
    assert.equal((await getProject()).proposal.note, 'Be direct');
    await button('Accept revision'); await status('Revision accepted');
    const accepted = await getProject(); assert.equal(accepted.draft.headline, 'Hear what people wanted to tell you');
    for (const key of ['subhead', 'body', 'cta']) assert.equal(accepted.draft[key], manuallyEdited[key]);
    assert.equal(accepted.events.at(-1).detail, 'Be direct');
    await fill('#revision-note', 'Try a second possibility'); await button('Propose a revision'); await status('A revision is ready');
    await button('Keep my wording'); assert.deepEqual((await getProject()).draft, accepted.draft);
    await button('Propose a revision'); await status('A revision is ready'); await fill('#draft-headline', 'A later manual change');
    assert.equal(await evaluate(`[...document.querySelectorAll('button')].find(e=>e.textContent==='Accept revision').disabled`), true);
    await button('Keep my wording');
    const beforeFailure = (await getProject()).draft;
    await button('Fail next request'); await button('Propose a revision'); await status('Fixture failure');
    assert.deepEqual((await getProject()).draft, beforeFailure);
    await evaluate('window.scrollTo(0,0)'); await shot('fixture-draft-desktop.png');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true);
    await evaluate('window.scrollTo(0,0)'); await shot('fixture-mobile.png');
    await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
    // Preference belongs to the fixture, not the real user or the live copy.
    await click('input[name=preference]'); await fill('#preference-reason', 'Synthetic fixture preference: tests that a reason survives reload.');
    await click('.decision-box .check-label input');
    await send('Page.reload'); await status('Your project is restored');
    assert.equal((await getProject()).preference, 'draft'); assert.equal((await getProject()).ready, true);
    const downloads = path.join(dir, 'fixture-downloads'); fs.mkdirSync(downloads, { recursive: true });
    await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    await button('Download copy'); await status('Draft downloaded'); await wait(300);
    assert.equal(fs.readFileSync(path.join(downloads, 'copylab-draft.txt'), 'utf8'), Object.values((await getProject()).draft).join('\n\n'));
    await button('Download project'); await wait(300);
    const saved = JSON.parse(fs.readFileSync(path.join(downloads, 'copylab-project.json'), 'utf8'));
    await button('Edit source and brief');
    await click('.source-input-details summary');
    await fill('#source-copy', 'Replacement source for a different brief. Existing drafts and their original facts must survive this edit.');
    await send('Page.reload'); await status('Your project is restored');
    assert.deepEqual((await getProject()).draft, saved.draft); assert.equal((await getProject()).directions.length, 0);
    assert.equal((await getProject()).context.brief.facts[0].quote, 'Share a link.');
    const { root } = await send('DOM.getDocument'); const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: 'input[type=file]' });
    await send('DOM.setFileInputFiles', { nodeId, files: [path.join(downloads, 'copylab-project.json')] }); await status('Saved project read');
    await button('Open saved project'); await status('Saved project opened'); assert.deepEqual((await getProject()).draft, saved.draft);
    const invalid = path.join(downloads, 'invalid.json'); fs.writeFileSync(invalid, '{"schema":999}');
    await send('DOM.setFileInputFiles', { nodeId, files: [invalid] }); await status('not a valid'); assert.deepEqual((await getProject()).draft, saved.draft);
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 });
    assert.notEqual(await evaluate('document.activeElement.tagName'), 'BODY');
    const evidence = { at: new Date().toISOString(), environment: 'Local dev, system Chrome; desktop 1200x900 and emulated mobile 390x844', checks: ['import', 'source review', 'three directions', 'draft', 'manual edit', 'proposal leaves draft unchanged', 'stable draft position', 'reload proposal retains note', 'accept changes one field', 'reject preserves draft', 'stale proposal blocked', 'failure preserves draft', 'mobile no overflow', 'preference and intent persistence (fixture only)', 'text export bytes', 'project export', 'source changes survive reload', 'draft context retained', 'project reopen', 'invalid project preserves work', 'keyboard focus'], passed: true };
    fs.writeFileSync(path.join(dir, 'browser-verification.json'), JSON.stringify(evidence, null, 2)); console.log(JSON.stringify(evidence, null, 2));
  } finally { await send('Emulation.clearDeviceMetricsOverride').catch(() => {}); ws.close() }
})().catch(error => { console.error(error); process.exitCode = 1 });

/* Regression scenarios for field inspections, map selection and the work queue. No production connection. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.DONGGU_PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const server = http.createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + decodeURIComponent(name) + (name.endsWith('/') ? 'index.html' : ''));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' })[path.extname(file)] || 'application/octet-stream');
  res.end(name === '/firebase-config.js' ? 'window.FIREBASE_CONFIG=null;' : fs.readFileSync(file));
});
let browser, origin;
before(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ executablePath: process.env.DONGGU_CHROMIUM || undefined, headless: true });
});
after(async () => { await browser?.close(); server.close(); });
async function visit(t, { desktop = false, url = '/', width, height } = {}) {
  const ctx = await browser.newContext({ locale: 'ko-KR', timezoneId: 'Asia/Seoul', serviceWorkers: 'block', hasTouch: !desktop,
    viewport: { width: width || (desktop ? 1366 : 360), height: height || (desktop ? 768 : 740) } });
  const errors = [];
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, []); });
  await ctx.addInitScript(kind => {
    localStorage.setItem('dg-device', kind);
    localStorage.setItem('dg-role', kind === 'phone' ? 'inspector' : 'admin');
  }, desktop ? 'desktop' : 'phone');
  await ctx.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(12000);
  await page.goto(origin + url);
  if (url === '/') await page.waitForFunction(() => S.live && S.me === 'local' && DGOffline.ready && DGIntegration.initialized);
  return page;
}
async function savedInspection(page, field, value) {
  const limit = Date.now() + 12000;
  do {
    const row = await page.evaluate(async ([field, value]) => (await db.readAll('inspections')).find(r => r[field] === value), [field, value]);
    if (row) return row;
    await page.waitForTimeout(60);
  } while (Date.now() < limit);
  assert.fail('Stored inspection missing for ' + field);
}
async function inspection(t) {
  const page = await visit(t, { width: 390, height: 844 });
  await page.evaluate(() => openLight(S.lights.find(l => !l.removed && !l.posApprox).id));
  await page.locator('#iMemo').waitFor({ state: 'attached' });
  return page;
}
test('fill only unanswered checks and keep the saved fault, reason and incomplete status', async t => {
  const p = await inspection(t);
  await p.click('[data-ck="lamp"][data-v="bad"]');
  await p.click('[data-ck="pole"][data-v="uninspected"]');
  await p.fill('[data-inspection-reason="pole"]', '접근 불가');
  await p.click('[data-ck="tree"][data-v="na"]');
  await p.fill('[data-inspection-reason="tree"]', '주변 나무 없음');
  await p.click('#allOk');
  const summary = await p.evaluate(() => [draft.checks.lamp, draft.checks.pole, draft.checks.tree, draft.result, document.querySelectorAll('[data-ck][aria-pressed=true]').length]);
  assert.deepEqual(summary, ['bad', 'uninspected', 'na', '고장', 8]);
  assert.equal(await p.isDisabled('#allOk'), true);
  assert.match(await p.innerText('#inspectionProgress'), /8\/8.*불량 1.*미실시 1.*고장/);
  assert.equal(await p.getAttribute('[data-res="정상"]', 'aria-pressed'), 'false');
  const id = await p.evaluate(() => draft.lightId);
  await p.click('#saveInsp');
  const record = await savedInspection(p, 'lightId', id);
  assert.equal(record.result, '고장');
  assert.equal(record.inspectionComplete, false);
  assert.deepEqual(record.checkReasons, { pole: '접근 불가', tree: '주변 나무 없음' });
});
test('manual escalation survives filling blanks and contradictory choices cannot lower the outcome', async t => {
  const p = await inspection(t);
  await p.click('[data-res="고장"]');
  await p.click('#allOk');
  assert.equal(await p.evaluate(() => draft.result), '고장');
  await p.click('[data-ck="lamp"][data-v="bad"]');
  assert.equal(await p.isDisabled('[data-res="정상"]'), true);
  assert.equal(await p.isDisabled('[data-res="점검필요"]'), true);
  await p.click('[data-ck="lamp"][data-v="ok"]');
  assert.equal(await p.isDisabled('[data-res="정상"]'), false);
});
test('missing reasons focus the visible input without silently changing blank checks', async t => {
  const p = await inspection(t);
  await p.click('#saveInsp');
  await p.getByRole('button', { name: '미실시로 기록하고 저장' }).click();
  await p.waitForFunction(() => !document.querySelector('[role=alertdialog]'));
  assert.deepEqual(await p.evaluate(() => [Object.keys(draft.checks).length, document.querySelectorAll('[data-ck][aria-pressed=true]').length]), [0, 0]);
  await p.waitForFunction(() => document.activeElement.id === 'iMemo');
  assert.equal(await p.getAttribute('#iMemo', 'aria-invalid'), 'true');
  await p.fill('#iMemo', '점검 불가');
  await p.click('#saveInsp');
  await p.getByRole('button', { name: '미실시로 기록하고 저장' }).click();
  assert.equal((await savedInspection(p, 'memo', '점검 불가')).inspectionComplete, false);
});
test('coincident lights keep all individual markers but show only the chosen plate and a path to the list', async t => {
  const p = await visit(t);
  const ids = await p.evaluate(() => {
    const first = S.lights.find(l => l.posApprox && l.code === '1-1');
    const pts = S.lights.filter(l => !l.removed && l.lat === first.lat && l.lng === first.lng);
    openMap('custom', { title: '같은 위치', pts });
    return pts.map(l => l.id);
  });
  assert.ok(ids.length > 2);
  await p.waitForFunction(() => gmap && gmap._loaded);
  await p.click('#mapCluster');
  await p.evaluate(id => { const l = byId(id); gmap.setView([l.lat, l.lng], 19, { animate: false }); drawMapMarkers(); showMapCard(id); }, ids[0]);
  assert.equal(await p.evaluate(() => GM.singles.length), ids.length);
  await p.waitForFunction(() => document.querySelectorAll('#gmap .maplbl').length === 1);
  assert.equal(await p.locator('#gmap .maplbl').count(), 1);
  await p.waitForFunction(() => !gmap._panAnim?._inProgress && document.querySelectorAll('#gmap .maplbl').length === 1);
  const labelVisible = () => p.evaluate(() => {
    const label = document.querySelector('#gmap .maplbl.selected')?.getBoundingClientRect();
    const controls = [...document.querySelectorAll('#gmap .leaflet-control:not(.leaflet-control-attribution),#mapCard')].map(e => e.getBoundingClientRect());
    return label && label.left > 0 && label.right <= innerWidth && !controls.some(c => label.left < c.right && label.right > c.left && label.top < c.bottom && label.bottom > c.top);
  });
  assert.equal(await labelVisible(), true, 'the selected plate and count avoid map controls');
  assert.ok((await p.innerText('#gmap .maplbl')).includes(await p.evaluate(id => byId(id).code, ids[0])));
  assert.match(await p.innerText('#mapCard'), /추정/);
  await p.click('#mapCard [data-map-group]');
  assert.equal(await p.locator('[data-map-choice]').count(), ids.length);
  await p.locator('[data-map-choice]').last().click();
  await p.waitForFunction(() => document.querySelectorAll('#gmap .maplbl').length === 1);
  assert.ok((await p.innerText('#gmap .maplbl')).includes(await p.locator('#mapCard b').first().innerText()));
  await p.setViewportSize({ width: 320, height: 568 });
  await p.evaluate(() => {
    document.querySelector('#sheet').scrollTop = 0;
    gmap.invalidateSize({animate:false});
    showMapCard(GM.sel);
  });
  assert.ok(await p.locator('[data-map-open]').evaluate(btn => btn.getBoundingClientRect().bottom <= innerHeight), 'inspection action is visible on a short phone');
  await p.waitForFunction(() => !gmap._panAnim?._inProgress && document.querySelectorAll('#gmap .maplbl').length === 1);
  assert.equal(await labelVisible(), true);
  const button = await p.locator('#mapCluster').boundingBox();
  assert.ok(button.y >= 0 && button.y + button.height <= 740);
});
test('pause, resume, stop and view controls are entirely reachable at small phone widths', async t => {
  const p = await visit(t);
  await p.evaluate(() => openPatrol('전체'));
  await p.locator('#ptPause').waitFor();
  const check = async () => p.evaluate(() => [...document.querySelectorAll('#ptEnd,#ptPause,#ptUndo,#ptListen,#ptVoice,[data-ptview]')].filter(e => {
    const r = e.getBoundingClientRect();
    return r.left < 0 || r.right > innerWidth + .1 || r.top < 0 || r.bottom > innerHeight + .1 || r.width < 40 || !e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }).map(e => e.id || e.textContent));
  for (const [width, height] of [[320,568],[360,740],[375,812],[390,844],[412,915],[740,360]]) {
    await p.setViewportSize({ width, height });
    assert.deepEqual(await check(), [], String(width));
    await p.click('#ptPause');
    assert.equal(await p.evaluate(() => pt.paused), true);
    assert.deepEqual(await check(), []);
    await p.click('#ptPause');
    assert.equal(await p.evaluate(() => pt.paused), false);
  }
});
test('a denied compass is reported immediately while camera permission is undecided', async t => {
  const p = await visit(t);
  await p.evaluate(() => {
    DeviceOrientationEvent.requestPermission = async () => 'denied';
    navigator.geolocation.watchPosition = callback => { window.gpsStarts = (window.gpsStarts || 0) + 1; callback({coords: {latitude:35.1530952,longitude:126.9217072,accuracy:8}}); return 71; };
    navigator.geolocation.clearWatch = id => { window.stoppedWatch = id; };
    navigator.mediaDevices.getUserMedia = () => new Promise((resolve, reject) => { window.refuseCamera = () => reject(new DOMException('denied', 'NotAllowedError')); });
    openAR();
  });
  await p.waitForFunction(() => !!window.refuseCamera);
  assert.equal(await p.textContent('#arHead'), '나침반 권한 없음');
  await p.click('#arListFirst');
  await p.locator('#arList [data-row]').first().waitFor();
  assert.equal(await p.evaluate(() => window.gpsStarts), 1);
  await p.evaluate(() => { arStop(); window.refuseCamera(); });
  assert.equal(await p.evaluate(() => window.stoppedWatch), 71);
  assert.equal(await p.evaluate(() => ar.watch), null);
});

test('a coarse GPS update hides stale distances and guide even at a stationary position', async t => {
  const p = await visit(t);
  await p.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => new Promise(() => {});
    openAR();
    window.fix = accuracy => onPosition({coords: {latitude: 35.1530952, longitude: 126.9217072, accuracy, heading: null, speed: 0}});
    ar.heading = 0;
    window.fix(8);
    arSetTarget(arNear()[0].l.id);
  });
  assert.equal(await p.locator('#arGuide').isVisible(), true);
  await p.evaluate(() => window.fix(900));
  assert.equal(await p.locator('#arGuide').isVisible(), false);
  assert.equal(await p.locator('#arLayer [data-mk]').count(), 0);
  assert.match(await p.innerText('#arList'), /GPS를 잡는 중/);
  await p.evaluate(() => window.fix(8));
  assert.equal(await p.locator('#arGuide').isVisible(), true);
  await p.evaluate(() => arStop());
});

async function seedOrders(p) {
  await p.evaluate(async () => {
    const today = Date.parse(DGOperationsCore.kstDateKey() + 'T23:59:59.999+09:00');
    const light = S.lights.find(l => !l.removed && !l.posApprox);
    for (const [i, key] of ['A','B'].entries()) {
      await db.doc('workOrders/' + key).set({ lightId: light.id, code: light.code, title: '시험 작업 ' + key, revision: 1, status: 'assigned',
        assignedTo: S.me, workflowVersion: 2, acknowledgedBy: i ? S.me : '', acknowledgedAt: i ? Date.now() : 0, dueAt: today - (i ? 0 : 86400000), priority: i ? '보통' : '긴급', createdAt: Date.now(), updatedAt: Date.now() });
    }
    todayStrip.at = 0; S.tab = 'admin'; render();
  });
}
test('work shortcuts override stale filters, the regular work menu retains them', async t => {
  const p = await visit(t, { desktop: true });
  await p.waitForFunction(() => !todayStrip.loading);
  await seedOrders(p);
  await p.waitForFunction(() => todayStrip.today === 1 && todayStrip.overdue === 1);
  for (const [label, deadline, id] of [['기한 초과','overdue','A'], ['오늘 기한','today','B']]) {
    await p.locator('.todaystrip button').filter({ hasText: label }).click();
    await p.locator('#woDeadline').waitFor();
    assert.equal(await p.inputValue('#woDeadline'), deadline);
    await p.waitForFunction(() => document.querySelectorAll('#asecBody .dg-work-row').length === 1);
    assert.equal(await p.locator('.dg-work-row').getAttribute('data-id'), id);
    await p.goBack();
    await p.locator('#asecBody').waitFor({ state: 'hidden' });
    assert.equal(await p.locator('#sheet.open').count(), 0);
  }
  await p.locator('.menu [data-asec="works"]').first().click();
  assert.equal(await p.inputValue('#woDeadline'), 'today');
});
test('a failed work count stops after one pair of reads and allows an explicit retry', async t => {
  const p = await visit(t, { desktop: true });
  await p.waitForFunction(() => !todayStrip.loading && !!todayStrip.at);
  await p.evaluate(() => {
    const read = DGData.readPage;
    window.workReads = 0;
    DGData.readPage = async (...args) => {
      if (args[1] === 'workOrders' && args[2].pageSize === 200 && ++window.workReads <= 8) throw new Error('count offline');
      return read(...args);
    };
    todayStrip.at = 0; render();
  });
  await p.waitForFunction(() => window.workReads >= 2 && !todayStrip.loading);
  await p.evaluate(() => { render(); render(); });
  assert.equal(await p.evaluate(() => window.workReads), 2);
  await p.getByRole('button', { name: '작업 건수 다시 읽기' }).click();
  await p.waitForFunction(() => window.workReads === 4 && !todayStrip.loading);
});
test('assigned urgent work is visible on the field home even with no abnormal light states', async t => {
  const p = await visit(t);
  await seedOrders(p);
  assert.doesNotMatch(await p.innerText('main'), /모든 가로등이 정상/);
  const urgent = p.locator('[data-work-shortcut="urgent"]');
  await p.waitForFunction(() => /1/.test(document.querySelector('[data-work-shortcut="urgent"]')?.textContent || ''));
  await urgent.click();
  await p.locator('.dg-work-row').first().waitFor();
  assert.equal(await p.isChecked('#woMine'), true);
  assert.equal(await p.isChecked('#woUrgent'), true);
  assert.equal(await p.locator('.dg-work-row').getAttribute('data-id'), 'A');
});

test('unacknowledged assignment opens above the fold on small phones and preserves filter disclosure across redraws', async t => {
  const p = await visit(t, { width: 320, height: 568 });
  await seedOrders(p);
  const trigger = p.locator('[data-work-shortcut="unacknowledged"]');
  await trigger.waitFor({timeout:3200});
  await p.waitForFunction(() => /1/.test(document.querySelector('[data-work-shortcut="unacknowledged"]')?.textContent));
  await trigger.click();
  const work = p.locator('.dg-work-row');
  await work.waitFor();
  assert.equal(await work.count(), 1);
  assert.equal(await work.getAttribute('data-id'), 'A');
  assert.ok(await work.evaluate(el => el.getBoundingClientRect().bottom < innerHeight));
  assert.equal(await p.locator('#woFilter').isVisible(), false);
  await p.locator('#woOptions summary').click();
  await p.evaluate(() => render());
  assert.equal(await p.locator('#woFilter').isVisible(), true);
  assert.equal(await p.isChecked('#woUnacknowledged'), true);
  assert.deepEqual(await p.evaluate(async () => (await DGOperations.fullSelectedOrders()).rows.map(w => w.id)), ['A']);
  await p.uncheck('#woUnacknowledged');
  await p.waitForFunction(() => document.querySelectorAll('.dg-work-row').length === 2);
});
test('mobile date filters fit at 320px and first keyboard close restores the triggering menu', async t => {
  const p = await visit(t, { width: 320, height: 568 });
  await p.evaluate(() => { S.demoRole = 'admin'; S.tab = 'admin'; render(); });
  for (const [key, to] of [['dashboard','dgDashTo'], ['roadlighting','rlTo'], ['officialreports','oirLedgerTo']]) {
    await p.evaluate(key => openAdminSection(key), key);
    const input = p.locator('#' + to);
    await input.waitFor({ state: 'attached' });
    await p.locator('#sheet').evaluate(el => Promise.all(el.getAnimations().map(animation => animation.finished)));
    assert.ok(await input.evaluate(e => e.getBoundingClientRect().right <= innerWidth && e.getBoundingClientRect().left >= 0), key);
    await p.keyboard.press('Escape');
    await p.locator('#sheet.open').waitFor({ state: 'hidden' });
  }
});
test('a first menu visit returns keyboard focus to the actual button after a live redraw', async t => {
  const p = await visit(t, { desktop: true });
  for (const key of ['dashboard','works','inventory','inbox']) {
    const trigger = p.locator('.menu [data-asec="' + key + '"]').first();
    await trigger.focus(); await p.keyboard.press('Enter');
    await p.locator('#sheet.open #asecBody').waitFor();
    await p.evaluate(() => render());
    await p.keyboard.press('Escape');
    await p.locator('#sheet.open').waitFor({ state: 'hidden' });
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true, key);
  }
});
test('incomplete evidence appears as activity but not as completed facilities in dashboard and CSV', async t => {
  const p = await visit(t, { desktop: true });
  await p.evaluate(async () => {
    await db.doc('inspections/activity').set({ lightId: S.lights[0].id, result: '점검필요', inspectionComplete: false, date: Date.now() });
    openAdminSection('dashboard');
  });
  await p.locator('#dgDashboardReport').waitFor();
  const metrics = await p.locator('#dgDashboardReport .dg-metrics .panel').allTextContents();
  for (const text of ['점검 기록1건','정식 점검 시설0개','미완료 기록1건']) assert.ok(metrics.includes(text), text);
  const download = p.waitForEvent('download');
  await p.click('[data-mgmt="dashboard-csv"]');
  const csv = fs.readFileSync(await (await download).path(), 'utf8').replaceAll('"', '');
  assert.match(csv, /정식 점검 시설,0/); assert.match(csv, /미완료 기록,1/);
});
test('first inspection choice is visible and photo controls have distinct names', async t => {
  const p = await inspection(t);
  await p.waitForFunction(() => /0건/.test(document.querySelector('#dgFacilityWorkSummary')?.innerText));
  for (const [width, height] of [[390,844],[360,740],[320,568]]) {
    await p.setViewportSize({ width, height });
    const row = await p.locator('[data-ck="lamp"][data-v="bad"]').boundingBox();
    const foot = await p.locator('.inspection-foot').boundingBox();
    assert.ok(row.y + row.height < foot.y, width + ': first outcome must be above sticky save');
  }
  const last = await p.locator('[data-ck="lamp"][data-v="na"]').boundingBox();
  assert.ok(last.y + last.height < (await p.locator('.inspection-foot').boundingBox()).y, 'all four choices fit');
  await p.locator('#repBox').evaluate(el => { el.closest('details').open = true; });
  assert.equal(await p.locator('#repBox').isVisible(), true);
  const photos = p.locator('#repBox .ops button');
  const labels = await photos.evaluateAll(rows => rows.map(b => b.getAttribute('aria-label')));
  assert.ok(labels.length >= 6 && labels.every(Boolean) && labels.length === new Set(labels).size);
});
test('offline submission remains identifiable in the form and small header with the same job ID', async t => {
  const p = await inspection(t);
  await p.setViewportSize({ width: 320, height: 650 });
  await p.evaluate(() => DGOffline.register('inspection', async () => { throw Object.assign(new Error('network offline'), { code: 'unavailable' }); }));
  await p.click('#allOk'); await p.click('#saveInsp');
  await p.waitForFunction(() => draft?.__saveJob && !document.querySelector('#saveInsp').disabled && DGOperations.state.jobs.some(j => j.id === draft.__saveJob.id && j.state === 'queued' && j.attempts >= 1));
  const pending = p.locator('#inspectionPending');
  assert.equal(await pending.isVisible(), true);
  assert.match(await pending.innerText(), /전송 대기/);
  assert.match(await p.innerText('#sync'), /1/);
  await pending.getByRole('button', { name: /대기함/ }).click();
  await p.locator('#asecBody').waitFor();
  assert.match(await p.innerText('#asecBody'), /전송 대기/);
  assert.equal(await p.evaluate(async () => (await DGOffline.jobs()).filter(j => j.kind === 'inspection').length), 1);
  const id = await p.evaluate(async () => (await DGOffline.jobs()).find(j => j.kind === 'inspection').id);
  await p.goBack();
  await p.locator('#inspectionPending').waitFor();
  assert.equal(await p.evaluate(() => draft.__saveJob.id), id);
  await p.evaluate(() => DGOffline.register('inspection', job => commitInspectionJob(job)));
  await p.click('#saveInsp');
  await p.waitForFunction(() => !document.querySelector('#sync').classList.contains('has-pending'));
  const records = await p.evaluate(async () => (await db.readAll('inspections')).map(r => r.id));
  assert.deepEqual(records, [id]);
});
test('a slow queue refresh cannot restore an older transmission status', async t => {
  const p = await visit(t);
  const states = await p.evaluate(async () => {
    const original = DGOffline.jobs;
    let unblock;
    const previous = new Promise(resolve => { unblock = resolve; });
    DGOffline.jobs = () => previous;
    const stale = DGOperations.refreshQueue();
    DGOffline.jobs = async () => [{ kind: 'inspection', id: 'queue-race', state: 'queued' }];
    await DGOperations.refreshQueue();
    unblock([{ kind: 'inspection', id: 'queue-race', state: 'sending' }]);
    await stale;
    DGOffline.jobs = original;
    return DGOperations.state.jobs.map(job => job.state);
  });
  assert.deepEqual(states, ['queued']);
});
test('the official handoff offers a verified plate copy and distinguishes duplicate plates', async t => {
  const p = await visit(t, { url: '/report/?lid=p1642296' });
  await p.locator('#codeConfirmed').waitFor();
  assert.match(await p.innerText('#officialEntry'), /자동.*전달/);
  const href = await p.getAttribute('#officialOpen', 'href');
  assert.ok(!href.includes('p1642296'));
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { window.copied = s; } } }));
  await p.locator('#officialPlateCopy').click();
  assert.equal(await p.evaluate(() => window.copied), '산수동 396');
  await p.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('denied'); }; });
  await p.click('#officialPlateCopy');
  assert.match(await p.innerText('#officialPlateState'), /산수동 396.*직접/);
  await p.click('#codeEdit'); await p.fill('#codeIn','동명동 표찰없음3');
  assert.equal(await p.innerText('#officialPlateState'), '');
  assert.equal(await p.locator('#officialPlateCopy').isVisible(), false);
  await p.locator('#codeHint button').nth(1).waitFor();
  const texts = await p.locator('#codeHint button').allTextContents();
  assert.equal(new Set(texts).size, 2);
  assert.equal(await p.getAttribute('#officialOpen','href'), href);
});

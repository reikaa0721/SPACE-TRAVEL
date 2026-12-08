import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium, devices } from 'playwright';

const base = process.env.BASE_URL || 'http://localhost:3000';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
await mkdir('test-results',{ recursive: true });

async function testFlight(mode) {
  const mobile = mode === 'mobile';
  const page = await browser.newPage(mobile ? devices['Pixel 7'] : { viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror',e => errors.push(e.message));
  page.on('response',r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const activate = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click();
  const wait = async (selector,text,timeout = 35000) => {
    await page.locator(selector).filter({ hasText: text }).waitFor({ timeout });
  };
  const coverage = [];

  try {
    const response = await page.goto(base);
    assert.equal(response.status(),200);
    await wait('h1','轨道控制台');
    const canvas = await page.locator('canvas').boundingBox();
    assert.ok(canvas.width > 250 && canvas.height > 250);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
    await page.screenshot({ path: 'test-results/' + mode + '-ready.png', fullPage: true });

    await activate('#focus');
    await wait('#map-mode','系统全景');
    await activate('#focus');
    await wait('#map-mode','塞勒涅跟踪视图');
    await activate('#focus');
    await wait('#map-mode','阿斯特拉参考系');
    await activate('#zoom-in');
    await activate('#zoom-out');
    await activate('#overlay');
    assert.equal(await page.locator('#overlay').getAttribute('aria-pressed'),'false');
    await activate('#overlay');
    await activate('#sound');
    assert.equal(await page.locator('#sound').getAttribute('aria-label'),'关闭音效');
    await activate('#sound');
    await activate('[data-dialog="help"] >> nth=0');
    await wait('#dialog-title','飞行手册');
    await activate('#close-dialog');
    coverage.push('地图、音效、飞行手册');

    if (mobile) {
      await activate('[data-dialog="hangar"]');
      await activate('.part:has(input[name="engine"][value="1"])');
      await wait('#design-summary','km/s');
      await activate('#apply-design');
      await page.reload();
      await activate('[data-dialog="hangar"]');
      assert.ok(await page.locator('input[name="engine"][value="1"]').isChecked());
      await activate('#close-dialog');
      coverage.push('触摸操作与构型持久化');
    }

    await activate('#edit-burn');
    await wait('#plot-note','预测将进入塞勒涅引力遭遇区');
    if (!mobile) {
      await page.locator('#angle').fill('180');
      await activate('#apply-burn');
      await activate('#do-burn');
      await wait('#action','任务中断',28000);
      await activate('#retry-transfer');
      await activate('#edit-burn');
      await activate('#recommend');
      await wait('#plot-note','预测将进入塞勒涅引力遭遇区');
      coverage.push('错误机动撞毁并恢复检查点');
    }
    await activate('#apply-burn');
    await activate('#do-burn');
    await wait('#action','转移航行');
    await activate('#pause');
    const clock = await page.locator('#clock').textContent();
    await page.waitForTimeout(170);
    assert.equal(await page.locator('#clock').textContent(),clock);
    await activate('#pause');
    await wait('#action','执行捕获点火');
    const gain = parseFloat(await page.locator('#action .measure strong').first().textContent());
    assert.ok(gain > .9 && gain < 1.25);
    await activate('#next-burn');
    await wait('#action','执行离轨点火');
    await activate('#next-burn');
    await wait('#action','启动辅助着陆');

    if (mobile) {
      await activate('#manual');
      assert.equal(await page.locator('#manual').getAttribute('aria-pressed'),'true');
      await page.locator('#tilt').fill('0');
      await page.locator('#throttle').fill('0');
      await activate('[data-rate="24"]');
      await activate('#descend');
      await wait('#action','任务中断',35000);
      await activate('#retry-landing');
      await wait('#action','启动辅助着陆');
      coverage.push('手动着陆中断与重试');
    }
    await activate('#descend');
    await wait('#action','任务完成');
    const touchdown = parseFloat(await page.locator('#action .measure strong').first().textContent());
    assert.ok(touchdown < 3);
    await page.screenshot({ path: 'test-results/' + mode + '-landed.png', fullPage: true });
    await activate('.nav [data-dialog="log"]');
    await wait('#dialog-content','最佳着陆燃料余量');
    await wait('#dialog-content','已在塞勒涅安全着陆');
    assert.deepEqual(errors,[]);
    coverage.push('暂停、增速飞掠、捕获、脱轨、软着陆与任务日志');
    console.log(mode + ' PASS | +' + gain + ' km/s | ' + touchdown + ' m/s | ' + coverage.join('；'));
  } catch (error) {
    await page.screenshot({ path: 'test-results/' + mode + '-failed.png', fullPage: true });
    throw error;
  } finally {
    await page.close();
  }
}

async function testResponsiveWidths() {
  const page = await browser.newPage();
  const widths = [320,390,490,491,600,650,651,760,768,1024,1440,1920];
  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      const response = await page.goto(base);
      assert.equal(response.status(),200);
      await page.locator('#do-burn').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width);
    }
    console.log('responsive PASS | ' + widths.join(', ') + ' CSS px | 无横向溢出');
  } finally {
    await page.close();
  }
}

try {
  const results = await Promise.allSettled([testFlight('desktop'),testFlight('mobile'),testResponsiveWidths()]);
  for (const result of results) if (result.status === 'rejected') console.error(result.reason);
  if (results.some(result => result.status === 'rejected')) process.exitCode = 1;
} finally {
  await browser.close();
}

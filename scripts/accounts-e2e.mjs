// Usage: npm run dev, then (with Playwright installed: npx -y -p playwright node ...) node scripts/accounts-e2e.mjs [width height outPrefix]
// Supabase is mocked with page.route; screenshots go to outPrefix-*.png.
// End-to-end check of accounts against a mocked Supabase (swap BASE + drop the mocks to run it for real).
import { chromium } from 'playwright';
const [w, h, out] = [+(process.argv[2] || 375), +(process.argv[3] || 812), process.argv[4] || '/tmp/accounts'];
const BASE = process.env.BASE || 'http://localhost:5173/';
const SB = 'https://qvueniefauytsblxtdwv.supabase.co';
const user = { id: '11111111-1111-1111-1111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'player@example.com', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-04T00:00:00Z' };
const sessionBody = () => ({ access_token: 'jwt-test', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r1', user });
const log = [];
const dump = (e) => { console.log(log.join('\n')); console.log('FAIL', e.message.split('\n')[0]); process.exit(1); };
process.on('unhandledRejection', dump); process.on('uncaughtException', dump);

async function ctxWith({ profile, cloud }) {
  const browser = await chromium.launch({ channel: 'chrome' });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  if (profile) await ctx.addInitScript((p) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('sbt.profile.v1', JSON.stringify(p)); sessionStorage.setItem('seeded', '1'); } localStorage.setItem('sbt.analytics', 'off'); }, profile);
  else await ctx.addInitScript(() => localStorage.setItem('sbt.analytics', 'off'));
  const state = { row: cloud ? { data: cloud, rev: 3, updated_at: '2026-12-03T18:00:00Z', device: 'iPhone' } : null, puts: [] };
  await ctx.route(SB + '/**', async (route) => {
    const r = route.request();
    const u = new URL(r.url());
    const body = r.postData() ? JSON.parse(r.postData()) : null;
    const json = (s, b) => route.fulfill({ status: s, contentType: 'application/json', body: b === undefined ? '' : JSON.stringify(b) });
    log.push(`${r.method()} ${u.pathname}${body?.p_base_rev !== undefined ? ' base=' + body.p_base_rev : ''}`);
    if (u.pathname === '/auth/v1/otp') return json(200, {});
    if (u.pathname === '/auth/v1/verify') return body.token === '123456' ? json(200, sessionBody()) : json(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
    if (u.pathname === '/auth/v1/token' && u.searchParams.get('grant_type') === 'pkce') return body.auth_code === 'google-code' ? json(200, sessionBody()) : json(400, { error_code: 'bad_code', msg: 'invalid' });
    if (u.pathname === '/auth/v1/logout') return route.fulfill({ status: 204 });
    if (u.pathname === '/auth/v1/user') return json(200, user);
    if (u.pathname === '/rest/v1/bg_saves') {
      const obj = (r.headers()['accept'] || '').includes('vnd.pgrst.object');
      const row = state.row && { data: state.row.data, rev: state.row.rev, updated_at: state.row.updated_at, device: state.row.device };
      return obj ? (row ? json(200, row) : json(406, { code: 'PGRST116', message: 'no rows' })) : json(200, row ? [row] : []);
    }
    if (u.pathname === '/rest/v1/rpc/bg_put_save') {
      state.puts.push(body.p_base_rev);
      const base = body.p_base_rev;
      if (base === 0 && state.row) return json(200, null);
      if (base > 0 && (!state.row || state.row.rev !== base)) return json(200, null);
      state.row = { data: body.p_data, rev: (state.row?.rev ?? 0) + 1, updated_at: new Date().toISOString(), device: body.p_device };
      return json(200, state.row.rev);
    }
    if (u.pathname.startsWith('/rest/v1/rpc/')) return json(200, null);
    if (u.pathname === '/rest/v1/bg_events') return route.fulfill({ status: 201 });
    return json(404, {});
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => log.push('ERR ' + e.message));
  page.on('console', (m) => m.type() === 'error' && log.push('console ' + m.text()));
  return { browser, page, state };
}
const meTab = async (page) => { await page.locator('.tabbar button', { hasText: 'Me' }).click(); await page.waitForTimeout(300); };
const ovf = (page) => page.evaluate(() => document.documentElement.scrollWidth + '/' + innerWidth);

// 1. New install: welcome sign-in, bad code, good code, guest progress uploaded.
{
  const { browser, page, state } = await ctxWith({});
  await page.goto(BASE + '?accounts=1', { waitUntil: 'networkidle' });
  await page.waitForSelector('.signin');
  log.push('1 welcome: ' + (await page.locator('.signin h2').innerText()) + ' google=' + (await page.locator('button.google').count()) + ' overflow ' + (await ovf(page)));
  await page.screenshot({ path: out + '-1-welcome.png' });
  await page.fill('#signin-email', 'player@example.com');
  await page.getByRole('button', { name: /email me a code/i }).click();
  await page.waitForSelector('#signin-code');
  await page.fill('#signin-code', '000000');
  await page.locator('.signin button.signin-go').click();
  await page.waitForTimeout(600);
  log.push('1 bad code: ' + (await page.locator('.signin-err').innerText()));
  await page.screenshot({ path: out + '-2-code.png' });
  await page.fill('#signin-code', '123456');
  await page.locator('.signin button.signin-go').click();
  await page.waitForSelector('.signin', { state: 'detached' });
  await page.waitForTimeout(800);
  await meTab(page);
  log.push('1 me: ' + (await page.locator('.acct').innerText()).replace(/\s+/g, ' '));
  log.push('1 puts: ' + state.puts.join(','));
  await page.screenshot({ path: out + '-3-me.png' });
  // reload: session persists, no welcome again
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  log.push('1 after reload signin shown=' + (await page.locator('.signin').count()));
  await meTab(page);
  log.push('1 after reload: ' + (await page.locator('.acct').innerText()).replace(/\s+/g, ' '));
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /sign out/i }).click();
  await page.waitForTimeout(800);
  log.push('1 signed out: ' + (await page.locator('.acct').innerText()).replace(/\s+/g, ' ') + ' coins=' + (await page.locator('.coins.big').innerText()));
  await browser.close();
}
// 2. Guest.
{
  const { browser, page } = await ctxWith({});
  await page.goto(BASE + '?accounts=1', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /continue as guest/i }).click();
  await meTab(page);
  log.push('2 guest: ' + (await page.locator('.acct').innerText()).replace(/\s+/g, ' '));
  await page.reload({ waitUntil: 'networkidle' });
  log.push('2 welcome again=' + (await page.locator('.signin').count()));
  await browser.close();
}
// 3. Existing player signs in to an account that already has other progress: choose.
{
  const mk = (coins, games) => ({ v: 1, coins, owned: ['board-classic', 'checkers-classic', 'dice-classic'], tutorialDone: true, stats: { games, wins: 1, gammons: 0, biggestWin: 0, coinsEarned: 0, vsBot: {}, titles: {} } });
  const { browser, page, state } = await ctxWith({ profile: mk(777, 4), cloud: mk(4321, 12) });
  await page.goto(BASE + '?accounts=1', { waitUntil: 'networkidle' });
  log.push('3 welcome for existing player=' + (await page.locator('.signin').count()));
  await meTab(page);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.fill('#signin-email', 'player@example.com');
  await page.getByRole('button', { name: /email me a code/i }).click();
  await page.fill('#signin-code', '123456');
  await page.locator('.signin button.signin-go').click();
  await page.waitForSelector('.sync-choice');
  log.push('3 choice: ' + (await page.locator('.sync-choice').innerText()).replace(/\s+/g, ' '));
  await page.waitForTimeout(500); await page.screenshot({ path: out + '-4-choice.png' });
  await page.locator('.sync-copy', { hasText: 'This device' }).click();
  await page.waitForTimeout(600);
  log.push('3 kept device: cloud coins=' + state.row.data.coins + ' puts=' + state.puts.join(',') + ' dialog=' + (await page.locator('.sync-choice').count()));
  await browser.close();
}
// 4. Back from Google: ?code= in the URL is exchanged for a session (PKCE) and removed from the address bar.
{
  const { browser, page, state } = await ctxWith({});
  await page.addInitScript(() => localStorage.setItem('sbt.auth-code-verifier', JSON.stringify('verifier-123')));
  await page.goto(BASE + '?accounts=1&code=google-code', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  log.push('4 google return: signin shown=' + (await page.locator('.signin').count()) + ' url=' + new URL(page.url()).search);
  await meTab(page);
  log.push('4 me: ' + (await page.locator('.acct').innerText()).replace(/\s+/g, ' ') + ' puts=' + state.puts.join(','));
  await browser.close();
}
console.log(log.filter((l) => !/^(GET|POST|HEAD)/.test(l) || /rpc|otp|verify/.test(l)).join('\n'));

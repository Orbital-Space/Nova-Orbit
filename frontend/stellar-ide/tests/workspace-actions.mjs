// Optional browser regression. From frontend/stellar-ide:
// npm ci && npm run build && npm install --no-save playwright
// npx playwright install webkit && node tests/workspace-actions.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { webkit } from 'playwright';
import { preview } from 'vite';

test('workspace shortcuts work with existing projects and accounts', async (t) => {
  const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
  t.after(() => server.httpServer.close());
  const base = server.resolvedUrls.local[0];
  const browser = await webkit.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.setDefaultTimeout(5000);

  const projects = ['alpha', 'beta'];
  const writes = [];
  await page.route('**/*', (route) => {
    const req = route.request();
    if (req.url().startsWith(base)) return route.continue();
    if (req.method() === 'POST') {
      writes.push(new URL(req.url()).pathname);
      if (writes.at(-1) === '/api/projects') projects.push(req.postDataJSON().name);
    }
    return route.fulfill({ json: {
      success: true, projects, structure: [], contracts: [],
      accounts: [{ name: 'local', publicKey: 'example-account', balance: '0' }],
    } });
  });

  await page.goto(base);
  const toggle = page.getByRole('button', { name: /AI Assistant/ });
  const drawer = page.getByRole('complementary', { name: 'NovaOrbit AI Studio' });
  await toggle.click();
  await drawer.waitFor();
  await toggle.click();
  await drawer.waitFor({ state: 'hidden' });
  await toggle.click();
  await page.getByLabel('Close AI Studio').click();
  await drawer.waitFor({ state: 'hidden' });

  await page.getByLabel('Open Project').selectOption('beta');
  const current = page.locator('.project-select');
  assert.equal(await current.inputValue(), 'beta');
  await page.getByRole('button', { name: /New Rust Contract/ }).click();
  await page.getByPlaceholder('my-stellar-project').fill('local-demo');
  await page.getByRole('button', { name: 'Create Project', exact: true }).click();
  await page.getByPlaceholder('my-stellar-project').waitFor({ state: 'hidden' });
  assert.equal(await current.inputValue(), 'local-demo');

  await page.getByRole('button', { name: /Deploy Example/ }).click();
  await page.waitForURL(base + 'deploy');
  for (const [tab, title, path] of [
    ['Accounts', 'Create Account', 'accounts'],
    ['Accounts', 'Import Account', 'accounts'],
    ['Contracts', 'Deploy Contract', 'deploy'],
    ['Contracts', 'Import Contract', 'deploy'],
  ]) {
    await page.goBack();
    await page.getByTitle(tab, { exact: true }).click();
    await page.getByTitle(title, { exact: true }).click();
    await page.waitForURL(base + path);
    if (tab === 'Accounts') {
      await page.getByLabel('Account Name:').waitFor();
      assert.equal(await page.getByLabel('Secret Key:').isVisible(), title === 'Import Account');
    }
  }
  projects.length = 0;
  await page.goto(base);
  await page.getByLabel('Open Project').waitFor();
  assert.ok(await page.getByLabel('Open Project').isDisabled());
  await page.getByTitle('Create New Project').click();
  await page.getByPlaceholder('my-stellar-project').waitFor();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByPlaceholder('my-stellar-project').waitFor({ state: 'hidden' });
  assert.deepEqual(writes, ['/api/projects']);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');

const { createApp } = require('../server');

const makeTempServer = async (cliMock) => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'novaorbit-test-'));
  const projectsDir = path.join(tmpRoot, 'projects');
  const accountsFile = path.join(tmpRoot, 'accounts.json');
  const contractsFile = path.join(tmpRoot, 'contracts.json');

  const app = createApp({
    projectsDir,
    accountsFile,
    contractsFile,
    cliRunner: cliMock || (async () => ({ stdout: 'ok', stderr: '' })),
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ successful: true, balances: [{ asset_type: 'native', balance: '10000.0000000' }] }),
    }),
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  return {
    baseUrl,
    cleanup: async () => {
      await new Promise((resolve) => server.close(resolve));
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    },
  };
};

test('API lifecycle: health, project templates, files, search, test, and ABI parsing', async () => {
  const cliCalls = [];
  const srv = await makeTempServer(async (bin, args) => {
    cliCalls.push([bin, ...args]);
    if (bin === 'cargo' && args[0] === '--version') {
      return { stdout: 'cargo 1.98.1', stderr: '' };
    }
    if (bin === 'stellar' && args[0] === '--version') {
      return { stdout: 'stellar 22.0.1', stderr: '' };
    }
    if (bin === 'cargo' && args[0] === 'test') {
      return {
        stdout: 'test test::test_hello ... ok\ntest result: ok. 1 passed; 0 failed; 0 ignored;',
        stderr: '',
      };
    }
    if (bin === 'stellar' && args[0] === 'contract' && args[1] === 'invoke') {
      return { stdout: '{"status":"ok"}', stderr: '' };
    }
    return { stdout: 'ok', stderr: '' };
  });

  try {
    // Health
    const healthRes = await fetch(`${srv.baseUrl}/health`);
    const health = await healthRes.json();
    assert.equal(health.success, true);
    assert.equal(health.toolchains.cargo.installed, true);

    // Create templated project
    const createRes = await fetch(`${srv.baseUrl}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'orbit-counter', template: 'counter' }),
    });
    const created = await createRes.json();
    assert.equal(created.success, true);

    // Search content
    const searchRes = await fetch(`${srv.baseUrl}/projects/orbit-counter/search?q=extend_ttl`);
    const searched = await searchRes.json();
    assert.equal(searched.success, true);
    assert.ok(searched.results.some((r) => r.path === 'src/lib.rs'));

    // Path traversal blocked
    const escapeRes = await fetch(`${srv.baseUrl}/projects/orbit-counter/files/..%2F..%2Faccounts.json`);
    assert.equal(escapeRes.status, 403);

    // Run tests
    const testRes = await fetch(`${srv.baseUrl}/projects/orbit-counter/test`, { method: 'POST' });
    const testData = await testRes.json();
    assert.equal(testData.success, true);
    assert.equal(testData.summary.passed, 1);

    // Parse ABI
    const fileRes = await fetch(`${srv.baseUrl}/projects/orbit-counter/files/src%2Flib.rs`);
    const fileData = await fileRes.json();
    const abiRes = await fetch(`${srv.baseUrl}/contracts/parse-abi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: fileData.content }),
    });
    const abiData = await abiRes.json();
    assert.equal(abiData.success, true);
    assert.deepEqual(
      abiData.functions.map((f) => f.name),
      ['increment', 'get', 'reset']
    );

    // Contract invoke dry-run simulation passes --sim-only safely
    const invokeRes = await fetch(`${srv.baseUrl}/contracts/invoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contractId: 'C' + 'A'.repeat(55),
        function: 'increment',
        args: { step: '1' },
        source: 'alice',
        network: 'testnet',
        simulateOnly: true,
      }),
    });
    const invokeData = await invokeRes.json();
    assert.equal(invokeData.success, true);
    assert.equal(invokeData.simulated, true);
    const lastInvokeCall = cliCalls.find((c) => c[1] === 'contract' && c[2] === 'invoke');
    assert.ok(lastInvokeCall.includes('--sim-only'));

    // Delete project
    const delRes = await fetch(`${srv.baseUrl}/projects/orbit-counter`, { method: 'DELETE' });
    assert.equal((await delRes.json()).success, true);
  } finally {
    await srv.cleanup();
  }
});

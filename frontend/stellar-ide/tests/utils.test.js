import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isValidPublicKey,
  isValidSecretKey,
  isValidContractId,
  isValidProjectName,
  isValidAccountName,
  isPositiveAmount,
} from '../src/utils/validators.js';
import {
  formatAddress,
  formatXlm,
  formatBytes,
  unescapeAgentText,
} from '../src/utils/formatters.js';
import { NETWORKS, DEFAULT_NETWORK, getNetworkConfig } from '../src/config/networkConfig.js';
import { DEFAULT_EDITOR_SETTINGS, getLanguageForFile } from '../src/config/editorConfig.js';

test('validators verify Stellar keys, contract IDs, project names, and amounts', () => {
  const validG = `G${'A'.repeat(55)}`;
  const validS = `S${'B'.repeat(55)}`;
  const validC = `C${'C'.repeat(55)}`;

  assert.equal(isValidPublicKey(validG), true);
  assert.equal(isValidPublicKey('G123'), false);
  assert.equal(isValidSecretKey(validS), true);
  assert.equal(isValidSecretKey(validG), false);
  assert.equal(isValidContractId(validC), true);
  assert.equal(isValidContractId('C000'), false);

  assert.equal(isValidProjectName('hello-soroban-1'), true);
  assert.equal(isValidProjectName('1invalid'), false);
  assert.equal(isValidProjectName('../escape'), false);

  assert.equal(isValidAccountName('alice_test-1'), true);
  assert.equal(isValidAccountName(''), false);

  assert.equal(isPositiveAmount('10.5'), true);
  assert.equal(isPositiveAmount(0), false);
  assert.equal(isPositiveAmount('-1'), false);
});

test('formatters format addresses, XLM amounts, byte counts, and agent text', () => {
  const pub = 'GABCDEFGHIJKLMNO1234567890PQRSTUVWXYZ234567890ABCDEFGHIJ';
  assert.equal(formatAddress(pub, 4, 4), 'GABC...GHIJ');
  assert.equal(formatAddress('short'), 'short');

  assert.equal(formatXlm('12.5'), '12.50 XLM');
  assert.equal(formatXlm('not-a-num'), '0.00 XLM');

  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(1048576), '1.00 MB');

  assert.equal(unescapeAgentText('line1\\n\\"quoted\\"'), 'line1\n"quoted"');
});

test('network and editor configs expose expected defaults and fallbacks', () => {
  assert.equal(DEFAULT_NETWORK, 'testnet');
  assert.equal(getNetworkConfig('futurenet').id, 'futurenet');
  assert.equal(getNetworkConfig('unknown').id, 'testnet');
  assert.equal(NETWORKS.mainnet.friendbotUrl, null);

  assert.equal(DEFAULT_EDITOR_SETTINGS.fontSize, 14);
  assert.equal(getLanguageForFile('src/lib.rs'), 'rust');
  assert.equal(getLanguageForFile('Cargo.toml'), 'toml');
  assert.equal(getLanguageForFile('notes.unknownext'), 'plaintext');
});

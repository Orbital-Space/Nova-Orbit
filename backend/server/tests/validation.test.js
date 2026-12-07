const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const {
  isValidProjectName,
  isValidAccountName,
  isValidNetwork,
  isValidPublicKey,
  isValidSecretKey,
  isValidContractId,
  resolveSafePath,
} = require('../lib/validation');
const { derivePublicKeyFromSecret } = require('../lib/stellarKeys');

test('validates project and account identifiers', () => {
  assert.equal(isValidProjectName('hello-world'), true);
  assert.equal(isValidProjectName('my_contract_2'), true);
  assert.equal(isValidProjectName('../escape'), false);
  assert.equal(isValidProjectName('-leading-dash'), false);

  assert.equal(isValidAccountName('alice_1'), true);
  assert.equal(isValidAccountName('alice;rm -rf /'), false);
  assert.equal(isValidNetwork('testnet'), true);
  assert.equal(isValidNetwork('futurenet'), true);
  assert.equal(isValidNetwork('invalidnet'), false);
});

test('validates Stellar StrKey formats', () => {
  const validPub = 'G' + 'A'.repeat(55);
  const validSec = 'S' + 'B'.repeat(55);
  const validCid = 'C' + 'C'.repeat(55);

  assert.equal(isValidPublicKey(validPub), true);
  assert.equal(isValidPublicKey('G123'), false);
  assert.equal(isValidSecretKey(validSec), true);
  assert.equal(isValidContractId(validCid), true);
});

test('resolveSafePath blocks traversal and sibling prefix escapes', () => {
  const baseDir = path.resolve(__dirname, 'fixture-project');
  const ok = resolveSafePath(baseDir, 'src/lib.rs');
  assert.equal(ok, path.join(baseDir, 'src', 'lib.rs'));

  assert.throws(() => resolveSafePath(baseDir, '../../etc/passwd'), /Access denied/);
  assert.throws(() => resolveSafePath(baseDir, '../fixture-project-other/file.txt'), /Access denied/);
});

test('derivePublicKeyFromSecret rejects malformed seed checksums', () => {
  assert.throws(() => derivePublicKeyFromSecret('S' + 'A'.repeat(55)), /checksum|Invalid/);
});

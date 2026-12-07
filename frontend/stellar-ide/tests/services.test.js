import test from 'node:test';
import assert from 'node:assert/strict';

import { parseRustDiagnostics } from '../src/services/compiler.js';
import {
  extractProjectName,
  normalizeFilePath,
  getParentDirectory,
  flattenFileTree,
  searchFiles,
} from '../src/services/fileSystem.js';
import {
  getItem,
  setItem,
  removeItem,
  getJson,
  setJson,
  listKeys,
  clearAppStorage,
} from '../src/services/localStorage.js';
import { LEGACY_STORAGE_PREFIX, STORAGE_PREFIX } from '../src/utils/constants.js';

const createMockStorage = (initial = {}) => {
  const store = new Map(Object.entries(initial));
  return {
    get length() {
      return store.size;
    },
    key(index) {
      return Array.from(store.keys())[index] ?? null;
    },
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
};

test('parseRustDiagnostics parses cargo errors and warnings with line and column', () => {
  const cargoOutput = [
    'error[E0425]: cannot find value `x` in this scope',
    '  --> src\\lib.rs:12:9',
    'warning: unused variable: `env`',
    '  --> src/lib.rs:7:18',
    'error: could not compile `hello` due to previous error',
  ].join('\n');

  const diags = parseRustDiagnostics(cargoOutput);
  assert.equal(diags.length, 2);
  assert.deepEqual(diags[0], {
    severity: 'error',
    code: 'E0425',
    message: 'cannot find value `x` in this scope',
    file: 'src/lib.rs',
    line: 12,
    column: 9,
  });
  assert.deepEqual(diags[1], {
    severity: 'warning',
    code: null,
    message: 'unused variable: `env`',
    file: 'src/lib.rs',
    line: 7,
    column: 18,
  });
});

test('fileSystem helpers normalize paths, flatten trees, and search content', () => {
  assert.equal(extractProjectName('demo-contract'), 'demo-contract');
  assert.equal(extractProjectName({ name: 'token-contract' }), 'token-contract');
  assert.equal(normalizeFilePath('\\\\src\\\\lib.rs'), 'src/lib.rs');
  assert.equal(getParentDirectory('src/contracts/lib.rs'), 'src/contracts');
  assert.equal(getParentDirectory('Cargo.toml'), '');

  const tree = [
    { name: 'Cargo.toml', path: 'Cargo.toml', type: 'file' },
    {
      name: 'src',
      path: 'src',
      type: 'folder',
      children: [{ name: 'lib.rs', path: 'src/lib.rs', type: 'file' }],
    },
  ];

  const flattened = flattenFileTree(tree);
  assert.equal(flattened.length, 2);
  assert.equal(flattened[1].language, 'rust');

  const matches = searchFiles(
    [
      { path: 'src/lib.rs', content: '#[contractimpl] pub fn hello() {}' },
      { path: 'README.md', content: 'Documentation' },
    ],
    'contractimpl'
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].path, 'src/lib.rs');
});

test('localStorage service isolates keys and migrates legacy stellarIDE_ entries', () => {
  globalThis.window = {
    localStorage: createMockStorage({
      [`${LEGACY_STORAGE_PREFIX}theme`]: 'light',
    }),
  };

  assert.equal(getItem('theme'), 'light');
  assert.equal(globalThis.window.localStorage.getItem(`${STORAGE_PREFIX}theme`), 'light');

  setJson('settings', { fontSize: 16 });
  assert.deepEqual(getJson('settings'), { fontSize: 16 });

  setItem('activeProject', 'hello_world');
  assert.deepEqual(listKeys().sort(), ['activeProject', 'settings', 'theme']);

  removeItem('theme');
  assert.equal(getItem('theme', 'dark'), 'dark');

  clearAppStorage();
  assert.deepEqual(listKeys(), []);
  delete globalThis.window;
});

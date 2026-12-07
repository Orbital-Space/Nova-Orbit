const path = require('path');
const { execFile } = require('child_process');
const util = require('util');

const execFileAsync = util.promisify(execFile);

const ALLOWED_NETWORKS = new Set(['testnet', 'futurenet', 'mainnet', 'local']);
const BASE32_BODY_REGEX = /^[A-Z2-7]{55}$/;
const PROJECT_NAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const ACCOUNT_NAME_REGEX = /^[a-zA-Z0-9_-]{1,32}$/;

const isValidProjectName = (name) =>
  typeof name === 'string' && PROJECT_NAME_REGEX.test(name);

const isValidAccountName = (name) =>
  typeof name === 'string' && ACCOUNT_NAME_REGEX.test(name);

const isValidNetwork = (network) =>
  typeof network === 'string' && ALLOWED_NETWORKS.has(network);

const isValidPublicKey = (key) =>
  typeof key === 'string' && key.startsWith('G') && key.length === 56 && BASE32_BODY_REGEX.test(key.slice(1));

const isValidSecretKey = (key) =>
  typeof key === 'string' && key.startsWith('S') && key.length === 56 && BASE32_BODY_REGEX.test(key.slice(1));

const isValidContractId = (id) =>
  typeof id === 'string' && id.startsWith('C') && id.length === 56 && BASE32_BODY_REGEX.test(id.slice(1));

/**
 * Safely resolve a relative path inside `baseDir`, preventing path traversal
 * and sibling-prefix escapes (e.g. `projects/foo-bar` vs `projects/foo`).
 */
const resolveSafePath = (baseDir, relativePath = '') => {
  if (typeof relativePath !== 'string' || relativePath.includes('\0')) {
    throw new Error('Invalid path');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, relativePath);
  const baseWithSep = resolvedBase.endsWith(path.sep) ? resolvedBase : `${resolvedBase}${path.sep}`;

  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(baseWithSep)) {
    throw new Error('Access denied: Path outside project directory');
  }
  return resolvedTarget;
};

/**
 * Execute an external CLI binary without shell interpolation (`execFile`).
 */
const runCliCommand = async (binary, args = [], options = {}) => {
  return execFileAsync(binary, args, {
    maxBuffer: 1024 * 1024 * 10,
    timeout: options.timeout ?? 120_000,
    windowsHide: true,
    ...options,
  });
};

module.exports = {
  ALLOWED_NETWORKS,
  isValidProjectName,
  isValidAccountName,
  isValidNetwork,
  isValidPublicKey,
  isValidSecretKey,
  isValidContractId,
  resolveSafePath,
  runCliCommand,
};

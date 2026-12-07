import { STORAGE_PREFIX, LEGACY_STORAGE_PREFIX } from '../utils/constants.js';

const hasStorage = () => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  } catch {
    return false;
  }
};

const toNamespacedKey = (key) =>
  key.startsWith(STORAGE_PREFIX) ? key : `${STORAGE_PREFIX}${key}`;

const toLegacyKey = (key) => {
  const bare = key.startsWith(STORAGE_PREFIX) ? key.slice(STORAGE_PREFIX.length) : key;
  return `${LEGACY_STORAGE_PREFIX}${bare}`;
};

/**
 * Retrieve a raw string from localStorage, migrating any legacy `stellarIDE_` entry.
 */
export const getItem = (key, fallback = null) => {
  if (!hasStorage()) return fallback;
  const fullKey = toNamespacedKey(key);
  const value = window.localStorage.getItem(fullKey);
  if (value !== null) return value;

  const legacyKey = toLegacyKey(key);
  const legacyValue = window.localStorage.getItem(legacyKey);
  if (legacyValue !== null) {
    try {
      window.localStorage.setItem(fullKey, legacyValue);
    } catch {
      // Ignore quota errors during passive migration
    }
    return legacyValue;
  }
  return fallback;
};

/**
 * Persist a raw string under the NovaOrbit storage namespace.
 */
export const setItem = (key, value) => {
  if (!hasStorage()) return false;
  try {
    window.localStorage.setItem(toNamespacedKey(key), String(value));
    return true;
  } catch {
    return false;
  }
};

/**
 * Remove both current and legacy keys for clean teardown.
 */
export const removeItem = (key) => {
  if (!hasStorage()) return false;
  try {
    window.localStorage.removeItem(toNamespacedKey(key));
    window.localStorage.removeItem(toLegacyKey(key));
    return true;
  } catch {
    return false;
  }
};

/**
 * Retrieve and parse a JSON value from localStorage with fallback on parse failure.
 */
export const getJson = (key, fallback = null) => {
  const raw = getItem(key, null);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
};

/**
 * Serialize and store a JSON value in localStorage.
 */
export const setJson = (key, value) => {
  try {
    return setItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
};

/**
 * List all keys stored under the NovaOrbit namespace (without prefix).
 */
export const listKeys = () => {
  if (!hasStorage()) return [];
  const keys = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX)) {
      keys.push(k.slice(STORAGE_PREFIX.length));
    }
  }
  return keys;
};

/**
 * Clear all NovaOrbit-namespaced entries.
 */
export const clearAppStorage = () => {
  if (!hasStorage()) return false;
  for (const bareKey of listKeys()) {
    window.localStorage.removeItem(toNamespacedKey(bareKey));
  }
  return true;
};

export default {
  getItem,
  setItem,
  removeItem,
  getJson,
  setJson,
  listKeys,
  clearAppStorage,
};

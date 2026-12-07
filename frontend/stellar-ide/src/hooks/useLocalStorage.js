import { useState, useEffect, useCallback } from 'react';
import { getJson, setJson, removeItem } from '../services/localStorage.js';
import { STORAGE_PREFIX } from '../utils/constants.js';

/**
 * React state hook synchronized with NovaOrbit localStorage and cross-tab events.
 */
export const useLocalStorage = (key, initialValue) => {
  const readValue = useCallback(() => {
    const defaultVal = typeof initialValue === 'function' ? initialValue() : initialValue;
    return getJson(key, defaultVal);
  }, [key, initialValue]);

  const [storedValue, setStoredValue] = useState(readValue);

  const setValue = useCallback(
    (valueOrUpdater) => {
      setStoredValue((prev) => {
        const nextValue =
          typeof valueOrUpdater === 'function' ? valueOrUpdater(prev) : valueOrUpdater;
        setJson(key, nextValue);
        return nextValue;
      });
    },
    [key]
  );

  const clearValue = useCallback(() => {
    removeItem(key);
    const defaultVal = typeof initialValue === 'function' ? initialValue() : initialValue;
    setStoredValue(defaultVal);
  }, [key, initialValue]);

  useEffect(() => {
    const fullKey = key.startsWith(STORAGE_PREFIX) ? key : `${STORAGE_PREFIX}${key}`;
    const handleStorage = (event) => {
      if (event.key !== fullKey) return;
      if (event.newValue === null) {
        const defaultVal = typeof initialValue === 'function' ? initialValue() : initialValue;
        setStoredValue(defaultVal);
        return;
      }
      try {
        setStoredValue(JSON.parse(event.newValue));
      } catch {
        setStoredValue(event.newValue);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [key, initialValue]);

  return [storedValue, setValue, clearValue];
};

export default useLocalStorage;

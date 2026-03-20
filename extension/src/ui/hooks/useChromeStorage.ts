import { useCallback, useEffect, useState } from 'react';

type StorageArea = 'local' | 'sync';

const getStorageArea = (area: StorageArea) =>
  area === 'local' ? chrome.storage.local : chrome.storage.sync;

export const useChromeStorage = <T,>(area: StorageArea, key: string, defaultValue: T) => {
  const [value, setValue] = useState<T>(defaultValue);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    getStorageArea(area).get([key], (result: Record<string, unknown>) => {
      if (!active) return;
      const next = (result?.[key] as T | undefined) ?? defaultValue;
      setValue(next);
      setReady(true);
    });

    return () => {
      active = false;
    };
  }, [area, key, defaultValue]);

  useEffect(() => {
    const listener: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (
      changes,
      namespace,
    ) => {
      if (namespace !== area) return;
      if (key in changes) {
        const nextValue = (changes[key].newValue as T | undefined) ?? defaultValue;
        setValue(nextValue);
      }
    };

    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [area, key, defaultValue]);

  const save = useCallback(
    (next: T) =>
      new Promise<void>((resolve, reject) => {
        try {
          getStorageArea(area).set({ [key]: next }, () => {
            const err = chrome.runtime.lastError;
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        } catch (error) {
          reject(error);
        }
      }),
    [area, key],
  );

  return [value, save, ready] as const;
};

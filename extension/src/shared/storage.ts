export const STORAGE_KEYS = {
  statsSnapshot: 'statsSnapshot',
  syncState: 'syncState',
  repoConfig: 'repoConfig',
} as const;

type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

export const STORAGE_KEY_VALUES: StorageKey[] = Object.values(STORAGE_KEYS);

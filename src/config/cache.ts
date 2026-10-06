import NodeCache from 'node-cache';

// TTL in seconds
export const CacheTTL = {
  DATASET_LIST: 5 * 60,       // 5 minutes
  DATASET_ALL: 60 * 60,       // 1 hour
  DATASET_DETAIL: 30 * 60,    // 30 minutes
  METADATA: 24 * 60 * 60,     // 24 hours
  INDIKATOR: 24 * 60 * 60,    // 24 hours
  SUMBER_DATA: 24 * 60 * 60,  // 24 hours
} as const;

export const cache = new NodeCache({
  stdTTL: CacheTTL.DATASET_LIST,
  checkperiod: 60,
  useClones: false,
});

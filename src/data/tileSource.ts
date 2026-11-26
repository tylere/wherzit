import type { Source } from 'pmtiles'
import type { FetchLog } from './fetchLog'
import { rangeFetch } from './rangeFetch'

export function createLoggedTileSource(url: string, { log }: { log: FetchLog }): Source {
  return {
    getKey: () => url,
    getBytes: async (offset, length, signal) => ({
      data: await rangeFetch(url, offset, length, { log, purpose: 'hit test', signal }),
    }),
  }
}

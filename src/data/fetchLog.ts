export type Entry = {
  purpose: string
  file: string
  offset: number
  bytes: number
  fileSize: number | null
  ms: number
}

export type FetchLog = {
  add(entry: Entry): void
  entries(): Entry[]
  subscribe(fn: (entry: Entry) => void): () => void
}

export function createFetchLog(): FetchLog {
  const all: Entry[] = []
  const subs = new Set<(entry: Entry) => void>()
  return {
    add(entry) {
      all.push(entry)
      for (const fn of subs) fn(entry)
    },
    entries: () => [...all],
    subscribe(fn) {
      subs.add(fn)
      return () => {
        subs.delete(fn)
      }
    },
  }
}

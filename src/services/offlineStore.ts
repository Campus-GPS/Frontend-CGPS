/**
 * Queue data kept on the phone while there is no internet, in IndexedDB so that it survives a reload or the app
 * being closed. One item per user at most, because a user is in one queue at a time:
 *
 *   offline   a queue started without internet: everything POST /api/queue/offline needs
 *   readings  GPS readings for a queue started online, saved while the connection was down (POST /api/queue/readings)
 *
 * An item is only removed once the server has accepted it, so nothing is lost if an upload fails.
 */

import type { BusStop } from '../types/busStops'
import type { Intensity, QueueRecord, StopOutcome } from '../types/queue'

/** The most readings kept: about 3 hours at one every 5 seconds, the server's limit per upload. */
export const MAX_READINGS = 2500

export interface SavedReading {
  latitude: number
  longitude: number
  recordedAt: string // ISO time by the phone's clock
}

export interface OfflineQueue {
  kind: 'offline'
  userId: string
  clientSessionId: string
  location: BusStop
  queueIntensity: Intensity
  latitude: number
  longitude: number
  startedAt: string
  readings: SavedReading[]
  stop?: { outcome: StopOutcome; at: string } // tapped before the queue could be sent
}

export interface PendingReadings {
  kind: 'readings'
  userId: string
  record: QueueRecord // the open record, so the waiting screen can come back after a reload without internet
  readings: SavedReading[]
}

export type Pending = OfflineQueue | PendingReadings

const DB_NAME = 'cgps-offline'
const STORE = 'pending'

// Private browsing may block IndexedDB: then the data lives in memory until the page closes
const memory = new Map<string, Pending>()
let opening: Promise<IDBDatabase | null> | null = null

function open(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(STORE)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return opening
}

/** Runs one read-modify-write on the user's item. IndexedDB runs them one after another, so none is lost. */
async function update<T>(userId: string, change: (current: Pending | null) => { next: Pending | null; result: T }): Promise<T> {
  const db = await open()
  if (!db) {
    const { next, result } = change(memory.get(userId) ?? null)
    if (next) memory.set(userId, next)
    else memory.delete(userId)
    return result
  }
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    const store = tx.objectStore(STORE)
    let result: T
    const get = store.get(userId)
    get.onsuccess = () => {
      const changed = change((get.result as Pending | undefined) ?? null)
      result = changed.result
      if (changed.next) store.put(changed.next, userId)
      else store.delete(userId)
    }
    tx.oncomplete = () => resolve(result)
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export function getPending(userId: string): Promise<Pending | null> {
  return update(userId, (current) => ({ next: current, result: current }))
}

export function savePending(item: Pending): Promise<void> {
  return update(item.userId, () => ({ next: item, result: undefined }))
}

export function clearPending(userId: string): Promise<void> {
  return update(userId, () => ({ next: null, result: undefined }))
}

/** Adds a reading to the user's item, starting a 'readings' item for this record if there is none. */
export function appendReading(userId: string, record: QueueRecord | null, reading: SavedReading): Promise<void> {
  return update(userId, (current) => {
    let item = current
    if (!item || (item.kind === 'readings' && item.record.id !== record?.id)) {
      if (!record) return { next: current, result: undefined } // nothing to attach it to
      item = { kind: 'readings', userId, record, readings: [] }
    }
    if (item.readings.length >= MAX_READINGS) return { next: item, result: undefined }
    return { next: { ...item, readings: [...item.readings, reading] }, result: undefined }
  })
}

/**
 * After the server accepted an upload of the first `count` readings: drops them, keeping any that were added while
 * the upload was under way. Those belong to `continueWith` (the record, if it is still open); otherwise they're
 * dropped too.
 */
export function finishUpload(userId: string, count: number, continueWith: QueueRecord | null): Promise<void> {
  return update(userId, (current) => {
    if (!current) return { next: null, result: undefined }
    const rest = current.readings.slice(count)
    if (!continueWith || rest.length === 0) return { next: null, result: undefined }
    return { next: { kind: 'readings', userId, record: continueWith, readings: rest }, result: undefined }
  })
}

/** Notes on a queue that isn't on the server yet that it was stopped by hand. null: it has been sent meanwhile. */
export function markStopped(queue: OfflineQueue, outcome: StopOutcome): Promise<OfflineQueue | null> {
  return update<OfflineQueue | null>(queue.userId, (current) => {
    if (current?.kind !== 'offline' || current.clientSessionId !== queue.clientSessionId) {
      return { next: current, result: null }
    }
    const next = { ...current, stop: { outcome, at: new Date().toISOString() } }
    return { next, result: next }
  })
}

/** Forgets readings saved for a record that has ended. Leaves anything else alone. */
export function clearReadingsFor(userId: string, recordId: string): Promise<void> {
  return update(userId, (current) => ({
    next: current?.kind === 'readings' && current.record.id === recordId ? null : current,
    result: undefined,
  }))
}

export function readingNow(position: { latitude: number; longitude: number }): SavedReading {
  return { latitude: position.latitude, longitude: position.longitude, recordedAt: new Date().toISOString() }
}

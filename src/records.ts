/**
 * Lap records that outlive the session.
 *
 * A time only means something against the same car on the same circuit in the
 * same weather, so that triple is the key. The store is a plain object in
 * local storage; a browser that refuses storage (a private window, a file://
 * page) still gets records for as long as the tab is open, because the map in
 * memory is the real one and storage is only where it is kept.
 */
export interface RecordEntry {
  /** Lap time in seconds. */
  seconds: number;
  carId: string;
  weatherId: string;
  trackId: string;
}

const STORAGE_KEY = 'pixel-racer.records';
/** Bumped when the shape changes: an older save is dropped, never crashed on. */
const VERSION = 1;

const laps = new Map<string, number>();
let loaded = false;

const keyFor = (trackId: string, carId: string, weatherId: string): string =>
  `${trackId}:${carId}:${weatherId}`;

function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw) as { v?: number; laps?: Record<string, number> };
    if (data.v !== VERSION || !data.laps) return;
    for (const [key, seconds] of Object.entries(data.laps)) {
      // A corrupt entry is dropped rather than poisoning the table.
      if (typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0) {
        laps.set(key, seconds);
      }
    }
  } catch {
    // Blocked or corrupt storage: start from nothing.
  }
}

function persist(): void {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ v: VERSION, laps: Object.fromEntries(laps) }),
    );
  } catch {
    // Private windows are fine: the records just do not survive the tab.
  }
}

/** The record for one exact combination, or 0 when there is none. */
export function bestLap(trackId: string, carId: string, weatherId: string): number {
  load();
  return laps.get(keyFor(trackId, carId, weatherId)) ?? 0;
}

/** The quickest lap ever set on a circuit, whatever the car and weather. */
export function trackRecord(trackId: string): RecordEntry | null {
  load();
  let best: RecordEntry | null = null;
  for (const [key, seconds] of laps) {
    const [track, carId, weatherId] = key.split(':');
    if (track !== trackId) continue;
    if (!best || seconds < best.seconds) best = { seconds, carId, weatherId, trackId };
  }
  return best;
}

/**
 * Offers a lap to the table. Returns true when it is a new record, which is
 * what the HUD lights up for.
 */
export function submitLap(
  trackId: string,
  carId: string,
  weatherId: string,
  seconds: number,
): boolean {
  if (!Number.isFinite(seconds) || seconds <= 0) return false;
  load();
  const key = keyFor(trackId, carId, weatherId);
  const current = laps.get(key);
  if (current !== undefined && current <= seconds) return false;
  laps.set(key, seconds);
  persist();
  return true;
}

/** Every record held, newest first by circuit; used by the tests. */
export function allRecords(): RecordEntry[] {
  load();
  return [...laps].map(([key, seconds]) => {
    const [trackId, carId, weatherId] = key.split(':');
    return { trackId, carId, weatherId, seconds };
  });
}

/** Wipes the table. Only the tests and a deliberate reset use this. */
export function clearRecords(): void {
  load();
  laps.clear();
  persist();
}

/**
 * The saved campaign: one championship or one tournament, kept so closing the
 * tab does not throw away a run.
 *
 * It is written after every race of a campaign, which means the worst a crash
 * can cost is the race being driven. Only one run is held at a time — a player
 * who starts a tournament while a championship is saved is told, on the
 * briefing screen, that starting over drops the other one.
 */
import { Championship, type ChampionshipSave } from './championship';
import { Tournament, type TournamentSave } from './tournament';

export type CampaignKind = 'season' | 'tournament';

export interface CampaignSave {
  /** Bumped when the shape changes; an older save is dropped, never crashed on. */
  v: number;
  kind: CampaignKind;
  /** The player's car, so a resumed run is driven in the car it was started in. */
  car: number;
  /** Where the run stands, for the briefing screen: "round 2 of 3". */
  step: number;
  total: number;
  season?: ChampionshipSave;
  tournament?: TournamentSave;
}

export const SAVE_VERSION = 1;
const STORAGE_KEY = 'pixel-racer.campaign';

/** The save held in memory, so a blocked store still works for one session. */
let current: CampaignSave | null = null;
let loaded = false;

function parse(raw: string | null): CampaignSave | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as CampaignSave;
    if (!data || data.v !== SAVE_VERSION) return null;
    if (data.kind !== 'season' && data.kind !== 'tournament') return null;
    if (typeof data.car !== 'number' || data.car < 0) return null;
    // A save whose body will not rebuild is no save at all.
    if (data.kind === 'season' && !Championship.fromJSON(data.season)) return null;
    if (data.kind === 'tournament' && !Tournament.fromJSON(data.tournament)) return null;
    return data;
  } catch {
    return null;
  }
}

function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    current = parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    current = null;
  }
}

/** The run waiting to be picked up, if there is one. */
export function readCampaign(): CampaignSave | null {
  load();
  return current;
}

export function writeCampaign(save: CampaignSave): void {
  load();
  // Written and read through the same gate, so a save that would be refused
  // on the way back in is refused on the way out too, blocked storage or not.
  const text = JSON.stringify(save);
  const checked = parse(text);
  current = checked;
  if (!checked) return;
  try {
    localStorage.setItem(STORAGE_KEY, text);
  } catch {
    // Private windows are fine: the run lasts as long as the tab does.
  }
}

export function clearCampaign(): void {
  load();
  current = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do: there was nowhere to clear it from.
  }
}

/** Freezes a championship into a save. */
export function seasonSave(season: Championship, car: number): CampaignSave {
  return {
    v: SAVE_VERSION,
    kind: 'season',
    car,
    step: season.resumeRound,
    total: season.totalRounds,
    season: season.toJSON(),
  };
}

/** Freezes a tournament into a save. */
export function tournamentSave(tournament: Tournament, car: number): CampaignSave {
  return {
    v: SAVE_VERSION,
    kind: 'tournament',
    car,
    step: tournament.resumePhase,
    total: tournament.totalPhases,
    tournament: tournament.toJSON(),
  };
}

import type { DifficultyId } from './difficulty';
import type { WeatherId } from './weather';

/**
 * The championship: three rounds on the circuits the game already has, run
 * back to back, with points carried between them.
 */

/** Points for finishing 1st through 6th. */
export const POINTS = [10, 7, 5, 3, 2, 1];

export function pointsFor(position: number): number {
  return POINTS[position - 1] ?? 0;
}

export type RoundLabel = 'easy' | 'medium' | 'hard';

export interface RoundDef {
  /** Circuit id, from the existing three. */
  trackId: string;
  laps: number;
  /** The label shown to the player, which is also the AI's level. */
  label: RoundLabel;
  /** The level the AI actually races at; the last round runs the hidden one. */
  difficulty: DifficultyId;
  weather: WeatherId;
}

/**
 * Easy on the wide circuit, medium on the loose one, and the hard round on the
 * narrow mountain track in the dark. The last round's AI is the hidden level,
 * which is never offered on the single-race screen.
 */
export const ROUNDS: RoundDef[] = [
  { trackId: 'bayside', laps: 3, label: 'easy', difficulty: 'easy', weather: 'sunny' },
  { trackId: 'dustbowl', laps: 4, label: 'medium', difficulty: 'normal', weather: 'rain' },
  { trackId: 'serpentine', laps: 6, label: 'hard', difficulty: 'elite', weather: 'night' },
];

export interface Entrant {
  carIndex: number;
  name: string;
  isPlayer: boolean;
}

export interface Standing extends Entrant {
  /** Points scored across the rounds run so far. */
  points: number;
  /** Points from the round just finished, or 0 before any round. */
  lastPoints: number;
  /** Finishing position in the round just finished, or 0. */
  lastPosition: number;
  /** Championship position, 1-based. */
  place: number;
}

/** A championship frozen for storage: everything needed to pick it back up. */
export interface ChampionshipSave {
  round: number;
  completed: number;
  drivers: Array<{
    carIndex: number;
    name: string;
    isPlayer: boolean;
    points: number;
    lastPoints: number;
    lastPosition: number;
  }>;
}

/** Running order of a championship: rounds completed, and points to date. */
export class Championship {
  /** Index of the round being raced, 0-based. */
  round = 0;
  /** How many rounds have been scored. */
  completed = 0;

  private totals = new Map<number, number>();
  private last = new Map<number, { points: number; position: number }>();
  private entrants: Entrant[] = [];

  constructor(readonly rounds: RoundDef[] = ROUNDS) {}

  get currentRound(): RoundDef {
    return this.rounds[Math.min(this.round, this.rounds.length - 1)];
  }

  get roundNumber(): number {
    return Math.min(this.round + 1, this.rounds.length);
  }

  get totalRounds(): number {
    return this.rounds.length;
  }

  /**
   * The round a resumed season would race next: one on from the current round
   * when that round has been scored but not yet advanced past.
   */
  get resumeRound(): number {
    const pending = this.completed > this.round ? 1 : 0;
    return Math.min(this.round + 1 + pending, this.rounds.length);
  }

  /** True once every round has been scored. */
  get finished(): boolean {
    return this.completed >= this.rounds.length;
  }

  /** Points a driver has so far. */
  pointsOf(carIndex: number): number {
    return this.totals.get(carIndex) ?? 0;
  }

  /**
   * Scores a finished race. `order` is the field in finishing order, so the
   * first entry took the win.
   */
  scoreRace(order: Entrant[]): void {
    this.entrants = order.map((e) => ({ ...e }));
    this.last.clear();
    order.forEach((entrant, i) => {
      const position = i + 1;
      const points = pointsFor(position);
      this.totals.set(entrant.carIndex, this.pointsOf(entrant.carIndex) + points);
      this.last.set(entrant.carIndex, { points, position });
    });
    this.completed += 1;
  }

  /** Moves on to the next round; returns false when the season is over. */
  advance(): boolean {
    if (this.round + 1 >= this.rounds.length) return false;
    this.round += 1;
    return true;
  }

  /**
   * The table: most points first, and a driver who won more recently edges a
   * tie, so the order never flickers between equal scores.
   */
  standings(): Standing[] {
    const rows = this.entrants.map((entrant) => {
      const last = this.last.get(entrant.carIndex);
      return {
        ...entrant,
        points: this.pointsOf(entrant.carIndex),
        lastPoints: last?.points ?? 0,
        lastPosition: last?.position ?? 0,
        place: 0,
      };
    });
    rows.sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      if (a.lastPosition !== b.lastPosition) {
        // A driver with no result yet sorts behind one who has finished.
        if (a.lastPosition === 0) return 1;
        if (b.lastPosition === 0) return -1;
        return a.lastPosition - b.lastPosition;
      }
      return a.carIndex - b.carIndex;
    });
    rows.forEach((row, i) => {
      row.place = i + 1;
    });
    return rows;
  }

  /**
   * The season as plain data. Points and the last round's result are all that
   * carries between rounds, so that is all a save holds.
   */
  toJSON(): ChampionshipSave {
    return {
      round: this.round,
      completed: this.completed,
      drivers: this.entrants.map((entrant) => {
        const last = this.last.get(entrant.carIndex);
        return {
          carIndex: entrant.carIndex,
          name: entrant.name,
          isPlayer: entrant.isPlayer,
          points: this.pointsOf(entrant.carIndex),
          lastPoints: last?.points ?? 0,
          lastPosition: last?.position ?? 0,
        };
      }),
    };
  }

  /** Rebuilds a season from a save, or null if the save makes no sense. */
  static fromJSON(data: unknown, rounds: RoundDef[] = ROUNDS): Championship | null {
    const save = data as ChampionshipSave | null;
    if (!save || !Array.isArray(save.drivers) || save.drivers.length === 0) return null;
    if (typeof save.round !== 'number' || typeof save.completed !== 'number') return null;
    if (save.round < 0 || save.round >= rounds.length) return null;
    if (save.completed < 0 || save.completed > rounds.length) return null;
    const season = new Championship(rounds);
    season.round = Math.floor(save.round);
    season.completed = Math.floor(save.completed);
    for (const driver of save.drivers) {
      if (typeof driver.carIndex !== 'number' || typeof driver.points !== 'number') return null;
      season.entrants.push({
        carIndex: driver.carIndex,
        name: String(driver.name ?? ''),
        isPlayer: driver.isPlayer === true,
      });
      season.totals.set(driver.carIndex, driver.points);
      if (driver.lastPosition > 0) {
        season.last.set(driver.carIndex, {
          points: driver.lastPoints ?? 0,
          position: driver.lastPosition,
        });
      }
    }
    // A season nobody is in cannot be resumed into.
    return season.entrants.some((e) => e.isPlayer) ? season : null;
  }

  /** Whoever leads the table; after the last round, the champion. */
  get leader(): Standing | null {
    return this.standings()[0] ?? null;
  }
}

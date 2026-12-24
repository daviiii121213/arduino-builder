import { clamp } from './math';
import { DEFAULT_SOUND, type SoundSettings } from './audio';
import { LANGUAGES, setLanguage, type Language } from './i18n';
import { readCampaign, type CampaignKind, type CampaignSave } from './save';
import { DEFAULT_SENS, STEER_MODES, STEER_SENS, type SteerMode } from './touch';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_OPPONENTS,
  DIFFICULTIES,
  MAX_OPPONENTS,
  MIN_OPPONENTS,
} from './difficulty';

export type Screen =
  | 'main'
  | 'car'
  | 'track'
  | 'weather'
  | 'setup'
  | 'steering'
  | 'competition'
  | 'tournament'
  | 'settings'
  | 'controls'
  | 'sound'
  | 'language'
  | 'howto'
  | 'pause';

export type MenuAction = 'up' | 'down' | 'left' | 'right' | 'confirm' | 'back';

export type MenuEvent =
  | { type: 'move' }
  | { type: 'confirm' }
  | { type: 'back' }
  | { type: 'sound' }
  | {
      type: 'start';
      car: number;
      track: number;
      weather: number;
      opponents: number;
      difficulty: number;
    }
  /** Close the pause menu and carry on racing. */
  | { type: 'resume' }
  /** Abandon the race and go back to the main menu. */
  | { type: 'quit' }
  /** Start a three-round championship with the chosen car. */
  | { type: 'season'; car: number }
  /** Enter the elimination tournament with the chosen car. */
  | { type: 'tournament'; car: number }
  /** Open a free practice session: one car, no flag. */
  | { type: 'practice'; car: number; track: number; weather: number }
  /** Pick up the saved championship where it was left. */
  | { type: 'resumeSeason' }
  /** Pick up the saved tournament where it was left. */
  | { type: 'resumeTournament' };

/** Rows on the settings screen, in order. */
export const SETTINGS_ROWS = ['controls', 'steering', 'sound', 'language', 'howto', 'back'] as const;
/** Rows on the steering screen: which control, and how sharp it is. */
export const STEER_ROWS = ['mode', 'sensitivity', 'back'] as const;
/** Rows on the pause menu, in the order the player asked for. */
export const PAUSE_ROWS = ['settings', 'quit', 'resume'] as const;
/** Rows on the last screen before the lights. */
export const SETUP_ROWS = ['opponents', 'difficulty', 'start'] as const;
/** Rows on a briefing screen that has a saved run behind it. */
export const RESUME_ROWS = ['continue', 'fresh'] as const;
/** Rows on the main menu. */
export const MAIN_ROWS = ['play', 'practice', 'competition', 'tournament', 'settings'] as const;

const STORAGE_KEY = 'pixel-racer.settings';

/**
 * The menu is a small state machine with no drawing in it, so the whole
 * navigation can be tested headless.
 */
export class MenuModel {
  screen: Screen = 'main';
  index = 0;
  carIndex = 0;
  trackIndex = 0;
  weatherIndex = 0;
  sound: SoundSettings = { ...DEFAULT_SOUND };
  language: Language = 'en';
  /** Which way PLAY was entered: a one-off race, or the championship. */
  entry: 'single' | 'practice' | 'season' | 'tournament' = 'single';
  /** How many AI cars line up, and how hard they race. */
  opponents = DEFAULT_OPPONENTS;
  difficulty = DEFAULT_DIFFICULTY;
  /** The circuit map in the race HUD; M folds it away. */
  showMap = true;
  /** Which on-screen control steers: the stick, a wheel, or two arrows. */
  steerMode: SteerMode = 'stick';
  /** Index into STEER_SENS: how much lock the control asks for. */
  steerSens = DEFAULT_SENS;
  /** The run waiting to be picked up, read back from storage. */
  resume: CampaignSave | null = null;
  /** Where BACK goes from the settings screens: the main menu, or the pause menu. */
  private settingsReturn: Screen = 'main';

  constructor(
    readonly carCount: number,
    readonly trackCount: number,
    readonly weatherCount: number,
  ) {
    this.load();
    this.refreshResume();
    setLanguage(this.language);
  }

  /** Number of selectable rows on the current screen. */
  get count(): number {
    switch (this.screen) {
      case 'main':
        return MAIN_ROWS.length;
      case 'car':
        return this.carCount;
      case 'track':
        return this.trackCount;
      case 'weather':
        return this.weatherCount;
      case 'setup':
        return SETUP_ROWS.length;
      case 'competition':
        return this.resumeFor('season') ? RESUME_ROWS.length : 1;
      case 'tournament':
        return this.resumeFor('tournament') ? RESUME_ROWS.length : 1;
      case 'settings':
        return SETTINGS_ROWS.length;
      case 'sound':
        return 5;
      case 'steering':
        return STEER_ROWS.length;
      case 'language':
        return LANGUAGES.length;
      case 'pause':
        return PAUSE_ROWS.length;
      default:
        return 1;
    }
  }

  /** True when left/right change a value rather than moving the cursor. */
  private get horizontal(): boolean {
    return this.screen === 'car' || this.screen === 'track' || this.screen === 'weather';
  }

  /** Opens the in-race pause menu with the cursor on CONTINUE. */
  openPause(): void {
    this.settingsReturn = 'pause';
    this.goto('pause', PAUSE_ROWS.indexOf('resume'));
  }

  private goto(screen: Screen, index = 0): void {
    // The briefing screens show what is saved, so the save is read on the way
    // in rather than once at boot: another tab may have moved it on.
    if (screen === 'competition' || screen === 'tournament' || screen === 'main') {
      this.refreshResume();
    }
    this.screen = screen;
    this.index = index;
  }

  /** Re-reads the saved run from storage. */
  refreshResume(): void {
    this.resume = readCampaign();
  }

  /** The saved run of a given kind, if that is the one being held. */
  resumeFor(kind: CampaignKind): CampaignSave | null {
    return this.resume && this.resume.kind === kind ? this.resume : null;
  }

  input(action: MenuAction): MenuEvent[] {
    switch (action) {
      case 'up':
      case 'down':
        return this.step(action === 'up' ? -1 : 1);
      case 'left':
      case 'right':
        return this.horizontalInput(action === 'left' ? -1 : 1);
      case 'confirm':
        return this.confirm();
      case 'back':
        return this.back();
    }
  }

  private step(delta: number): MenuEvent[] {
    const n = this.count;
    if (n <= 1) return [];
    this.index = (this.index + delta + n) % n;
    if (this.screen === 'car') this.carIndex = this.index;
    if (this.screen === 'track') this.trackIndex = this.index;
    if (this.screen === 'weather') this.weatherIndex = this.index;
    if (this.screen === 'language') this.applyLanguage(LANGUAGES[this.index].id);
    return [{ type: 'move' }];
  }

  /** Folds the race map away, or brings it back. Remembered between sessions. */
  toggleMap(): void {
    this.showMap = !this.showMap;
    this.save();
  }

  /** Sets the language straight out, for the layout audit. */
  pickLanguage(language: Language): void {
    this.applyLanguage(language);
    this.save();
  }

  private applyLanguage(language: Language): void {
    this.language = language;
    setLanguage(language);
    this.save();
  }

  private horizontalInput(delta: number): MenuEvent[] {
    if (this.horizontal) return this.step(delta);
    if (this.screen === 'sound') return this.adjustSound(delta);
    if (this.screen === 'setup') return this.adjustSetup(delta);
    if (this.screen === 'steering') return this.adjustSteering(delta);
    return [];
  }

  private adjustSound(delta: number): MenuEvent[] {
    const clamp01 = (v: number): number => Math.max(0, Math.min(1, Math.round(v * 10) / 10));
    switch (this.index) {
      case 0:
        this.sound.master = clamp01(this.sound.master + delta * 0.1);
        break;
      case 1:
        this.sound.sfx = clamp01(this.sound.sfx + delta * 0.1);
        break;
      case 2:
        this.sound.engine = clamp01(this.sound.engine + delta * 0.1);
        break;
      case 3:
        this.sound.muted = !this.sound.muted;
        break;
      default:
        return [];
    }
    this.save();
    return [{ type: 'sound' }];
  }

  /** Left/right on the setup screen changes the value under the cursor. */
  private adjustSetup(delta: number): MenuEvent[] {
    const row = SETUP_ROWS[this.index];
    if (row === 'opponents') {
      const next = Math.max(MIN_OPPONENTS, Math.min(MAX_OPPONENTS, this.opponents + delta));
      if (next === this.opponents) return [];
      this.opponents = next;
    } else if (row === 'difficulty') {
      const next = Math.max(0, Math.min(DIFFICULTIES.length - 1, this.difficulty + delta));
      if (next === this.difficulty) return [];
      this.difficulty = next;
    } else {
      return [];
    }
    this.save();
    return [{ type: 'move' }];
  }

  /**
   * Enter, or a tap, on a value row steps it up one — and past the top it
   * starts again at the bottom, so a thumb can go round the choices without
   * having to find the arrows.
   */
  private cycleSetup(): MenuEvent[] {
    const row = SETUP_ROWS[this.index];
    if (row === 'opponents') {
      const span = MAX_OPPONENTS - MIN_OPPONENTS + 1;
      this.opponents = MIN_OPPONENTS + ((this.opponents - MIN_OPPONENTS + 1) % span);
    } else if (row === 'difficulty') {
      // Only the levels on the picker: the hidden ones stay hidden.
      this.difficulty = (this.difficulty + 1) % DIFFICULTIES.length;
    } else {
      return [];
    }
    this.save();
    return [{ type: 'move' }];
  }

  /** Left and right on the steering screen, stopping at both ends. */
  private adjustSteering(delta: number): MenuEvent[] {
    const row = STEER_ROWS[this.index];
    if (row === 'mode') {
      const next = clamp(STEER_MODES.indexOf(this.steerMode) + delta, 0, STEER_MODES.length - 1);
      if (STEER_MODES[next] === this.steerMode) return [];
      this.steerMode = STEER_MODES[next];
    } else if (row === 'sensitivity') {
      const next = clamp(this.steerSens + delta, 0, STEER_SENS.length - 1);
      if (next === this.steerSens) return [];
      this.steerSens = next;
    } else {
      return [];
    }
    this.save();
    return [{ type: 'move' }];
  }

  /** Enter, or a tap, steps the row's value up and starts again past the top. */
  private cycleSteering(): MenuEvent[] {
    const row = STEER_ROWS[this.index];
    if (row === 'mode') {
      const at = STEER_MODES.indexOf(this.steerMode);
      this.steerMode = STEER_MODES[(at + 1) % STEER_MODES.length];
    } else if (row === 'sensitivity') {
      this.steerSens = (this.steerSens + 1) % STEER_SENS.length;
    } else {
      return [];
    }
    this.save();
    return [{ type: 'move' }];
  }

  private confirm(): MenuEvent[] {
    switch (this.screen) {
      case 'main': {
        const row = MAIN_ROWS[this.index];
        if (row === 'settings') {
          this.settingsReturn = 'main';
          this.goto('settings');
          return [{ type: 'confirm' }];
        }
        this.entry =
          row === 'competition'
            ? 'season'
            : row === 'tournament'
              ? 'tournament'
              : row === 'practice'
                ? 'practice'
                : 'single';
        this.goto('car', this.carIndex);
        return [{ type: 'confirm' }];
      }
      case 'car': {
        this.carIndex = this.index;
        // A season or a tournament picks its own circuits, so those skip
        // straight to their briefing; a single race carries on to the tracks.
        const next: Screen =
          this.entry === 'season' ? 'competition' : this.entry === 'tournament' ? 'tournament' : 'track';
        this.goto(next, next === 'track' ? this.trackIndex : 0);
        return [{ type: 'confirm' }];
      }
      case 'competition': {
        this.save();
        // With a run saved, the first row continues it and the second starts
        // a fresh season — which is what drops the old one.
        if (this.resumeFor('season') && this.index === 0) {
          return [{ type: 'confirm' }, { type: 'resumeSeason' }];
        }
        return [{ type: 'confirm' }, { type: 'season', car: this.carIndex }];
      }
      case 'tournament': {
        this.save();
        if (this.resumeFor('tournament') && this.index === 0) {
          return [{ type: 'confirm' }, { type: 'resumeTournament' }];
        }
        return [{ type: 'confirm' }, { type: 'tournament', car: this.carIndex }];
      }
      case 'track':
        this.trackIndex = this.index;
        this.goto('weather', this.weatherIndex);
        return [{ type: 'confirm' }];
      case 'weather':
        this.weatherIndex = this.index;
        // Practice has nobody to line up against, so it skips the setup screen
        // and goes straight out on track.
        if (this.entry === 'practice') {
          this.save();
          return [
            { type: 'confirm' },
            {
              type: 'practice',
              car: this.carIndex,
              track: this.trackIndex,
              weather: this.weatherIndex,
            },
          ];
        }
        this.goto('setup', SETUP_ROWS.indexOf('start'));
        return [{ type: 'confirm' }];
      case 'setup': {
        const row = SETUP_ROWS[this.index];
        // Enter on a value row steps it up and wraps; on START it drops the flag.
        if (row !== 'start') return this.cycleSetup();
        this.save();
        return [
          { type: 'confirm' },
          {
            type: 'start',
            car: this.carIndex,
            track: this.trackIndex,
            weather: this.weatherIndex,
            opponents: this.opponents,
            difficulty: this.difficulty,
          },
        ];
      }
      case 'settings': {
        const row = SETTINGS_ROWS[this.index];
        if (row === 'back') return this.back();
        if (row === 'language') this.goto('language', LANGUAGES.findIndex((l) => l.id === this.language));
        else this.goto(row);
        return [{ type: 'confirm' }];
      }
      case 'language':
        this.applyLanguage(LANGUAGES[this.index].id);
        return [{ type: 'confirm' }, ...this.back()];
      case 'pause': {
        const row = PAUSE_ROWS[this.index];
        if (row === 'settings') {
          this.goto('settings');
          return [{ type: 'confirm' }];
        }
        if (row === 'quit') return [{ type: 'confirm' }, { type: 'quit' }];
        return [{ type: 'confirm' }, { type: 'resume' }];
      }
      case 'sound':
        if (this.index === 3) return this.adjustSound(1);
        if (this.index === 4) return this.back();
        return [];
      case 'steering':
        if (STEER_ROWS[this.index] === 'back') return this.back();
        return this.cycleSteering();
      default:
        return this.back();
    }
  }

  private back(): MenuEvent[] {
    switch (this.screen) {
      case 'main':
        return [];
      case 'car':
        this.goto(
          'main',
          this.entry === 'season'
            ? MAIN_ROWS.indexOf('competition')
            : this.entry === 'tournament'
              ? MAIN_ROWS.indexOf('tournament')
              : this.entry === 'practice'
                ? MAIN_ROWS.indexOf('practice')
                : 0,
        );
        break;
      case 'competition':
      case 'tournament':
        this.goto('car', this.carIndex);
        break;
      case 'track':
        this.goto('car', this.carIndex);
        break;
      case 'weather':
        this.goto('track', this.trackIndex);
        break;
      case 'setup':
        this.goto('weather', this.weatherIndex);
        break;
      case 'settings':
        if (this.settingsReturn === 'pause') this.goto('pause', PAUSE_ROWS.indexOf('settings'));
        else this.goto('main', MAIN_ROWS.indexOf('settings'));
        break;
      case 'controls':
        this.goto('settings', SETTINGS_ROWS.indexOf('controls'));
        break;
      case 'sound':
        this.goto('settings', SETTINGS_ROWS.indexOf('sound'));
        break;
      case 'steering':
        this.goto('settings', SETTINGS_ROWS.indexOf('steering'));
        break;
      case 'language':
        this.goto('settings', SETTINGS_ROWS.indexOf('language'));
        break;
      case 'howto':
        this.goto('settings', SETTINGS_ROWS.indexOf('howto'));
        break;
      case 'pause':
        return [{ type: 'back' }, { type: 'resume' }];
    }
    return [{ type: 'back' }];
  }

  /** Jump straight to a row and activate it — used for mouse clicks. */
  select(index: number): MenuEvent[] {
    if (index < 0 || index >= this.count) return [];
    const moved = index !== this.index;
    this.index = index;
    if (this.screen === 'car') this.carIndex = index;
    if (this.screen === 'track') this.trackIndex = index;
    if (this.screen === 'weather') this.weatherIndex = index;
    if (this.screen === 'language') this.applyLanguage(LANGUAGES[index].id);
    return moved ? [{ type: 'move' }] : [];
  }

  /** Returns to the top level, e.g. after a race. */
  reset(): void {
    this.settingsReturn = 'main';
    this.entry = 'single';
    this.goto('main', 0);
  }

  save(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          sound: this.sound,
          language: this.language,
          car: this.carIndex,
          track: this.trackIndex,
          weather: this.weatherIndex,
          opponents: this.opponents,
          difficulty: this.difficulty,
          showMap: this.showMap,
          steerMode: this.steerMode,
          steerSens: this.steerSens,
        }),
      );
    } catch {
      // Private windows and blocked storage are fine: settings just don't persist.
    }
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as {
        sound?: Partial<SoundSettings>;
        language?: Language;
        car?: number;
        track?: number;
        weather?: number;
        opponents?: number;
        difficulty?: number;
        showMap?: boolean;
        steerMode?: SteerMode;
        steerSens?: number;
      };
      if (data.sound) this.sound = { ...DEFAULT_SOUND, ...data.sound };
      if (LANGUAGES.some((l) => l.id === data.language)) this.language = data.language as Language;
      const inRange = (v: number | undefined, max: number): number =>
        typeof v === 'number' && v >= 0 && v < max ? Math.floor(v) : 0;
      this.carIndex = inRange(data.car, this.carCount);
      this.trackIndex = inRange(data.track, this.trackCount);
      this.weatherIndex = inRange(data.weather, this.weatherCount);
      if (
        typeof data.opponents === 'number' &&
        data.opponents >= MIN_OPPONENTS &&
        data.opponents <= MAX_OPPONENTS
      ) {
        this.opponents = Math.floor(data.opponents);
      }
      if (typeof data.showMap === 'boolean') this.showMap = data.showMap;
      if (data.steerMode && STEER_MODES.includes(data.steerMode)) this.steerMode = data.steerMode;
      if (
        typeof data.steerSens === 'number' &&
        data.steerSens >= 0 &&
        data.steerSens < STEER_SENS.length
      ) {
        this.steerSens = Math.floor(data.steerSens);
      }
      if (
        typeof data.difficulty === 'number' &&
        data.difficulty >= 0 &&
        data.difficulty < DIFFICULTIES.length
      ) {
        // Easy is index 0, so a plain truthiness check would lose it.
        this.difficulty = Math.floor(data.difficulty);
      }
    } catch {
      // Corrupt or unavailable storage: fall back to defaults.
    }
  }
}

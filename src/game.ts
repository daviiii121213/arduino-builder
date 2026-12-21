import { clamp } from './math';
import { ctx2d } from './pixel';
import { drawText, textWidth } from './font';
import { drawSpeedometer } from './speedo';
import { getCarSpecs, getTournamentSpecs, type CarSpec } from './cars';
import { getDecorSprites } from './decor';
import { getWeatherIcons, getTrafficLight } from './icons';
import type { Controls, RaceCar } from './car';
import { buildTracks, type Track } from './tracks';
import { buildWorld, headlessWorld, type World } from './world';
import { WEATHERS } from './weather';
import { difficultyAt, difficultyById, RACECRAFT_CHAMPIONSHIP } from './difficulty';
import { Championship, type Entrant } from './championship';
import { drawStandingsScreen, drawPhaseScreen, type PhaseRow } from './standings';
import {
  PHASES,
  TOURNAMENT_LAPS,
  Tournament,
  buildEntrants,
  type Entrant as TourEntrant,
} from './tournament';
import { weatherById } from './weather';
import { Race, STEP } from './race';
import { Celebration } from './victory';
import { LANGUAGES, t } from './i18n';
import { Input } from './input';
import { TouchControls } from './touch';
import { pickZoom } from './viewport';
import { ellipsize, fitScale, uiFor, type Ui } from './layout';
import { MenuModel, type MenuAction, type MenuEvent } from './menu';
import { MenuRenderer, segmentBar } from './menuRender';
import { Audio } from './audio';

export const TOTAL_LAPS = 3;

const INK = '#0d1014';
const BONE = '#f2f0e8';
const DIM = '#98a0ad';

type Mode = 'menu' | 'race' | 'paused' | 'victory' | 'standings' | 'bracket';

/** The app: a menu with a live race behind it, and the race itself. */
export class Game {
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private input: Input;
  private specs: CarSpec[];
  private tracks: Track[];
  private worlds = new Map<string, World>();
  private audio = new Audio();

  private menu: MenuModel;
  private menuUi = new MenuRenderer();
  private mode: Mode = 'menu';
  private race: Race | null = null;
  /** All-AI race running behind the menu, previewing the current selection. */
  private attract: Race | null = null;
  private attractKey = '';
  private resultsTimer = 0;
  private celebration: Celebration | null = null;
  /** Set while a championship is running. */
  private season: Championship | null = null;
  private standingsTimer = 0;
  /** Laps for the race in progress: three by default, more in a championship. */
  private laps = TOTAL_LAPS;
  /** Set while an elimination tournament is running. */
  private tournament: Tournament | null = null;
  private tourSpecs: CarSpec[] = [];
  /** The other group of the opening round, simulated alongside the player's. */
  private sideRace: Race | null = null;
  private bracketTimer = 0;
  /** Set while a free practice session is running: one car, no flag. */
  private practice = false;
  private zoom = 2;
  private touch: TouchControls;
  private lastTs = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.g = ctx2d(canvas);
    this.input = new Input(canvas);
    this.touch = new TouchControls(canvas);
    this.specs = getCarSpecs();
    this.tracks = buildTracks();
    this.menu = new MenuModel(this.specs.length, this.tracks.length, WEATHERS.length);
    this.audio.apply(this.menu.sound);
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
    // Phone browsers grow and shrink the visible area as their chrome slides
    // away; the visual viewport reports that, plain resize events do not.
    window.visualViewport?.addEventListener('resize', () => this.resize());
    this.resize();
  }

  private world(track: Track): World {
    let w = this.worlds.get(track.def.id);
    if (!w) {
      w = buildWorld(track);
      this.worlds.set(track.def.id, w);
    }
    return w;
  }

  private resize(): void {
    // Measure the element, not the window, so the game fits whatever box the
    // page gives it (full screen, or a panel under a header).
    const cssW = Math.max(240, this.canvas.clientWidth || window.innerWidth);
    const cssH = Math.max(200, this.canvas.clientHeight || window.innerHeight);
    this.zoom = pickZoom(cssW, cssH);
    this.canvas.width = Math.ceil(cssW / this.zoom);
    this.canvas.height = Math.ceil(cssH / this.zoom);
    this.g = ctx2d(this.canvas);
  }

  start(): void {
    const frame = (ts: number): void => {
      const dt = this.lastTs === 0 ? 0 : Math.min(0.1, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.update(dt);
      this.render();
      this.input.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  // ---- menu ---------------------------------------------------------------

  private updateMenu(dt: number): void {
    this.menuUi.update(dt);
    const events: MenuEvent[] = [];

    // Every key press is replayed in order, so quick taps never get swallowed.
    const bindings: Record<string, MenuAction> = {
      arrowup: 'up',
      w: 'up',
      arrowdown: 'down',
      s: 'down',
      arrowleft: 'left',
      a: 'left',
      arrowright: 'right',
      d: 'right',
      enter: 'confirm',
      ' ': 'confirm',
      escape: 'back',
      backspace: 'back',
    };
    for (const key of this.input.keyPresses) {
      const action = bindings[key];
      if (action) events.push(...this.menu.input(action));
    }

    // A click selects the row under the pointer; a second click activates it.
    // A finger is blunter than a mouse, so on touch the rows take a little
    // slack around them and the nearest one wins.
    const slack = this.touch.active ? 4 : 0;
    for (const click of this.input.clicks) {
      let hit: (typeof this.menuUi.hitBoxes)[number] | undefined;
      let best = Infinity;
      for (const b of this.menuUi.hitBoxes) {
        if (
          click.x < b.x - slack * 2 ||
          click.x > b.x + b.w + slack * 2 ||
          click.y < b.y - slack ||
          click.y > b.y + b.h + slack
        ) {
          continue;
        }
        const d = Math.hypot(click.x - (b.x + b.w / 2), click.y - (b.y + b.h / 2));
        if (d < best) {
          best = d;
          hit = b;
        }
      }
      if (!hit) continue;
      const wasSelected = this.menu.index === hit.index;
      events.push(...this.menu.select(hit.index));
      if (wasSelected) events.push(...this.menu.input('confirm'));
    }

    for (const event of events) {
      switch (event.type) {
        case 'move':
          this.audio.move();
          break;
        case 'confirm':
          this.audio.confirm();
          break;
        case 'back':
          this.audio.back();
          break;
        case 'sound':
          this.audio.apply(this.menu.sound);
          break;
        case 'start':
          this.season = null;
          this.beginRace(event.car, event.track, event.weather, event.opponents, event.difficulty);
          break;
        case 'season':
          this.startSeason(event.car);
          break;
        case 'tournament':
          this.startTournament(event.car);
          break;
        case 'practice':
          this.beginPractice(event.car, event.track, event.weather);
          break;
        case 'resume':
          if (this.race) this.mode = 'race';
          break;
        case 'quit':
          this.exitToMenu();
          break;
      }
    }

    // The attract race behind the menu always shows the current selection.
    if (this.mode === 'menu' || this.mode === 'paused') {
      const track = this.tracks[this.menu.trackIndex];
      const weather = WEATHERS[this.menu.weatherIndex];
      const key = `${track.def.id}:${weather.id}`;
      if (key !== this.attractKey || !this.attract) {
        this.attractKey = key;
        this.attract = new Race({
          track,
          weather,
          specs: this.specs,
          laps: 99,
          playerCarIndex: null,
          world: this.world(track),
          skipStart: true,
          // A demo race has no player, so every car is an opponent.
          opponents: this.specs.length,
        });
      }
      this.attract.update(dt, this.canvas.width, this.canvas.height);
      this.audio.idleEngine();
    }
  }

  /** Opens a championship and rolls straight into its first round. */
  private startSeason(carIndex: number): void {
    this.season = new Championship();
    this.beginSeasonRound(carIndex);
  }

  /** Formats a lap time as m:ss.hh, or dashes when there is none yet. */
  private lapTime(seconds: number): string {
    if (seconds <= 0) return t('noLapYet');
    const minutes = Math.floor(seconds / 60);
    const rest = seconds - minutes * 60;
    const whole = Math.floor(rest);
    const hundredths = Math.floor((rest - whole) * 100);
    const pad = (value: number): string => String(value).padStart(2, '0');
    return minutes > 0 ? `${minutes}:${pad(whole)}.${pad(hundredths)}` : `${whole}.${pad(hundredths)}`;
  }

  /** Builds the race for the championship round now due. */
  private beginSeasonRound(carIndex: number): void {
    const season = this.season;
    if (!season) return;
    const round = season.currentRound;
    const track = this.tracks.find((tr) => tr.def.id === round.trackId) ?? this.tracks[0];
    this.laps = round.laps;
    this.race = new Race({
      track,
      weather: weatherById(round.weather),
      specs: this.specs,
      laps: round.laps,
      playerCarIndex: carIndex,
      world: this.world(track),
      // The championship always runs the full six-car grid.
      opponents: this.specs.length - 1,
      difficulty: difficultyById(round.difficulty),
      racecraft: RACECRAFT_CHAMPIONSHIP,
    });
    this.attract = null;
    this.attractKey = '';
    this.resultsTimer = 0;
    this.celebration = null;
    this.mode = 'race';
  }

  // ---- tournament ---------------------------------------------------------

  /** Opens a twelve-car elimination tournament and runs its first round. */
  private startTournament(carIndex: number): void {
    this.tourSpecs = getTournamentSpecs();
    const names = this.tourSpecs.map((spec) => spec.name);
    this.season = null;
    this.tournament = new Tournament(buildEntrants(this.specs.length, carIndex, names));
    this.beginTournamentRace();
  }

  /** Builds the race (and, in the group stage, the parallel group) for the phase now due. */
  private beginTournamentRace(): void {
    const tournament = this.tournament;
    if (!tournament) return;
    const phase = tournament.phase;
    const track = this.tracks.find((tr) => tr.def.id === phase.trackId) ?? this.tracks[0];
    const weather = weatherById(phase.weather);
    const difficulty = difficultyById(phase.difficulty);
    const player = tournament.player;

    const myGroup = tournament.groupField(tournament.playerGroup);
    // The player starts mid-pack rather than on pole.
    const grid = myGroup.map((e) => e.carIndex).filter((index) => index !== player?.carIndex);
    if (player) grid.splice(Math.min(2, grid.length), 0, player.carIndex);

    this.laps = TOURNAMENT_LAPS;
    this.race = new Race({
      track,
      weather,
      specs: this.tourSpecs,
      laps: TOURNAMENT_LAPS,
      playerCarIndex: player ? player.carIndex : null,
      world: this.world(track),
      difficulty,
      racecraft: RACECRAFT_CHAMPIONSHIP,
      grid,
    });

    // The opening round runs two groups: the one the player is not in is
    // simulated out of sight, on its own world so it leaves no marks.
    this.sideRace = null;
    if (phase.groups > 1) {
      const other = tournament.groupField(tournament.playerGroup === 0 ? 1 : 0);
      this.sideRace = new Race({
        track,
        weather,
        specs: this.tourSpecs,
        laps: TOURNAMENT_LAPS,
        playerCarIndex: null,
        world: headlessWorld(),
        difficulty,
        racecraft: RACECRAFT_CHAMPIONSHIP,
        grid: other.map((e) => e.carIndex),
        skipStart: true,
      });
    }

    this.attract = null;
    this.attractKey = '';
    this.resultsTimer = 0;
    this.celebration = null;
    this.bracketTimer = 0;
    this.mode = 'race';
  }

  /** Runs the parallel group a little each frame, or to the flag on demand. */
  private stepSideRace(steps: number): void {
    const side = this.sideRace;
    if (!side) return;
    for (let i = 0; i < steps && side.cars.some((c) => !c.finished); i++) side.step(STEP);
  }

  /** Scores the round: who went through, who is out, and what comes next. */
  private scoreTournamentRound(race: Race): void {
    const tournament = this.tournament;
    if (!tournament) return;

    // Finish the other group before classifying, so both are complete.
    if (this.sideRace) this.stepSideRace(120 * 400);

    const byCar = new Map<number, TourEntrant>();
    for (const entrant of tournament.groupField(0)) byCar.set(entrant.carIndex, entrant);
    for (const entrant of tournament.groupField(1)) byCar.set(entrant.carIndex, entrant);

    const orderOf = (source: Race): TourEntrant[] =>
      source
        .standings()
        .map((car) => byCar.get(car.carIndex))
        .filter((entrant): entrant is TourEntrant => entrant !== undefined);

    const orders: TourEntrant[][] = [];
    const playerFirst = tournament.playerGroup === 0;
    const mine = orderOf(race);
    const theirs = this.sideRace ? orderOf(this.sideRace) : null;
    if (theirs && !playerFirst) orders.push(theirs);
    orders.push(mine);
    if (theirs && playerFirst) orders.push(theirs);

    tournament.record(orders);
    this.sideRace = null;
    this.bracketTimer = 0;
    this.mode = 'bracket';
  }

  private updateBracket(dt: number): void {
    this.bracketTimer += dt;
    this.audio.idleEngine();
    if (this.bracketTimer < 0.4) return;
    const tournament = this.tournament;
    if (!tournament) {
      this.exitToMenu();
      return;
    }
    if (this.input.tapped('escape')) {
      this.exitToMenu();
      return;
    }
    if (!this.confirmed) return;

    if (tournament.playerOut) {
      // The player's run is over: there is nothing to continue to.
      this.exitToMenu();
      return;
    }
    if (tournament.finished) {
      this.showTournamentChampion();
      return;
    }
    if (tournament.advance()) {
      this.audio.confirm();
      this.beginTournamentRace();
    } else {
      this.exitToMenu();
    }
  }

  private showTournamentChampion(): void {
    const tournament = this.tournament;
    const champion = tournament?.champion;
    if (!tournament || !champion) {
      this.exitToMenu();
      return;
    }
    // The final's classification, so the champion screen shows the head to head
    // that decided it rather than an empty points table.
    const finalOrder = tournament.lastResult?.order[0] ?? [];
    this.celebration = new Celebration(this.tourSpecs[champion.carIndex], 1, {
      title: t('tournamentChampion'),
      subtitle: champion.isPlayer ? champion.name : `${champion.name}   ${t('youFinished')} P2`,
      rows: finalOrder.map((entrant, i) => ({
        carIndex: entrant.carIndex,
        name: entrant.name,
        isPlayer: entrant.isPlayer,
        points: 0,
        lastPoints: 0,
        lastPosition: i + 1,
        place: i + 1,
      })),
      specs: this.tourSpecs,
      showPoints: false,
    });
    this.mode = 'victory';
  }

  /**
   * Free practice: the chosen car alone on the chosen circuit, in the chosen
   * weather, with no rivals and no flag. Laps are timed instead.
   */
  private beginPractice(carIndex: number, trackIndex: number, weatherIndex: number): void {
    const track = this.tracks[trackIndex];
    this.season = null;
    this.tournament = null;
    this.sideRace = null;
    this.practice = true;
    // A lap count nobody will reach: practice ends when the player says so.
    this.laps = 9999;
    this.race = new Race({
      track,
      weather: WEATHERS[weatherIndex],
      specs: this.specs,
      laps: this.laps,
      playerCarIndex: carIndex,
      world: this.world(track),
      opponents: 0,
    });
    this.attract = null;
    this.attractKey = '';
    this.resultsTimer = 0;
    this.celebration = null;
    this.mode = 'race';
  }

  private beginRace(
    carIndex: number,
    trackIndex: number,
    weatherIndex: number,
    opponents: number,
    difficulty: number,
  ): void {
    const track = this.tracks[trackIndex];
    this.practice = false;
    this.laps = TOTAL_LAPS;
    this.race = new Race({
      track,
      weather: WEATHERS[weatherIndex],
      specs: this.specs,
      laps: TOTAL_LAPS,
      playerCarIndex: carIndex,
      world: this.world(track),
      opponents,
      difficulty: difficultyAt(difficulty),
    });
    this.attract = null;
    this.attractKey = '';
    this.resultsTimer = 0;
    this.celebration = null;
    this.mode = 'race';
  }

  private exitToMenu(): void {
    this.race = null;
    this.celebration = null;
    this.season = null;
    this.tournament = null;
    this.sideRace = null;
    this.practice = false;
    this.laps = TOTAL_LAPS;
    this.mode = 'menu';
    this.menu.reset();
    this.audio.idleEngine();
    this.audio.back();
  }

  // ---- race ---------------------------------------------------------------

  /** Enter, space — or, with the pads up, a tap anywhere. */
  private get confirmed(): boolean {
    return this.input.tapped('enter', ' ') || (this.touch.active && this.input.clicks.length > 0);
  }

  private playerControls(): Controls {
    const up = this.input.held('w', 'arrowup');
    const down = this.input.held('s', 'arrowdown');
    const left = this.input.held('a', 'arrowleft');
    const right = this.input.held('d', 'arrowright');
    // Keys and pads add up, so either can drive and neither blocks the other.
    const pad = this.touch.state;
    return {
      throttle: clamp((up ? 1 : 0) + (down ? -1 : 0) + pad.throttle, -1, 1),
      steer: clamp((right ? 1 : 0) + (left ? -1 : 0) + pad.steer, -1, 1),
      handbrake: this.input.held(' ') || pad.handbrake,
      nitro: this.input.held('shift') || pad.nitro,
    };
  }

  private updateRace(dt: number): void {
    const race = this.race;
    if (!race) return;

    if (this.input.tapped('escape') || this.touch.takePause()) {
      this.menu.openPause();
      this.mode = 'paused';
      this.audio.idleEngine();
      this.audio.back();
      return;
    }
    if (this.input.tapped('r')) {
      if (this.practice) {
        this.beginPractice(this.menu.carIndex, this.menu.trackIndex, this.menu.weatherIndex);
      } else if (this.tournament) this.beginTournamentRace();
      else if (this.season) this.beginSeasonRound(this.menu.carIndex);
      else {
        this.beginRace(
          this.menu.carIndex,
          this.menu.trackIndex,
          this.menu.weatherIndex,
          this.menu.opponents,
          this.menu.difficulty,
        );
      }
      return;
    }

    race.setPlayerControls(this.playerControls());
    race.update(dt, this.canvas.width, this.canvas.height);

    // One tone per lamp, and a higher one when the lights go out.
    const beat = race.takeStartBeat();
    if (beat !== null) {
      if (beat < 3) this.audio.move();
      else this.audio.confirm();
    }

    // Keep the parallel group rolling while the player races.
    if (this.sideRace) this.stepSideRace(14);

    if (race.takeFinished()) {
      this.audio.fanfare();
      const player = race.player;
      if (this.tournament) {
        this.scoreTournamentRound(race);
        return;
      }
      if (this.season) {
        this.scoreSeasonRound(race);
        return;
      }
      // A podium finish gets its animation before the results board.
      if (player && player.position <= 3) {
        this.celebration = new Celebration(this.specs[player.carIndex], player.position);
        this.mode = 'victory';
        return;
      }
    }

    if (race.over) {
      this.resultsTimer += dt;
      if (this.confirmed) this.exitToMenu();
    }

    const player = race.player;
    if (player && !race.over && race.released) {
      if (player.shifted) this.audio.gearShift(player.shifted === 'up');
      this.audio.updateEngine(player.rpm, player.controls.throttle > 0 ? 1 : 0, player.nitroActive);
    } else {
      this.audio.idleEngine();
    }
  }

  /** Records the round's points and shows the table, or crowns the champion. */
  private scoreSeasonRound(race: Race): void {
    const season = this.season;
    if (!season) return;
    const order: Entrant[] = race
      .standings()
      .map((car) => ({ carIndex: car.carIndex, name: car.name, isPlayer: car.isPlayer }));
    season.scoreRace(order);
    this.standingsTimer = 0;

    if (season.finished) {
      const rows = season.standings();
      const champion = rows[0];
      const player = rows.find((row) => row.isPlayer);
      this.celebration = new Celebration(this.specs[champion.carIndex], 1, {
        title: t('seasonChampion'),
        subtitle: `${champion.name}   ${champion.points} ${t('pts')}${player ? `   ${t('youFinished')} P${player.place}` : ''}`,
        rows,
        specs: this.specs,
      });
      this.mode = 'victory';
      return;
    }
    this.mode = 'standings';
  }

  private updateStandings(dt: number): void {
    this.standingsTimer += dt;
    this.audio.idleEngine();
    if (this.standingsTimer < 0.4) return;
    if (this.input.tapped('escape')) {
      this.exitToMenu();
      return;
    }
    if (this.confirmed) {
      const season = this.season;
      if (season && season.advance()) {
        this.audio.confirm();
        this.beginSeasonRound(this.menu.carIndex);
      } else {
        this.exitToMenu();
      }
    }
  }

  private updateVictory(dt: number): void {
    const show = this.celebration;
    if (!show) {
      this.mode = 'race';
      return;
    }
    this.audio.idleEngine();
    show.update(dt, this.canvas.width, this.canvas.height);
    if (this.input.tapped('enter', ' ', 'escape') || this.confirmed) show.skip();
    if (show.done) {
      this.celebration = null;
      this.resultsTimer = 0;
      // A finished season ends at the menu; a single race falls back to its
      // own results board.
      if (this.season && this.season.finished) this.exitToMenu();
      else this.mode = 'race';
    }
  }

  private update(dt: number): void {
    // Browsers only allow audio to start inside a gesture.
    if (this.input.anyInput) this.audio.start();
    // A key press means there is a keyboard, so the pads step aside.
    if (this.input.keyPresses.length > 0) this.touch.sawKeyboard();
    this.touch.measure(this.canvas.width, this.canvas.height, this.zoom);
    const driving = this.mode === 'race' && this.race !== null && !this.race.over;
    if (this.touch.enabled && !driving) this.touch.clear();
    this.touch.enabled = driving;
    // A screen with nothing behind it would paint an empty buffer, so any mode
    // whose data has gone falls back to the menu rather than a dead frame.
    if (
      (this.mode === 'standings' && !this.season) ||
      (this.mode === 'bracket' && !this.tournament?.lastResult) ||
      (this.mode === 'victory' && !this.celebration) ||
      (this.mode === 'race' && !this.race)
    ) {
      this.exitToMenu();
    }
    if (this.mode === 'menu' || this.mode === 'paused') this.updateMenu(dt);
    else if (this.mode === 'victory') this.updateVictory(dt);
    else if (this.mode === 'standings') this.updateStandings(dt);
    else if (this.mode === 'bracket') this.updateBracket(dt);
    else this.updateRace(dt);
  }

  // ---- drawing ------------------------------------------------------------

  private render(): void {
    const g = this.g;
    const w = this.canvas.width;
    const h = this.canvas.height;
    g.imageSmoothingEnabled = false;

    // The podium scene owns the whole screen; everything else sits over the
    // track, live or attract.
    if (this.mode !== 'victory') {
      const backdrop = this.mode === 'menu' ? this.attract : this.race;
      if (backdrop) backdrop.render(g, w, h);
      else {
        g.fillStyle = INK;
        g.fillRect(0, 0, w, h);
      }
    }

    this.drawUiLayer(g, w, h);
  }

  /**
   * Everything drawn on top of the track: menus, HUD, tables and the podium.
   * Kept apart from the backdrop so the layout audit can measure the interface
   * on its own, at any buffer size, without the camera moving under it.
   */
  drawUiLayer(g: CanvasRenderingContext2D, w: number, h: number): void {
    const ui = uiFor(w, h, this.zoom);
    switch (this.mode) {
      case 'victory':
        this.celebration?.draw(g, w, h, ui);
        return;
      case 'bracket':
        this.drawBracket(g, w, h, ui);
        return;
      case 'standings': {
        const season = this.season;
        if (!season) return;
        const rows = season.standings();
        const player = rows.find((row) => row.isPlayer);
        const next = season.rounds[season.round + 1];
        const nextTrack = next ? this.tracks.find((tr) => tr.def.id === next.trackId) : undefined;
        drawStandingsScreen(g, w, h, {
          rows,
          round: season.roundNumber,
          totalRounds: season.totalRounds,
          playerPosition: player?.lastPosition ?? 0,
          playerPoints: player?.lastPoints ?? 0,
          nextRound: next && nextTrack ? `${nextTrack.def.name}  ${next.laps} ${t('laps')}` : '',
          specs: this.specs,
          time: this.standingsTimer,
        }, ui);
        return;
      }
      case 'menu':
      case 'paused':
        this.menuUi.draw(g, w, h, this.menu, {
          specs: this.specs,
          tracks: this.tracks,
          weathers: WEATHERS,
          touch: this.touch.active,
          zoom: this.zoom,
        });
        return;
      default:
        this.drawHud(g, w, h, ui);
    }
  }

  /** The elimination screen for the round just run. */
  private drawBracket(g: CanvasRenderingContext2D, w: number, h: number, ui: Ui): void {
    const tournament = this.tournament;
    const result = tournament?.lastResult;
    if (!tournament || !result) return;

    const phaseIndex = PHASES.findIndex((p) => p.id === result.phase);
    const advance = PHASES[phaseIndex].advance;
    const title =
      result.phase === 'group'
        ? t('groupStage')
        : result.phase === 'six'
          ? t('phaseSix')
          : result.phase === 'four'
            ? t('phaseFour')
            : t('phaseFinal');

    const toRow = (entrant: TourEntrant, i: number): PhaseRow => ({
      place: i + 1,
      name: entrant.name,
      advanced: i < advance,
      isPlayer: entrant.isPlayer,
      tint: this.tourSpecs[entrant.carIndex]?.tint,
    });

    const groups = result.order.map((order, i) => ({
      label:
        result.order.length > 1
          ? `${t('group')} ${String.fromCharCode(65 + i)}${order.some((e) => e.isPlayer) ? '' : `  (${t('otherGroup')})`}`
          : `${t('entrants')} ${order.length}`,
      rows: order.map(toRow),
    }));

    const next = PHASES[phaseIndex + 1];
    const nextTrack = next ? this.tracks.find((tr) => tr.def.id === next.trackId) : undefined;
    const nextName = next
      ? next.id === 'six'
        ? t('phaseSix')
        : next.id === 'four'
          ? t('phaseFour')
          : t('phaseFinal')
      : '';

    drawPhaseScreen(g, w, h, {
      title,
      subtitle: `${t('advancesN').replace('%', String(advance))}   ${t('youFinished')} P${result.playerPosition}`,
      groups,
      cut: advance,
      nextLine:
        next && nextTrack ? `${t('nextRound')}: ${nextName}  ${nextTrack.def.name}` : t('phaseFinal'),
      playerOut: tournament.playerOut,
      outMessage: `${t('youAreOut')}   ${t('outBlurb')}`,
      hint: tournament.playerOut ? t('footOut') : t('continueRace'),
      time: this.bracketTimer,
    }, ui);
  }

  /** Race HUD: laps, position, speed and the nitro gauge. */
  private drawHud(g: CanvasRenderingContext2D, w: number, h: number, ui: Ui): void {
    const race = this.race;
    const player = race?.player;
    if (!race || !player) return;
    const spec = race.specs[player.carIndex];

    const pad = ui.pad;
    const body = ui.bodyScale;
    const head = Math.min(body + 1, 3);
    const pads = this.touch.active;

    // Top left: what lap, and where in the field. In practice there is no
    // field, so the same corner carries the lap times instead.
    let y = pad;
    if (this.practice) {
      drawText(g, `${t('lap')} ${Math.max(1, player.lap + 1)}`, pad, y, {
        scale: head,
        color: BONE,
        shadow: INK,
      });
      y += head * 7 + 3;
      drawText(g, `${t('lastLap')} ${this.lapTime(player.lastLap)}`, pad, y, {
        scale: body,
        color: BONE,
        shadow: INK,
      });
      y += body * 7 + 2;
      drawText(g, `${t('bestLap')} ${this.lapTime(player.bestLap)}`, pad, y, {
        scale: body,
        color: '#f2c14e',
        shadow: INK,
      });
      y += body * 7;
    } else {
      drawText(g, `${t('lap')} ${player.displayLap(race.laps)}/${race.laps}`, pad, y, {
        scale: head,
        color: BONE,
        shadow: INK,
      });
      y += head * 7 + 2;
      drawText(g, `${t('pos')} ${player.position}/${race.cars.length}`, pad, y, {
        scale: head,
        color: BONE,
        shadow: INK,
      });
      y += head * 7;
    }

    // With the pads up the top right corner belongs to the pause button.
    const icon = getWeatherIcons()[race.weather.id];
    const rightPad = pad + (pads ? 20 : 0);
    const nameW = Math.max(40, Math.round(w * 0.4) - rightPad);
    drawText(g, ellipsize(race.track.def.name, nameW, body), w - rightPad, pad, {
      scale: body,
      color: BONE,
      shadow: INK,
      align: 'right',
    });
    g.drawImage(icon, w - rightPad - icon.width, pad + body * 7 + 3);

    if (this.season) this.drawSeasonStrip(g, w, player, ui);
    else if (this.tournament) this.drawTournamentStrip(g, w, ui);
    else if (this.practice) this.drawLabelStrip(g, w, t('practice'), ui);

    // The dial sits in one bottom corner, or under the clock when the pads
    // have taken the bottom of the screen.
    const radius = Math.round(clamp(Math.min(w, h) * 0.13, 18, 52));
    const dialX = w - radius - pad - 4;
    const dialY = pads ? pad + radius + body * 14 + 8 : h - radius - pad - 18;
    drawSpeedometer(g, dialX, dialY, radius, {
      kmh: Math.abs(player.forwardSpeed) * 0.75,
      gear: player.gear,
      gearCount: player.gearCount,
      rpm: player.rpm,
      tint: spec.tint,
    });

    // Gauges stack under the lap counter when the pads are up, and along the
    // bottom otherwise — always clear of the dial.
    const gaugeH = Math.max(8, Math.min(12, body * 6));
    const labelW =
      Math.max(textWidth(t('nitro'), { scale: body }), textWidth(t('brakes'), { scale: body })) + 5;
    const valueW = textWidth('100%', { scale: body }) + 4;
    const barX = pad + labelW;
    // Wherever the dial has gone, the gauges stop short of it: with the pads up
    // both live at the top of the screen, so the bars have to clear it there too.
    const rightLimit = dialX - radius - pad;
    const barW = Math.round(clamp(rightLimit - barX - valueW, 40, 180));
    const brakeY = pads ? y + ui.gap + gaugeH + 4 : h - pad - gaugeH;
    const nitroY = brakeY - gaugeH - 4;

    const flashing = player.nitroActive && Math.floor(race.time * 14) % 2 === 0;
    const empty = player.nitroLocked;
    const textOffset = Math.max(0, Math.round((gaugeH - body * 7) / 2));
    drawText(g, t('nitro'), pad, nitroY + textOffset, {
      scale: body,
      color: empty ? '#8a3b3b' : player.nitroActive ? BONE : '#59d8f0',
      shadow: INK,
    });
    segmentBar(
      g,
      barX,
      nitroY,
      barW,
      gaugeH,
      player.nitroRatio,
      flashing ? '#bff6ff' : empty ? '#5c2b2b' : '#59d8f0',
      10,
    );
    if (player.nitroActive && barX + barW + 8 <= w) {
      // Little exhaust ticks either side of the gauge while it burns.
      g.fillStyle = flashing ? '#ffd75e' : '#ff9a3c';
      g.fillRect(barX + barW + 3, nitroY + 2, 2, Math.max(2, gaugeH - 4));
      g.fillRect(barX + barW + 6, nitroY + Math.round(gaugeH / 2) - 1, 2, 2);
    }

    // Brake condition, in the same shape as the nitro gauge, colour-coded by
    // the band the brakes are in.
    const condition = player.brake;
    const brakeColor =
      condition >= 76 ? '#5fd06a' : condition >= 51 ? '#c8d84a' : condition >= 26 ? '#f2b33d' : condition >= 1 ? '#e0813f' : '#c8332b';
    drawText(g, t('brakes'), pad, brakeY + textOffset, { scale: body, color: brakeColor, shadow: INK });
    segmentBar(g, barX, brakeY, barW, gaugeH, condition / 100, brakeColor, 10);
    if (barX + barW + valueW <= w - 2) {
      drawText(g, `${condition}%`, barX + barW + 4, brakeY + textOffset, {
        scale: body,
        color: brakeColor,
        shadow: INK,
      });
    }

    if (player.blinking) {
      // Tell the player why the car is flickering and being moved.
      drawText(g, t('recovering'), w / 2, Math.round(h * 0.72), {
        scale: body,
        color: Math.floor(race.time * 6) % 2 === 0 ? '#f2c14e' : BONE,
        shadow: INK,
        align: 'center',
      });
    }

    this.touch.draw(g, player.nitroRatio, player.nitroLocked);
    this.drawStartSequence(g, w, h, race);
    if (race.over) this.drawResults(g, w, h, race, ui);
  }

  /** The gantry lights, centred over the track. */
  private drawStartSequence(g: CanvasRenderingContext2D, w: number, h: number, race: Race): void {
    const signal = race.startSignal;
    if (signal.kind === 'none') return;
    const cx = Math.round(w / 2);

    // A soft band behind the sequence so it reads over the pack and the tarmac.
    g.fillStyle = 'rgba(8,10,16,0.35)';
    g.fillRect(0, Math.round(h * 0.12), w, Math.round(h * 0.36));

    if (signal.kind === 'go') {
      const flash = Math.floor(race.startTime * 12) % 2 === 0;
      // As big as the screen can take, and never wider than it.
      const scale = Math.round(clamp(Math.min(w / 26, h / 14), 3, 10));
      drawText(g, t('go'), cx, Math.round(h * 0.3 - scale * 3.5), {
        scale,
        color: flash ? '#5fd06a' : BONE,
        shadow: INK,
        align: 'center',
      });
      return;
    }

    const light = getTrafficLight(signal.state);
    const scale = Math.max(1, Math.round(clamp(h * 0.3 / light.height, 1, 4)));
    const lw = light.width * scale;
    const lh = light.height * scale;
    const lx = Math.round(cx - lw / 2);
    const ly = Math.round(h * 0.18);
    g.imageSmoothingEnabled = false;
    g.drawImage(light, lx, ly, lw, lh);

    // A soft glow behind whichever lamp is burning.
    // Fractions of the sprite height where each lamp actually sits.
    const lampY = signal.state === 'green' ? 0.62 : signal.state === 'redYellow' ? 0.41 : 0.19;
    const glow = signal.state === 'green' ? '#57e05a' : signal.state === 'redYellow' ? '#ffd53d' : '#ff4438';
    const band = Math.max(6, Math.round(lh * 0.14));
    g.globalAlpha = 0.25;
    g.fillStyle = glow;
    g.fillRect(Math.max(0, lx - 5), Math.round(ly + lh * lampY), Math.min(w, lw + 10), band);
    g.fillRect(Math.max(0, lx - 9), Math.round(ly + lh * lampY) + 3, Math.min(w, lw + 18), Math.round(band / 2));
    g.globalAlpha = 1;
  }

  /**
   * A slim championship strip across the top: the round, the player's points
   * and where those points put them. It sits above the racing surface.
   */
  private drawSeasonStrip(g: CanvasRenderingContext2D, w: number, player: RaceCar, ui: Ui): void {
    const season = this.season;
    if (!season) return;
    const rows = season.standings();
    const me = rows.find((row) => row.isPlayer);
    const leader = rows[0];
    const strip = `${t('round')} ${season.roundNumber}/${season.totalRounds}`;
    const mine = `${t('pts')} ${me ? me.points : 0}`;
    const place = me && me.place ? `P${me.place}` : `P${player.position}`;
    const top = leader ? `${leader.name} ${leader.points}` : '';
    this.drawLabelStrip(g, w, `${strip}   ${mine}   ${place}${top ? `   ${top}` : ''}`, ui);
  }
  /** The banner across the top of the HUD, sized to its text and the screen. */
  private drawLabelStrip(g: CanvasRenderingContext2D, w: number, text: string, ui: Ui): void {
    const room = Math.round(w * 0.74);
    const scale = fitScale(text, room - 12, ui.bodyScale);
    const label = ellipsize(text, room - 12, scale);
    const width = textWidth(label, { scale }) + 12;
    const height = scale * 7 + 6;
    const x = Math.round(w / 2 - width / 2);
    const y = Math.round(ui.pad * 0.5);
    g.fillStyle = 'rgba(8,10,16,0.62)';
    g.fillRect(x, y, width, height);
    g.fillStyle = '#c8332b';
    g.fillRect(x, y, 2, height);
    g.fillStyle = '#f2f0e8';
    g.fillRect(x + width - 2, y, 2, height);
    drawText(g, label, w / 2, y + 3, { scale, color: BONE, shadow: INK, align: 'center' });
  }
  private drawTournamentStrip(g: CanvasRenderingContext2D, w: number, ui: Ui): void {
    const tournament = this.tournament;
    if (!tournament) return;
    const phase = tournament.phase;
    const name =
      phase.id === 'group'
        ? `${t('group')} ${String.fromCharCode(65 + tournament.playerGroup)}`
        : phase.id === 'six'
          ? t('phaseSix')
          : phase.id === 'four'
            ? t('phaseFour')
            : t('phaseFinal');
    const cut =
      phase.id === 'final' ? t('winnerTakesAll') : t('advancesN').replace('%', String(phase.advance));
    this.drawLabelStrip(g, w, `${name}   ${cut}`, ui);
  }

  private drawResults(
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    race: Race,
    ui: Ui,
  ): void {
    const standings = race.standings();
    const player = race.player;
    const heading = player ? `${t('finished')}  P${player.position}` : t('results');

    const pw = Math.round(clamp(w * 0.62, Math.min(150, w - ui.pad * 2), 280));
    const headScale = fitScale(heading, pw - 16, ui.bodyScale + 1);
    const rowScale = ui.bodyScale;
    const headH = headScale * 7 + 14;
    const maxH = h - ui.pad * 2;
    const rowH = Math.round(
      clamp((maxH - headH - 22) / Math.max(1, standings.length), rowScale * 7 + 2, rowScale * 7 + 6),
    );
    const ph = Math.min(maxH, headH + standings.length * rowH + rowScale * 7 + 14);
    const px = Math.round((w - pw) / 2);
    const py = Math.round((h - ph) / 2);

    g.fillStyle = 'rgba(8,10,16,0.78)';
    g.fillRect(0, 0, w, h);
    g.fillStyle = INK;
    g.fillRect(px - 2, py - 2, pw + 4, ph + 4);
    g.fillStyle = '#232936';
    g.fillRect(px, py, pw, ph);

    drawText(g, heading, px + pw / 2, py + 6, {
      scale: headScale,
      color: BONE,
      shadow: INK,
      align: 'center',
    });
    // Chequered rule under the heading, echoing the start/finish line.
    const ruleY = py + headScale * 7 + 10;
    for (let i = 0; i * 4 < pw - 16; i++) {
      const tile = Math.min(4, pw - 16 - i * 4);
      g.fillStyle = i % 2 === 0 ? BONE : INK;
      g.fillRect(px + 8 + i * 4, ruleY, tile, 2);
      g.fillStyle = i % 2 === 0 ? INK : BONE;
      g.fillRect(px + 8 + i * 4, ruleY + 2, tile, 2);
    }

    const posW = textWidth('8', { scale: rowScale }) + 6;
    const timeW = textWidth('000.0S', { scale: rowScale }) + 6;
    const nameW = Math.max(12, pw - 16 - posW - timeW);
    standings.forEach((car, i) => {
      const y = py + headH + i * rowH;
      if (y + rowScale * 7 > py + ph - 4) return;
      const mine = car.isPlayer;
      const spec = race.specs[car.carIndex];
      drawText(g, `${car.position}`, px + 8, y, { scale: rowScale, color: mine ? BONE : DIM });
      drawText(g, ellipsize(car.name, nameW, rowScale), px + 8 + posW, y, {
        scale: rowScale,
        color: mine ? spec.tint : DIM,
      });
      drawText(g, car.finished ? `${car.finishTime.toFixed(1)}S` : '-', px + pw - 8, y, {
        scale: rowScale,
        color: mine ? BONE : DIM,
        align: 'right',
      });
    });

    if (this.resultsTimer > 0.8 && Math.floor(this.resultsTimer * 2) % 2 === 0) {
      drawText(g, ellipsize(t('resultsHint'), pw - 12, rowScale), px + pw / 2, py + ph - rowScale * 7 - 5, {
        scale: rowScale,
        color: BONE,
        align: 'center',
      });
    }
  }

  // ---- helpers used by the automated browser smoke test --------------------

  trackName(): string {
    return (this.race ?? this.attract)?.track.def.name ?? this.tracks[this.menu.trackIndex].def.name;
  }

  menuState(): Record<string, string | number | boolean> {
    const race = this.race;
    return {
      mode: this.mode,
      screen: this.menu.screen,
      index: this.menu.index,
      car: this.menu.carIndex,
      track: this.menu.trackIndex,
      weather: this.menu.weatherIndex,
      opponents: this.menu.opponents,
      difficulty: this.menu.difficulty,
      fieldSize: race ? race.cars.length : 0,
      language: this.menu.language,
      released: race ? race.released : true,
      startTime: race ? Number(race.startTime.toFixed(2)) : 0,
      startSignal: race ? race.startSignal.kind : 'none',
      celebrating: this.celebration !== null,
      place: this.celebration ? this.celebration.place : 0,
      practice: this.practice,
      bestLap: race?.player ? Number(race.player.bestLap.toFixed(2)) : 0,
      lastLap: race?.player ? Number(race.player.lastLap.toFixed(2)) : 0,
      tournament: this.tournament !== null,
      phase: this.tournament ? this.tournament.phase.id : '',
      phaseNumber: this.tournament ? this.tournament.phaseNumber : 0,
      fieldLeft: this.tournament ? this.tournament.field.length : 0,
      playerOut: this.tournament ? this.tournament.playerOut : false,
      tourChampion: this.tournament?.champion?.name ?? '',
      season: this.season !== null,
      seasonRound: this.season ? this.season.roundNumber : 0,
      seasonDone: this.season ? this.season.finished : false,
      laps: race ? race.laps : this.laps,
      playerPoints: this.season
        ? (this.season.standings().find((row) => row.isPlayer)?.points ?? 0)
        : 0,
      touch: this.touch.active,
      zoom: this.zoom,
      bufferW: this.canvas.width,
      bufferH: this.canvas.height,
    };
  }

  /** Switches language without walking the menus; used by the layout audit. */
  useLanguage(id: 'en' | 'pt'): void {
    this.menu.select(LANGUAGES.findIndex((l) => l.id === id));
    this.menu.pickLanguage(id);
  }

  /** Brings the on-screen pads up without a real finger; used by the test. */
  forceTouch(on = true): void {
    if (on) this.touch.enableTouchUi();
    else this.touch.sawKeyboard();
  }

  /** The menu rows a pointer can hit, in buffer pixels; used by the test. */
  menuHits(): Array<Record<string, number>> {
    return this.menuUi.hitBoxes.map((b) => ({
      index: b.index,
      cx: b.x + b.w / 2,
      cy: b.y + b.h / 2,
      w: b.w,
      h: b.h,
    }));
  }

  /** Where the pads sit right now, in buffer pixels; used by the test. */
  touchLayout(): Record<string, number> | null {
    return this.touch.debugLayout();
  }

  /** Plays the podium scene for a given place; used by the browser test. */
  showVictory(place: number, carIndex = this.menu.carIndex): void {
    this.celebration = new Celebration(this.specs[carIndex], place);
    this.mode = 'victory';
  }

  /** Skips the start sequence; used by the automated browser test. */
  releaseStart(): void {
    this.race?.start.skip();
  }

  /** Dumps the player out on the grass, to exercise recovery from the test. */
  strandPlayer(): void {
    const race = this.race;
    const player = race?.player;
    if (!race || !player) return;
    const near = race.track.nearest(player.pos, player.wpHint);
    const at = race.track.pointAt(near.along);
    const off = race.track.def.halfWidth + 70;
    player.pos = {
      x: at.pos.x - Math.sin(at.heading) * off,
      y: at.pos.y + Math.cos(at.heading) * off,
    };
    player.vel = { x: 0, y: 0 };
  }

  carsDebug(): Array<Record<string, number | string | boolean>> {
    const race = this.race ?? this.attract;
    if (!race) return [];
    return race.cars.map((c) => ({
      name: c.name,
      isPlayer: c.isPlayer,
      x: Math.round(c.pos.x),
      y: Math.round(c.pos.y),
      speed: Math.round(c.speed),
      forward: Math.round(c.forwardSpeed),
      heading: Number(c.heading.toFixed(3)),
      lap: c.lap,
      displayLap: c.displayLap(race.laps),
      position: c.position,
      offTrack: c.offTrack,
      finished: c.finished,
      nitro: Number(c.nitro.toFixed(2)),
      nitroActive: c.nitroActive,
      recovery: c.recovery,
      offTrackTime: Number(c.offTrackTime.toFixed(2)),
      gear: c.gear,
      gearCount: c.gearCount,
      rpm: Number(c.rpm.toFixed(2)),
      brake: c.brake,
    }));
  }

  /** Fast-forwards the running race with an AI standing in for the player. */
  autopilot(seconds: number): void {
    (this.race ?? this.attract)?.autopilot(seconds);
  }

  /** Runs a whole race headlessly and reports how it finished. */
  simulateRace(maxSeconds: number): Record<string, unknown> {
    const race = this.race;
    if (!race) return { error: 'not racing' };
    let t = 0;
    while (t < maxSeconds && race.cars.some((c) => !c.finished)) {
      race.autopilot(STEP);
      t += STEP;
    }
    return {
      seconds: Number(t.toFixed(1)),
      laps: race.cars.map((c) => c.lap),
      positions: race.cars.map((c) => c.position),
      finishTimes: race.cars.map((c) => Number(c.finishTime.toFixed(1))),
      allFinished: race.cars.every((c) => c.finished),
    };
  }
}

/** Touching the sprite caches early keeps the first frame hitch-free. */
export function preloadArt(): void {
  getCarSpecs();
  getDecorSprites();
  getWeatherIcons();
}

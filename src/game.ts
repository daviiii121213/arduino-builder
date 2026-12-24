import { clamp } from './math';
import { ctx2d } from './pixel';
import { setTextProbe, type TextBox } from './font';
import { getCarSpecs, getTournamentSpecs, type CarSpec } from './cars';
import { getDecorSprites } from './decor';
import { getWeatherIcons } from './icons';
import type { Controls } from './car';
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
import { weatherById, type WeatherId } from './weather';
import { Race, STEP } from './race';
import { Celebration } from './victory';
import { LANGUAGES, t } from './i18n';
import { Input } from './input';
import { STEER_SENS, TouchControls, type SteerMode } from './touch';
import { GamepadControls } from './gamepad';
import { pickZoom } from './viewport';
import { uiFor, type Ui } from './layout';
import { MenuModel, type MenuAction, type MenuEvent } from './menu';
import { MenuRenderer } from './menuRender';
import { drawHud, lastMapBox } from './hud';
import { clearRecords, allRecords, bestLap, submitLap } from './records';
import {
  clearCampaign,
  readCampaign,
  seasonSave,
  tournamentSave,
  writeCampaign,
} from './save';
import { Audio } from './audio';

export const TOTAL_LAPS = 3;

const INK = '#0d1014';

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
  /** Lap record for the car, circuit and weather now being driven. */
  private lapRecord = 0;
  private recordBeaten = false;
  /** The last lap time already offered to the record table. */
  private seenLap = 0;
  private zoom = 2;
  private touch: TouchControls;
  /** Polled once a frame: a controller, if one is plugged in. */
  private pad = new GamepadControls();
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

    // A controller moves through the menus on the same footing as the keys.
    for (const action of this.pad.menuPresses) events.push(...this.menu.input(action));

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
        case 'resumeSeason':
          this.resumeSeason();
          break;
        case 'resumeTournament':
          this.resumeTournament();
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
    this.tournament = null;
    this.beginSeasonRound(carIndex);
  }

  /** Picks the saved championship back up, in the car it was started in. */
  private resumeSeason(): void {
    const save = readCampaign();
    const season = save && save.kind === 'season' ? Championship.fromJSON(save.season) : null;
    if (!save || !season || season.finished) {
      // Nothing to go back to: forget it and leave the player on the briefing.
      clearCampaign();
      this.menu.refreshResume();
      return;
    }
    // The round was scored but never advanced past: step on before racing.
    if (season.completed > season.round && !season.advance()) {
      clearCampaign();
      this.menu.refreshResume();
      return;
    }
    this.tournament = null;
    this.season = season;
    this.menu.carIndex = Math.min(Math.max(0, save.car), this.specs.length - 1);
    this.beginSeasonRound(this.menu.carIndex);
  }

  /** Picks the saved tournament back up, at the phase it was left on. */
  private resumeTournament(): void {
    const save = readCampaign();
    const tournament =
      save && save.kind === 'tournament' ? Tournament.fromJSON(save.tournament) : null;
    if (!save || !tournament || tournament.finished || tournament.playerOut) {
      clearCampaign();
      this.menu.refreshResume();
      return;
    }
    if (tournament.recorded && !tournament.advance()) {
      clearCampaign();
      this.menu.refreshResume();
      return;
    }
    this.season = null;
    this.tourSpecs = getTournamentSpecs();
    this.tournament = tournament;
    this.menu.carIndex = Math.min(Math.max(0, save.car), this.specs.length - 1);
    this.beginTournamentRace();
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
    this.armRecord(this.race);
    // Saved on the way out to the grid, so quitting mid-race costs that race
    // and nothing else.
    writeCampaign(seasonSave(season, carIndex));
    this.menu.refreshResume();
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
    this.armRecord(this.race);
    writeCampaign(tournamentSave(tournament, this.menu.carIndex));
    this.menu.refreshResume();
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
    // A run that is over stops being a run worth keeping.
    if (tournament.playerOut || tournament.finished) clearCampaign();
    else writeCampaign(tournamentSave(tournament, this.menu.carIndex));
    this.menu.refreshResume();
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
    if (this.cancelled) {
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
    clearCampaign();
    this.menu.refreshResume();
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
    this.armRecord(this.race);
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
    this.armRecord(this.race);
    this.mode = 'race';
  }

  /**
   * Picks up the record for the car, circuit and weather about to be driven,
   * so the HUD can show what there is to chase.
   */
  private armRecord(race: Race): void {
    const player = race.player;
    const carId = player ? (race.specs[player.carIndex]?.id ?? '') : '';
    this.lapRecord = carId ? bestLap(race.track.def.id, carId, race.weather.id) : 0;
    this.recordBeaten = false;
    this.seenLap = 0;
  }

  /** Offers a completed lap to the record table, and rings if it stands. */
  private noteLap(race: Race, seconds: number): void {
    const player = race.player;
    const carId = player ? (race.specs[player.carIndex]?.id ?? '') : '';
    if (!carId) return;
    if (submitLap(race.track.def.id, carId, race.weather.id, seconds)) {
      this.lapRecord = seconds;
      this.recordBeaten = true;
      this.audio.confirm();
    }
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
    return (
      this.input.tapped('enter', ' ') ||
      this.pad.tapped('confirm') ||
      (this.touch.active && this.input.clicks.length > 0)
    );
  }

  /** Escape, or B on a controller. */
  private get cancelled(): boolean {
    return this.input.tapped('escape') || this.pad.tapped('back');
  }

  private playerControls(): Controls {
    const up = this.input.held('w', 'arrowup');
    const down = this.input.held('s', 'arrowdown');
    const left = this.input.held('a', 'arrowleft');
    const right = this.input.held('d', 'arrowright');
    // Keys, on-screen pads and a controller all add up, so any of them can
    // drive and none of them blocks the others.
    const pad = this.touch.state;
    const stick = this.pad.state;
    return {
      throttle: clamp((up ? 1 : 0) + (down ? -1 : 0) + pad.throttle + stick.throttle, -1, 1),
      steer: clamp((right ? 1 : 0) + (left ? -1 : 0) + pad.steer + stick.steer, -1, 1),
      handbrake: this.input.held(' ') || pad.handbrake || stick.handbrake,
      nitro: this.input.held('shift') || pad.nitro || stick.nitro,
    };
  }

  private updateRace(dt: number): void {
    const race = this.race;
    if (!race) return;

    if (this.cancelled || this.touch.takePause() || this.pad.takePause()) {
      this.menu.openPause();
      this.mode = 'paused';
      this.audio.idleEngine();
      this.audio.back();
      return;
    }
    if (this.input.tapped('r') || this.pad.takeRestart()) {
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

    if (this.input.tapped('m')) {
      this.menu.toggleMap();
      this.audio.move();
    }

    race.setPlayerControls(this.playerControls());
    race.update(dt, this.canvas.width, this.canvas.height);

    // A fresh lap time: offer it to the records table once.
    const racer = race.player;
    if (racer && racer.lastLap > 0 && racer.lastLap !== this.seenLap) {
      this.seenLap = racer.lastLap;
      this.noteLap(race, racer.lastLap);
    }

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
    if (season.finished) clearCampaign();
    else writeCampaign(seasonSave(season, this.menu.carIndex));
    this.menu.refreshResume();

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
    if (this.cancelled) {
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
    if (this.input.tapped('enter', ' ', 'escape') || this.confirmed || this.cancelled) show.skip();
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
    // Browsers only allow audio to start inside a gesture, and a controller is
    // not one: asking here would mark the audio started without resuming it.
    if (this.input.anyInput) this.audio.start();
    this.pad.poll(dt);
    // Whichever device was used last owns the hints: keyboard, then pad, then
    // the glass. A key press always wins, so a laptop with a pad plugged in
    // does not keep showing pad hints.
    if (this.input.keyPresses.length > 0) {
      this.touch.sawKeyboard();
      this.pad.standDown();
    } else if (this.pad.anyInput) {
      this.touch.sawKeyboard();
    }
    // Whichever steering control the settings ask for, at the sensitivity they
    // ask for, measured against the buffer as it stands this frame.
    this.touch.steerMode = this.menu.steerMode;
    this.touch.sensitivity = STEER_SENS[this.menu.steerSens];
    this.touch.measure(this.canvas.width, this.canvas.height, this.zoom);
    // The wheel unwinds and the arrows wind on even when nothing is touched.
    this.touch.update(dt);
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
        if (this.celebration) {
          this.celebration.padHints = this.pad.active;
          this.celebration.draw(g, w, h, ui);
        }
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
          gamepad: this.pad.active,
          zoom: this.zoom,
        });
        return;
      default: {
        const race = this.race;
        if (!race || !race.player) return;
        drawHud(g, w, h, ui, {
          race,
          practice: this.practice,
          season: this.season,
          tournament: this.tournament,
          touch: this.touch,
          resultsTimer: this.resultsTimer,
          record: this.lapRecord,
          recordBeaten: this.recordBeaten,
          showMap: this.menu.showMap,
          gamepad: this.pad.active,
        });
      }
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
      gamepad: this.pad.active,
      padConnected: this.pad.connected,
      steerMode: this.menu.steerMode,
      steerSens: this.menu.steerSens,
      wheelTurn: Number(this.touch.wheelTurn.toFixed(3)),
      touchSteer: Number(this.touch.state.steer.toFixed(3)),
      showMap: this.menu.showMap,
      savedKind: readCampaign()?.kind ?? '',
      savedStep: readCampaign()?.step ?? 0,
      resumeRows: this.menu.count,
      record: Number(this.lapRecord.toFixed(2)),
      recordBeaten: this.recordBeaten,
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

  /**
   * Draws one interface frame and reports where every string landed. The
   * layout audit compares the boxes to catch text drawn over text: a bounds
   * check cannot see that, and it was found by eye twice.
   */
  measureText(
    g: CanvasRenderingContext2D,
    w: number,
    h: number,
    sink?: (box: TextBox) => void,
  ): TextBox[] {
    const boxes: TextBox[] = [];
    // The audit passes a sink so it can watch the draw unfold: a panel that
    // paints over the whole buffer hides everything drawn before it, and only
    // the caller can see that happen.
    setTextProbe(sink ?? ((box) => boxes.push(box)));
    try {
      this.drawUiLayer(g, w, h);
    } finally {
      setTextProbe(null);
    }
    return boxes;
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

  /** Wears the player's brakes down and empties the tank; used by the tests. */
  wearBrakes(condition = 12, nitro = 0.1): void {
    const race = this.race ?? this.attract;
    const player = race?.cars.find((car) => car.isPlayer);
    if (!player) return;
    player.brake = clamp(Math.round(condition), 0, 100);
    player.nitro = clamp(nitro, 0, 1) * player.stats.nitroCapacity;
    // Below a quarter the tank is locked out, which is the state worth testing.
    player.nitroLocked = nitro < 0.25;
  }

  /** Picks a steering control and sensitivity straight out; used by the tests. */
  setSteering(mode: SteerMode, sens: number): void {
    this.menu.steerMode = mode;
    this.menu.steerSens = clamp(Math.round(sens), 0, STEER_SENS.length - 1);
    this.menu.save();
  }

  /** Brings the gamepad hints up without a real pad; used by the tests. */
  forcePad(on = true): void {
    this.pad.usePad(on);
  }

  /** What the controller is doing right now; used by the tests. */
  padDebug(): Record<string, number | boolean> {
    return this.pad.debugState();
  }

  /** Throws away the saved campaign; used by the tests between screens. */
  clearCampaign(): void {
    clearCampaign();
    this.menu.refreshResume();
  }

  /** What is saved right now; used by the tests. */
  savedCampaign(): Record<string, string | number> | null {
    const save = readCampaign();
    return save ? { kind: save.kind, car: save.car, step: save.step, total: save.total } : null;
  }

  /** Throws the record table away; used by the tests. */
  clearRecords(): void {
    clearRecords();
    this.lapRecord = 0;
    this.recordBeaten = false;
  }

  /** Every lap record held; used by the tests. */
  recordsDebug(): Array<Record<string, string | number>> {
    return allRecords().map((r) => ({
      trackId: r.trackId,
      car: r.carId,
      weather: r.weatherId,
      seconds: Number(r.seconds.toFixed(2)),
    }));
  }

  /** Where the race map is and who is on it; used by the tests. */
  mapDebug(): Record<string, number> | null {
    return lastMapBox();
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

  /**
   * Times a stretch of real frames — update and render, the same work the
   * animation loop does — so a change that makes a frame dearer shows up as a
   * number instead of a feeling. Used by the frame-cost test.
   */
  benchFrames(frames = 120): Record<string, number> {
    const w = this.canvas.width;
    const h = this.canvas.height;
    // A fixed step, so two runs are comparing the same work.
    const dt = STEP * 2;
    let updateMs = 0;
    let renderMs = 0;
    for (let i = 0; i < frames; i++) {
      const a = performance.now();
      this.update(dt);
      const b = performance.now();
      this.render();
      const c = performance.now();
      updateMs += b - a;
      renderMs += c - b;
      this.input.endFrame();
    }
    return {
      frames,
      updateMs: Number(updateMs.toFixed(2)),
      renderMs: Number(renderMs.toFixed(2)),
      perFrame: Number(((updateMs + renderMs) / frames).toFixed(3)),
      bufferW: w,
      bufferH: h,
    };
  }

  /** Puts a condition on the race in progress; used by the frame-cost test. */
  forceWeather(id: WeatherId): void {
    const race = this.race ?? this.attract;
    if (race) race.weather = weatherById(id);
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

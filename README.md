# Pixel Racer

A top-down pixel-art racing game: TypeScript game logic, HTML5 Canvas rendering,
and no external art or audio assets — every sprite, texture, glyph and sound
effect is generated in code.

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
```

Other scripts: `npm run build` (typecheck + bundle), `npm run build:standalone`
(one self-contained `dist/pixel-racer.html`), `npm run preview`, `npm test`
(headless simulation checks), `npm run test:layout` (the layout audit, needs the
dev server), `npm run test:browser` (end-to-end in a real browser),
`npm run test:perf` (frame cost), `npm run typecheck`. Every one of them runs on
each push through `.github/workflows/ci.yml`.

## Controls

| Key | Action |
| --- | --- |
| `W` / `↑` | accelerate |
| `S` / `↓` | brake, then reverse |
| `A` / `←` · `D` / `→` | steer |
| `Shift` | nitro boost |
| `Space` | handbrake (drift) |
| `R` | restart the race |
| `M` | circuit map on or off |
| `Esc` | pause menu |

In the menus: arrows move, `Enter` selects, `Esc` goes back. The mouse works too —
click a row to highlight it, click again to confirm.

### On a controller

Plug one in and use it: the hints change to its buttons by themselves, and a key
press hands them back to the keyboard.

| Button | Action |
| --- | --- |
| left stick | steer, analogue |
| right trigger (`RT`) | accelerate, analogue |
| left trigger (`LT`) | brake, then reverse |
| `X` / `RB` | nitro boost |
| `Y` / `LB` | handbrake drift |
| d-pad / left stick | move through the menus, repeating when held |
| `A` | select · `B` back |
| `Start` | pause · `Select` restart the race |

Nothing is polled until a pad is actually plugged in, and the pad never starts
the audio: browsers only allow that inside a real gesture, so a key, a click or
a touch still has to be the first thing that happens for sound.

### On a phone

Touch the screen and the on-screen pads come up by themselves; press a key and
they go away again.

| Control | Action |
| --- | --- |
| steering, left half | analogue stick, wheel or arrows — pick one in SETTINGS |
| gas pedal, bottom right | hold to accelerate |
| brake pedal, beside it | brake, then reverse |
| bolt button | nitro boost (its ring doubles as the tank gauge) |
| skid button | handbrake drift |
| `II`, top right | pause menu |

There are three ways to steer, chosen under SETTINGS -> STEERING, each with its
own sensitivity (0.6x to 1.5x):

- **analogue stick** — springs to wherever the thumb lands in its half of the
  screen; the further across, the more lock.
- **wheel** — a rim in the bottom corner that turns with the finger as it travels
  round the hub, and unwinds itself to straight when let go, like a real one.
- **arrows** — two buttons that wind the lock on while held and let it fall back
  when released, for anyone who wants the old d-pad feel.

The pedals sit as they would in a car — accelerator outermost, brake inboard of it,
both sized in CSS pixels so a thumb always gets the same amount of glass. A thumb
can roll straight from one pedal to the other, sliding off one lifts the foot,
and holding both cancels out. Steering and pedals are read at the same time, and
the gauges and the dial move to the top of the screen so nothing sits under a
hand. In the menus, tap a row to highlight it and
tap again to confirm; on the result screens a tap anywhere carries on.

The picture is sized to the window every time it changes — the browser's sliding
address bar included — and the zoom drops rather than crop a menu, so the layout
holds up in either orientation. Landscape is the better way to race.

## The game

**Menu** — `PLAY` walks you through car → circuit → conditions → race setup;
`FREE PRACTICE` puts you alone on any circuit; `COMPETITION` runs the
three-round championship; `TOURNAMENT` runs the elimination bracket; `SETTINGS`
holds Controls, Sound, Language and How to Play.

## Lap records

Every completed lap is offered to the record table, which is kept in local
storage and so outlives the session. A time only means something against the
same car on the same circuit in the same weather, so that triple is the key —
beating your dry-weather record in the rain is a different record, not a
cheapened one.

The HUD carries the record for the combination you are driving, and flashes
`NEW RECORD` for the lap that takes it. The circuit select shows the best lap
ever set there, whatever the car and the weather.

## Picking a run back up

A championship or a tournament is written to local storage on the way out to
every grid, so leaving one part-way through costs that race and nothing else.
Come back to `COMPETITION` or `TOURNAMENT` and the briefing screen says which
round or phase is waiting, with `CONTINUE 2/3` above `START OVER`; the saved car
is the one on the stage. The save is thrown away when the season ends, when the
tournament is won, and when the player is knocked out.

The save carries the whole table — points, last results, who is still in the
bracket and who is out — not just a round number, and a save that will not
rebuild is dropped rather than crashed on.

## Free practice

The circuit to yourself: pick a car, any of the three circuits and any of the
three conditions, and go straight out — no rivals, no setup screen, no flag.

Laps are timed instead of counted down. The HUD shows the lap you are on, the
last lap and the best of the session; the timer only starts on your first
crossing of the line, so the run out of the pit box is never recorded. Every
other system behaves exactly as it does in a race — gears, brake wear, nitro,
recovery, weather and the dial — and `R` resets the session.

## Tournament

Twelve entries, four rounds, one survivor. The twelve come from the same six
cars: every model fields a second entry in its own livery, so a car never meets
itself until the field has been cut down. Every elimination race is three laps.

| Round | Field | Through | Circuit | Conditions | AI |
| --- | --- | --- | --- | --- | --- |
| Group stage | 2 × 6 | top 3 of each | Bayside Circuit | Sunny | Hard |
| Six cars | 6 | top 4 | Dustbowl Rally | Rain | Elite |
| Four cars | 4 | top 2 | Serpentine Pass | Night | Elite |
| Final | 2 | the champion | Serpentine Pass | Night storm | Impossible |

The group stage runs both groups at once: the one the player is not in is
simulated in the background, on the same physics and the same AI, a slice at a
time while the player races, and finished off before the results go up.

The elimination screen after each round shows both groups, the cut line, and
who is through or out. Finish below the line and the run ends there — there is
no continuing past it.

**The final** is the hardest race in the game: the mountain circuit, in the dark
*and* the wet (a condition kept off the weather picker), against the hidden
Impossible level. It is still the same car and the same physics — gears, brake
wear, nitro, slipstream, track limits and collisions all apply to it exactly as
they do to the player; what it has is corner confidence, reactions and a line
it never wanders off.

## Competition

Three rounds on the circuits the game already has, run back to back on one grid
of six, with points carried between them.

| Round | Circuit | Laps | Level | Conditions |
| --- | --- | --- | --- | --- |
| 1 | Bayside Circuit | 3 | Easy | Sunny |
| 2 | Dustbowl Rally | 4 | Medium | Rain |
| 3 | Serpentine Pass | 6 | Difficult | Night |

Points at every flag: **10 - 7 - 5 - 3 - 2 - 1**. They accumulate across the
three rounds and decide the title; a tie breaks on the most recent result. The
running total sits in a slim strip at the top of the screen during a race, the
table comes up between rounds, and the driver with most points after round
three takes the podium as season champion.

The championship field is a step up from a single race at the same label — and
it gets there by racing better, not by being handed speed:

- **Line** — out-in-out: set up wide, tuck to the apex, run back out on exit,
  using the full width of the road instead of a fixed offset with a wobble.
- **Braking** — proper braking distance (`v² = u² + 2as`) against every corner
  in range, then trail braking rather than stamping on the pedal.
- **Steering** — a damping term on the error, so the sharper drivers hold a
  line instead of weaving.
- **Traffic** — they look a quarter-second ahead, steer around contact rather
  than leaning on it, and commit to a side to come past.
- **Slipstream** — sitting in a car's wake cuts drag by up to 45% and lifts the
  top end 7%. It is plain physics, so you get the tow on the same terms.
- **Nitro** — spent on a move or out of the tow, not just because the road is
  straight.

The final round runs an internal level a step beyond Hard, which is never
offered on the single-race screen. On Serpentine that field laps around 8%
quicker than a Hard single-race AI, without leaving the road. A live AI race runs behind the menu,
previewing the circuit and weather you currently have selected.

**Language** — English and Português (BR). Every menu, button, setting,
instruction and in-race message switches, and the pixel font carries the
accented capitals Portuguese needs. The choice is remembered.

**Race setup** (single races) — the last screen before the lights: how many rivals line up
(1–5, so a field of 2 to 6 cars) and how hard they race. Left and right step a
value and stop at the ends; `Enter`, or a tap on the row, steps it up and starts
again at the bottom once it is past the top, so a thumb can go round the choices
without having to find the arrows.

| Level | Rivals |
| --- | --- |
| Easy | 84% pace, loose lines, nitro held back |
| Normal | full pace on their own line |
| Hard | 110% pace, tight lines, nitro spent early |

The level scales the AI only — your car is identical on every setting, so lap
times stay comparable. A lap of Bayside takes an easy rival about 28s and a
hard one about 24s.

**Starting a race** — the gantry light fills red, then red + yellow, then green.
The field is held on the grid, throttle disabled, until the lights go out.

**Pause** — `Esc` during a race opens a three-row menu: Settings, Return to Main
Menu, Continue. The race freezes until you pick.

**Race** — three laps, one of them yours. The HUD shows lap, position, the
nitro and brake gauges, and a pixel-art dial reading 0–260 km/h with the
current gear in its face.

**Gearbox** — every car shifts for itself, through five or six ratios with its
own change speeds. A change costs a moment of drive and drops the revs before
they climb again, and you hear the box work: the engine note follows the revs,
not road speed, with a mechanical clunk on each change.

**Brakes** — braking wears the brakes down from 100% in whole percent, at a
rate set by the car (Zephyr is gentlest, Boulder hardest on them) and by how
fast you were going. Driving and coasting cost nothing. What is left decides
how well the car stops: 100–76% full, 75–51% slightly down, 50–26% noticeably
down, 25–1% badly down, 0% almost nothing. From racing speed that is a 0.7s
stop with fresh brakes, 1.0s at 40%, and 2.2s at zero.

**Track recovery** — stay off the racing surface for three seconds and the
marshals step in: the car blinks, is set back down on the racing line pointing
the right way, and runs at reduced power for 1.8 seconds.

**Podium** — finish in the top three and your driver climbs out and raises the
trophy (1st), the silver medal (2nd) or the bronze (3rd), with confetti over a
grandstand. Each car has its own driver: their own build, race suit and helmet
crest.

### Cars

Each car is drawn by hand as a character map with its own silhouette, so they
can be told apart at a glance on a small screen: Bolt is a compact hot hatch,
Comet a long-tailed prototype with a rear wing on two pylons, Pebble a stubby
buggy with an open cockpit and a roll hoop, Boulder a flat-bed pickup with a
bull bar, Zephyr a featherweight open-wheeler on stalks, and Vulcan a muscle car
with a scooped bonnet and side pipes. The light always comes over the driver's
left shoulder, on the cars, the scenery and the menu plates alike.

| Car | Top speed | Accel | Handling | Nitro tank | Gears | Brake wear |
| --- | --- | --- | --- | --- | --- | --- |
| Bolt | 300 | 250 | 2.70 | 4.0s | 6 | 1.8%/s |
| Comet | 345 | 195 | 2.20 | 3.0s | 6 | 2.2%/s |
| Pebble | 268 | 295 | 3.25 | 5.0s | 5 | 1.2%/s |
| Boulder | 292 | 215 | 2.35 | 4.5s | 5 | 2.6%/s |
| Zephyr | 275 | 310 | 3.40 | 6.0s | 6 | 1.0%/s |
| Vulcan | 318 | 230 | 2.30 | 7.5s | 5 | 2.4%/s |

### Circuits

| Circuit | Surface | Length | Corners | Difficulty |
| --- | --- | --- | --- | --- |
| Bayside Circuit | asphalt | 2140 m | 4 | ★ |
| Dustbowl Rally | dirt | 2230 m | 6 | ★★ |
| Serpentine Pass | asphalt | 3150 m | 12 | ★★★ |

Each circuit has its own art: Bayside runs on grey asphalt with red/white kerbs
and tyre stacks, Dustbowl on rutted brown dirt edged with gravel and hay bales,
Serpentine on narrow blue-grey mountain tarmac with blue kerbs, pines and
barriers.

### Conditions

- **Sunny** — full grip, clear sight.
- **Rain** — grip drops to 70%, the car steps out early, spray comes off the
  tyres and a cold veil sits over the world.
- **Night** — the world goes dark and you drive by headlight: a beam ahead of
  each car and a pool of light around it.

### Nitro

Hold `Shift` to burn nitro: top speed and acceleration rise for as long as the
tank lasts, with twin flames out of the exhausts. Tank size, boost strength and
refill rate differ per car. Run it dry and the bottle locks out until a quarter
tank is back — and it only refills once you release the key. The AI spends its
nitro on the straights.

## How it works

- `src/pixel.ts` — pixel-art plumbing: seeded RNG, character-map → sprite, tiling textures.
- `src/logo.ts` — the wordmark: slab letters with a lean, a lit top edge, a hard
  red shadow and three chips knocked out of the paint.
- `src/decor.ts` — the roadside props, every one a character map.
- `src/effects.ts` — dust, spray and exhaust flame: each puff steps down a short
  colour ramp rather than fading with alpha, so no pixel is ever a blend.
- `src/i18n.ts` — every string in both languages, and the how-to pages.
- `src/difficulty.ts` — the three AI levels and the field-size limits.
- `src/speedo.ts` — the dial: plotted circles, ticks, needle and a 3x5 micro font.
- `src/championship.ts` — rounds, points and the standings table (no drawing in it).
- `src/tournament.ts` — the bracket: entries, groups, cuts and eliminations.
- `src/standings.ts` — the table and the between-rounds screen.
- `src/drivers.ts` — the six drivers (three builds, two poses each), trophy and medals.
- `src/victory.ts` — the podium scene.
- `src/font.ts` — a hand-drawn 5×7 bitmap font; all menu and HUD text is pixels, not a system font.
- `src/cars.ts`, `src/decor.ts`, `src/icons.ts` — the art, hand-drawn as character maps.
- `src/tracks.ts` — layouts as control points, smoothed into a waypoint loop; each
  circuit carries its own colour theme and the facts shown on the select screen.
- `src/car.ts` — arcade physics (throttle, braking, drag, grip, slide), nitro,
  collisions, lap tracking, and the waypoint-following AI driver.
- `src/weather.ts` — condition definitions plus the rain and night renderers.
- `src/world.ts` — bakes a whole circuit into one canvas from its theme.
- `src/race.ts` — one race: field, fixed-step loop, effects, camera.
- `src/menu.ts` / `src/menuRender.ts` — the menu state machine and its artwork.
- `src/menuHelp.ts` — the two help pages: the controls table and how to play.
- `src/menuPanels.ts` — panels a screen hands a box to: the championship
  calendar and the note under the weather picker.
- `src/audio.ts` — WebAudio synthesis: engine note, nitro roar, impacts, menu blips.
- `src/touch.ts` — the on-screen controls: pointer tracking, the three steering
  modes (stick, self-centring wheel, arrows) with their sensitivity, the two
  pedals, and their own pixel art.
- `src/viewport.ts` — the window → buffer rule (canvas-free, so it is tested).
- `src/layout.ts` — the responsive system every screen is laid out with: the
  `Ui` measurements for a given buffer (padding, gaps, line height, type sizes,
  touch targets, content box) plus the fitting helpers — `fitScale`,
  `wrapToWidth`, `fitParagraph`, `ellipsize`, `stack`, `split`, `centreBox`,
  `clampWidth`, `rows`.
- `src/hud.ts` — the race HUD: lap and place, the gauges, the map, the start
  lights, the season and bracket strips, and the results plate.
- `src/widgets.ts` — the shared pixel-art furniture: plates, rules, chequers,
  segment bars, keycaps, and the rule for lifting a dark tint until it reads.
- `src/minimap.ts` — a circuit drawn small, cached per size, plus the world →
  map projection the HUD dots use.
- `src/records.ts` — best laps per circuit, car and condition, in local storage.
- `src/save.ts` — the saved championship or tournament, written through the same
  gate it is read back through.
- `src/gamepad.ts` — the controller: polled once a frame, analogue steering and
  triggers, menu repeat, and an injectable source so it is tested headlessly.
- `src/game.ts` — app shell: menu, attract race, HUD, results.

Physics runs at a fixed 120 Hz step, independent of frame rate. Rendering targets
a small pixel buffer (~360px tall) which the browser scales up with
nearest-neighbour, so everything stays chunky. On a screen too short for that,
the zoom steps down instead of cropping, and the touch pads are sized in CSS
pixels so a thumb always gets the same amount of glass.

### Responsiveness

The page is a single canvas, so there is no CSS grid to lay out: the equivalent
work lives in `src/layout.ts`. Every screen asks it for a `Ui` built from the
buffer it actually has — no fixed widths, heights or font sizes anywhere — and
then measures its own content:

- type and touch targets are sized in **screen** pixels, so dropping the zoom on
  a phone makes the menus bigger, not smaller;
- panels that would be a sliver beside a column of text stack instead, which is
  what an upright phone gets: the car stage, the circuit map, the weather tiles
  and the group tables all switch;
- lists, rows and tables grow into a tall screen rather than leaving a hole in
  the middle of it, and the group sits a little above the optical centre;
- long strings shrink before they cut, cut before they overlap, and the hints
  along the bottom drop whole tips rather than half a word;
- both orientations are first-class, and every screen is checked at ten sizes in
  both languages (see below).

## Tests

`npm test` runs 712 headless checks (no canvas needed): pixel maps and font
coverage (including every accented character the translations use), track
geometry and grid placement, physics (acceleration, braking, reverse, steering,
surfaces, grip), nitro (boost, drain, lockout, refill), weather modifiers,
collisions, lap counting, menu, setup and pause navigation, both languages, the
start sequence order, grid sizing, the difficulty levels (an easy rival really
does lap slower than a hard one), track recovery (timing, blink, reposition,
power penalty), the gearbox (ratios, hysteresis, rev band, the torque cut on a
change), the dial's scale, brake wear (whole-percent steps, no wear from
driving, longer stops as it goes), podium awards, the championship (points,
accumulation, tie-breaks, the calendar, the hidden level staying hidden), the
racecraft gain over a normal race on every round, the slipstream, the
tournament (bracket shape, twelve entries in two groups, every cut, elimination
ending a run, and the hidden level and condition staying off the pickers), free
practice (its menu path, skipping the setup screen and its one-car grid), the
responsive layout system (the content box staying inside every tested buffer,
legible type and finger-sized targets at each one, text fitting, stacks that
shrink and grow, and boxes that stay inside their parent), the viewport rule (desktop framing unchanged, and phones in both orientations still
getting a buffer the menus fit in) and the on-screen controls (layout, spacing,
deadzone, full lock, the gas and brake pedals, rolling a thumb from one pedal to
the other, sliding off one, both pedals cancelling out, steering and a pedal
together, the buttons, the pause tap, and the controls standing down for a
keyboard), plus full six-car AI races on all three
circuits in several conditions.

On top of that: the lap-record table (a first lap setting a record, a slower one
refused, a faster one taking over, separate records per car and condition, the
circuit record across all of them, and nonsense times refused), lap times read
back as minutes and seconds without losing a hundredth to float error, the
saved campaign (a season and a tournament frozen and rebuilt, the round or phase
a resumed run races next, and saves from another version or with no body
refused), the gamepad (deadzone and rescaling, triggers as analogue pedals,
menu repeat timing, one press meaning one action, a browser with no pad API at
all), the hint lines naming pad buttons, the rule that lifts a dark tint until
it reads, and the circuit map (size, cache and projection).

There is also an end-to-end check that drives the real game in a browser —
menus, language switching, the start sequence, pause, nitro, recovery, the
podium animations, a full race on each circuit, and a phone-sized run on an
emulated touch device where the pads themselves steer, accelerate, boost and
pause:

```bash
npm i -D playwright && npx playwright install chromium
npm run dev                 # in another shell
npm run test:browser
```

And a layout audit, which drives the real interface at ten screen sizes — 320x568,
375x667, 390x844, 768x1024, 844x390, 1024x600, 1366x768, 1920x1080, 2560x1080 and
3440x1440 — across all twenty-two screens (menus, race HUD with and without the
on-screen pads, worn brakes, a championship race, practice, pause, results,
podium, standings and bracket) in either language. It wraps the canvas context
in a recorder, draws the interface on its own, and fails on anything that lands
outside the buffer, on a screen that paints nothing, or on a step that never
reaches the screen it was meant to.

It also watches the text itself. Every string the font draws reports the box it
landed in, and any two boxes that overlap are a failure — the one check that
catches a label growing into its neighbour on a size nobody looked at. Three
samples are taken per screen and the worst is kept, so an animation cannot hide
a collision. That check found a real one: on the bracket screen at 768x1024 a
driver's name ran 22 pixels into `ELIMINATED`, which is why the status now
carries a tick or a cross and drops the word when the name needs the room:

```bash
npm run dev                 # in another shell
npm run test:layout         # LANG_ID=pt for the longer language
SHOTS=1 npm run test:layout # also writes a PNG of every screen at every size
```

And a frame-cost harness, which drives the real game at a desktop and a phone
size in every condition, times update and render separately over 150 frames and
fails if a frame goes over its budget:

```bash
npm run dev                 # in another shell
npm run test:perf           # FRAME_BUDGET_MS=11 by default
```

The dial's face, the redline arc and all fourteen numbers are drawn once per
radius and blitted after that, the font coalesces runs of lit pixels into one
rect, a rain streak is two rects rather than seven, and the headlight gradients
are built once per beam strength and moved into place instead of being rebuilt
for every car every frame. Together that took about a quarter off the frame:
night at 1366x768 went from 1.23ms to 0.87ms, and the tournament final's storm
on a phone from 2.91ms to 2.00ms.

Two small harnesses sit beside the tests, for looking at the art rather than
asserting on it. Both want `npm run dev` running:

```bash
node test/preview-art.mjs draft.json out.png   # character maps, drawn big
node test/screenshot.mjs 900 600 out.png "Enter,Enter,release,wait900"
```

`preview-art.mjs` builds sprites from a draft file through the game's own
sprite builder, so a car or a tree can be drawn, looked at and corrected before
it is baked into the source. `screenshot.mjs` drives the real game through a
few key presses and grabs the screen, which is how every art change here was
checked.

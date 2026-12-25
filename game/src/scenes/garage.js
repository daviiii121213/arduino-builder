// The garage: the cars, the workshop, the upgrades, the paint, the history
// and the dealer, behind one set of tabs.

import { UI, PAINTS, mix, rgb } from '../palette.js';
import { say, t } from '../i18n.js';
import { clamp, clamp01, money } from '../util.js';
import { FONT_TINY } from '../render.js';
import { getCarSide as carSide, carThumb } from '../art/cars.js';
import { requireVehicle, vehicleName, estimateTopSpeed, estimateZeroTo100 } from '../data/vehicles.js';
import {
  COSMETIC_GROUPS, TYRES, UPGRADES, applyUpgrades, maxLevel, tierOf, tyre,
  GARAGES, requireGarage, totalCapacity,
} from '../data/parts.js';
import {
  applyCosmetic, bodyQuote, brakeQuote, buyCar, buyGarage, carHealth, carIndex,
  cosmeticAvailable, cosmeticList, dealerCatalogue, findCar, fitTyres, fullService,
  installUpgrade, purchasePrice, refuel, refuelQuote, removeUpgrade, repairBody,
  restorePaint, restoreQuote, sellCar, serviceBrakes, serviceMechanical, serviceQuote,
  tradeInValue, upgradeCost, carsInGarage,
} from '../career/profile.js';
import {
  bar, button, chequerDivider, hintBar, labelValue, listRow, newPrompt, openPrompt,
  panel, renderPrompt, scrollbar, screenHeader, segmentBar, tabs, updatePrompt,
} from '../ui/widgets.js';

const TABS = ['cars', 'workshop', 'upgrades', 'style', 'history', 'dealer'];

export class GarageScene {
  constructor() {
    this.id = 'garage';
    this.tab = 0;
    this.row = 0;
    this.scroll = 0;
    this.column = 0;
    this.age = 0;
    this.prompt = newPrompt();
    this.spin = 0;
  }

  enter(game) {
    const p = game.profile;
    this.carSel = Math.max(0, p.cars.findIndex((c) => c.uid === p.activeCarUid));
    game.audio.music.play('garage', 0.36);
    game.audio.ambience.setBed('garage');
  }

  resume(game) { game.audio.music.play('garage', 0.36); }

  car(game) { return game.profile.cars[this.carSel] ?? null; }

  update(dt, game) {
    this.age += dt;
    this.spin += dt * 0.4;
    if (updatePrompt(this.prompt, game.input)) return;
    const input = game.input;
    const p = game.profile;

    if (input.justPressed('tabNext')) { this.tab = (this.tab + 1) % TABS.length; this.reset(game); }
    if (input.justPressed('tabPrev')) { this.tab = (this.tab - 1 + TABS.length) % TABS.length; this.reset(game); }
    if (input.justPressed('cancel')) {
      game.audio.sfx.ui('back');
      game.save(game.slot);
      game.transition(() => game.pop());
      return;
    }

    const rows = this.rowCount(game);
    if (rows > 0) {
      if (input.repeat('uiDown')) { this.row = (this.row + 1) % rows; game.audio.sfx.ui('move'); }
      if (input.repeat('uiUp')) { this.row = (this.row - 1 + rows) % rows; game.audio.sfx.ui('move'); }
      const visible = this.visibleRows();
      if (this.row < this.scroll) this.scroll = this.row;
      if (this.row >= this.scroll + visible) this.scroll = this.row - visible + 1;
    }

    const tab = TABS[this.tab];
    if (tab === 'style') {
      const list = cosmeticList(COSMETIC_GROUPS[this.row]?.key ?? 'paint');
      if (input.repeat('uiLeft')) { this.column = (this.column - 1 + list.length) % list.length; game.audio.sfx.ui('move'); }
      if (input.repeat('uiRight')) { this.column = (this.column + 1) % list.length; game.audio.sfx.ui('move'); }
    } else if (p.cars.length > 1 && tab !== 'dealer') {
      if (input.repeat('uiLeft')) { this.carSel = (this.carSel - 1 + p.cars.length) % p.cars.length; this.reset(game); }
      if (input.repeat('uiRight')) { this.carSel = (this.carSel + 1) % p.cars.length; this.reset(game); }
    }

    if (input.justPressed('confirm')) this.activate(game);
    if (input.justPressed('shiftDown') && tab === 'upgrades') this.sellPart(game);
  }

  reset(game) {
    this.row = 0;
    this.scroll = 0;
    this.column = 0;
    const p = game.profile;
    if (p.cars[this.carSel]) p.activeCarUid = p.cars[this.carSel].uid;
    game.audio.sfx.ui('move');
  }

  visibleRows() { return TABS[this.tab] === 'style' ? 7 : 9; }

  rowCount(game) {
    const p = game.profile;
    switch (TABS[this.tab]) {
      case 'cars': return p.cars.length + GARAGES.filter((g) => !p.garages.includes(g.id)).length;
      case 'workshop': return 7;
      case 'upgrades': return UPGRADES.length;
      case 'style': return COSMETIC_GROUPS.length;
      case 'history': return 0;
      case 'dealer': return dealerCatalogue(p).length;
      default: return 0;
    }
  }

  report(game, result) {
    if (!result) return;
    if (result.ok) {
      game.audio.sfx.purchase();
      game.toast(t(result.key, result.params), 'info', 'good');
      game.save(game.slot);
    } else {
      game.audio.sfx.ui('deny');
      game.toast(t(result.key, result.params), 'warning', 'bad');
    }
  }

  activate(game) {
    const p = game.profile;
    const car = this.car(game);
    const tab = TABS[this.tab];

    if (tab === 'cars') {
      if (this.row < p.cars.length) {
        this.carSel = this.row;
        p.activeCarUid = p.cars[this.row].uid;
        game.audio.sfx.ui('select');
      } else {
        const locked = GARAGES.filter((g) => !p.garages.includes(g.id));
        const g = locked[this.row - p.cars.length];
        if (g) {
          openPrompt(this.prompt, t('shop.confirmGarage', { name: say(g.name), value: money(g.price) }),
            t('common.yes'), t('common.no'), () => this.report(game, buyGarage(p, g.id)), true);
        }
      }
      return;
    }
    if (!car) return;

    if (tab === 'workshop') {
      const actions = [
        () => refuel(p, car),
        () => fitTyres(p, car, car.compound),
        () => serviceBrakes(p, car),
        () => serviceMechanical(p, car),
        () => repairBody(p, car),
        () => restorePaint(p, car),
        () => fullService(p, car),
      ];
      this.report(game, actions[this.row]?.());
      if (this.row === 1) game.audio.sfx.wrench();
      return;
    }

    if (tab === 'upgrades') {
      const cat = UPGRADES[this.row];
      const cost = upgradeCost(car, cat.id);
      if (cost === null) { game.audio.sfx.ui('deny'); return; }
      openPrompt(this.prompt, t('shop.confirmUpgrade', { name: say(cat.name), value: money(cost) }),
        t('common.yes'), t('common.no'), () => {
          const res = installUpgrade(p, car, cat.id);
          if (res.ok) game.audio.sfx.wrench();
          this.report(game, res);
        }, true);
      return;
    }

    if (tab === 'style') {
      const group = COSMETIC_GROUPS[this.row];
      const list = cosmeticList(group.key);
      const opt = list[this.column];
      if (!opt) return;
      this.report(game, applyCosmetic(p, car, group.key, opt.id));
      return;
    }

    if (tab === 'dealer') {
      const cat = dealerCatalogue(p);
      const def = cat[this.row];
      if (!def) return;
      const price = purchasePrice(def.id, p.category);
      openPrompt(this.prompt, t('shop.confirmBuy', { name: vehicleName(def), value: money(price) }),
        t('common.yes'), t('common.no'), () => this.report(game, buyCar(p, def.id)), true);
    }
  }

  sellPart(game) {
    const p = game.profile;
    const car = this.car(game);
    const cat = UPGRADES[this.row];
    if (!car || !cat) return;
    this.report(game, removeUpgrade(p, car, cat.id));
  }

  render(r, game) {
    const p = game.profile;
    const car = this.car(game);
    r.clear(UI.ink);
    r.gradientV(0, 0, r.w, r.h, rgb(0x0c1018), UI.ink, 1, 8);
    const top = screenHeader(r, t('garage.title'),
      `${money(p.money)} · ${t('garage.space', { used: p.cars.length, total: totalCapacity(p.garages) })}`);
    tabs(r, 8, top, r.w - 16, TABS.map((id) => t(`garage.tab.${id}`)), this.tab);

    const body = top + 16;
    // The car on the ramp, always visible, so a change is seen as it is made.
    if (car) this.drawStage(r, car, 8, body, 170, r.h - body - 26);

    const px = 184;
    const pw = r.w - px - 8;
    const ph = r.h - body - 26;
    switch (TABS[this.tab]) {
      case 'cars': this.renderCars(r, game, px, body, pw, ph); break;
      case 'workshop': this.renderWorkshop(r, game, px, body, pw, ph); break;
      case 'upgrades': this.renderUpgrades(r, game, px, body, pw, ph); break;
      case 'style': this.renderStyle(r, game, px, body, pw, ph); break;
      case 'history': this.renderHistory(r, game, px, body, pw, ph); break;
      default: this.renderDealer(r, game, px, body, pw, ph); break;
    }

    hintBar(r, [['Q/E', t('common.tabs')], ['W/S', t('common.navigate')],
      ['A/D', TABS[this.tab] === 'style' ? t('common.option') : t('brief.changeCar')],
      ['ENTER', t('common.confirm')], ['ESC', t('common.back')]]);
    renderPrompt(r, this.prompt);
    void mix;
  }

  /** The car itself, lit from above, with its numbers underneath. */
  drawStage(r, car, x, y, w, h) {
    const def = requireVehicle(car.vehicleId);
    panel(r, x, y, w, h, { fill: UI.panel, accent: UI.cyan, pattern: 'grid' });
    // A pool of light on the floor, which is what makes it read as a ramp.
    const cy = y + Math.round(h * 0.38);
    r.rect(x + 6, cy + 14, w - 12, 10, mix(UI.panelHi, UI.amber, 0.08), 0.6);
    for (let i = 0; i < 5; i++) {
      r.rect(x + 10 + i * 2, cy + 24 + i, w - 20 - i * 4, 1, UI.ink, 0.12 * (5 - i));
    }
    const side = carSide(def, car.appearance, car.blemish, 3);
    r.sprite(side, Math.round(x + (w - side.width) / 2), Math.round(cy + 14 - side.height));

    const phys = applyUpgrades(def.physics, car.upgrades);
    let ty = cy + 32;
    r.text(vehicleName(def), x + 8, ty, { color: UI.text }); ty += 10;
    r.text(`${def.class.toUpperCase()} · ${phys.drivetrain.toUpperCase()} · ${t('garage.index')} ${carIndex(car)}`,
      x + 8, ty, { font: FONT_TINY, color: UI.amber }); ty += 11;
    const stats = [
      [t('garage.power'), `${Math.round(phys.powerKw * 1.341)} hp`],
      [t('garage.topSpeed'), `${Math.round(estimateTopSpeed(phys) * 3.6)} km/h`],
      [t('garage.zeroTo100'), `${estimateZeroTo100(phys).toFixed(1)} s`],
      [t('garage.mass'), `${Math.round(phys.mass)} kg`],
    ];
    for (const [k, v] of stats) {
      labelValue(r, x + 8, ty, w - 16, k, v, UI.text, FONT_TINY);
      ty += 9;
    }
    ty += 2;
    chequerDivider(r, x + 8, ty, w - 16, 0.4); ty += 5;
    const rows = [
      [t('garage.condition'), carHealth(car)],
      [t('hud.brakes'), car.brakePercent / 100],
      [t('garage.tyres'), car.condition.tyres],
      [t('garage.fuel'), car.condition.fuel / phys.fuelCapacity],
    ];
    for (const [k, v] of rows) {
      r.text(k, x + 8, ty, { font: FONT_TINY, color: UI.textDim });
      bar(r, x + 66, ty, w - 104, 4, v, v > 0.6 ? UI.green : v > 0.3 ? UI.yellow : UI.red);
      r.text(`${Math.round(v * 100)}%`, x + w - 8, ty, { align: 'right', font: FONT_TINY, color: UI.textDim });
      ty += 9;
    }
    r.text(`${(car.distance / 1000).toFixed(0)} km · ${tyre(car.compound).short}`, x + 8, ty,
      { font: FONT_TINY, color: UI.textFaint });
  }

  renderCars(r, game, x, y, w, h) {
    const p = game.profile;
    panel(r, x, y, w, h, { fill: UI.panel });
    r.text(t('garage.yourCars'), x + 6, y + 4, { font: FONT_TINY, color: UI.amber });
    let ly = y + 14;
    const locked = GARAGES.filter((g) => !p.garages.includes(g.id));
    const all = [...p.cars.map((c) => ({ car: c })), ...locked.map((g) => ({ garage: g }))];
    for (let i = this.scroll; i < Math.min(all.length, this.scroll + 9); i++) {
      const item = all[i];
      const on = i === this.row;
      listRow(r, x + 4, ly, w - 10, 22, { selected: on });
      if (item.car) {
        const def = requireVehicle(item.car.vehicleId);
        r.sprite(carThumb(def, item.car.appearance, 20, item.car.blemish), x + 7, ly + 1);
        r.text(vehicleName(def), x + 32, ly + 2, { font: FONT_TINY, color: on ? UI.text : UI.textDim });
        r.text(`${t('garage.index')} ${carIndex(item.car)} · ${say(requireGarage(item.car.garageId).name)}`,
          x + 32, ly + 11, { font: FONT_TINY, color: UI.textFaint });
        const hp = carHealth(item.car);
        bar(r, x + w - 56, ly + 8, 46, 4, hp, hp > 0.6 ? UI.green : hp > 0.3 ? UI.yellow : UI.red);
        if (item.car.uid === p.activeCarUid) r.text('*', x + w - 12, ly + 1, { font: FONT_TINY, color: UI.amber });
      } else {
        const g = item.garage;
        r.text(say(g.name), x + 8, ly + 2, { font: FONT_TINY, color: on ? UI.text : UI.textDim });
        r.text(`${t('garage.capacity', { n: g.capacity })} · ${money(g.price)}`, x + 8, ly + 11,
          { font: FONT_TINY, color: p.money >= g.price && p.category >= g.fromCategory ? UI.green : UI.red });
        r.text(t('garage.forSale'), x + w - 12, ly + 6, { align: 'right', font: FONT_TINY, color: UI.amber });
      }
      ly += 24;
    }
    if (all.length > 9) scrollbar(r, x + w - 5, y + 14, h - 20, all.length, 9, this.scroll);
  }

  renderWorkshop(r, game, x, y, w, h) {
    const p = game.profile;
    const car = this.car(game);
    panel(r, x, y, w, h, { fill: UI.panel });
    r.text(t('garage.tab.workshop'), x + 6, y + 4, { font: FONT_TINY, color: UI.amber });
    if (!car) return;
    const quotes = [
      refuelQuote(p, car), { ...brakeQuote(p, car), key: 'work.tyresFit' }, brakeQuote(p, car),
      serviceQuote(p, car), bodyQuote(p, car), restoreQuote(p, car),
    ];
    // The tyre row quotes the compound actually fitted.
    quotes[1] = { key: 'work.tyres', ...tyreQuoteFor(p, car) };
    const total = quotes.reduce((a, q) => a + q.total, 0);
    const rows = [...quotes, { key: 'work.full', total, condition: carHealth(car) }];
    let ly = y + 14;
    for (let i = 0; i < rows.length; i++) {
      const q = rows[i];
      const on = i === this.row;
      listRow(r, x + 4, ly, w - 10, 17, { selected: on });
      r.text(t(q.key), x + 9, ly + 2, { font: FONT_TINY, color: on ? UI.text : UI.textDim });
      r.text(t(`${q.key}Blurb`), x + 9, ly + 10, { font: FONT_TINY, color: UI.textFaint });
      bar(r, x + w - 108, ly + 5, 52, 4, clamp01(q.condition ?? 1),
        (q.condition ?? 1) > 0.6 ? UI.green : (q.condition ?? 1) > 0.3 ? UI.yellow : UI.red);
      r.text(q.total > 0 ? money(q.total) : t('shop.nothingToDo'), x + w - 10, ly + 5,
        { align: 'right', font: FONT_TINY, color: q.total === 0 ? UI.textFaint : p.money >= q.total ? UI.green : UI.red });
      ly += 19;
    }
    // Which compound to fit, chosen with the tyre row selected.
    if (this.row === 1) {
      let tx = x + 8;
      const ty2 = y + h - 14;
      for (const comp of Object.values(TYRES)) {
        const on = comp.id === car.compound;
        r.text(comp.short, tx, ty2, { font: FONT_TINY, color: on ? UI.amber : UI.textFaint });
        tx += r.measure(comp.short, { font: FONT_TINY }) + 6;
      }
    }
  }

  renderUpgrades(r, game, x, y, w, h) {
    const p = game.profile;
    const car = this.car(game);
    panel(r, x, y, w, h, { fill: UI.panel });
    r.text(t('garage.tab.upgrades'), x + 6, y + 4, { font: FONT_TINY, color: UI.amber });
    if (!car) return;
    const def = requireVehicle(car.vehicleId);
    let ly = y + 14;
    for (let i = this.scroll; i < Math.min(UPGRADES.length, this.scroll + 9); i++) {
      const cat = UPGRADES[i];
      const on = i === this.row;
      const level = car.upgrades[cat.id] ?? 0;
      const banned = def.bannedUpgrades?.includes(cat.id);
      const cost = upgradeCost(car, cat.id);
      listRow(r, x + 4, ly, w - 10, 17, { selected: on });
      const next = tierOf(cat.id, level + 1);
      // The category on the first line with its tier pips underneath, the
      // part and what it does in their own column: at this width the two
      // run into each other on any row with a long name.
      const col = x + 108;
      r.text(say(cat.name), x + 9, ly + 2, { font: FONT_TINY, color: banned ? UI.textFaint : on ? UI.text : UI.textDim });
      segmentBar(r, x + 9, ly + 11, 60, 4, level, maxLevel(cat.id), UI.amber, UI.panelHi);
      r.text(`${level}/${maxLevel(cat.id)}`, x + 74, ly + 11, { font: FONT_TINY, color: UI.textFaint });
      r.text(banned ? t('shop.partNotFitted') : next ? say(next.name) : t('shop.maxLevel'),
        col, ly + 2, { font: FONT_TINY, color: next && !banned ? UI.text : UI.textFaint });
      if (!banned && next) {
        r.text(say(next.summary).slice(0, 38), col, ly + 11, { font: FONT_TINY, color: UI.textFaint });
        r.text(money(cost), x + w - 10, ly + 2,
          { align: 'right', font: FONT_TINY, color: p.money >= cost ? UI.green : UI.red });
      }
      ly += 19;
    }
    if (UPGRADES.length > 9) scrollbar(r, x + w - 5, y + 14, h - 20, UPGRADES.length, 9, this.scroll);
    // The trade-off, spelled out, because every upgrade costs something.
    const cat = UPGRADES[this.row];
    const next = cat ? tierOf(cat.id, (car.upgrades[cat.id] ?? 0) + 1) : null;
    if (next?.tradeoff) {
      r.text(`! ${say(next.tradeoff)}`, x + 8, y + h - 10, { font: FONT_TINY, color: UI.orange });
    }
  }

  renderStyle(r, game, x, y, w, h) {
    const p = game.profile;
    const car = this.car(game);
    panel(r, x, y, w, h, { fill: UI.panel });
    r.text(t('garage.tab.style'), x + 6, y + 4, { font: FONT_TINY, color: UI.amber });
    if (!car) return;
    let ly = y + 14;
    for (let i = 0; i < COSMETIC_GROUPS.length; i++) {
      const group = COSMETIC_GROUPS[i];
      const on = i === this.row;
      const list = cosmeticList(group.key);
      const current = group.key === 'tint'
        ? list.findIndex((o) => o.value === car.appearance.tint)
        : list.findIndex((o) => o.id === car.appearance[group.key]);
      const shown = on ? this.column : Math.max(0, current);
      const opt = list[shown];
      listRow(r, x + 4, ly, w - 10, 17, { selected: on });
      r.text(t(`style.${group.key}`), x + 9, ly + 2, { font: FONT_TINY, color: on ? UI.text : UI.textDim });
      if (opt) {
        const locked = !cosmeticAvailable(p, group.key, opt.id);
        r.text(say(opt.name ?? { en: opt.id, pt: opt.id }), x + 72, ly + 2,
          { font: FONT_TINY, color: locked ? UI.textFaint : shown === current ? UI.green : UI.text });
        if (group.paint) {
          r.rect(x + w - 70, ly + 2, 12, 12, opt.base);
          r.frame(x + w - 70, ly + 2, 12, 12, UI.line);
        }
        r.text(locked ? t('shop.locked') : (opt.price ?? 0) > 0 ? money(opt.price) : t('style.free'),
          x + w - 10, ly + 6, { align: 'right', font: FONT_TINY, color: locked ? UI.red : UI.green });
      }
      if (on && list.length > 1) {
        r.text(`< ${shown + 1}/${list.length} >`, x + 72, ly + 10, { font: FONT_TINY, color: UI.textFaint });
      }
      ly += 19;
    }
    void PAINTS;
  }

  renderHistory(r, game, x, y, w, h) {
    const car = this.car(game);
    panel(r, x, y, w, h, { fill: UI.panel });
    r.text(t('garage.tab.history'), x + 6, y + 4, { font: FONT_TINY, color: UI.amber });
    if (!car) return;
    const p = game.profile;
    labelValue(r, x + 8, y + 14, w - 16, t('garage.acquired'),
      t(`origin.${car.origin}`), UI.text, FONT_TINY);
    labelValue(r, x + 8, y + 23, w - 16, t('garage.races'),
      `${car.racesEntered} · ${t('garage.wins', { n: car.racesWon })}`, UI.text, FONT_TINY);
    labelValue(r, x + 8, y + 32, w - 16, t('garage.distance'),
      `${(car.distance / 1000).toFixed(0)} km`, UI.text, FONT_TINY);
    labelValue(r, x + 8, y + 41, w - 16, t('garage.value'), money(tradeInValue(car)), UI.green, FONT_TINY);
    chequerDivider(r, x + 8, y + 52, w - 16, 0.4);
    let ly = y + 58;
    for (const h2 of car.history.slice(0, 10)) {
      r.text(`${t('save.day', { day: h2.day })}`, x + 8, ly, { font: FONT_TINY, color: UI.textFaint });
      r.text(t(h2.key, h2.params), x + 44, ly, { font: FONT_TINY, color: UI.textDim });
      if (h2.cost) r.text(money(h2.cost), x + w - 10, ly, { align: 'right', font: FONT_TINY, color: UI.red });
      ly += 9;
    }
    void p;
  }

  renderDealer(r, game, x, y, w, h) {
    const p = game.profile;
    panel(r, x, y, w, h, { fill: UI.panel });
    r.text(t('garage.tab.dealer'), x + 6, y + 4, { font: FONT_TINY, color: UI.amber });
    const cat = dealerCatalogue(p);
    let ly = y + 14;
    for (let i = this.scroll; i < Math.min(cat.length, this.scroll + 9); i++) {
      const def = cat[i];
      const on = i === this.row;
      const price = purchasePrice(def.id, p.category);
      const owned = p.cars.some((c) => c.vehicleId === def.id);
      listRow(r, x + 4, ly, w - 10, 22, { selected: on });
      r.sprite(carThumb(def, def.stock ?? {}, 20), x + 7, ly + 1);
      r.text(vehicleName(def), x + 32, ly + 2, { font: FONT_TINY, color: on ? UI.text : UI.textDim });
      r.text(`${def.class.toUpperCase()} · ${def.physics.drivetrain.toUpperCase()} · ${Math.round(def.physics.powerKw * 1.341)} hp`,
        x + 32, ly + 11, { font: FONT_TINY, color: UI.textFaint });
      r.text(owned ? t('shop.owned') : money(price), x + w - 10, ly + 6,
        { align: 'right', font: FONT_TINY, color: owned ? UI.textFaint : p.money >= price ? UI.green : UI.red });
      ly += 24;
    }
    if (cat.length > 9) scrollbar(r, x + w - 5, y + 14, h - 20, cat.length, 9, this.scroll);
    const sel = cat[this.row];
    if (sel) r.paragraph(say(sel.blurb), x + 8, y + h - 20, w - 16, { font: FONT_TINY, color: UI.textDim, lineGap: 8 });
  }
}

function tyreQuoteFor(p, car) {
  const q = { parts: 0, labour: 0, total: 0, condition: car.condition.tyres };
  const t2 = tyre(car.compound);
  const def = requireVehicle(car.vehicleId);
  const size = 0.7 + clamp01(def.physics.mass / 2200) * 0.8;
  q.parts = Math.round(t2.price * size);
  q.labour = 90;
  q.total = q.parts + q.labour;
  return q;
}

export { clamp, findCar, sellCar, carsInGarage };

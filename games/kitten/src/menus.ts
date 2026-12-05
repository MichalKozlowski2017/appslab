import { haptics } from '@appslab/core';
import type { Album, Photo } from './album.ts';
import { allowCalls, callBack, callsBack } from './calls.ts';
import { NEED_ICONS } from './hud.ts';
import type { GuideId } from './guides.ts';
import type { Pair } from './locales/pl.ts';
import { tx } from './locales/index.ts';
import type { Price } from './purchase.ts';
import { type Card, hideSheet, offerHelp, showSheet } from './sheet.ts';
import { cureOf, dosesLeft, dueAt, FADING_HOURS, type IllnessId, isGeneral, REMEDIES, type Remedy, sign } from './sim/health.ts';
import { COLLAR_PRICE, type CollarId, COLLARS, DEFAULT_FLOOR, KERCHIEFS, DEFAULT_RUG, MATS, WALL_INKS, DEFAULT_WALL, FLOOR_PRICE, type FloorId, FLOORS, furnish, FURNITURE, type FurnitureId, HATS, type HatId, owns, party, PARTY, RUG_PRICE, type RugId, RUGS, WALL_PRICE, type WallId, WALLS, WINGS, type WingsId } from './sim/decor.ts';
import { type PropId, PROPS, type RoomId } from './sim/home.ts';
import { BALLOONS, Balloons } from './tools/balloons.ts';
import { Fireflies, FLIES } from './tools/fireflies.ts';
import { FallingStars, STARS } from './tools/stars.ts';
import { PLANT_IDS, type PlantId, PLANTS, type Pot, waterings } from './sim/garden.ts';
import { age, build, buy, type Food, FOODS, height, LITTER_FULL, medicate } from './sim/life.ts';
import { WISH_PAY, type WishId, wishRoom } from './sim/wishes.ts';
import type { TrickId } from './sim/resident.ts';
import { count, progress, STAR_COUNT, stars, STICKER_IDS, STICKER_PAY, STICKERS, target } from './sim/stickers.ts';
import { dayKey, type Story } from './sim/story.ts';
import { treatment } from './tools/clinic.ts';
import { covered, type Entitlement, gate, gateLock, has, PACK_IDS, packOf, PACKS, SUPPORTER, unlocked } from './sim/packs.ts';
import { prices, purchase, restorePacks } from './store.ts';
import { setStatsOn, track } from './stats.ts';
import type { Tool, World } from './tools/tool.ts';

export const WISH_ICONS: Record<WishId, string> = {
  wand: 'wand', laser: 'laser', ball: 'ball', mouse: 'mouse', hide: 'carton', brush: 'brush', trick: 'paw', treat: 'treats', wet: 'can', photo: 'camera',
  sofa: 'sofa', 'tree-top': 'cat-tree', carton: 'carton', bed: 'bed', 'washer-top': 'washer', fridge: 'fridge', wardrobe: 'wardrobe',
  piano: 'shop/piano', aquarium: 'aquarium', tunnel: 'tunnel', 'cat-shelf': 'shop/cat-shelf', 'window-seat': 'shop/window-seat', hammock: 'shop/hammock', bubbles: 'bubble-bottle', fish: 'fish', cups: 'cup', easel: 'easel', hurdles: 'hurdle',
};

export const INSTRUMENTS = ['magnifier', 'thermometer', 'stethoscope'] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

const FOOD_ICONS: Record<Food, string> = { dry: 'kibble-box', wet: 'can', fish: 'fish', treat: 'treats' };
const REMEDY_ICONS: Record<Remedy, string> = {
  charcoal: 'pill-jar', massage: 'paw', shampoo: 'shampoo', ointment: 'ointment', paste: 'paste', drops: 'drops', warmth: 'blanket',
  swabs: 'swabs', eyewash: 'eyewash', tweezers: 'tweezers', toothbrush: 'toothbrush', syrup: 'syrup', vitamins: 'vitamins',
};
/** When something will be possible, in the words of the player. */
function hour(time: number): string {
  const date = new Date(Math.ceil(time / 60_000) * 60_000);
  return tx.hour(date.toLocaleTimeString(tx.language, { hour: 'numeric', minute: '2-digit' }), date.toDateString() !== new Date().toDateString());
}
const PAID = (Object.keys(REMEDIES) as Remedy[]).filter((r) => REMEDIES[r].price > 0);
/** Furniture to save up for has its own shelf. */
const DREAM_PRICE = 50;
const CREAM = '#fff8ea';
const stripes = (angle: number, [a, b]: readonly [string, string], width: number, line = width) => `repeating-linear-gradient(${angle}deg, ${a} 0 ${width}px, ${b} ${width}px ${width + line}px)`;
const rings = (colors: readonly string[]) => `radial-gradient(closest-side, ${[...colors].reverse().map((c, i) => `${c} ${i * 20}% ${i * 20 + 20}%`).join(', ')})`;
/** Stripes, and the coloured pattern of a wallpaper from a pack. */
const wallSwatch = (id: WallId) => {
  const ink = WALL_INKS[id];
  return ink ? `radial-gradient(circle, ${ink} 0 3px, transparent 4px) 6px 8px / 24px 24px, ${stripes(90, WALLS[id], 12)}` : stripes(90, WALLS[id], 12);
};
/** A round rug as rings, a mat as straw with a border down its long sides. */
const rugSwatch = (id: RugId) => {
  const [edge, a, b] = RUGS[id];
  return MATS[id] ? `linear-gradient(90deg, ${edge} 0 16%, transparent 16% 84%, ${edge} 84%), ${stripes(0, [a!, b!], 3)}` : rings(RUGS[id]);
};
const FLOOR_SWATCHES = {
  planks: (color: string, seam: string) => stripes(0, [color, seam], 13, 1.5),
  checks: (color: string) => `conic-gradient(${color} 25%, ${CREAM} 0 50%, ${color} 0 75%, ${CREAM} 0) 0 0 / 30px 30px`,
  tiles: (color: string) => `linear-gradient(90deg, ${CREAM} 2px, transparent 0) 0 0 / 18px 18px, linear-gradient(${CREAM} 2px, ${color} 0) 0 0 / 18px 18px`,
};

/** An answer to the grown-up question, written large in the swatch. */
const numeral = (n: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text x='50' y='64' font-size='44' font-weight='800' text-anchor='middle' fill='#6b4a3a' font-family='system-ui, sans-serif'>${n}</text></svg>`)}") center / contain no-repeat, ${CREAM}`;

const PACK_ICONS: Record<Entitlement, string> = { winter: 'shop/fireplace', japan: 'shop/pagoda', supporter: 'heart' };
/** The kerchief as a swatch: patterned ones are drawn as their pattern. */
function kerchief(id: CollarId): string {
  const color = COLLARS[id];
  switch (KERCHIEFS[id]) {
    case 'knit': return `repeating-linear-gradient(45deg, ${color} 0 6px, #fff6ea 6px 8px, ${color} 8px 14px), ${color}`;
    case 'blossom': return `radial-gradient(circle, #ffc2d2 0 4px, transparent 5px) 0 0 / 16px 16px, ${color}`;
    case 'shine': return `linear-gradient(135deg, #fff2b8, ${color} 45%, #b8862a)`;
    default: return color;
  }
}

const COSTUMES = ['hat', 'back', 'collar'];

/** Where a piece from a pack goes when it is put up or on; null for seeds and toys, or a wallpaper on the balcony. */
function place(piece: string, here: RoomId): { slot: string; kind: string } | null {
  if (piece in FURNITURE) return { slot: FURNITURE[piece as FurnitureId].slot, kind: FURNITURE[piece as FurnitureId].slot };
  if (piece in HATS) return { slot: 'hat', kind: 'hat' };
  if (piece in COLLARS) return { slot: 'collar', kind: 'collar' };
  if (piece in WALLS) return here === 'balcony' ? null : { slot: `wall-${here}`, kind: `wall-${here}` };
  if (piece in RUGS) return { slot: `rug-${here}`, kind: 'rug' };
  return null;
}

/** How a piece from a pack looks on its card. */
function look(piece: string): Card {
  if (piece in FURNITURE) return { icon: `shop/${piece}`, title: tx.furniture[piece as FurnitureId] };
  if (piece in HATS) return { icon: `shop/hat-${piece}`, title: tx.hats[piece as HatId] };
  if (piece in COLLARS) return { swatch: kerchief(piece as CollarId), title: tx.collars[piece as CollarId] };
  if (piece in WALLS) return { swatch: wallSwatch(piece as WallId), title: tx.walls[piece as WallId] };
  if (piece in RUGS) return { swatch: rugSwatch(piece as RugId), title: tx.rugs[piece as RugId] };
  if (piece in PLANTS) return { icon: piece, title: tx.plants[piece as PlantId][0] };
  return { icon: piece, title: tx.packs.toys[piece as 'globe'] };
}

export interface MenuActions {
  work(tool: Tool): void;
  /** Says why when the kitten cannot play now. */
  playful(): boolean;
  served(food: Food): void;
  trick(trick: TrickId): void;
  go(room: RoomId, tip?: boolean): void;
  present(prop: PropId): void;
  photo(photo: Photo): void;
  camera(): void;
  explain(guide: GuideId): void;
  /** Goes on when the instruction has been read. */
  introduce(guide: GuideId, then: () => void): void;
  /** The room the player looks at. */
  room(): RoomId;
  /** A pack was bought or restored: its toys come out. */
  unpacked(): void;
}

/** Everything the player chooses from a list: food, tricks, medicine and the shop. */
export class Menus {
  private readonly world: World;
  private readonly actions: MenuActions;
  private readonly album: Album;
  /** What the instruments showed, for the illness it has now. */
  private found: { of: IllnessId | null; clues: Map<Instrument, string> } = { of: null, clues: new Map() };

  /** Prices of the packs as the store shows them; empty until it answers. */
  private prices = new Map<string, string>();
  /** A wrong answer to the grown-up question locks buying for a while, longer after each one in a row. */
  private lockedUntil = 0;
  private fails = 0;

  constructor(world: World, actions: MenuActions, album: Album) {
    this.world = world;
    this.actions = actions;
    this.album = album;
    void prices().then((found) => (this.prices = found));
  }

  private price(cost: number): Price {
    return { cost, left: this.world.life.buttons - cost };
  }

  food(): void {
    const { life } = this.world;
    const cards = (['dry', 'wet', 'fish'] as const).map((id): Card => {
      const { price } = FOODS[id];
      const left = life.stock[id] ?? 0;
      return {
        icon: FOOD_ICONS[id], title: tx.foods[id][0], text: tx.foods[id][1],
        ...(price === 0 ? {} : left > 0 ? { badge: `×${left}` } : { price: this.price(price) }),
        pick: () => {
          if (price > 0 && left === 0 && !this.spent(buy(life, id), id, price)) return;
          this.actions.served(id);
        },
      };
    });
    showSheet(tx.sheets.food, [{ cards }]);
  }

  tricks(): void {
    const { life } = this.world;
    const cards = (['paw', 'spin', 'jump'] as const).map((id): Card => {
      const skill = life.tricks[id] ?? 0;
      return { icon: id === 'paw' ? 'paw' : id === 'spin' ? 'spin' : 'hoop', title: tx.trickNames[id], stars: [skill, 3], pick: () => this.actions.trick(id) };
    });
    showSheet(tx.sheets.tricks, [{ label: tx.tricksHint(life.stock.treat ?? 0), cards }]);
  }

  /** For an empty pot, or in place of what grows there: `news` says how that is. */
  seeds({ plant, grown }: Pot, news: string, choose: (plant: PlantId) => void): void {
    const cards = PLANT_IDS.filter((id) => unlocked(this.world.life, id)).map((id): Card => ({
      icon: id, title: tx.plants[id][0], text: `${tx.plants[id][1]}. ${tx.waterings(waterings(id))}. ${tx.ripens(PLANTS[id].ripens)}`, chosen: id === plant,
      ...(plant && id !== plant && grown > 0 ? { question: { ask: tx.garden.swap, yes: tx.garden.sowIt, note: tx.garden.lost(tx.plants[plant][0]) } } : {}),
      pick: () => choose(id),
    }));
    showSheet(tx.sheets.seeds, [{ ...(news ? { label: news } : {}), cards }]);
  }

  /** `news` says why it is open again. */
  clinic(news = tx.examFirst): void {
    this.ward(news);
    offerHelp(tx.howTo, () => this.actions.explain('heal'));
  }

  private ward(news: string): void {
    const { life } = this.world;
    const ill = life.ill?.id ?? null;
    /** The medicine is known once it has helped. */
    const cure = life.ill && life.ill.dosed > 0 ? cureOf(life.ill) : null;
    if (this.found.of !== ill) this.found = { of: ill, clues: new Map() };
    const { clues } = this.found;
    const instruments = INSTRUMENTS.map((id): Card => ({
      icon: id, title: tx.instruments[id], text: clues.get(id) ?? tx.notChecked, chosen: clues.has(id),
      pick: () => this.actions.work(treatment(this.world, id, id, () => this.examined(id))),
    }));
    // Once it is known what helps, nothing else is in the way.
    const all = (Object.keys(REMEDIES) as Remedy[]).filter((id) => id !== 'vitamins');
    const medicine = (id: Remedy): Card => {
      const { price } = REMEDIES[id];
      const left = life.stock[id] ?? 0;
      const due = life.ill && (id === cure || isGeneral(id)) ? dueAt(life.ill, id) : 0;
      const wait = due > life.at;
      const useless = life.ill?.wrong?.includes(id);
      const { doses } = REMEDIES[id];
      const card: Card = {
        icon: REMEDY_ICONS[id], title: tx.remedies[id][0], text: useless ? tx.useless : wait ? tx.again(hour(due)) : id === cure ? tx.now : tx.remedies[id][1],
        chosen: id === cure,
        ...(life.ill && id === cure ? { stars: [doses - dosesLeft(life.ill, id), doses] } : {}),
        ...(price === 0 ? { badge: tx.free } : left > 0 ? { badge: `×${left}` } : { price: this.price(price) }),
        pick: () => {
          if (price > 0 && left === 0 && !this.spent(buy(life, id), id, price)) return;
          this.actions.work(treatment(this.world, id, REMEDY_ICONS[id], () => this.cured(id)));
        },
      };
      return wait || useless ? { ...card, off: true } : card;
    };
    if (!life.ill) {
      const hardy = life.hardy ?? 0;
      const vitamins = medicine('vitamins');
      return showSheet(tx.sheets.clinic, [{ label: tx.keepWell, cards: hardy > FADING_HOURS ? [{ ...vitamins, text: tx.hardy(Math.ceil(hardy / 24)), off: true }] : [vitamins] }, { label: tx.examAgain, cards: instruments }]);
    }
    const general = { label: tx.general, cards: all.filter(isGeneral).map(medicine) };
    if (!cure) return showSheet(tx.sheets.clinic, [{ label: news, cards: instruments }, ...(clues.size ? [{ label: tx.thenCure, cards: all.filter((id) => !isGeneral(id)).map(medicine) }, general] : [])]);
    const due = dueAt(life.ill, cure);
    showSheet(tx.sheets.clinic, [{ label: tx.course(tx.remedies[cure][0], due > life.at ? hour(due) : null), cards: [medicine(cure)] }, general, { label: tx.examAgain, cards: instruments }]);
  }

  shop(again = false): void {
    const { life } = this.world;
    const supply = (id: Food | Remedy, name: string, icon: string, price: number): Card => ({
      icon, title: name, text: life.stock[id] ? tx.owned(life.stock[id]) : '', price: this.price(price),
      stay: true,
      pick: () => this.bought(this.spent(buy(life, id), id, price), '', price),
    });
    const decor = (slot: string, piece: string, title: string, look: Pick<Card, 'icon' | 'swatch'>, price: number, kind = slot): Card => {
      const has = price === 0 || owns(life, kind, piece);
      // Nothing chosen yet: the piece that comes with the flat is up (pieces from packs cost no buttons either, but are not up).
      const up = (life.decor[slot] ?? (price === 0 && !packOf(piece) ? piece : undefined)) === piece;
      const other = life.decor[slot] as FurnitureId | undefined;
      return {
        ...look, title, chosen: up, text: !up && other && other in FURNITURE ? tx.insteadOf(tx.furniture[other]) : '', ...(has ? { badge: up ? '✓' : tx.owns } : { price: this.price(price) }),
        stay: true,
        pick: () => this.bought(this.spent(furnish(life, slot, piece, price, kind), piece, has ? 0 : price, slot), slot, has ? 0 : price),
      };
    };
    // Tapped again, it comes off.
    const costume = (slot: string, card: Card): Card => (card.chosen ? { ...card, pick: () => this.bought(delete life.decor[slot]) } : card);
    const here = this.actions.room();
    const standard = (id: FurnitureId) => FURNITURE[id].slot;
    // A piece from a pack shows up once the pack is bought, and only in the pack before.
    const open = <T extends string>(ids: T[]) => ids.filter((id) => unlocked(life, id));
    const pieces = open(Object.keys(FURNITURE) as FurnitureId[]).sort((a, b) => FURNITURE[a].price - FURNITURE[b].price);
    const furniture = (ids: FurnitureId[]) => ids.map((id) => decor(standard(id), id, tx.furniture[id], { icon: `shop/${id}` }, FURNITURE[id].price));
    showSheet(tx.sheets.shop(life.buttons), [
      {
        label: tx.shopHats, icon: 'shop/hat-bow',
        cards: [
          ...open(Object.keys(HATS) as HatId[]).map((id) => costume('hat', decor('hat', id, tx.hats[id], { icon: `shop/hat-${id}` }, HATS[id]))),
          ...open(Object.keys(WINGS) as WingsId[]).map((id) => costume('back', decor('back', id, tx.wings[id], { icon: `shop/wings-${id}` }, WINGS[id]))),
        ],
      },
      {
        label: tx.shopParty, icon: 'shop/balloons',
        cards: ([['balloons', BALLOONS, Balloons], ['fireflies', FLIES, Fireflies], ['stars', STARS, FallingStars]] as const).map(([id, count, Treat]) => ({
          icon: `shop/${id}`, title: tx.party[id], text: tx.partyText[id](count), price: this.price(PARTY[id]),
          pick: () => {
            if (!this.actions.playful()) return;
            this.actions.introduce(id, () => {
              if (!party(life, id)) return;
              if (id === 'stars') this.actions.go('balcony', false);
              this.actions.work(new Treat(this.world));
            });
          },
        })),
      },
      {
        label: tx.shopFurniture, icon: 'sofa',
        cards: [
          ...furniture(pieces.filter((id) => FURNITURE[id].price < DREAM_PRICE)),
          ...[...new Set(pieces.map(standard))].filter((slot) => tx.standard[slot] && life.decor[slot] && life.decor[slot] !== slot).map((slot) => decor(slot, slot, tx.standard[slot]!, { icon: `shop/${slot}` }, 0)),
        ],
      },
      { label: tx.shopDreams, icon: 'star', cards: furniture(pieces.filter((id) => FURNITURE[id].price >= DREAM_PRICE)) },
      { label: tx.shopCollars, icon: 'collar', cards: open(Object.keys(COLLARS) as CollarId[]).map((id) => decor('collar', id, tx.collars[id], { swatch: kerchief(id) }, id === 'teal' || packOf(id) ? 0 : COLLAR_PRICE)) },
      ...(here === 'balcony' ? [] : [{
        label: tx.shopWalls(tx.rooms[here]), icon: 'wallpaper',
        cards: open(Object.keys(WALLS) as WallId[]).map((id) => decor(`wall-${here}`, id, tx.walls[id], { swatch: wallSwatch(id) }, id === DEFAULT_WALL[here] || packOf(id) ? 0 : WALL_PRICE)),
      }, {
        label: tx.shopFloors,
        cards: (Object.keys(FLOORS) as FloorId[]).map((id) => {
          const [kind, hue, sat, light = 0] = FLOORS[id] as readonly [keyof typeof FLOOR_SWATCHES, number, number, number?];
          const swatch = FLOOR_SWATCHES[kind](`hsl(${hue} ${sat}% ${74 + light}%)`, `hsl(${hue} ${sat}% ${64 + light}%)`);
          return decor(`floor-${here}`, id, tx.floors[id], { swatch }, id === DEFAULT_FLOOR[here] ? 0 : FLOOR_PRICE, 'floor');
        }),
      }]),
      { label: tx.shopRugs, cards: open(Object.keys(RUGS) as RugId[]).map((id) => decor(`rug-${here}`, id, tx.rugs[id], { swatch: rugSwatch(id) }, id === DEFAULT_RUG[here] || packOf(id) ? 0 : RUG_PRICE, 'rug')) },
      { label: tx.shopFood, icon: 'can', cards: (['treat', 'wet', 'fish'] as const).map((id) => supply(id, tx.foods[id][0], FOOD_ICONS[id], FOODS[id].price)) },
      { label: tx.shopCare, cards: PAID.map((id) => supply(id, tx.remedies[id][0], REMEDY_ICONS[id], REMEDIES[id].price)) },
      { label: tx.shopPacks, icon: 'gift', cards: [...([...PACK_IDS, 'supporter'] as const).map((id) => this.packCard(id)), { icon: 'basket', title: tx.packs.restore, text: tx.packs.restoreText, pick: () => void this.restore() }] },
    ], again);
  }

  private product(id: Entitlement): string {
    return id === 'supporter' ? SUPPORTER.product : PACKS[id].product;
  }

  private packCard(id: Entitlement): Card {
    const owned = has(this.world.life, id);
    const price = this.prices.get(this.product(id));
    // The price goes in the text: a badge would cover the picture.
    return {
      icon: PACK_ICONS[id], title: tx.packs.names[id], text: owned || !price ? tx.packs.about[id] : `${price} · ${tx.packs.about[id]}`, chosen: owned,
      ...(owned ? { badge: '✓' } : {}), pick: () => this.pack(id),
    };
  }

  /** What is in a pack, and buying it. Once bought, a tap on a piece puts it up or on. */
  private pack(id: Entitlement, again = false, note?: Pair): void {
    const { life } = this.world;
    if (!again && !note) track('funnel', { s: 'pack', id });
    const owned = has(life, id);
    // The supporter pack holds the packs out on the day it was bought: those it brought, or those out today.
    const packs = id !== 'supporter' ? [id] : owned ? PACK_IDS.filter((pack) => has(life, pack)) : covered(dayKey(new Date()));
    const pieces = [...(id === 'supporter' ? SUPPORTER.pieces : []), ...packs.flatMap((pack) => PACKS[pack].pieces)];
    const price = this.prices.get(this.product(id));
    const buy: Card[] = owned ? [] : [{
      icon: 'gift', title: price ? tx.packs.get(price) : tx.packs.noPrice, text: tx.packs.getHint,
      pick: () => this.ask(tx.packs.gateHint(tx.packs.names[id], price ?? null), () => void this.buyPack(id), (news) => this.pack(id, false, news)),
    }];
    const here = this.actions.room();
    const card = (piece: string): Card => {
      const at = owned && place(piece, here);
      if (!at) return { ...look(piece), ...(owned ? { badge: '✓' } : {}) };
      const up = life.decor[at.slot] === piece;
      return {
        ...look(piece), chosen: up, badge: up ? '✓' : tx.owns, stay: true,
        // Tapped again, a costume comes off.
        pick: () => this.bought(up && COSTUMES.includes(at.slot) ? delete life.decor[at.slot] : furnish(life, at.slot, piece, 0, at.kind), at.slot, 0, () => this.pack(id, true)),
      };
    };
    // What just happened is said here: a note under an open sheet is not seen.
    const label = note ? `${note[0]}${/[.!?]$/.test(note[0]) ? '' : '.'} ${note[1]}` : tx.packs.intro[id];
    showSheet(tx.packs.names[id], [{ label, cards: buy }, { label: tx.packs.inside, cards: pieces.map(card) }], again, () => this.shop());
  }

  /** A grown-up answers first: a wrong answer locks buying for a while. */
  private ask(label: string, then: () => void, back: (note: Pair) => void): void {
    const { stage, voice } = this.world;
    const wait = () => Math.ceil((this.lockedUntil - performance.now()) / 1000);
    if (wait() > 0) {
      track('funnel', { s: 'gate', r: 'locked' });
      return back(tx.packs.locked(wait()));
    }
    const { a, b, answers } = gate(stage.rng);
    showSheet(tx.packs.gate(a, b), [{
      label, pairs: true,
      cards: answers.map((n): Card => ({
        swatch: numeral(n), title: '',
        pick: () => {
          track('funnel', { s: 'gate', ok: n === a * b });
          if (n === a * b) {
            this.fails = 0;
            voice.pop();
            haptics.success();
            return then();
          }
          this.lockedUntil = performance.now() + gateLock(++this.fails);
          haptics.hit();
          back(tx.packs.wrong(wait()));
        },
      })),
    }]);
  }

  private async buyPack(id: Entitlement): Promise<void> {
    const { life, name, save, voice } = this.world;
    const product = this.product(id);
    if (!this.prices.has(product)) this.prices = await prices();
    const result = await purchase(life, product);
    track('funnel', { s: 'buy', id, r: result });
    if (result === 'pending') return this.pack(id, false, tx.packs.pending);
    if (result === 'failed') return this.pack(id, false, this.prices.has(product) ? tx.packs.failed : tx.packs.noStore);
    save();
    this.actions.unpacked();
    voice.buy();
    haptics.success();
    // What came in the pack, ready to put up, with the thanks on top.
    this.pack(id, false, id === 'supporter' ? tx.packs.letter(name) : tx.packs.thanks(name));
  }

  private async restore(): Promise<void> {
    const { life, hud, save, voice } = this.world;
    const back = await restorePacks(life);
    track('funnel', { s: 'restore', ok: back });
    save();
    if (back) {
      this.actions.unpacked();
      voice.buy();
      haptics.success();
    } else {
      voice.pop();
      haptics.hit();
    }
    // Closed, so the answer is seen: a note under an open sheet is not.
    hideSheet();
    hud.say(...(back || life.packs.length ? tx.packs.restored : tx.packs.nothing), 5);
  }

  /** Buttons spent: what on, for the statistics. */
  private spent(done: boolean, id: string, cost: number, slot?: string): boolean {
    if (done && cost > 0) track('buy', { id, cost, ...(slot ? { slot } : {}) });
    return done;
  }

  private bought(done: boolean, slot = '', cost = 0, again = () => this.shop(true)): void {
    if (!done) return;
    const { life, flat, hud, voice, save, kitten, mind, hearts } = this.world;
    const ready = flat.dress(life);
    if (cost) voice.buy();
    else voice.pop();
    haptics.success();
    hud.setCoins(life.buttons);
    save();
    const prop = PROPS.find((p) => p.id === slot);
    // Furniture is shown in its place, also in another room.
    if (prop) {
      this.actions.go(prop.room, false);
      void ready.then(() => this.actions.present(prop.id));
    } else if (['hat', 'back', 'collar'].includes(slot) && !mind.asleep && kitten.group.visible) {
      // It turns around in its new clothes.
      if (mind.perform('spin')) voice.trill();
      kitten.bounce(1);
      for (let i = 0; i < 3; i++) hearts.spawn(kitten.headPoint());
    }
    again();
  }

  /** Everything about the kitten on one card. */
  profile(story: Story, again = false): void {
    const { life, name, mind, save } = this.world;
    const { wild } = story;
    const toggle = (key: 'music' | 'sounds', icon: string): Card => ({
      icon, title: tx[key], text: story.save[key] ? tx.on : tx.off, chosen: story.save[key], stay: true,
      pick: () => {
        story.save[key] = !story.save[key];
        track('setting', { k: key, on: story.save[key] });
        save();
        this.profile(story, true);
      },
    });
    const statsCard: Card = {
      icon: 'magnifier', title: tx.stats, text: story.save.stats ? tx.on : tx.off, chosen: story.save.stats, stay: true,
      pick: () => {
        // Switched off, nothing more is sent, not even this change; switched on, the first event says so (`setStatsOn`).
        story.save.stats = !story.save.stats;
        setStatsOn(story.save.stats);
        save();
        this.profile(story, true);
      },
    };
    const [mood, advice] = tx.moods[mind.mood](name);
    const days = Math.floor(age(life)) + 1;
    const calling = callsBack(story);
    const { id } = life.wish;
    const wish: Card[] = id ? [{ icon: WISH_ICONS[id], title: tx.wishes[id], text: tx.rooms[wishRoom(id)], badge: `+${WISH_PAY}`, coin: true, pick: () => this.actions.go(wishRoom(id)) }] : [];
    showSheet(name, [...(id ? [{ label: tx.dreams(name), cards: wish }] : []), {
      label: `${mood}${/\p{L}$/u.test(mood) ? '.' : ''} ${advice}`,
      cards: [
        { icon: NEED_ICONS.food, title: tx.needs.food, meter: Math.min(1, life.food) },
        { icon: NEED_ICONS.litter, title: tx.needs.litter, meter: 1 - life.litter / LITTER_FULL },
        { icon: NEED_ICONS.fun, title: tx.needs.fun, meter: life.fun },
        { icon: NEED_ICONS.love, title: tx.needs.love, meter: life.love },
        { icon: 'brush', title: tx.coat, meter: Math.min(life.coat, 1 - life.dirt) },
        { icon: 'moon', title: tx.rested, meter: 1 - life.tired },
      ],
    }, {
      label: tx.keepsakes,
      cards: [
        { icon: 'trophy', title: tx.stickers, text: tx.outOf(life.stickers.length, STAR_COUNT), pick: () => this.stickers() },
        { ...(this.album.latest ? { photo: this.album.latest.src } : { icon: 'camera' }), title: tx.album, text: tx.photos(this.album.photos.length), pick: () => this.gallery() },
        { icon: 'star', title: tx.ageTitle, text: tx.age(days, height(life)) },
        { icon: 'treats', title: tx.weight, text: tx.builds[build(life)] },
        { icon: 'hoop', title: tx.tools.tricks, text: tx.outOf(Object.values(life.tricks).filter((skill) => skill === 3).length, 3) },
        { icon: 'paw', title: tx.character, text: wild > 0.65 ? tx.test.rascal : wild < 0.35 ? tx.test.cuddler : tx.undecided },
      ],
    }, {
      label: tx.settings,
      cards: [toggle('music', 'note'), toggle('sounds', 'bell'), {
        icon: 'heart', title: tx.calls.title, text: calling ? tx.on : tx.off, chosen: calling, stay: true,
        pick: () => {
          if (!calling) return void this.allowCalls(story).then((allowed) => allowed && this.profile(story, true));
          track('setting', { k: 'calls', on: false });
          story.save.calls = false;
          callBack(story);
          save();
          this.profile(story, true);
        },
      }, statsCard],
    }], again);
  }

  private async allowCalls(story: Story): Promise<boolean> {
    const allowed = await allowCalls(story);
    track('setting', { k: 'calls', on: allowed });
    this.world.save();
    if (!allowed) this.world.hud.say(...tx.calls.blocked, 6);
    return allowed;
  }

  /** It asks whether it may call the player back, until it gets an answer. */
  askCalls(story: Story): boolean {
    if (story.save.calls !== null) return false;
    const { name, hud, save } = this.world;
    const refuse = () => {
      track('setting', { k: 'calls', on: false });
      story.save.calls = false;
      save();
      hud.say(...tx.calls.later, 5);
    };
    showSheet(tx.calls.ask(name), [{
      label: tx.calls.how,
      cards: [{ icon: 'heart', title: tx.calls.yes, pick: () => void this.allowCalls(story).then((allowed) => allowed && hud.say(...tx.calls.thanks, 5)) }],
    }, {
      cards: [{ icon: 'moon', title: tx.calls.no, pick: refuse }],
    }], false, refuse);
    return true;
  }

  /** Long goals and how far they are. */
  stickers(): void {
    const { life } = this.world;
    showSheet(tx.stickers, [{
      label: tx.stickersHint,
      cards: STICKER_IDS.map((id): Card => {
        const has = stars(life, id);
        const all = STICKERS[id].targets.length;
        const [title, text] = tx.sticker[id];
        return {
          icon: STICKERS[id].icon, title, text: text(target(life, id)), chosen: has > 0, ...(all > 1 ? { stars: [has, all] as const } : {}),
          ...(has === all ? { badge: '✓' } : { badge: String(STICKER_PAY * (has + 1)), coin: true, meter: progress(life, id) }),
        };
      }),
    }]);
  }

  private gallery(): void {
    const photos = this.album.photos.map((photo): Card => ({ photo: photo.src, title: tx.dayNumber(photo.day), pick: () => this.actions.photo(photo) })).reverse();
    showSheet(tx.album, [{ cards: [{ icon: 'camera', title: tx.newPhoto, pick: this.actions.camera }, ...photos] }]);
  }

  private examined(id: Instrument): void {
    const { life, voice } = this.world;
    const coming = sign(life.risk);
    const clue = life.ill ? tx.clues[life.ill.id][id] : coming && id === 'magnifier' ? tx.warnings[coming] : tx.healthy[id];
    this.found.clues.set(id, clue);
    voice.pop();
    haptics.success();
    this.clinic();
  }

  private cured(id: Remedy): void {
    const { life, hud, kitten, hearts, voice, name } = this.world;
    const result = medicate(life, id);
    const [title, general] = tx.treated[result](name);
    const text = result !== 'better' || !life.ill ? general : isGeneral(id) ? tx.soothed[id](hour(dueAt(life.ill, id))) : tx.next(dosesLeft(life.ill, id), hour(dueAt(life.ill, id)));
    hud.say(title, text, 5);
    track('cure', { id, r: result });
    if (result === 'cured') count(life, 'cure');
    if (result === 'cured' || result === 'better' || result === 'hardy') {
      for (let i = 0; i < (result === 'cured' ? 6 : 2); i++) hearts.spawn(kitten.headPoint());
      voice.meow();
      haptics.success();
    } else {
      haptics.hit();
      if (result === 'wrong') this.clinic(`${title}. ${text}`);
    }
  }
}

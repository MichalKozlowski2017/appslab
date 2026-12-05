import { haptics } from '@appslab/core';
import type { Album, Photo } from './album.ts';
import { allowCalls, callBack, callsBack } from './calls.ts';
import { NEED_ICONS } from './hud.ts';
import type { GuideId } from './guides.ts';
import { pl } from './locales/pl.ts';
import type { Price } from './purchase.ts';
import { type Card, offerHelp, showSheet } from './sheet.ts';
import { cureOf, dosesLeft, dueAt, FADING_HOURS, type IllnessId, isGeneral, REMEDIES, type Remedy, sign } from './sim/health.ts';
import { COLLAR_PRICE, type CollarId, COLLARS, DEFAULT_FLOOR, DEFAULT_RUG, DEFAULT_WALL, FLOOR_PRICE, type FloorId, FLOORS, furnish, FURNITURE, type FurnitureId, HATS, type HatId, owns, party, PARTY, RUG_PRICE, type RugId, RUGS, WALL_PRICE, type WallId, WALLS, WINGS, type WingsId } from './sim/decor.ts';
import { type PropId, PROPS, type RoomId } from './sim/home.ts';
import { BALLOONS, Balloons } from './tools/balloons.ts';
import { Fireflies, FLIES } from './tools/fireflies.ts';
import { FallingStars, STARS } from './tools/stars.ts';
import { PLANT_IDS, type PlantId, PLANTS, type Pot, waterings } from './sim/garden.ts';
import { age, build, buy, type Food, FOODS, height, LITTER_FULL, medicate } from './sim/life.ts';
import { WISH_PAY, type WishId, wishRoom } from './sim/wishes.ts';
import type { TrickId } from './sim/resident.ts';
import { count, progress, STAR_COUNT, stars, STICKER_IDS, STICKER_PAY, STICKERS, target } from './sim/stickers.ts';
import type { Story } from './sim/story.ts';
import { treatment } from './tools/clinic.ts';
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
  return pl.hour(date.toLocaleTimeString(pl.language, { hour: 'numeric', minute: '2-digit' }), date.toDateString() !== new Date().toDateString());
}
const PAID = (Object.keys(REMEDIES) as Remedy[]).filter((r) => REMEDIES[r].price > 0);
/** Furniture to save up for has its own shelf. */
const DREAM_PRICE = 50;
const CREAM = '#fff8ea';
const stripes = (angle: number, [a, b]: readonly [string, string], width: number, line = width) => `repeating-linear-gradient(${angle}deg, ${a} 0 ${width}px, ${b} ${width}px ${width + line}px)`;
const rings = (colors: readonly string[]) => `radial-gradient(closest-side, ${[...colors].reverse().map((c, i) => `${c} ${i * 20}% ${i * 20 + 20}%`).join(', ')})`;
const FLOOR_SWATCHES = {
  planks: (color: string, seam: string) => stripes(0, [color, seam], 13, 1.5),
  checks: (color: string) => `conic-gradient(${color} 25%, ${CREAM} 0 50%, ${color} 0 75%, ${CREAM} 0) 0 0 / 30px 30px`,
  tiles: (color: string) => `linear-gradient(90deg, ${CREAM} 2px, transparent 0) 0 0 / 18px 18px, linear-gradient(${CREAM} 2px, ${color} 0) 0 0 / 18px 18px`,
};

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
}

/** Everything the player chooses from a list: food, tricks, medicine and the shop. */
export class Menus {
  private readonly world: World;
  private readonly actions: MenuActions;
  private readonly album: Album;
  /** What the instruments showed, for the illness it has now. */
  private found: { of: IllnessId | null; clues: Map<Instrument, string> } = { of: null, clues: new Map() };

  constructor(world: World, actions: MenuActions, album: Album) {
    this.world = world;
    this.actions = actions;
    this.album = album;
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
        icon: FOOD_ICONS[id], title: pl.foods[id][0], text: pl.foods[id][1],
        ...(price === 0 ? {} : left > 0 ? { badge: `×${left}` } : { price: this.price(price) }),
        pick: () => {
          if (price > 0 && left === 0 && !buy(life, id)) return;
          this.actions.served(id);
        },
      };
    });
    showSheet(pl.sheets.food, [{ cards }]);
  }

  tricks(): void {
    const { life } = this.world;
    const cards = (['paw', 'spin', 'jump'] as const).map((id): Card => {
      const skill = life.tricks[id] ?? 0;
      return { icon: id === 'paw' ? 'paw' : id === 'spin' ? 'spin' : 'hoop', title: pl.trickNames[id], stars: [skill, 3], pick: () => this.actions.trick(id) };
    });
    showSheet(pl.sheets.tricks, [{ label: pl.tricksHint(life.stock.treat ?? 0), cards }]);
  }

  /** For an empty pot, or in place of what grows there: `news` says how that is. */
  seeds({ plant, grown }: Pot, news: string, choose: (plant: PlantId) => void): void {
    const cards = PLANT_IDS.map((id): Card => ({
      icon: id, title: pl.plants[id][0], text: `${pl.plants[id][1]}. ${pl.waterings(waterings(id))}. ${pl.ripens(PLANTS[id].ripens)}`, chosen: id === plant,
      ...(plant && id !== plant && grown > 0 ? { question: { ask: pl.garden.swap, yes: pl.garden.sowIt, note: pl.garden.lost(pl.plants[plant][0]) } } : {}),
      pick: () => choose(id),
    }));
    showSheet(pl.sheets.seeds, [{ ...(news ? { label: news } : {}), cards }]);
  }

  /** `news` says why it is open again. */
  clinic(news = pl.examFirst): void {
    this.ward(news);
    offerHelp(pl.howTo, () => this.actions.explain('heal'));
  }

  private ward(news: string): void {
    const { life } = this.world;
    const ill = life.ill?.id ?? null;
    /** The medicine is known once it has helped. */
    const cure = life.ill && life.ill.dosed > 0 ? cureOf(life.ill) : null;
    if (this.found.of !== ill) this.found = { of: ill, clues: new Map() };
    const { clues } = this.found;
    const instruments = INSTRUMENTS.map((id): Card => ({
      icon: id, title: pl.instruments[id], text: clues.get(id) ?? pl.notChecked, chosen: clues.has(id),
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
        icon: REMEDY_ICONS[id], title: pl.remedies[id][0], text: useless ? pl.useless : wait ? pl.again(hour(due)) : id === cure ? pl.now : pl.remedies[id][1],
        chosen: id === cure,
        ...(life.ill && id === cure ? { stars: [doses - dosesLeft(life.ill, id), doses] } : {}),
        ...(price === 0 ? { badge: pl.free } : left > 0 ? { badge: `×${left}` } : { price: this.price(price) }),
        pick: () => {
          if (price > 0 && left === 0 && !buy(life, id)) return;
          this.actions.work(treatment(this.world, id, REMEDY_ICONS[id], () => this.cured(id)));
        },
      };
      return wait || useless ? { ...card, off: true } : card;
    };
    if (!life.ill) {
      const hardy = life.hardy ?? 0;
      const vitamins = medicine('vitamins');
      return showSheet(pl.sheets.clinic, [{ label: pl.keepWell, cards: hardy > FADING_HOURS ? [{ ...vitamins, text: pl.hardy(Math.ceil(hardy / 24)), off: true }] : [vitamins] }, { label: pl.examAgain, cards: instruments }]);
    }
    const general = { label: pl.general, cards: all.filter(isGeneral).map(medicine) };
    if (!cure) return showSheet(pl.sheets.clinic, [{ label: news, cards: instruments }, ...(clues.size ? [{ label: pl.thenCure, cards: all.filter((id) => !isGeneral(id)).map(medicine) }, general] : [])]);
    const due = dueAt(life.ill, cure);
    showSheet(pl.sheets.clinic, [{ label: pl.course(pl.remedies[cure][0], due > life.at ? hour(due) : null), cards: [medicine(cure)] }, general, { label: pl.examAgain, cards: instruments }]);
  }

  shop(again = false): void {
    const { life } = this.world;
    const supply = (id: Food | Remedy, name: string, icon: string, price: number): Card => ({
      icon, title: name, text: life.stock[id] ? pl.owned(life.stock[id]) : '', price: this.price(price),
      stay: true,
      pick: () => this.bought(buy(life, id), '', price),
    });
    const decor = (slot: string, piece: string, title: string, look: Pick<Card, 'icon' | 'swatch'>, price: number, kind = slot): Card => {
      const has = price === 0 || owns(life, kind, piece);
      const up = (life.decor[slot] ?? (price === 0 ? piece : undefined)) === piece;
      const other = life.decor[slot] as FurnitureId | undefined;
      return {
        ...look, title, chosen: up, text: !up && other && other in FURNITURE ? pl.insteadOf(pl.furniture[other]) : '', ...(has ? { badge: up ? '✓' : pl.owns } : { price: this.price(price) }),
        stay: true,
        pick: () => this.bought(furnish(life, slot, piece, price, kind), slot, has ? 0 : price),
      };
    };
    // Tapped again, it comes off.
    const costume = (slot: string, card: Card): Card => (card.chosen ? { ...card, pick: () => this.bought(delete life.decor[slot]) } : card);
    const here = this.actions.room();
    const standard = (id: FurnitureId) => FURNITURE[id].slot;
    const pieces = (Object.keys(FURNITURE) as FurnitureId[]).sort((a, b) => FURNITURE[a].price - FURNITURE[b].price);
    const furniture = (ids: FurnitureId[]) => ids.map((id) => decor(standard(id), id, pl.furniture[id], { icon: `shop/${id}` }, FURNITURE[id].price));
    showSheet(pl.sheets.shop(life.buttons), [
      {
        label: pl.shopHats, icon: 'shop/hat-bow',
        cards: [
          ...(Object.keys(HATS) as HatId[]).map((id) => costume('hat', decor('hat', id, pl.hats[id], { icon: `shop/hat-${id}` }, HATS[id]))),
          ...(Object.keys(WINGS) as WingsId[]).map((id) => costume('back', decor('back', id, pl.wings[id], { icon: `shop/wings-${id}` }, WINGS[id]))),
        ],
      },
      {
        label: pl.shopParty, icon: 'shop/balloons',
        cards: ([['balloons', BALLOONS, Balloons], ['fireflies', FLIES, Fireflies], ['stars', STARS, FallingStars]] as const).map(([id, count, Treat]) => ({
          icon: `shop/${id}`, title: pl.party[id], text: pl.partyText[id](count), price: this.price(PARTY[id]),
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
        label: pl.shopFurniture, icon: 'sofa',
        cards: [
          ...furniture(pieces.filter((id) => FURNITURE[id].price < DREAM_PRICE)),
          ...[...new Set(pieces.map(standard))].filter((slot) => pl.standard[slot] && life.decor[slot] && life.decor[slot] !== slot).map((slot) => decor(slot, slot, pl.standard[slot]!, { icon: `shop/${slot}` }, 0)),
        ],
      },
      { label: pl.shopDreams, icon: 'star', cards: furniture(pieces.filter((id) => FURNITURE[id].price >= DREAM_PRICE)) },
      { label: pl.shopCollars, icon: 'collar', cards: (Object.keys(COLLARS) as CollarId[]).map((id) => decor('collar', id, pl.collars[id], { swatch: COLLARS[id] }, id === 'teal' ? 0 : COLLAR_PRICE)) },
      ...(here === 'balcony' ? [] : [{
        label: pl.shopWalls(pl.rooms[here]), icon: 'wallpaper',
        cards: (Object.keys(WALLS) as WallId[]).map((id) => decor(`wall-${here}`, id, pl.walls[id], { swatch: stripes(90, WALLS[id], 12) }, id === DEFAULT_WALL[here] ? 0 : WALL_PRICE)),
      }, {
        label: pl.shopFloors,
        cards: (Object.keys(FLOORS) as FloorId[]).map((id) => {
          const [kind, hue, sat, light = 0] = FLOORS[id] as readonly [keyof typeof FLOOR_SWATCHES, number, number, number?];
          const swatch = FLOOR_SWATCHES[kind](`hsl(${hue} ${sat}% ${74 + light}%)`, `hsl(${hue} ${sat}% ${64 + light}%)`);
          return decor(`floor-${here}`, id, pl.floors[id], { swatch }, id === DEFAULT_FLOOR[here] ? 0 : FLOOR_PRICE, 'floor');
        }),
      }]),
      { label: pl.shopRugs, cards: (Object.keys(RUGS) as RugId[]).map((id) => decor(`rug-${here}`, id, pl.rugs[id], { swatch: rings(RUGS[id]) }, id === DEFAULT_RUG[here] ? 0 : RUG_PRICE, 'rug')) },
      { label: pl.shopFood, icon: 'can', cards: (['treat', 'wet', 'fish'] as const).map((id) => supply(id, pl.foods[id][0], FOOD_ICONS[id], FOODS[id].price)) },
      { label: pl.shopCare, cards: PAID.map((id) => supply(id, pl.remedies[id][0], REMEDY_ICONS[id], REMEDIES[id].price)) },
    ], again);
  }

  private bought(done: boolean, slot = '', cost = 0): void {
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
    this.shop(true);
  }

  /** Everything about the kitten on one card. */
  profile(story: Story, again = false): void {
    const { life, name, mind, save } = this.world;
    const { wild } = story;
    const toggle = (key: 'music' | 'sounds', icon: string): Card => ({
      icon, title: pl[key], text: story.save[key] ? pl.on : pl.off, chosen: story.save[key], stay: true,
      pick: () => {
        story.save[key] = !story.save[key];
        save();
        this.profile(story, true);
      },
    });
    const [mood, advice] = pl.moods[mind.mood](name);
    const days = Math.floor(age(life)) + 1;
    const calling = callsBack(story);
    const { id } = life.wish;
    const wish: Card[] = id ? [{ icon: WISH_ICONS[id], title: pl.wishes[id], text: pl.rooms[wishRoom(id)], badge: `+${WISH_PAY}`, coin: true, pick: () => this.actions.go(wishRoom(id)) }] : [];
    showSheet(name, [...(id ? [{ label: pl.dreams(name), cards: wish }] : []), {
      label: `${mood}${/\p{L}$/u.test(mood) ? '.' : ''} ${advice}`,
      cards: [
        { icon: NEED_ICONS.food, title: pl.needs.food, meter: Math.min(1, life.food) },
        { icon: NEED_ICONS.litter, title: pl.needs.litter, meter: 1 - life.litter / LITTER_FULL },
        { icon: NEED_ICONS.fun, title: pl.needs.fun, meter: life.fun },
        { icon: NEED_ICONS.love, title: pl.needs.love, meter: life.love },
        { icon: 'brush', title: pl.coat, meter: Math.min(life.coat, 1 - life.dirt) },
        { icon: 'moon', title: pl.rested, meter: 1 - life.tired },
      ],
    }, {
      label: pl.keepsakes,
      cards: [
        { icon: 'trophy', title: pl.stickers, text: pl.outOf(life.stickers.length, STAR_COUNT), pick: () => this.stickers() },
        { ...(this.album.latest ? { photo: this.album.latest.src } : { icon: 'camera' }), title: pl.album, text: pl.photos(this.album.photos.length), pick: () => this.gallery() },
        { icon: 'star', title: pl.ageTitle, text: pl.age(days, height(life)) },
        { icon: 'treats', title: pl.weight, text: pl.builds[build(life)] },
        { icon: 'hoop', title: pl.tools.tricks, text: pl.outOf(Object.values(life.tricks).filter((skill) => skill === 3).length, 3) },
        { icon: 'paw', title: pl.character, text: wild > 0.65 ? pl.test.rascal : wild < 0.35 ? pl.test.cuddler : pl.undecided },
      ],
    }, {
      label: pl.settings,
      cards: [toggle('music', 'note'), toggle('sounds', 'bell'), {
        icon: 'heart', title: pl.calls.title, text: calling ? pl.on : pl.off, chosen: calling, stay: true,
        pick: () => {
          if (!calling) return void this.allowCalls(story).then((allowed) => allowed && this.profile(story, true));
          story.save.calls = false;
          callBack(story);
          save();
          this.profile(story, true);
        },
      }],
    }], again);
  }

  private async allowCalls(story: Story): Promise<boolean> {
    const allowed = await allowCalls(story);
    this.world.save();
    if (!allowed) this.world.hud.say(...pl.calls.blocked, 6);
    return allowed;
  }

  /** It asks whether it may call the player back, until it gets an answer. */
  askCalls(story: Story): boolean {
    if (story.save.calls !== null) return false;
    const { name, hud, save } = this.world;
    const refuse = () => {
      story.save.calls = false;
      save();
      hud.say(...pl.calls.later, 5);
    };
    showSheet(pl.calls.ask(name), [{
      label: pl.calls.how,
      cards: [{ icon: 'heart', title: pl.calls.yes, pick: () => void this.allowCalls(story).then((allowed) => allowed && hud.say(...pl.calls.thanks, 5)) }],
    }, {
      cards: [{ icon: 'moon', title: pl.calls.no, pick: refuse }],
    }], false, refuse);
    return true;
  }

  /** Long goals and how far they are. */
  stickers(): void {
    const { life } = this.world;
    showSheet(pl.stickers, [{
      label: pl.stickersHint,
      cards: STICKER_IDS.map((id): Card => {
        const has = stars(life, id);
        const all = STICKERS[id].targets.length;
        const [title, text] = pl.sticker[id];
        return {
          icon: STICKERS[id].icon, title, text: text(target(life, id)), chosen: has > 0, ...(all > 1 ? { stars: [has, all] as const } : {}),
          ...(has === all ? { badge: '✓' } : { badge: String(STICKER_PAY * (has + 1)), coin: true, meter: progress(life, id) }),
        };
      }),
    }]);
  }

  private gallery(): void {
    const photos = this.album.photos.map((photo): Card => ({ photo: photo.src, title: pl.dayNumber(photo.day), pick: () => this.actions.photo(photo) })).reverse();
    showSheet(pl.album, [{ cards: [{ icon: 'camera', title: pl.newPhoto, pick: this.actions.camera }, ...photos] }]);
  }

  private examined(id: Instrument): void {
    const { life, voice } = this.world;
    const coming = sign(life.risk);
    const clue = life.ill ? pl.clues[life.ill.id][id] : coming && id === 'magnifier' ? pl.warnings[coming] : pl.healthy[id];
    this.found.clues.set(id, clue);
    voice.pop();
    haptics.success();
    this.clinic();
  }

  private cured(id: Remedy): void {
    const { life, hud, kitten, hearts, voice, name } = this.world;
    const result = medicate(life, id);
    const [title, general] = pl.treated[result](name);
    const text = result !== 'better' || !life.ill ? general : isGeneral(id) ? pl.soothed[id](hour(dueAt(life.ill, id))) : pl.next(dosesLeft(life.ill, id), hour(dueAt(life.ill, id)));
    hud.say(title, text, 5);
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

import { clamp, damp, haptics } from '@appslab/core';
import { Plane, Vector3 } from 'three';
import type { Album, Photo } from './album.ts';
import { Bird } from './bird.ts';
import { Butterfly } from './butterfly.ts';
import { CALL_ROOMS, callBack } from './calls.ts';
import { Care } from './care.ts';
import { Puffs } from './effects.ts';
import type { Flat } from './flat.ts';
import { closeGuide, explaining, hideGuide, showGuide } from './guide.ts';
import type { GuideId } from './guides.ts';
import { ICONS, Hud, type Point, type ToolId } from './hud.ts';
import type { CoatId } from './kitten/coats.ts';
import type { Kitten } from './kitten/kitten.ts';
import { Litter } from './litter.ts';
import { tx } from './locales/index.ts';
import { Menus } from './menus.ts';
import { type MessItem, Messes } from './messes.ts';
import { HideAndSeek } from './hide-and-seek.ts';
import { Petals } from './petals.ts';
import { checkPacks } from './store.ts';
import { has } from './sim/packs.ts';
import { flash, hidePhoto, photoOpen, showPhoto } from './polaroid.ts';
import { Garden, POTS } from './garden.ts';
import { Robot } from './robot.ts';
import { Romp } from './romp.ts';
import { FURNITURE } from './sim/decor.ts';
import { holiday, unwrap } from './sim/holidays.ts';
import { fulfil, WISH_PAY, type WishId, wishNow } from './sim/wishes.ts';
import { dismissSheet, hideSheet, sheetHeight } from './sheet.ts';
import { FOOD_BOWL, type PropId, type RoomId, roomAt, ROOMS, roomX, type StationId } from './sim/home.ts';
import { age, BLUNT_HOURS, cuddle, EFFORT, exercise, find, type Food, giveTreat, height, type Mess, MESSES, payday, PETTING, rewind, tidy, willEat } from './sim/life.ts';
import type { Activity, MindEvent, ToySense, Touch } from './sim/mind.ts';
import { type GameId, GAMES, reward } from './sim/arcade.ts';
import { TRACK } from './sim/hurdles.ts';
import { Resident, type TrickId } from './sim/resident.ts';
import { award, count, STICKERS } from './sim/stickers.ts';
import { DAWN, type Reaction, type Story } from './sim/story.ts';
import type { Keepsake, Thing } from './sim/things.ts';
import type { Pointer, Stage } from './stage.ts';
import { Bathing, Brushing, Scooping } from './tools/care-tools.ts';
import { Chore } from './tools/chores.ts';
import { Fishing } from './tools/fishing.ts';
import type { PlantId } from './sim/garden.ts';
import { Balloons } from './tools/balloons.ts';
import { Gardening } from './tools/gardening.ts';
import { FallingStars } from './tools/stars.ts';
import { ShellGame } from './tools/shell-game.ts';
import { BallGame } from './tools/ball.ts';
import { Bubbles } from './tools/bubbles.ts';
import { crash } from './tools/crash.ts';
import { BlanketMouse, Laser, WandGame } from './tools/games.ts';
import { HurdleRun } from './tools/hurdles.ts';
import { Painting } from './tools/painting.ts';
import { Photographing } from './tools/photo.ts';
import { PURR_EVERY, type Shot, type Tool, type World } from './tools/tool.ts';
import { Trimming } from './tools/trimming.ts';
import { Wheel } from './tools/wheel.ts';
import { Bowl, Hearts, Wand } from './toys.ts';
import { Toybox } from './toybox.ts';
import { Voice } from './voice.ts';
import { track, trackReturn } from './stats.ts';

const FLOOR_PLANE = new Plane(new Vector3(0, 1, 0), 0);
/** Petting with the gift in the mouth counts as an answer after this long. */
const CUDDLE_SECONDS = 3.5;
/** The first gift waits this long before a hand shows how to pull it out. */
const GESTURE_AFTER = 4;
const VISITOR_EVERY = 70;
/** A finger that rests this long on the kitten picks it up. */
const LIFT_AFTER = 0.55;
/** Let go closer than this to where it was picked up, it lands on the floor. */
const CARRIED = 60;
/** Jumps that make a game. */
const POUNCES = 2;
const CARRY_PLANE = new Plane(new Vector3(0, 0, 1), -0.2);
/** Hours after which the kitten comes running, and after which it has really missed the player. */
const AWAY = 3;
const LONG_AWAY = 36;
const DAWN_CHECK_SECONDS = 20;
const SAVE_SECONDS = 15;
const BOWL_POINT = new Vector3(FOOD_BOWL.x, 0.1, FOOD_BOWL.z);
/** Game units a finger must travel to look at the next room. */
const SWIPE = 110;
const PHOTO_WIDTH = 560;
/** A tap on furniture sends the kitten there. */
const TAPPED: Partial<Record<PropId, StationId>> = {
  hammock: 'hammock', railing: 'view', 'cat-shelf': 'cat-shelf', 'window-seat': 'window-seat',
  sofa: 'sofa', 'sofa-scratched': 'sofa', 'cat-tree': 'tree-top', carton: 'carton', counter: 'counter', fridge: 'fridge', washer: 'washer-top', bed: 'bed', wardrobe: 'wardrobe', robot: 'robot', 'pet-bed': 'cat-bed', aquarium: 'aquarium', tunnel: 'tunnel',
};
/** Not for an ill kitten. */
const PLAY: ReadonlySet<ToolId> = new Set<ToolId>(['wheel', 'hurdles', 'easel', 'bubbles', 'fish', 'cups', 'wand', 'laser', 'ball', 'mouse', 'hide']);
/** It looks at what it does. */
const DOWN: ReadonlySet<Activity> = new Set<Activity>(['drink', 'dig']);
/** Screens wider than this, as width to height, show more of the flat instead of a bigger kitten. */
const NARROW = 0.62;
const WATCH: Shot = { x: 0, y: 0.86, z: -0.1, width: 2.1, tilt: 0.2 };

/** Puts the player's finger, the kitten's mind and its body together. */
export class Play {
  readonly mind: Resident;
  readonly world: World;
  readonly toybox: Toybox;
  readonly care: Care;
  private readonly garden: Garden;
  private readonly petals: Petals;
  private readonly wand = new Wand();
  private readonly album: Album;
  private readonly flat: Flat;
  private readonly story: Story;
  private readonly save: () => void;
  private readonly stage: Stage;
  private readonly kitten: Kitten;
  private readonly hearts: Hearts;
  private readonly puffs: Puffs;
  private readonly voice: Voice;
  private readonly hud: Hud;
  private readonly menus: Menus;
  private readonly litter: Litter;
  private readonly messes: Messes;
  private readonly robot: Robot;
  private readonly romp: Romp;
  private readonly seek: HideAndSeek;
  private readonly butterfly: Butterfly;
  private readonly bird: Bird;
  private birdIn = 25;
  private tweetIn = 0;
  private visitorIn = VISITOR_EVERY;
  private pressed = 0;
  private using: ToolId | null = null;
  /** Jumps at the toy since it came out. */
  private dustIn = 0;
  private pounces = 0;
  /** Where the player sent it. */
  private sent: StationId | null = null;
  private carrying = false;
  /** Where the finger was when it picked the kitten up. */
  private lifted: Pointer | null = null;
  private room: RoomId = 'living';
  private tool: Tool | null = null;
  private started = false;
  private dawnIn = 0;
  private prizeIn = 6;
  private saveIn = SAVE_SECONDS;
  private cuddle = 0;
  private waiting = 0;
  private finger: Pointer | null = null;
  private start: Pointer | null = null;
  private touch: { kind: Touch; point: Vector3 } | null = null;
  private wiping: MessItem | null = null;
  private moved = 0;
  private stroke = 0;
  private time = 0;
  private heartIn = 0;
  private buzzIn = 0;
  private curious = 0;
  private pan = 0;
  private posing: RoomId | null = null;
  private presented: { prop: PropId; left: number } | null = null;
  private chews = 0;
  private chewIn = 0;
  private noteIn = 0;
  private freeAt = 0;
  /** How fast time goes, up to 1. */
  private pace = 1;
  /** Waits until the instruction is read. */
  private afterwards: (() => void) | null = null;
  private readonly look = new Vector3(0, 1, 5);
  private readonly spot = new Vector3();
  private readonly shot: Shot = { ...WATCH };

  constructor(stage: Stage, kitten: Kitten, flat: Flat, story: Story, album: Album, save: () => void) {
    this.stage = stage;
    this.kitten = kitten;
    this.flat = flat;
    this.story = story;
    this.album = album;
    this.save = save;
    const { rng } = stage;
    const mind = this.mind = new Resident(rng, (event) => this.react(event));
    // No pranks before it has a name.
    mind.wild = story.save.name ? story.wild : 0.3;
    mind.dish = FOOD_BOWL;
    this.hearts = new Hearts(rng);
    this.puffs = new Puffs(rng);
    this.voice = new Voice(rng);
    this.litter = new Litter(rng);
    this.messes = new Messes(flat, rng);
    const bowl = new Bowl(rng);
    this.toybox = new Toybox(kitten);
    this.toybox.onHit = (thing, strength) => {
      this.voice.thing(thing.id, strength);
      // The snow inside the globe flies up.
      if (thing.id === 'globe' && strength > 0.3) this.puffs.spawn(new Vector3(thing.x, thing.y + 0.06, thing.z), { color: '#fbfdff', count: Math.round(strength * 10), size: 0.01, up: 0.45, speed: 0.25, gravity: 0.6, spread: 0.08, lasts: 1.1 });
    };
    if (flat.shelf) flat.shelf.onThud = () => this.voice.thud();
    this.toybox.get('mug').place = 'table';
    for (const id of story.owned) this.toybox.get(id).place = story.save.basket.includes(id) ? 'basket' : 'floor';
    mind.things = this.toybox.things;
    mind.shun = this.messes.patches;
    stage.scene.add(kitten.group, this.wand.group, bowl.group, this.hearts.group, this.puffs.mesh, this.toybox.group, this.litter.group, this.messes.group);
    this.hud = new Hud({
      use: (id) => this.use(id),
      // The tabs come back under the finger that has just pressed the button.
      go: (room) => this.time > this.freeAt && this.go(room),
      needs: () => {
        this.menus.profile(story);
      },
      shop: () => {
        track('funnel', { s: 'shop' });
        this.menus.shop();
      },
      camera: () => this.photograph(),
      help: () => this.explain(this.tool?.guide ?? 'hide'),
      answer: (reaction) => this.choose(reaction),
      snap: () => this.tool?.snap?.(),
      finish: () => this.finish(),
    });
    this.world = {
      stage, flat, mind, kitten, hud: this.hud, voice: this.voice, hearts: this.hearts, puffs: this.puffs, life: story.save.life!, name: story.save.name, foam: 0, hiding: false, save,
    };
    this.care = new Care(this.world, bowl, this.litter, this.messes);
    this.care.onSoiled = (mess) => {
      if (this.hud.asking) return;
      this.hud.say(...this.messes.news(mess, this.room, this.world.life.frolic));
      this.voice.thud();
    };
    this.care.onLull = () => !this.finger && !this.touch && !this.carrying && !this.wiping && this.menus.askCalls(story);
    this.care.onHome = (news) => {
      if (this.story.today?.reaction === null) this.greet(news[0]);
      else this.hud.say(...news, 8);
    };
    this.care.onFound = () => {
      this.tell(tx.found);
      this.puffs.spawn(this.kitten.headPoint(), { color: '#ff8fa0', count: 10, size: 0.02, up: 1, lasts: 1 });
      haptics.success();
    };
    this.care.onTaller = () => {
      const { kitten, hearts, puffs, voice, world } = this;
      this.tell(tx.taller(world.name, height(world.life)));
      for (let i = 0; i < 5; i++) hearts.spawn(kitten.headPoint());
      puffs.spawn(kitten.headPoint(), { color: '#ffd76a', count: 16, size: 0.02, up: 1.2, lasts: 1.1 });
      kitten.bounce(1.1);
      voice.jingle();
      haptics.success();
      this.save();
    };
    this.robot = new Robot(flat);
    this.romp = new Romp(this.world, this.messes, (mess) => this.broke(mess));
    this.garden = new Garden(flat, this.puffs);
    this.petals = new Petals(this.world);
    this.garden.sync(this.world.life.garden);
    this.seek = new HideAndSeek(this.world);
    this.butterfly = new Butterfly(rng);
    this.bird = new Bird(rng);
    stage.scene.add(this.butterfly.group, this.bird.group);
    void flat.dress(this.world.life);
    this.packToys();
    this.menus = new Menus(this.world, {
      work: (tool) => {
        this.using = null;
        this.begin(tool);
      },
      playful: () => this.playful() && this.free(),
      served: (food) => this.feed(food),
      trick: (trick) => this.teach(trick),
      room: () => this.room,
      go: (room, tip) => this.go(room, tip),
      present: (prop) => this.present(prop),
      photo: (photo) => this.showPhoto(photo),
      camera: () => this.photograph(),
      explain: (guide) => this.explain(guide),
      introduce: (guide, then) => this.introduce(guide, then),
      unpacked: () => this.packToys(),
    }, album);
    void flat.pin(album.latest?.src ?? null);
    void flat.hang(album.painting?.src ?? null);
    stage.onPointer = (kind, pointer) => this.point(kind, pointer);
    stage.onUpdate = (dt) => this.update(dt);
    this.refreshBasket();
    flat.setHour(new Date());
    this.update(1 / 60);
  }

  /** The game came to the front. */
  visit(): void {
    const cold = !this.started;
    this.started = true;
    // A purchase that waited for a parent may have been confirmed while the game was in the background.
    this.checkPacks();
    this.world.name = this.story.save.name;
    this.flat.setHour(new Date());
    const gone = (Date.now() - this.world.life.at) / 3_600_000;
    const news = this.care.catchUp();
    // What it does now depends on how it feels after these hours, not before them.
    this.care.feel();
    // Not the first start of a new kitten: nobody was away from it yet.
    if (this.story.save.days.length) trackReturn(gone, { mood: this.mind.mood, away: this.care.away, ill: Boolean(this.world.life.ill), news: news.length, ...(cold ? { cold } : {}) });
    // It is at the vet now: what was open here is out of date.
    if (this.care.away) this.clear();
    const morning = this.dawn();
    this.save();
    callBack(this.story);
    // Right after the start, a gift that nobody has answered yet is brought again.
    if (this.care.returning) return;
    if (morning || (this.story.today?.reaction === null && !this.mind.gift)) this.greet(gone > LONG_AWAY ? tx.missed[this.mind.mood === 'offended' ? 'offended' : 'fond'](this.world.name) : undefined);
    else if (news.length) this.hud.say(...this.messes.news(news.find((mess) => mess !== this.world.life.frolic) ?? news[0]!, this.room, this.world.life.frolic));
    else if (gone >= AWAY) this.welcome();
  }

  /** After a few hours it comes running, with a button it has found. */
  private welcome(): void {
    const { mind, kitten, hearts, voice, puffs, hud, world } = this;
    if (this.care.away || mind.asleep || mind.mood === 'offended' || mind.mood === 'sick' || hud.asking) return;
    const button = find(world.life);
    this.save();
    this.clear();
    if (mind.ground > 0) mind.leave();
    mind.call({ x: mind.base, z: 0.4 });
    voice.trill();
    haptics.success();
    for (let i = 0; i < 4; i++) hearts.spawn(kitten.headPoint());
    if (button) puffs.spawn(kitten.headPoint(), { color: '#ff8fa0', count: 10, size: 0.02, up: 1, lasts: 1 });
    const tale = tx.meanwhile[this.stage.rng.int(0, tx.meanwhile.length - 1)]!;
    hud.say(tx.welcome(world.name), button ? `${tale} ${tx.onTheWay}` : tale, 7);
  }

  /** Nothing is open and no game goes on. */
  private clear(): void {
    hideGuide();
    this.afterwards = null;
    this.begin(null);
    this.seek.end(false);
    hideSheet();
    hidePhoto();
  }

  private dawn(): boolean {
    if (!this.story.visit(new Date())) return false;
    if (this.story.yesterday) this.pay();
    return true;
  }

  /** Pay comes with the new day of the story, not at midnight. */
  private pay(): void {
    payday(this.world.life, Date.now() + (this.story.save.skip * 24 - DAWN) * 3_600_000);
  }

  /** The game goes to the background. */
  leave(): void {
    if (!this.started) return;
    this.save();
    callBack(this.story);
  }

  /** The player tapped a reminder: straight to the place where the kitten needs something. */
  answerCall(about: string): void {
    this.visit();
    const room = about === 'mess' ? ROOMS.find((r) => this.messes.in(r)) : CALL_ROOMS[about];
    if (!room || this.care.away || this.care.returning || this.story.today?.reaction === null) return;
    this.clear();
    this.go(room, false);
    // The welcome has more to say.
    if (this.hud.quiet) this.tellMood();
  }

  /** Test builds only. */
  skipNight(): void {
    this.story.save.skip++;
    if (this.story.dawn(new Date())) {
      this.pay();
      this.greet();
    }
    this.save();
  }

  /** Test builds only: as if the player came back after some hours. */
  skipHours(hours: number): void {
    rewind(this.world.life, hours);
    this.visit();
  }

  /** Test builds only: the next mess, where it can be seen. */
  nextMess(): void {
    const { life } = this.world;
    const mess = MESSES[(MESSES.indexOf(life.messes.at(-1) ?? 'prints') + 1) % MESSES.length]!;
    life.messes = [mess];
    this.messes.sync(life.messes);
    this.go(this.messes.room(mess), false);
    this.care.onSoiled(mess);
  }

  /** Test builds only. */
  setWild(value: number): void {
    this.story.save.wild = value;
    this.mind.wild = this.story.wild;
    this.save();
  }

  private greet(news?: string): void {
    const { story, mind, hud, toybox } = this;
    if (this.care.away) return;
    const { gift } = story.today!;
    this.clear();
    this.presented = null;
    mind.wild = story.wild;
    mind.drop();
    for (const id of story.save.basket) toybox.get(id).place = 'basket';
    this.cuddle = this.waiting = 0;
    this.touch = null;
    this.toybox.letGo();
    mind.arrive(this.toybox.get(gift));
    const { name } = story.save;
    const before = story.yesterday?.reaction;
    hud.ask(tx.brings(name, gift), news ?? (story.today!.stolenBack ? tx.stolenBack : before ? tx.remembers[before][story.save.days.length % 3]!(name) : story.yesterday ? '' : tx.firstGift));
    this.refreshBasket();
  }

  /** The player answered today's gift. */
  private answer(reaction: Reaction): void {
    const { story } = this;
    if (!story.react(reaction)) return;
    this.hud.settle();
    count(this.world.life, 'gift');
    this.save();
    this.mind.answered();
    const first = !story.yesterday;
    if (first) this.hud.nudge('wand');
    this.hud.say(tx.answered[reaction], (first ? tx.nowPlay : tx.tomorrow)(story.save.name), 7);
    haptics.success();
  }

  /** The answer was tapped instead of shown. */
  private choose(reaction: Reaction): void {
    const { mind, toybox, story, voice, hearts, kitten, world } = this;
    const gift = story.today && toybox.get(story.today.gift);
    if (!gift || this.care.away || this.seek.on || story.today!.reaction || toybox.held) return;
    this.begin(null);
    if (reaction === 'cuddle') {
      mind.drop();
      cuddle(world.life, 0.08);
      kitten.bounce(0.8);
      voice.trill();
      for (let i = 0; i < 5; i++) hearts.spawn(kitten.headPoint());
    } else {
      if (mind.mouth === gift) mind.lose();
      if (reaction === 'play') this.toss(gift);
      else {
        gift.place = 'basket';
        story.save.basket.push(gift.id as Keepsake);
        voice.thud();
        this.refreshBasket();
      }
    }
    this.answer(reaction);
  }

  /** Packs bought on another phone, or a purchase the store confirmed later. */
  private checkPacks(): void {
    const { life } = this.world;
    void checkPacks(life).then((news) => {
      if (!news) return;
      track('funnel', { s: 'confirmed' });
      this.world.save();
      this.packToys();
      void this.flat.dress(life);
    });
  }

  /** Toys from a pack lie on the floor once it is bought, or in the basket where the player put them. */
  private packToys(): void {
    if (!has(this.world.life, 'winter') || this.toybox.things.some((thing) => thing.id === 'globe')) return;
    this.toybox.get('globe').place = this.story.save.basket.includes('globe') ? 'basket' : 'floor';
  }

  private isGift(thing: Thing | null): boolean {
    return thing !== null && thing.id === this.story.today?.gift;
  }

  private prank(worked: boolean): void {
    this.story.prank(worked);
    this.save();
  }

  /** Pranks are announced, unless the player still reads about the gift. */
  private tell([title, text]: [string, string]): void {
    if (!this.hud.asking) this.hud.say(title, text, text ? 4 : 2);
  }

  private tellMood(): void {
    this.care.feel();
    const [title, text] = tx.moods[this.mind.mood](this.world.name);
    if (!this.hud.asking) this.hud.say(title, text, 5);
  }

  go(room: RoomId, tip = true): void {
    this.presented = null;
    if (room === this.room) return;
    this.begin(null);
    if (tip) this.hud.hush();
    this.room = room;
    this.mind.follow(room);
    this.toybox.base = roomX(room);
    this.hud.setRoom(room);
    this.refreshBasket();
    this.voice.swish();
    haptics.tap();
    if (tip) this.tip(room);
  }

  /** New furniture drops into place, in sight above the shop. */
  private present(prop: PropId): void {
    const { placed, box } = this.flat.arrive(prop);
    this.presented = { prop, left: 3.4 };
    const size = box.getSize(this.spot);
    const floor = new Vector3(roomX(placed.room) + placed.x, placed.y, placed.z + size.z / 2);
    this.puffs.spawn(floor, { color: '#fff1dd', count: 16, size: 0.035, speed: 0.9, up: 0.25, gravity: 0.3, spread: 0.16, lasts: 0.8 });
    this.voice.thud();
    this.voice.jingle();
  }

  /** Said once. */
  private tip(room: RoomId): void {
    const { tips } = this.world.life;
    if (tips.includes(room) || this.mind.gift || this.seek.on) return;
    tips.push(room);
    this.hud.say(...tx.tips[room], 7);
  }

  /** The back button of the phone closes what is open. False when nothing is. */
  back(): boolean {
    if (photoOpen()) {
      hidePhoto();
      return true;
    }
    if (closeGuide() || dismissSheet()) return true;
    if (!this.tool && !this.seek.on) return false;
    this.finish();
    return true;
  }

  private finish(): void {
    this.freeAt = this.time + 0.5;
    if (!this.seek.on) return this.begin(null);
    this.seek.end(false);
    this.tell(tx.hide.gaveUp(this.world.name));
  }

  /** Not while it is ill or at the vet. Then it says so. */
  private playful(): boolean {
    const fit = !this.care.away && this.mind.mood !== 'sick';
    if (!fit) this.tellMood();
    return fit;
  }

  /** Not with a gift in its mouth: then it waits for an answer. */
  private free(): boolean {
    if (this.gifted) this.hud.remind();
    return !this.gifted;
  }

  private get gifted(): boolean {
    const { gift, mouth } = this.mind;
    return Boolean(gift) && mouth === gift;
  }

  use(id: ToolId): void {
    const { world, mind } = this;
    haptics.tap();
    // Two short games with the same toy count like one long.
    if (id !== this.using) this.pounces = 0;
    this.using = id;
    if (this.care.away && id !== 'scoop' && id !== 'lamp' && id !== 'garden') {
      track('use', { id, no: 'away' });
      return this.tellMood();
    }
    if (PLAY.has(id) && !this.playful()) return track('use', { id, no: 'mood' });
    if ((GAMES[id as GameId] || id === 'wheel' || id === 'easel') && !this.free()) return track('use', { id, no: 'busy' });
    track('use', { id });
    switch (id) {
      case 'feed': return this.menus.food();
      case 'treat': return this.treat();
      case 'tricks': return this.menus.tricks();
      case 'heal':
        this.menus.clinic();
        return this.introduce('heal');
      case 'basket': return this.emptyBasket();
      case 'ball': return this.begin(new BallGame(world, this.toybox.get('mug'), (mess) => this.broke(mess)));
      case 'hide': return this.playHide();
      case 'lamp': return this.switchLamp();
      case 'wand': return this.begin(new WandGame(world, this.wand));
      case 'laser': return this.begin(new Laser(world));
      case 'bubbles': return this.begin(new Bubbles(world));
      case 'cups': return this.begin(new ShellGame(world));
      case 'wheel': return this.begin(new Wheel(world));
      case 'hurdles': return this.race();
      case 'easel': return this.begin(new Painting(world));
      case 'clipper': return this.trim();
      case 'fish': return this.begin(new Fishing(world));
      case 'garden': return this.begin(new Gardening(world, this.garden, { seeds: (pot, news, choose) => this.menus.seeds(pot, news, choose), absence: () => (this.care.away ? 'away' : mind.mood === 'sick' ? 'sick' : this.gifted ? 'gift' : null), blossom: (plant) => this.blossom(plant), introduce: (guide, then) => this.introduce(guide, then) }));
      case 'mouse': return this.begin(new BlanketMouse(world));
      case 'scoop': return this.begin(new Scooping(world, this.litter));
      case 'wash': return this.begin(new Bathing(world));
      case 'brush': return this.begin(new Brushing(world));
    }
  }

  /** The kitten had too much fun. */
  private broke(mess: Mess): void {
    this.messes.sync(this.world.life.messes);
    this.care.onSoiled(mess);
    this.save();
  }

  private blossom(plant: PlantId): void {
    if (plant === 'dandelion') {
      const wish = wishNow(this.world.life, Date.now(), this.stage.rng);
      if (wish) this.grant(wish);
    }
    if (plant === 'balloonia') this.begin(new Balloons(this.world));
    if (plant === 'starflower') this.begin(new FallingStars(this.world));
  }

  /** Not through something that has been spilled. */
  private race(): void {
    if (this.messes.patches.some(({ z, r }) => Math.abs(z - TRACK) < r + 0.1)) return this.tell(tx.hurdles.messy);
    this.begin(new HurdleRun(this.world));
  }

  private trim(): void {
    const { blunt = 0 } = this.world.life;
    if (blunt > 24) return this.tell(tx.trimmed.short(Math.ceil(blunt / 24)));
    this.begin(new Trimming(this.world));
  }

  private begin(tool: Tool | null): void {
    if (tool) this.seek.end(false);
    this.butterfly.leave();
    if (this.carrying) this.putDown(false);
    const { hud, mind } = this;
    const last = this.tool;
    last?.stop();
    if (last) this.save();
    this.tool = tool;
    // A finger that is still down has done its work: lifting it is not a tap on what is behind the kitten.
    this.touch = this.finger = this.start = this.wiping = mind.attend = null;
    hud.setTask(tool?.hint ?? null);
    hud.carry(tool?.icon ?? null);
    hud.setCamera(tool?.snap !== undefined);
    // However it ended.
    if (last instanceof Fishing) this.scored('fish', last.rain.score, last.done);
    if (last instanceof ShellGame) this.scored('cups', last.cups.score, last.cups.over);
    if (last instanceof HurdleRun) {
      // The player goes where the run ended.
      if (!tool) this.go(roomAt(mind.pos.x), false);
      this.scored('hurdles', last.race.score, last.done);
    }
    if (last instanceof Painting && last.worthy) this.exhibit(last.picture);
    if (!tool) return;
    hud.hush();
    this.voice.pop();
    this.introduce(tool.guide);
    // The bowl can wait.
    mind.food = 0;
    if (tool.aside) mind.stepAside(tool.aside);
    if (!tool.seat) return;
    mind.quit();
    mind.leave();
    mind.call({ x: mind.base + tool.seat.x, z: tool.seat.z });
    mind.attend = { x: mind.base + tool.seat.x, z: tool.seat.z };
  }

  private feed(food: Food): void {
    const { mind, world, care } = this;
    if (!care.serve(food)) return;
    track('feed', { food, eats: willEat(world.life) });
    this.voice.pour();
    haptics.tap();
    if (willEat(world.life)) mind.fillBowl();
    else {
      mind.food = 0;
      this.tell(tx.fullBelly);
    }
    this.save();
  }

  private treat(): void {
    const { world, mind } = this;
    if (!world.life.stock.treat) return this.tell(tx.noTreats);
    if (!giveTreat(world.life)) return this.tell(tx.fullBelly);
    this.hud.toss('treat', this.onScreen(this.kitten.mouth.getWorldPosition(this.spot)));
    this.care.feel();
    mind.call({ x: mind.base, z: 0.25 });
    this.chews = 4;
    this.chewIn = 0.7;
    this.voice.meow();
    this.hearts.spawn(this.kitten.headPoint());
    this.grant('treat');
    this.save();
  }

  private teach(trick: TrickId): void {
    const { world, mind } = this;
    const { life } = world;
    const skill = life.tricks[trick] ?? 0;
    if (skill < 3 && !life.stock.treat) return this.tell(tx.noTreats);
    if (skill < 3 && !willEat(life)) return this.tell(tx.fullBelly);
    if (mind.gift && mind.mouth === mind.gift) return this.hud.remind();
    if (!mind.perform(trick)) return mind.mood === 'happy' || mind.mood === 'content' ? this.tell(tx.occupied) : this.tellMood();
    this.voice.trill();
    haptics.success();
    if (skill < 3) {
      giveTreat(life);
      life.tricks[trick] = skill + 1;
      this.chews = 2;
      this.chewIn = 2;
      const title = tx.trickNames[trick];
      this.tell(skill === 2 ? tx.trickLearned(title) : tx.trickStep(title, skill + 1));
    }
    exercise(life, EFFORT.trick);
    this.grant('trick');
    this.save();
  }

  private playHide(): void {
    if (this.mind.mood === 'sick' || this.mind.mood === 'offended') return this.tellMood();
    this.toybox.letGo();
    this.seek.start();
    this.introduce('hide');
  }

  /** The instruction comes by itself before the first time. What has a price starts only when it has been read. */
  private introduce(id: GuideId, then: (() => void) | null = null): void {
    if (this.world.life.tips.includes(`guide:${id}`)) return then?.();
    this.afterwards = then;
    this.explain(id, true);
  }

  private explain(id: GuideId, first = false): void {
    haptics.tap();
    this.voice.pop();
    showGuide(id, (this.world.life.decor.fur as CoatId | undefined) ?? 'ginger', first, () => {
      const { tips } = this.world.life;
      if (!tips.includes(`guide:${id}`)) tips.push(`guide:${id}`);
      this.save();
      // Back into the middle of a game, slowly.
      if (!first) this.pace = 0.1;
      const next = this.afterwards;
      this.afterwards = null;
      next?.();
    });
  }

  /** Waits until the game or the camera is put away. */
  private news: (() => void) | null = null;

  /** The player did something the kitten may have dreamed of. */
  private grant(id: WishId): void {
    const { world } = this;
    if (!fulfil(world.life, id, Date.now())) return;
    track('wish', { id });
    this.news = () => this.hud.say(tx.dreamCame, tx.dreamPay(WISH_PAY), 5);
    this.puffs.spawn(this.kitten.headPoint(), { color: '#ffd76a', count: 22, size: 0.022, up: 1.4, speed: 0.8, lasts: 1.2 });
    for (let i = 0; i < 3; i++) this.hearts.spawn(this.kitten.headPoint());
    this.voice.jingle();
    haptics.success();
    this.save();
  }

  private photograph(): void {
    haptics.tap();
    if (this.care.away) return this.tellMood();
    const { world, album, stage, hud, mind } = this;
    this.begin(new Photographing(world, () => {
      const photo: Photo = { at: new Date().toISOString(), day: Math.floor(age(world.life)) + 1, src: stage.snapshot(hud.framed, PHOTO_WIDTH) };
      flash();
      album.add(photo);
      void this.flat.pin(photo.src);
      this.showPhoto(photo);
      count(world.life, 'photo');
      this.grant('photo');
    }));
    // On the floor it turns to the camera. Asleep, on the furniture or sulking, it is photographed as it is.
    if (mind.ground === 0 && !mind.occupied && !mind.asleep && mind.mood !== 'offended') mind.attend = { x: clamp(mind.pos.x, mind.base - 0.9, mind.base + 0.9), z: mind.pos.z };
  }

  /** The painting gets a place in the living room, and may be sent to somebody. */
  private exhibit(src: string): void {
    const { album, flat, world } = this;
    const before = album.painting;
    const painting: Photo = { at: new Date().toISOString(), day: Math.floor(age(world.life)) + 1, src };
    album.hang(painting);
    void flat.hang(src);
    this.cheer();
    cuddle(world.life, 0.05);
    this.grant('easel');
    this.news ??= () => this.hud.say(...tx.painted, 5, ICONS.easel);
    showPhoto(painting, world.name, () => {
      // The one before gets its place back.
      this.news = null;
      album.hang(before);
      void flat.hang(before?.src ?? null);
    });
  }

  private showPhoto(photo: Photo): void {
    const { album, flat, world } = this;
    showPhoto(photo, world.name, () => {
      album.remove(photo);
      void flat.pin(album.latest?.src ?? null);
    });
  }

  /** A long goal is reached. Other news first. */
  private celebrate(): void {
    const { world, hud, kitten, puffs, voice } = this;
    if (!this.started || !world.name || !hud.quiet || this.tool || this.seek.on || this.care.away || sheetHeight() > 0 || photoOpen() || this.touch || this.toybox.held) return;
    if (this.feast()) return;
    const won = award(world.life);
    if (!won) return;
    const { id, pay } = won;
    hud.say(tx.newSticker(tx.sticker[id][0]), tx.dreamPay(pay), 5, STICKERS[id].icon);
    for (const color of ['#ff8fa0', '#ffd76a', '#7fc8bd']) puffs.spawn(kitten.headPoint(), { color, count: 14, size: 0.022, up: 1.6, speed: 0.9, lasts: 1.4 });
    voice.jingle();
    haptics.success();
    this.save();
  }

  /** A present on a special day. */
  private feast(): boolean {
    const { save } = this.story;
    const today = this.story.today?.date;
    const { life } = this.world;
    const due = today && holiday(today, life, save.feasts);
    if (!due) return false;
    const { id } = due;
    save.feasts.push(due.key);
    const { hat, piece, buttons } = unwrap(life, id);
    const [title, text] = tx.holidays[id](this.world.name);
    const shown = () => {
      this.hud.say(title, buttons ? `${text} ${tx.dreamPay(buttons)}` : text, 8, hat ? `shop/hat-${hat}` : `shop/${piece}`);
      for (const color of ['#ff8fa0', '#ffd76a', '#7fc8bd', '#ffffff']) this.puffs.spawn(this.kitten.headPoint(), { color, count: 16, size: 0.024, up: 1.7, speed: 1, lasts: 1.6 });
      this.voice.jingle();
      haptics.success();
    };
    void this.flat.dress(life).then(() => {
      if (piece) this.present(FURNITURE[piece].slot);
      shown();
    });
    this.save();
    return true;
  }

  private switchLamp(): void {
    this.flat.lit = !this.flat.lit;
    this.hud.setOn('lamp', !this.flat.lit);
    this.voice.pop();
    if (!this.flat.lit) this.mind.goUse('cat-bed', 60);
  }

  private toss(thing: Thing): void {
    const { mind, stage } = this;
    const way = stage.rng.range(-0.4, 0.4);
    Object.assign(thing, { place: 'floor', x: mind.base - way, y: 0.5, z: 0.6, vx: way * 1.8, vy: 1.6, vz: -1 });
    this.voice.swish();
    mind.chase(thing);
  }

  private emptyBasket(): void {
    const { basket } = this.story.save;
    if (basket.length === 0) return this.tell(tx.emptyBasket);
    const { base, pos } = this.mind;
    basket.splice(0).forEach((id, i) => {
      // On both sides of the kitten, not on its head.
      const x = pos.x + (i % 2 ? 1 : -1) * (0.36 + ((i >> 1) % 4) * 0.2);
      Object.assign(this.toybox.get(id), { place: 'floor', x: Math.min(base + 1.2, Math.max(base - 1.2, x)), y: 0.5 + i * 0.12, z: 0.5, vx: 0, vy: 0.5, vz: -0.6 });
    });
    this.voice.pop();
    this.refreshBasket();
    this.save();
  }

  private refreshBasket(over = false): void {
    this.hud.setBasket(over ? 'over' : this.toybox.held ? 'open' : 'idle', this.story.save.basket.length);
  }

  private point(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    const { tool } = this;
    const ray = this.stage.raycaster;
    if (tool?.point) {
      tool.point(kind, pointer);
      this.hud.moveHand(kind === 'up' ? null : this.css(pointer), tool.progress);
      return;
    }
    ray.setFromCamera(pointer.ndc, this.stage.camera);
    if (this.toybox.held) return this.dragThing(kind, pointer);
    if (kind === 'up') return this.lift(pointer);
    const hit = this.care.away || this.seek.on ? null : this.kitten.hit(ray.ray);
    if (kind === 'down') {
      this.presented = null;
      this.start = this.finger = pointer;
      this.moved = 0;
      const thing = tool ? null : this.toybox.under(ray.ray, hit?.distance ?? Infinity);
      if (thing) {
        this.start = this.finger = null;
        this.toybox.grab(thing, ray.ray);
        this.voice.thing(thing.id, 0.5);
        haptics.tap();
        return this.refreshBasket();
      }
      if (hit) {
        this.touch = { kind: hit.touch, point: hit.point };
        this.kitten.bounce(0.35);
        if (this.mind.stuck) {
          this.mind.leave();
          this.hud.hush();
        }
        return haptics.tap();
      }
      this.wiping = tool ? null : this.messes.under(ray.ray);
      return;
    }
    if (!this.finger) return;
    if (this.carrying) {
      this.finger = pointer;
      return;
    }
    const travel = Math.hypot(pointer.x - this.finger.x, pointer.y - this.finger.y);
    this.finger = pointer;
    if (this.wiping) {
      // A finger that rubs the mess means the same as a tap.
      if (Math.hypot(pointer.x - this.start!.x, pointer.y - this.start!.y) > 26) this.tidyUp(this.wiping);
      return;
    }
    if (!hit) {
      // A finger that slides off the fur stops petting, but may come back without lifting.
      const petted = this.touch !== null || this.moved > 0;
      this.touch = null;
      if (!tool && !petted) this.pan = clamp((this.start!.x - pointer.x) / 420, -1.1, 1.1);
      return;
    }
    const step = this.touch ? hit.point.distanceTo(this.touch.point) : 0;
    this.moved += step;
    this.stroke = Math.max(this.stroke, Math.min(2, step * 45));
    // One stroke keeps its meaning while it slides over small parts such as the nose.
    const kindNow = this.touch && (hit.touch === 'nose' || hit.touch === 'paw') ? this.touch.kind : hit.touch;
    if (this.pan === 0) this.touch = { kind: kindNow, point: hit.point };
  }

  /** The finger goes up: a tap, a swipe to the next room, or the end of petting. */
  private lift(pointer: Pointer): void {
    const { start, mind } = this;
    if (this.carrying) {
      this.finger = this.start = this.touch = null;
      return this.putDown(Math.hypot(pointer.x - this.lifted!.x, pointer.y - this.lifted!.y) > CARRIED);
    }
    if (this.wiping) return this.tidyUp(this.wiping);
    const petted = this.touch !== null || this.moved > 0;
    if (this.touch && this.moved < 0.06 && this.touch.kind === 'nose') this.boop();
    this.finger = this.start = this.touch = this.wiping = null;
    this.pan = 0;
    this.hud.carry(this.tool?.icon ?? null);
    if (!start || petted || this.tool) return;
    const dx = pointer.x - start.x;
    if (Math.abs(dx) > SWIPE) {
      const next = ROOMS[ROOMS.indexOf(this.room) - Math.sign(dx)];
      if (next) this.go(next);
      return;
    }
    if (Math.hypot(dx, pointer.y - start.y) > 30) return;
    const { ray } = this.stage.raycaster;
    const prop = this.flat.under(ray);
    if (this.seek.on) {
      if (!this.seek.look(prop, this.kitten.hit(ray) !== null)) return;
      count(this.world.life, 'hide');
      this.grant('hide');
      return;
    }
    if (prop === 'litter-box') return this.use('scoop');
    if (prop === 'bathtub') return this.use('wash');
    const pot = POTS.indexOf(prop as (typeof POTS)[number]);
    if (prop === 'watering-can' || pot >= 0) {
      this.use('garden');
      const tool = this.tool as Tool | null;
      if (pot < 0 || !(tool instanceof Gardening)) return;
      if (explaining()) this.afterwards = () => tool.visit(pot);
      else tool.visit(pot);
      return;
    }
    const station = this.stationAt(prop);
    if (station && !mind.closed.has(station) && !mind.busy && mind.mood !== 'offended') {
      this.voice.pop();
      this.sent = station;
      if (mind.station === station) this.grant(station as WishId);
      return mind.goUse(station);
    }
    if (!ray.intersectPlane(FLOOR_PLANE, this.spot)) return;
    mind.call({ x: this.spot.x, z: this.spot.z });
    this.curious = 1.5;
    this.look.copy(this.spot);
  }

  private stationAt(prop: PropId | null): StationId | null {
    // The piano stands where the aquarium would.
    if (prop === 'aquarium' && this.world.life.decor.aquarium === 'piano') return 'piano';
    return (prop && TAPPED[prop]) ?? null;
  }

  /** Messes are easy to overlook on a colourful rug. */
  private pointOut(): void {
    const { hud, messes, room } = this;
    const free = this.started && this.world.name !== '' && !this.tool && !this.seek.on && !this.carrying && !this.toybox.held;
    const shown: string[] = [];
    if (free) {
      for (const [item, icon] of messes.signs(room)) {
        shown.push(item.mess);
        hud.sign(item.mess, icon, this.onScreen(this.spot.copy(item.at).setY(item.at.y + 0.34)), () => this.tidyUp(item));
      }
    }
    hud.keepSigns(shown);
  }

  /** The camera comes close and the hands get to work. */
  private tidyUp(item: MessItem): void {
    this.using = null;
    this.begin(new Chore(this.world, item, () => {
      const { life } = this.world;
      tidy(life, item.mess);
      count(life, 'tidy');
      // An illness is no way to earn.
      if (item.mess !== 'vomit' || !life.ill) life.buttons++;
      this.messes.sync(life.messes);
      for (const color of ['#ffd76a', '#ffffff', '#ff9fb0', '#8fdcd0']) this.puffs.spawn(item.at, { color, count: 15, size: 0.024, up: 1.9, speed: 1, spread: 0.22, lasts: 1.2 });
      if (!this.care.away && !this.mind.asleep && this.mind.mood !== 'sick') this.cheer();
      this.voice.jingle();
      haptics.success();
      this.save();
    }));
  }

  private css(pointer: Pointer): Point {
    const scale = innerWidth / this.stage.view.width;
    return { x: pointer.x * scale, y: pointer.y * scale };
  }

  private dragThing(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    const { toybox, mind, hud } = this;
    const thing = toybox.held!;
    const { ray } = this.stage.raycaster;
    const { x, y } = this.css(pointer);
    const over = thing.place === 'hand' && thing.id !== 'mug' && hud.inBasket(x, y);
    if (kind !== 'up') {
      const hit = this.kitten.hit(ray);
      toybox.drag(ray, hit?.touch === 'head' && mind.activity !== 'walk' && !this.care.away);
      // It holds on for a moment: tug of war.
      if (thing.place === 'mouth' && toybox.pull > 0.12 + mind.wild * 0.1) {
        mind.lose();
        thing.place = 'hand';
        this.kitten.bounce(1);
        this.voice.pop();
        haptics.hit();
      }
      return this.refreshBasket(over);
    }
    // A quick flick pulls it out too.
    if (thing.place === 'mouth' && toybox.pull > 0.12) {
      mind.lose();
      thing.place = 'hand';
    }
    const dropped = toybox.release()!;
    if (over) {
      thing.place = 'basket';
      this.story.save.basket.push(thing.id as Keepsake);
      this.voice.thud();
      haptics.hit();
      if (this.isGift(thing)) this.answer('take');
      this.save();
    } else if (dropped.onHead) {
      this.kitten.bounce(0.8);
      this.hearts.spawn(this.kitten.headPoint());
      this.voice.meow();
      if (this.isGift(thing)) this.answer('play');
    } else if (thing.place === 'floor' && (dropped.speed > 0.5 || dropped.from === 'mouth')) mind.chase(thing);
    this.refreshBasket();
  }

  private boop(): void {
    this.mind.boop();
    this.kitten.boop();
    this.voice.pop();
    haptics.hit();
  }

  /** A leap at the toy, caught or not. Climbing down from the sofa is no play. */
  private pounced(): void {
    if (!this.tool || !this.using || ++this.pounces < POUNCES) return;
    this.pounces = 0;
    this.grant(this.using as WishId);
  }

  private react(event: MindEvent): void {
    const { mind, world } = this;
    switch (event) {
      case 'munch':
        this.kitten.munch();
        this.voice.munch();
        return haptics.tap();
      case 'leap':
        this.kitten.bounce(-0.8);
        return this.voice.swish();
      case 'stunt':
      case 'land':
        this.kitten.bounce(1.6);
        this.voice.thud();
        if (event === 'stunt') this.pounced();
        else if (this.tool) exercise(world.life, EFFORT.land * (this.tool.vigour ?? 1));
        return haptics.hit();
      case 'crash':
        // Too fast for the turn, into whatever stands there.
        return crash(world, mind.pos.x > mind.base ? 'cat-tree' : 'carton', Math.sign(mind.pos.x - mind.base));
      case 'miss':
        return this.pounced();
      case 'catch':
        this.pounced();
        this.voice.jingle();
        this.hearts.spawn(this.kitten.headPoint());
        exercise(world.life, EFFORT.catch * (this.tool?.vigour ?? 1));
        count(world.life, 'catch');
        return haptics.success();
      case 'offer':
        this.voice.meow(0.5);
        return this.kitten.meow();
      case 'fetched':
        this.hearts.spawn(this.kitten.headPoint());
        exercise(world.life, EFFORT.fetched);
        if (this.isGift(mind.mouth)) this.answer('play');
        return haptics.success();
      case 'pick':
        this.kitten.munch();
        return haptics.tap();
      case 'steal':
        this.tell(tx.pranks.steal);
        return this.voice.trill();
      case 'dodge':
        this.kitten.bounce(-0.8);
        this.voice.swish();
        return haptics.tap();
      case 'shove':
        this.voice.thing('mug', 0.4);
        this.tell(tx.pranks.push);
        return haptics.tap();
      case 'topple':
        this.prank(true);
        this.kitten.bounce(0.6);
        this.tell(tx.pranks.topple);
        this.voice.swish();
        return haptics.heavy();
      case 'escaped':
        this.prank(true);
        return this.tell(tx.pranks.escaped);
      case 'stopped':
      case 'caught':
        this.prank(false);
        this.kitten.boop();
        this.voice.meow();
        this.tell(tx.pranks[event]);
        return haptics.hit();
      case 'use':
        if (mind.wrecking && this.sent !== mind.station) this.tell(mind.station === 'counter' ? tx.onCounter : tx.wrecking);
        if (this.sent && mind.station === this.sent) this.grant(this.sent as WishId);
        this.sent = null;
        return;
      case 'left':
        return mind.done ? this.care.left(mind.done) : undefined;
      case 'stuck':
        this.kitten.boop();
        this.voice.meow();
        return this.tell(tx.stuck);
      case 'refuse':
        this.voice.thud();
        return this.tell(mind.mood === 'offended' ? tx.moods.offended() : tx.heavy);
      case 'ask':
        this.hud.think('bowl');
        this.kitten.meow();
        return this.voice.meow();
      case 'sneeze':
        return this.care.ail();
      case 'greet':
      case 'wake':
      case 'finished-food':
      case 'annoyed':
        this.kitten.meow();
        this.voice.meow();
        if (event === 'finished-food' && world.life.bowl.kind === 'wet') this.grant('wet');
        if (event === 'finished-food') for (let i = 0; i < 3; i++) this.hearts.spawn(this.kitten.headPoint());
        return;
    }
  }

  private update(dt: number): void {
    // Nothing falls, runs or grows tired while somebody reads the instruction.
    if (explaining()) return this.purr(dt);
    this.pace = Math.min(1, this.pace + dt * 0.8);
    dt *= this.pace;
    this.time += dt;
    this.stroke = damp(this.stroke, 0, 5, dt);
    const { mind, wand, world } = this;
    const { away } = this.care;
    if (away && this.tool && !this.tool.alone) this.begin(null);
    const { tool } = this;
    this.feel();
    const visitor = this.visitor(dt);
    const toy = tool ? tool.update(dt) : visitor;
    this.romp.update(dt, this.started && world.name !== '' && !tool && !this.seek.on && !away && !this.toybox.held && !this.carrying && !this.hud.asking && sheetHeight() === 0 && !photoOpen(), this.touch !== null, this.room);
    const seen = this.watchBird(dt);
    this.work(dt);
    const busy = tool !== null || this.toybox.held !== null || away;
    this.flat.ajar = mind.station === 'wardrobe' ? 1 : 0;
    this.garden.update(dt);
    this.petals.update(dt);
    this.robot.update(dt, mind);
    this.care.before(busy || this.seek.on);
    this.pose();
    const { food } = mind;
    if (!away && !this.seek.hidden) mind.update(dt, { touch: this.touch?.kind ?? null, stroke: this.stroke, toy });
    if (!away && !this.seek.on) mind.hurry(this.shot.x, this.shot.width * 0.55 * Math.max(1, this.stage.camera.aspect / NARROW) + 0.8);
    this.seek.update(dt);
    this.care.after(dt, food, busy || this.seek.on);
    this.pickUp(dt);
    this.live(dt);
    const caught = mind.holding ? this.spot.set(mind.pos.x, mind.pos.y + 0.17, mind.pos.z + 0.47) : null;
    wand.update(dt, caught);
    this.aim(dt, toy, seen);
    this.kitten.update(dt, mind, { look: this.look, touch: this.touch });
    this.toybox.update(dt, mind);
    if (this.news && !tool && !photoOpen()) {
      this.news();
      this.news = null;
    }
    this.hud.waits = away || this.seek.on;
    this.hud.update(dt);
    this.hearts.update(dt);
    this.puffs.update(dt);
    this.purr(dt);
    this.film(dt);
    this.hud.placeBubble(this.onScreen(this.kitten.headPoint()));
    this.pointOut();
    this.flat.update(dt, this.shot.x);
  }

  /** It comes to show itself while a tall sheet of cards covers the room: there may be new clothes. */
  private pose(): void {
    const { mind } = this;
    const posing = !this.tool && sheetHeight() > 0.5 ? this.room : null;
    if (posing === this.posing) return;
    this.posing = posing;
    if (this.tool) return;
    mind.attend = null;
    if (!posing || this.seek.on || this.care.away || mind.asleep || mind.mood === 'offended') return;
    mind.leave();
    mind.attend = { x: mind.base, z: 0.1 };
  }

  /** In the mood for a visitor. */
  private get keen(): boolean {
    const { mood } = this.mind;
    return this.flat.lit && (mood === 'content' || mood === 'happy' || mood === 'bored');
  }

  /** A bird at the window. The kitten stares at it and goes to the seat, if it has one there. */
  private watchBird(dt: number): Vector3 | null {
    const { mind, bird, flat, room, stage } = this;
    const calm = !this.tool && !this.seek.on && !this.care.away && !mind.busy && !mind.asleep && this.keen;
    this.birdIn -= dt;
    if (this.birdIn < 0) {
      this.birdIn = VISITOR_EVERY * stage.rng.range(1, 2.4);
      const sill = calm ? flat.sill(room) : null;
      if (sill) {
        bird.come(sill);
        this.tweetIn = 0.8;
        if (room === 'bedroom' && !mind.heavy && !mind.closed.has('window-seat')) mind.goUse('window-seat');
      }
    }
    const at = bird.update(dt);
    if (!at || !bird.here) return null;
    this.tweetIn -= dt;
    if (this.tweetIn < 0) {
      this.tweetIn = stage.rng.range(2.5, 6);
      this.voice.tweet();
    }
    // A cat right behind the glass, a game or another room: it flies away.
    if (this.tool || roomAt(at.x) !== room || (mind.ground > 1.2 && mind.time > 5 && Math.abs(mind.pos.x - at.x) < 1)) bird.scare();
    return calm || mind.station === 'window-seat' ? at : null;
  }

  /** A butterfly, when the kitten has nothing better to do. */
  private visitor(dt: number): ToySense | null {
    const { mind, butterfly } = this;
    this.visitorIn -= dt;
    if (this.visitorIn < 0 && !this.tool && !this.seek.on) {
      this.visitorIn = VISITOR_EVERY * this.stage.rng.range(0.8, 2);
      if (!mind.busy && !mind.asleep && this.keen) butterfly.come(mind.base, this.flat.dark);
    }
    const sense = butterfly.update(dt);
    if (mind.holding && !this.tool) {
      mind.holding = false;
      butterfly.dodge();
    }
    return this.romp.on || this.touch || this.carrying || this.seek.on || mind.mouth || mind.occupied || mind.food > 0 ? null : sense;
  }

  /** A finger that rests on the kitten lifts it. Let go over furniture, it stays there. */
  private pickUp(dt: number): void {
    const { finger, mind, stage } = this;
    if (!this.carrying) {
      const { start } = this;
      const still = start && finger && Math.hypot(start.x - finger.x, start.y - finger.y) < 16;
      this.pressed = this.touch && !this.tool && still && !mind.mouth && mind.activity !== 'leap' ? this.pressed + dt : 0;
      if (this.pressed < LIFT_AFTER) return;
      this.carrying = true;
      this.lifted = finger;
      this.touch = null;
      this.kitten.bounce(1.2);
      this.kitten.meow();
      this.voice.trill();
      haptics.heavy();
    }
    if (!finger) return;
    stage.raycaster.setFromCamera(finger.ndc, stage.camera);
    if (!stage.raycaster.ray.intersectPlane(CARRY_PLANE, this.spot)) return;
    const { pos } = mind;
    mind.carry(damp(pos.x, clamp(this.spot.x, mind.base - 1.3, mind.base + 1.3), 14, dt), damp(pos.y, clamp(this.spot.y - 0.62, 0.05, 1.7), 14, dt), damp(pos.z, 0.2, 8, dt));
  }

  /** Onto the furniture, when the finger carried it there. */
  private putDown(onto: boolean): void {
    const { mind } = this;
    this.carrying = false;
    this.pressed = 0;
    const prop = onto ? this.flat.under(this.stage.raycaster.ray) : null;
    this.sent = prop === 'bathtub' ? 'tub' : this.stationAt(prop);
    mind.put(this.sent);
    if (prop === 'bathtub') this.begin(new Bathing(this.world));
  }

  /** The tool in the player's hand works while it rubs the fur. */
  private work(dt: number): void {
    const { tool, hud, touch } = this;
    if (!tool) return;
    if (touch && tool.rub) tool.rub(dt, { kind: touch.kind, point: touch.point, speed: this.stroke });
    if (tool !== this.tool) return;
    hud.setTask(tool.hint);
    if (!tool.point) hud.hold(tool.icon ?? null, this.finger && this.css(this.finger), tool.progress ?? 0);
    if (!tool.done) return;
    this.begin(null);
    if (tool instanceof Wheel) {
      this.cheer();
      this.hud.say(...tx.wheel.done(this.world.name), 5, ICONS.wheel);
      return;
    }
    if (tool instanceof Trimming) {
      this.cheer();
      this.hud.say(...tx.trimmed.done(BLUNT_HOURS / 24), 5, ICONS.clipper);
      return;
    }
    if (!(tool instanceof Bathing || tool instanceof Brushing)) return;
    this.cheer();
    count(this.world.life, tool instanceof Bathing ? 'bath' : 'brush');
    if (tool instanceof Brushing) this.grant('brush');
  }

  /** A game with a result has ended, by itself or because the player has had enough. */
  private scored(game: GameId, score: number, played: boolean): void {
    if (!score && !played) return;
    const { life } = this.world;
    const { buttons, best, record } = reward(life, game, score);
    track('round', { g: game, score, done: played, ...(record ? { record: true } : {}) });
    const [title, text] = tx.scored(score, best, record);
    if (game === 'fish') count(life, 'fish', score);
    exercise(life, Math.min(0.5, (score / GAMES[game]) * 0.17));
    if (!this.care.away) this.cheer();
    if (record) haptics.success();
    this.hud.say(title, [text, buttons ? tx.dreamPay(buttons) : ''].filter(Boolean).join(' · '), 6, ICONS[game]);
    if (score) this.grant(game);
    this.save();
  }

  /** Freshly combed, washed or treated: pleased with itself. */
  private cheer(): void {
    const { mind, hearts, voice, kitten } = this;
    if (!this.tool) mind.perform('jump');
    kitten.bounce(1);
    voice.trill();
    for (let i = 0; i < 4; i++) hearts.spawn(kitten.headPoint());
  }

  /** The day goes on: a new morning may come while the game is open. */
  private live(dt: number): void {
    const { mind, story, world } = this;
    this.dustIn -= dt;
    if (mind.drift > 0.5 && this.dustIn < 0) {
      this.dustIn = 0.06;
      this.puffs.spawn(this.spot.set(mind.pos.x, 0.06, mind.pos.z + 0.1), { color: '#fff1dd', count: 2, size: 0.026, up: 0.35, speed: 0.4, spread: 0.1, gravity: 0.4, lasts: 0.5 });
    }
    if ((this.prizeIn -= dt) < 0) {
      this.prizeIn = 2;
      this.celebrate();
    }
    this.dawnIn -= dt;
    if (this.dawnIn < 0) {
      this.dawnIn = DAWN_CHECK_SECONDS;
      this.flat.setHour(new Date());
      if (this.started && this.dawn()) {
        this.greet();
        this.save();
      }
    }
    if (this.started && (this.saveIn -= dt) < 0) {
      this.saveIn = SAVE_SECONDS;
      this.save();
    }
    if (this.chews > 0 && (this.chewIn -= dt) < 0) {
      this.chews--;
      this.chewIn = 0.3;
      this.kitten.munch();
      this.voice.munch();
    }
    if (mind.station === 'piano' && mind.activity === 'knead' && (this.noteIn -= dt) < 0) {
      this.noteIn = this.stage.rng.pick([0.22, 0.22, 0.44]);
      const key = this.stage.rng.int(0, 7);
      this.voice.note(key);
      this.flat.press(key);
    }
    if (this.touch && !this.tool) cuddle(world.life, dt * (PETTING.touch + mind.bliss * PETTING.bliss));
    const asking = mind.gift !== null && mind.mouth === mind.gift;
    this.waiting = asking && !this.tool && !this.finger && !this.toybox.held && mind.speed < 0.05 ? this.waiting + dt : 0;
    // Only the very first gift needs a lesson.
    this.hud.showGesture(this.waiting > GESTURE_AFTER && !story.yesterday ? this.onScreen(this.kitten.mouth.getWorldPosition(this.spot)) : null);
    if (!asking || !this.touch || this.tool || this.touch.kind === 'tail') return;
    this.cuddle += dt;
    this.hud.setCuddle(this.cuddle / CUDDLE_SECONDS);
    if (this.cuddle < CUDDLE_SECONDS) return;
    this.answer('cuddle');
    mind.drop();
  }

  private onScreen(point: Vector3): Point {
    point.project(this.stage.camera);
    return { x: ((point.x + 1) / 2) * innerWidth, y: ((1 - point.y) / 2) * innerHeight };
  }

  /** The kitten may walk away from under a finger that rests. */
  private feel(): void {
    if (!this.finger || !this.touch || this.tool?.point) return;
    const ray = this.stage.raycaster;
    ray.setFromCamera(this.finger.ndc, this.stage.camera);
    const hit = this.kitten.hit(ray.ray);
    if (hit) this.touch.point.copy(hit.point);
    else this.touch = null;
  }

  private aim(dt: number, toy: ToySense | null, seen: Vector3 | null): void {
    this.curious -= dt;
    const { mind, toybox } = this;
    if (toybox.held) this.look.lerp(toybox.hand, 1 - Math.exp(-16 * dt));
    else if (toy) this.look.lerp(this.spot.copy(toy.look ?? toy), 1 - Math.exp(-20 * dt));
    else if (this.tool?.gaze) this.look.lerp(this.tool.gaze, 1 - Math.exp(-12 * dt));
    else if (mind.food > 0) this.look.lerp(BOWL_POINT, 1 - Math.exp(-8 * dt));
    else if (DOWN.has(mind.activity)) this.look.lerp(this.spot.set(mind.pos.x + Math.sin(mind.heading) * 0.5, mind.pos.y, mind.pos.z + Math.cos(mind.heading) * 0.5), 1 - Math.exp(-8 * dt));
    else if (seen) this.look.lerp(seen, 1 - Math.exp(-6 * dt));
    else if (this.curious < 0) this.look.lerp(this.spot.copy(this.stage.camera.position), 1 - Math.exp(-5 * dt));
  }

  private purr(dt: number): void {
    const { mind } = this;
    const level = this.touch && mind.activity === 'enjoy' ? mind.bliss : mind.bliss * 0.4;
    this.voice.purr(level > 0.12 ? level : 0);
    const { music, sounds } = this.story.save;
    this.voice.play(!music ? null : this.flat.dark ? 'evening' : 'day', sounds);
    if (!this.touch || mind.bliss < 0.2) return;
    // Purring under the finger: light ticks that swell and fade like breath.
    this.buzzIn -= dt;
    if (this.buzzIn < 0 && Math.sin(this.time * 2.4) > -0.55) {
      this.buzzIn = PURR_EVERY;
      haptics.tap();
    }
    this.heartIn -= dt;
    if (this.heartIn < 0 && mind.bliss > 0.55 && this.stroke > 0.1 && !this.tool) {
      this.heartIn = 0.42;
      this.hearts.spawn(this.touch.point);
    }
  }

  /** Where the camera wants to be. */
  private frame(): Shot {
    const { mind, tool, touch } = this;
    if (tool?.shot) return tool.shot;
    if (this.presented) {
      const { placed, box } = this.flat.where(this.presented.prop);
      const size = box.getSize(this.spot);
      // What hangs from the ceiling is looked up at, the more the shorter the screen, or the message would cover it.
      const covered = sheetHeight();
      if (covered > 0.4) {
        // It fits between the top of the screen and the cards. The string of what hangs from the ceiling does not have to.
        const tall = placed.y > 1.9 ? Math.min(size.y, 0.9) : size.y;
        const width = clamp(Math.max(size.x * 1.5, tall * 2.7), 2, 4.4);
        return { x: roomX(placed.room) + placed.x * 0.9, y: box.min.y + tall / 2 - (covered / 2 - 0.05) * (width / Math.min(this.stage.camera.aspect, NARROW)), z: placed.z * 0.4, width, tilt: 0.26 };
      }
      const y = placed.y > 1.9 ? placed.y - 0.35 + clamp((this.stage.camera.aspect - 0.46) * 4, 0, 0.75) : clamp(placed.y + size.y * 0.5, 0.62, 1.2);
      return { x: roomX(placed.room) + placed.x * 0.85, y, z: placed.z * 0.4, width: clamp(Math.max(size.x, size.y * 0.62) * 1.75, 1.5, 2.6), tilt: WATCH.tilt };
    }
    const base = roomX(this.room);
    const near = roomAt(mind.pos.x) === this.room ? clamp(mind.pos.x - base, -1.2, 1.2) : 0;
    const covered = sheetHeight();
    if (covered > 0.4) {
      // The kitten stays in sight above the cards.
      const width = 2 + covered;
      return { x: base + near, y: mind.pos.y + 0.62 - (covered / 2) * (width / Math.min(this.stage.camera.aspect, NARROW)), z: 0, width, tilt: 0.26 };
    }
    const close = touch || (tool?.rub && near) ? 1 : 0;
    const meal = !close && mind.activity === 'eat' && near;
    const width = close ? 1.3 : mind.flopped ? 1.5 : meal ? 1.45 : tool ? 1.95 : WATCH.width;
    return {
      x: base + near * (close ? 0.85 : 0.6) + this.pan,
      y: close ? 0.6 + mind.pos.y : WATCH.y + (this.seek.hidden ? 0 : Math.max(0, mind.ground - 0.6) * 0.4) - (meal ? 0.22 : 0),
      z: close ? mind.pos.z * 0.7 : WATCH.z,
      width,
      tilt: WATCH.tilt,
    };
  }

  private film(dt: number): void {
    if (this.presented && (this.presented.left -= dt) < 0) this.presented = null;
    const { stage, shot } = this;
    const want = this.frame();
    const rate = want.rate ?? Math.abs(want.x - shot.x) > 1.5 ? 5 : this.pan !== 0 ? 14 : 2.6;
    for (const key of ['x', 'y', 'z', 'width', 'tilt'] as const) shot[key] = damp(shot[key], want[key], key === 'x' ? rate : 2.4, dt);
    const half = Math.tan((stage.camera.fov * Math.PI) / 360) * Math.min(stage.camera.aspect, NARROW);
    const distance = clamp(shot.width / 2 / half, 2.6, 20);
    // On short screens the buttons cover the floor, so the picture moves up.
    const y = shot.y - clamp((stage.camera.aspect - 0.47) * 1.4, 0, 0.2);
    stage.camera.position.set(shot.x, y + Math.sin(shot.tilt) * distance, shot.z + Math.cos(shot.tilt) * distance);
    stage.camera.lookAt(shot.x, y, shot.z);
  }
}

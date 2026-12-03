import { clamp, damp, haptics } from '@appslab/core';
import { Plane, Vector3 } from 'three';
import { Hud } from './hud.ts';
import type { Kitten } from './kitten/kitten.ts';
import { pl } from './locales/pl.ts';
import type { Room } from './room.ts';
import { BOWL, Mind, type MindEvent, type Touch } from './sim/mind.ts';
import type { Reaction, Story } from './sim/story.ts';
import type { GiftId, Thing } from './sim/things.ts';
import type { Pointer, Stage } from './stage.ts';
import { Bowl, Hearts, TOY_Z, Wand } from './toys.ts';
import { Toybox } from './toybox.ts';
import { Voice } from './voice.ts';

const FLOOR_PLANE = new Plane(new Vector3(0, 1, 0), 0);
const TOY_PLANE = new Plane(new Vector3(0, 0, 1), -TOY_Z);
/** Petting with the gift in the mouth counts as an answer after this long. */
const CUDDLE_SECONDS = 3.5;
/** The first gift waits this long before a hand shows how to pull it out. */
const GESTURE_AFTER = 4;
const DAWN_CHECK_SECONDS = 20;
const BOWL_POINT = new Vector3(BOWL.x, 0.1, BOWL.z);

/** Puts the player's finger, the kitten's mind and its body together. */
export class Play {
  readonly mind: Mind;
  readonly wand = new Wand();
  readonly bowl: Bowl;
  readonly toybox: Toybox;
  private readonly room: Room;
  private readonly story: Story;
  private readonly save: () => void;
  private started = false;
  private dawnIn = 0;
  private cuddle = 0;
  private waiting = 0;
  private readonly stage: Stage;
  private readonly kitten: Kitten;
  private readonly hearts: Hearts;
  private readonly voice: Voice;
  private readonly hud: Hud;
  private finger: Pointer | null = null;
  private touch: { kind: Touch; point: Vector3 } | null = null;
  private moved = 0;
  private stroke = 0;
  private time = 0;
  private heartIn = 0;
  private buzzIn = 0;
  private curious = 0;
  private readonly look = new Vector3(0, 1, 5);
  private readonly spot = new Vector3();
  private readonly focus = new Vector3(0, 0.72, 0);
  private width = 1.75;

  constructor(stage: Stage, kitten: Kitten, room: Room, story: Story, save: () => void) {
    this.stage = stage;
    this.kitten = kitten;
    this.room = room;
    this.story = story;
    this.save = save;
    this.mind = new Mind(stage.rng, (event) => this.react(event));
    this.mind.wild = story.wild;
    this.bowl = new Bowl(stage.rng);
    this.hearts = new Hearts(stage.rng);
    this.voice = new Voice(stage.rng);
    this.toybox = new Toybox(kitten);
    this.toybox.onHit = (thing, strength) => this.voice.thing(thing.id, strength);
    this.toybox.get('mug').place = 'table';
    for (const id of story.owned) this.toybox.get(id).place = story.save.basket.includes(id) ? 'basket' : 'floor';
    this.mind.things = this.toybox.things;
    stage.scene.add(kitten.group, this.wand.group, this.bowl.group, this.hearts.group, this.toybox.group);
    this.hud = new Hud({ feed: () => this.feed(), play: () => this.togglePlay(), basket: () => this.emptyBasket() });
    stage.onPointer = (kind, pointer) => this.point(kind, pointer);
    stage.onUpdate = (dt) => this.update(dt);
    this.refreshBasket();
    room.setHour(new Date());
    this.update(1 / 60);
  }

  /** The game came to the front. */
  visit(): void {
    this.started = true;
    this.room.setHour(new Date());
    const morning = this.story.visit(new Date());
    this.save();
    // Right after the start, a gift that nobody has answered yet is brought again.
    if (morning || (this.story.today?.reaction === null && !this.mind.gift)) this.greet();
  }

  /** Test builds only. */
  skipNight(): void {
    this.story.save.skip++;
    if (this.story.dawn(new Date())) this.greet();
    this.save();
  }

  /** Test builds only. */
  setWild(value: number): void {
    this.story.save.wild = value;
    this.mind.wild = this.story.wild;
    this.save();
  }

  private greet(): void {
    const { story, mind, hud } = this;
    const { gift } = story.today!;
    if (this.wand.active) this.togglePlay();
    mind.wild = story.wild;
    this.cuddle = this.waiting = 0;
    this.touch = null;
    this.toybox.letGo();
    mind.arrive(this.toybox.get(gift));
    const { name } = story.save;
    const before = story.yesterday?.reaction;
    hud.ask(pl.brings(name, gift), story.today!.stolenBack ? pl.stolenBack : before ? pl.remembers[before](name) : story.yesterday ? '' : pl.firstGift);
    this.refreshBasket();
  }

  /** The player answered today's gift. */
  private answer(reaction: Reaction): void {
    const { story } = this;
    if (!story.react(reaction)) return;
    this.save();
    this.mind.answered();
    this.hud.say(pl.answered[reaction], pl.tomorrow(story.save.name), 7);
    haptics.success();
  }

  private isGift(thing: Thing | null): boolean {
    return thing !== null && thing.id === this.story.today?.gift;
  }

  private prank(worked: boolean): void {
    this.story.prank(worked);
    this.save();
  }

  /** Pranks are announced, unless the gift still waits for an answer. */
  private tell(event: keyof typeof pl.pranks): void {
    if (this.mind.gift) return;
    const [title, text] = pl.pranks[event];
    this.hud.say(title, text, text ? 4 : 2);
  }

  private emptyBasket(): void {
    const { basket } = this.story.save;
    basket.splice(0).forEach((id, i) => {
      Object.assign(this.toybox.get(id), { place: 'floor', x: -0.3 + i * 0.2, y: 0.5 + i * 0.12, z: 0.5, vx: 0, vy: 0.5, vz: -0.6 });
    });
    this.voice.pop();
    haptics.tap();
    this.refreshBasket();
    this.save();
  }

  private refreshBasket(over = false): void {
    this.hud.setBasket(over ? 'over' : this.toybox.held ? 'open' : 'idle', this.story.save.basket.length);
  }

  feed(): void {
    if (this.wand.active) this.togglePlay();
    if (this.mind.food > 0.5) return;
    this.mind.fillBowl();
    this.bowl.fill();
    this.voice.pour();
    haptics.tap();
  }

  togglePlay(): void {
    this.touch = this.finger = null;
    this.wand.toggle();
    this.hud.setPlaying(this.wand.active);
    this.voice.pop();
    if (this.wand.active) this.voice.jingle();
    haptics.tap();
  }

  private point(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    const ray = this.stage.raycaster;
    ray.setFromCamera(pointer.ndc, this.stage.camera);
    if (this.wand.active) {
      this.finger = kind === 'up' ? null : pointer;
      if (kind !== 'up' && ray.ray.intersectPlane(TOY_PLANE, this.spot)) this.wand.hold(this.spot);
      return;
    }
    if (this.toybox.held) return this.dragThing(kind, pointer);
    if (kind === 'up') {
      if (this.touch && this.moved < 0.06 && this.touch.kind === 'nose') this.boop();
      this.finger = null;
      this.touch = null;
      return;
    }
    const hit = this.kitten.hit(ray.ray);
    if (kind === 'down') {
      const thing = this.toybox.under(ray.ray, hit?.distance ?? Infinity);
      if (thing) {
        this.toybox.grab(thing, ray.ray);
        this.voice.thing(thing.id, 0.5);
        haptics.tap();
        return this.refreshBasket();
      }
      this.finger = pointer;
      this.moved = 0;
      if (hit) {
        this.touch = { kind: hit.touch, point: hit.point };
        this.kitten.bounce(0.35);
        haptics.tap();
      } else if (ray.ray.intersectPlane(FLOOR_PLANE, this.spot)) {
        this.mind.call({ x: this.spot.x, z: this.spot.z });
        this.curious = 1.5;
        this.look.copy(this.spot);
      }
      return;
    }
    if (!this.finger) return;
    this.finger = pointer;
    if (!hit) {
      // A finger that slides off the fur stops petting, but may come back without lifting.
      this.touch = null;
      return;
    }
    const step = this.touch ? hit.point.distanceTo(this.touch.point) : 0;
    this.moved += step;
    this.stroke = Math.max(this.stroke, Math.min(2, step * 45));
    // One stroke keeps its meaning while it slides over small parts such as the nose.
    const kindNow = this.touch && (hit.touch === 'nose' || hit.touch === 'paw') ? this.touch.kind : hit.touch;
    this.touch = { kind: kindNow, point: hit.point };
  }

  private dragThing(kind: 'down' | 'move' | 'up', pointer: Pointer): void {
    const { toybox, mind, hud } = this;
    const thing = toybox.held!;
    const { ray } = this.stage.raycaster;
    const scale = innerWidth / this.stage.view.width;
    const over = thing.place === 'hand' && thing.id !== 'mug' && hud.inBasket(pointer.x * scale, pointer.y * scale);
    if (kind !== 'up') {
      const hit = this.kitten.hit(ray);
      toybox.drag(ray, hit?.touch === 'head' && mind.activity !== 'walk');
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
      this.story.save.basket.push(thing.id as GiftId);
      this.voice.thud();
      haptics.hit();
      if (this.isGift(thing)) this.answer('take');
      this.save();
    } else if (dropped.onHead) {
      this.kitten.bounce(0.8);
      this.hearts.spawn(this.headPoint());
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

  private react(event: MindEvent): void {
    const { mind } = this;
    switch (event) {
      case 'munch':
        this.kitten.munch();
        this.voice.munch();
        return haptics.tap();
      case 'leap':
        this.kitten.bounce(-0.8);
        return this.voice.swish();
      case 'land':
        this.kitten.bounce(1.6);
        this.voice.thud();
        return haptics.hit();
      case 'catch':
        this.voice.jingle();
        this.hearts.spawn(this.wand.toy);
        return haptics.success();
      case 'offer':
        this.voice.meow(0.5);
        return this.kitten.meow();
      case 'fetched':
        this.hearts.spawn(this.headPoint());
        if (this.isGift(mind.mouth)) this.answer('play');
        return haptics.success();
      case 'pick':
        this.kitten.munch();
        return haptics.tap();
      case 'steal':
        this.tell('steal');
        return this.voice.trill();
      case 'dodge':
        this.kitten.bounce(-0.8);
        this.voice.swish();
        return haptics.tap();
      case 'shove':
        this.voice.thing('mug', 0.4);
        this.tell('push');
        return haptics.tap();
      case 'topple':
        this.prank(true);
        this.kitten.bounce(0.6);
        this.tell('topple');
        this.voice.swish();
        return haptics.heavy();
      case 'escaped':
        this.prank(true);
        return this.tell('escaped');
      case 'stopped':
      case 'caught':
        this.prank(false);
        this.kitten.boop();
        this.voice.meow();
        this.tell(event);
        return haptics.hit();
      case 'greet':
      case 'wake':
      case 'finished-food':
      case 'annoyed':
        this.kitten.meow();
        this.voice.meow();
        if (event === 'finished-food') for (let i = 0; i < 3; i++) this.hearts.spawn(this.headPoint());
        return;
    }
  }

  private headPoint(): Vector3 {
    return new Vector3(this.mind.pos.x, this.mind.pos.y + 0.85, this.mind.pos.z + 0.3);
  }

  private update(dt: number): void {
    this.time += dt;
    this.stroke = damp(this.stroke, 0, 5, dt);
    const { mind, wand } = this;
    this.feel();
    mind.update(dt, {
      touch: this.touch?.kind ?? null,
      stroke: this.stroke,
      toy: wand.active ? { x: wand.toy.x, y: wand.toy.y, z: wand.toy.z, speed: wand.speed } : null,
    });
    this.live(dt);
    const caught = mind.holding ? this.spot.set(mind.pos.x, mind.pos.y + 0.17, mind.pos.z + 0.47) : null;
    wand.update(dt, caught);
    this.aim(dt);
    this.kitten.update(dt, mind, { look: this.look, touch: this.touch });
    this.toybox.update(dt, mind);
    this.bowl.update(dt, mind.food);
    this.hud.update(dt);
    this.hearts.update(dt);
    this.purr(dt);
    this.film(dt);
  }

  /** The day goes on: a new morning may come while the game is open. */
  private live(dt: number): void {
    const { mind, story } = this;
    this.dawnIn -= dt;
    if (this.dawnIn < 0) {
      this.dawnIn = DAWN_CHECK_SECONDS;
      this.room.setHour(new Date());
      if (this.started && story.dawn(new Date())) {
        this.greet();
        this.save();
      }
    }
    const asking = mind.gift !== null && mind.mouth === mind.gift;
    this.waiting = asking && !this.finger && !this.toybox.held && mind.speed < 0.05 ? this.waiting + dt : 0;
    // Only the very first gift needs a lesson.
    this.hud.showGesture(this.waiting > GESTURE_AFTER && !story.yesterday ? this.onScreen(this.kitten.mouth.getWorldPosition(this.spot)) : null);
    if (!asking || !this.touch || this.touch.kind === 'tail') return;
    this.cuddle += dt;
    this.hud.setCuddle(this.cuddle / CUDDLE_SECONDS);
    if (this.cuddle < CUDDLE_SECONDS) return;
    this.answer('cuddle');
    mind.drop();
  }

  private onScreen(point: Vector3): { x: number; y: number } {
    point.project(this.stage.camera);
    return { x: ((point.x + 1) / 2) * innerWidth, y: ((1 - point.y) / 2) * innerHeight };
  }

  /** The kitten may walk away from under a finger that rests. */
  private feel(): void {
    if (!this.finger || !this.touch || this.wand.active) return;
    const ray = this.stage.raycaster;
    ray.setFromCamera(this.finger.ndc, this.stage.camera);
    const hit = this.kitten.hit(ray.ray);
    if (hit) this.touch.point.copy(hit.point);
    else this.touch = null;
  }

  private aim(dt: number): void {
    this.curious -= dt;
    const { mind, wand, toybox } = this;
    if (toybox.held) this.look.lerp(toybox.hand, 1 - Math.exp(-16 * dt));
    else if (wand.active) this.look.lerp(wand.toy, 1 - Math.exp(-20 * dt));
    else if (mind.food > 0) this.look.lerp(BOWL_POINT, 1 - Math.exp(-8 * dt));
    else if (this.curious < 0) this.look.lerp(this.spot.copy(this.stage.camera.position), 1 - Math.exp(-5 * dt));
  }

  private purr(dt: number): void {
    const { mind } = this;
    const level = this.touch && mind.activity === 'enjoy' ? mind.bliss : mind.bliss * 0.4;
    this.voice.purr(level > 0.12 ? level : 0);
    if (!this.touch || mind.bliss < 0.2) return;
    // Purring under the finger: light ticks that swell and fade like breath.
    this.buzzIn -= dt;
    if (this.buzzIn < 0 && Math.sin(this.time * 2.4) > -0.55) {
      this.buzzIn = 0.085;
      haptics.tap();
    }
    this.heartIn -= dt;
    if (this.heartIn < 0 && mind.bliss > 0.55 && this.stroke > 0.1) {
      this.heartIn = 0.42;
      this.hearts.spawn(this.touch.point);
    }
  }

  private film(dt: number): void {
    const { mind, stage, wand } = this;
    const close = mind.ground > 0 ? 1.9 : mind.flopped ? 1.5 : this.touch ? 1.22 : mind.activity === 'eat' ? 1.5 : wand.active ? 1.85 : 1.6;
    this.width = damp(this.width, close, this.touch ? 1.2 : 2, dt);
    this.focus.x = damp(this.focus.x, mind.pos.x * (mind.ground > 0 ? 0.4 : 0.75), 2, dt);
    this.focus.y = damp(this.focus.y, (wand.active ? 0.8 : this.touch ? 0.58 : 0.66) + mind.ground * 0.5, 2, dt);
    this.focus.z = damp(this.focus.z, mind.pos.z * 0.6, 2, dt);
    const half = Math.tan((stage.camera.fov * Math.PI) / 360) * Math.min(stage.camera.aspect, 0.62);
    const distance = clamp(this.width / 2 / half, 3, 12);
    const tilt = 0.2;
    stage.camera.position.set(this.focus.x * 0.6, this.focus.y + Math.sin(tilt) * distance, this.focus.z + Math.cos(tilt) * distance);
    stage.camera.lookAt(this.focus);
  }
}

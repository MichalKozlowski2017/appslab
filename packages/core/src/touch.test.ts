import { describe, expect, it } from 'vitest';
import { TouchTracker, type TouchEvent } from './touch.ts';

const outcome = (events: TouchEvent[]) => events.find((e) => e.type === 'end') as Extract<TouchEvent, { type: 'end' }> | undefined;

describe('TouchTracker', () => {
  it('a quick press is a tap', () => {
    const t = new TouchTracker();
    expect(t.down(10, 10)[0]?.type).toBe('press');
    t.tick(0.05);
    expect(outcome(t.up())?.outcome).toBe('tap');
    expect(t.state).toBe('idle');
  });

  it('a still press past the hold time is a hold, not a tap', () => {
    const t = new TouchTracker({ holdSeconds: 0.18 });
    t.down(0, 0);
    expect(t.tick(0.1)).toEqual([]);
    expect(t.tick(0.1)).toEqual([{ type: 'hold' }]);
    expect(t.state).toBe('held');
    expect(outcome(t.up())?.outcome).toBe('hold');
  });

  it('small wobbles of the finger still tap', () => {
    const t = new TouchTracker({ moveTolerance: 12 });
    t.down(0, 0);
    expect(t.move(5, 6)).toEqual([]);
    expect(outcome(t.up())?.outcome).toBe('tap');
  });

  it('sliding away cancels when the object is not draggable', () => {
    const t = new TouchTracker({ moveTolerance: 12 });
    t.down(0, 0);
    expect(outcome(t.move(30, 0))?.outcome).toBe('cancel');
    expect(t.state).toBe('idle');
    // The finger lifting afterwards does nothing more.
    expect(t.up()).toEqual([]);
  });

  it('dragging starts past the tolerance, also after a hold', () => {
    const t = new TouchTracker({ draggable: true });
    t.down(0, 0);
    t.tick(0.3);
    const ev = t.move(40, 0);
    expect(ev.map((e) => e.type)).toEqual(['dragStart', 'drag']);
    t.tick(0.05);
    const d = t.move(60, 0)[0];
    expect(d).toMatchObject({ type: 'drag', dx: 20 });
    expect(outcome(t.up())?.outcome).toBe('drag');
  });

  it('measures the release speed', () => {
    const t = new TouchTracker({ draggable: true });
    t.down(0, 0);
    t.move(20, 0);
    t.tick(0.05);
    t.move(70, 0);
    const end = outcome(t.up());
    // 70 units in 0.05 s.
    expect(end?.vx).toBeCloseTo(1400, -1);
  });

  it('one gesture, one outcome: a second press while active is ignored', () => {
    const t = new TouchTracker();
    t.down(0, 0);
    expect(t.down(5, 5)).toEqual([]);
    expect(outcome(t.cancel())?.outcome).toBe('cancel');
    expect(t.cancel()).toEqual([]);
  });
});

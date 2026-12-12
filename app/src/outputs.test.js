import { describe, expect, it } from 'vitest';
import { confidenceLevel, observedBurden, outputsFor, explain, small, countText } from './outputs.js';
import { spread, layout, NATIONAL, proj } from './mapLayout.js';
import { parseRings, makeCamera, frame, PIN } from './camera.js';

const meta = { weeks: ['2025-12-08'], months: Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`) };
const params = { window: 8, rise: 1.15, watch_alarm: 0.25 };
const unit = (over = {}) => ({
  id: 'C1', name: 'Test Place', pop: 2000, tests_needed: 52, power: 0.1, p_bar: 0.42, h: { up: 3, down: 3 },
  monthly: { n: Array(12).fill(3), y: Array(12).fill(1) },
  weekly: { status: [4], n8: [6], y8: [4], e8: [2.5], mu8: [5], p_rise: [0.77], s_up: [0], s_down: [0] },
  ...over,
});

describe('small counts', () => {
  it('hides 1 to 4 for a community and shows them for a region', () => {
    expect(small(3, 'communities')).toBe(true);
    expect(small(0, 'communities')).toBe(false);
    expect(small(5, 'communities')).toBe(false);
    expect(small(3, 'regions')).toBe(false);
    expect(countText(3, 'communities')).toBe('under 5');
  });
});

describe('confidence', () => {
  it('follows tests in the window against the number needed', () => {
    expect(confidenceLevel(6, 52)).toBe(0);
    expect(confidenceLevel(26, 52)).toBe(1);
    expect(confidenceLevel(52, 52)).toBe(2);
  });
});

describe('observed burden', () => {
  it('is detected positives per 1,000 people over 12 months', () => {
    const b = observedBurden(unit(), 0, meta, 'communities');
    expect(b.rate).toBeCloseTo(6, 5); // 12 positives in 2,000 people
    expect(b.share).toBeCloseTo(12 / 36, 5);
  });
  it('is not shown when a community has fewer than 5 positives or negatives', () => {
    const few = unit({ monthly: { n: Array(12).fill(1), y: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] } });
    expect(observedBurden(few, 0, meta, 'communities')).toEqual({ rate: null, share: null });
    expect(observedBurden(few, 0, meta, 'regions').rate).not.toBeNull();
  });
});

describe('outputs for a place', () => {
  it('gives no probability when coverage is insufficient', () => {
    const blind = unit(); blind.weekly.status = [2];
    expect(outputsFor(blind, 0, meta, 'communities').probability).toBeNull();
    expect(outputsFor(unit(), 0, meta, 'communities').probability).toBe(0.77);
  });
  it('never states a share positive that would reveal a count under 5', () => {
    const A = explain(unit(), 0, params, 'communities');
    expect(A.what).toContain('share positive not shown');
    expect(A.what).not.toContain('67%');
    expect(A.act).toHaveLength(3);
  });
});

describe('map layout', () => {
  it('nudges touching markers apart', () => {
    const items = [{ px: 100, py: 100, w: 30, h: 30 }, { px: 110, py: 100, w: 30, h: 30 }];
    spread(items);
    expect(Math.abs(items[0].px - items[1].px)).toBeGreaterThanOrEqual(35);
  });
  it('gives every marker a label side', () => {
    const { items } = layout([{ id: 'a', px: 400, py: 300, w: 32, h: 32, label: 'A place', pod: false }], 800, 600, t => t.length * 7);
    expect(['r', 'l', 't', 'b']).toContain(items[0].side);
    expect(items[0].ox).toBe(0);
  });
});

describe('3D camera', () => {
  it('reads relative outlines into absolute rings', () => {
    expect(parseRings('M10,20l5,0 0,5-5-5zM1,1l2,2z')).toEqual([[10, 20, 15, 20, 15, 25, 10, 20], [1, 1, 3, 3]]);
  });
  it('seen flat from above it is a plain scaled map', () => {
    const cam = makeCamera({ W: 800, H: 600, cx: 100, cy: 100, k: 2 });
    const [x, y] = cam.project(150, 80);
    expect(x).toBeCloseTo(500, 6); expect(y).toBeCloseTo(260, 6);
  });
  it('tilted, a pin head sits straight above its foot and nearer things are larger', () => {
    const cam = makeCamera({ W: 800, H: 600, cx: 0, cy: 0, k: 1, pitch: 0.9 });
    const foot = cam.project(0, 0), head = cam.project(0, 0, PIN);
    expect(head[0]).toBeCloseTo(foot[0], 6); expect(head[1]).toBeLessThan(foot[1]);
    expect(cam.project(0, 200)[2]).toBeGreaterThan(cam.project(0, -200)[2]);
  });
  it('frames the whole country inside the view', () => {
    const W = 760, H = 640, f = frame(NATIONAL, W, H, { pad: [62, 26, 58, 26] }), cam = makeCamera({ W, H, ...f, pitch: 0.94 });
    for (const [X, Y] of [[NATIONAL[0], NATIONAL[1]], [NATIONAL[2], NATIONAL[1]], [NATIONAL[0], NATIONAL[3]], [NATIONAL[2], NATIONAL[3]]]) {
      const [x, y] = cam.project(X, Y);
      expect(x).toBeGreaterThan(20); expect(x).toBeLessThan(W - 20); expect(y).toBeGreaterThan(55); expect(y).toBeLessThan(H - 50);
    }
    expect(Number.isFinite(cam.project(...proj(-43, 147))[1])).toBe(true);
  });
});

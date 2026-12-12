import { describe, expect, it } from 'vitest';
import { confidenceLevel, observedBurden, outputsFor, explain, small, countText } from './outputs.js';
import { spread, layout, NATIONAL, proj } from './mapLayout.js';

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
    const [X, Y] = proj(-23, 133);
    const { items } = layout([{ id: 'a', X, Y, w: 32, h: 32, label: 'A place', pod: false }], NATIONAL, 800, 600, t => t.length * 7);
    expect(['r', 'l', 't', 'b']).toContain(items[0].side);
  });
});

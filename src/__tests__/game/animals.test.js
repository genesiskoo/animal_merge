import { describe, it, expect } from 'vitest';
import { getAnimal, canMerge } from '../../game/animals.js';

describe('getAnimal', () => {
  it('val=0 → 돼지 (tier 0)', () => {
    expect(getAnimal(0).name).toBe('돼지');
    expect(getAnimal(0).tier).toBe(0);
  });

  it('val=5 → 돼지 (tier 0)', () => {
    expect(getAnimal(5).name).toBe('돼지');
    expect(getAnimal(5).tier).toBe(0);
  });

  it('val=6 → 양 (tier 1)', () => {
    expect(getAnimal(6).name).toBe('양');
    expect(getAnimal(6).tier).toBe(1);
  });

  it('val=11 → 양 (tier 1)', () => {
    expect(getAnimal(11).name).toBe('양');
    expect(getAnimal(11).tier).toBe(1);
  });

  it('val=12 → 판다 (tier 2)', () => {
    expect(getAnimal(12).name).toBe('판다');
    expect(getAnimal(12).tier).toBe(2);
  });

  it('val=23 → 판다 (tier 2)', () => {
    expect(getAnimal(23).name).toBe('판다');
    expect(getAnimal(23).tier).toBe(2);
  });

  it('val=24 → 펭귄 (tier 3)', () => {
    expect(getAnimal(24).name).toBe('펭귄');
    expect(getAnimal(24).tier).toBe(3);
  });

  it('val=47 → 펭귄 (tier 3)', () => {
    expect(getAnimal(47).name).toBe('펭귄');
    expect(getAnimal(47).tier).toBe(3);
  });

  it('val=48 → 코끼리 (tier 4)', () => {
    expect(getAnimal(48).name).toBe('코끼리');
    expect(getAnimal(48).tier).toBe(4);
  });

  it('val=95 → 코끼리 (tier 4)', () => {
    expect(getAnimal(95).name).toBe('코끼리');
    expect(getAnimal(95).tier).toBe(4);
  });

  it('val=96 → 사자 (tier 5)', () => {
    expect(getAnimal(96).name).toBe('사자');
    expect(getAnimal(96).tier).toBe(5);
  });

  it('val=191 → 사자 (tier 5)', () => {
    expect(getAnimal(191).name).toBe('사자');
    expect(getAnimal(191).tier).toBe(5);
  });

  it('val=192 → 드래곤 (tier 6)', () => {
    expect(getAnimal(192).name).toBe('드래곤');
    expect(getAnimal(192).tier).toBe(6);
  });

  it('val=383 → 드래곤 (tier 6)', () => {
    expect(getAnimal(383).name).toBe('드래곤');
    expect(getAnimal(383).tier).toBe(6);
  });

  it('val=384 → 유니콘 (tier 7)', () => {
    expect(getAnimal(384).name).toBe('유니콘');
    expect(getAnimal(384).tier).toBe(7);
  });
});

describe('canMerge', () => {
  it('같은 tier → true (둘 다 돼지: val=3, val=3)', () => {
    expect(canMerge(3, 3)).toBe(true);
  });

  it('같은 tier → true (둘 다 양: val=6, val=10)', () => {
    expect(canMerge(6, 10)).toBe(true);
  });

  it('같은 tier → true (둘 다 판다: val=12, val=20)', () => {
    expect(canMerge(12, 20)).toBe(true);
  });

  it('다른 tier → false (돼지 vs 양: val=3, val=6)', () => {
    expect(canMerge(3, 6)).toBe(false);
  });

  it('다른 tier → false (양 vs 판다: val=6, val=12)', () => {
    expect(canMerge(6, 12)).toBe(false);
  });

  it('다른 tier → false (돼지 vs 코끼리: val=3, val=48)', () => {
    expect(canMerge(3, 48)).toBe(false);
  });
});

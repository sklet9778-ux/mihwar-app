import { describe, it, expect } from 'vitest';
import { shouldReloadOnControllerChange } from '../src/pwa/swUpdate';

describe('sw auto-update reload guard', () => {
  it('reloads when never reloaded this session', () => {
    expect(shouldReloadOnControllerChange(0, 1_700_000_000_000)).toBe(true);
  });
  it('does not reload again within a minute (loop guard)', () => {
    expect(shouldReloadOnControllerChange(1_000_000, 1_030_000)).toBe(false);
  });
  it('reloads again after a minute for a later deploy', () => {
    expect(shouldReloadOnControllerChange(1_000_000, 1_061_000)).toBe(true);
  });
});

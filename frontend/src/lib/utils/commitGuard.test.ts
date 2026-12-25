import { describe, expect, it } from 'vitest';
import { createCommitGuard } from './commitGuard';

describe('createCommitGuard', () => {
  it('blocks concurrent blur commit while an Enter commit is in flight', () => {
    const guard = createCommitGuard();
    expect(guard.begin()).toBe(true);
    expect(guard.isLocked).toBe(true);
    expect(guard.canCommit).toBe(false);
    // Simulated blur firing while request is in flight
    expect(guard.begin()).toBe(false);
  });

  it('blocks post-save unmount blur after a successful commit', () => {
    const guard = createCommitGuard();
    expect(guard.begin()).toBe(true);
    guard.complete(true);
    // Simulated blur firing when `{#key slotNonce}` destroys the editor after saving resets
    expect(guard.isLocked).toBe(true);
    expect(guard.canCommit).toBe(false);
    expect(guard.begin()).toBe(false);
  });

  it('allows retry after a failed commit', () => {
    const guard = createCommitGuard();
    expect(guard.begin()).toBe(true);
    guard.complete(false);
    expect(guard.isLocked).toBe(false);
    expect(guard.canCommit).toBe(true);
    expect(guard.begin()).toBe(true);
  });

  it('blocks blur commits after cancel/unmount destroy', () => {
    const guard = createCommitGuard();
    guard.destroy();
    expect(guard.isLocked).toBe(true);
    expect(guard.canCommit).toBe(false);
    expect(guard.begin()).toBe(false);
  });
});

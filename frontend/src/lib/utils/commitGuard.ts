/**
 * Prevents duplicate commits for a single BlockEditor session (for example,
 * pressing Enter immediately followed by a blur event fired when saving toggles
 * `contenteditable`/`disabled` or when the editor unmounts inside `{#key}`).
 */
export function createCommitGuard() {
  let inFlight = false;
  let committed = false;
  let destroyed = false;

  return {
    get canCommit(): boolean {
      return !inFlight && !committed && !destroyed;
    },
    get isLocked(): boolean {
      return inFlight || committed || destroyed;
    },
    begin(): boolean {
      if (inFlight || committed || destroyed) return false;
      inFlight = true;
      return true;
    },
    complete(succeeded: boolean): void {
      inFlight = false;
      if (succeeded) {
        committed = true;
      }
    },
    destroy(): void {
      destroyed = true;
    },
  };
}

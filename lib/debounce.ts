// A trailing-edge debounce: the wrapped function runs once, `waitMs` after the
// last call, so a burst of calls (a user typing in a search box) collapses into
// a single trailing invocation. Backs the grants/institutions search inputs
// (#62) through useDebouncedValue, and is usable directly for debounced
// callbacks. Pure and timer-driven, so it is unit-tested with fake timers.

export interface Debounced<A extends unknown[]> {
  (...args: A): void;
  /** Cancels any pending trailing call. */
  cancel(): void;
  /** Runs a pending call immediately, if one is scheduled. */
  flush(): void;
}

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
): Debounced<A> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: A | undefined;

  const run = () => {
    timer = undefined;
    if (pending) {
      const args = pending;
      pending = undefined;
      fn(...args);
    }
  };

  const debounced = ((...args: A) => {
    pending = args;
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(run, waitMs);
  }) as Debounced<A>;

  debounced.cancel = () => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  };

  debounced.flush = () => {
    if (timer !== undefined) {
      clearTimeout(timer);
      run();
    }
  };

  return debounced;
}

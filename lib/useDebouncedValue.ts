"use client";

import { useEffect, useState } from "react";

/**
 * Returns `value` delayed by `delayMs`: the returned value only catches up once
 * the input has stopped changing for that long. A search filter keyed off the
 * returned value therefore fires once per pause in typing rather than once per
 * keystroke (#62), so each keystroke no longer triggers a backend request.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);

  return debounced;
}

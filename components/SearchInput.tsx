"use client";

// A small controlled search box. Debouncing lives in the consumer (via
// useDebouncedValue) so the input itself stays instant and only the derived,
// debounced value drives filtering or requests (#62).

import { sanitizeText } from "@/lib/validation";

export function SearchInput({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
}) {
  return (
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(sanitizeText(e.target.value, 128))}
      maxLength={128}
      autoComplete="off"
      placeholder={placeholder}
      aria-label={label}
      className="w-full rounded-md border border-neutral-800 bg-neutral-900/50 px-3 py-2 text-sm text-neutral-200 placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none"
    />
  );
}

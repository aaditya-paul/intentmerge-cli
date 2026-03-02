import { useState, useEffect } from "react";

// Branch B: changed delay logic to use a minimum floor of 100ms for safety
export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);
  const safeDelay = Math.max(100, delay); // enforce minimum 100ms

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), safeDelay);
    return () => clearTimeout(timer);
  }, [value, safeDelay]);

  return debouncedValue;
}

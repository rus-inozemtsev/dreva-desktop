/**
 * @see https://react.dev/reference/react/useEffect
 */
import { useEffect, useState } from "react";

/** Returns a value that follows the given one after a pause in its changes. */
export function useDebounced<T>(value: T, delay: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

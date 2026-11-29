import { useEffect, useState } from 'react';

function matchesInitialShape(parsed: unknown, initial: unknown): boolean {
  if (Array.isArray(initial)) {
    return Array.isArray(parsed);
  }
  if (initial === null) {
    return parsed === null;
  }
  if (typeof initial === 'object') {
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
  }
  return typeof parsed === typeof initial;
}

export function useLocalStorageState<T>(key: string, initialFactory: () => T) {
  const [state, setState] = useState<T>(() => {
    const initialValue = initialFactory();
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) {
        const parsed: unknown = JSON.parse(saved);
        if (matchesInitialShape(parsed, initialValue)) {
          return parsed as T;
        }
      }
    } catch {
      // Fallback to initial factory if storage is unreadable or corrupted
    }
    return initialValue;
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [key, state]);

  return [state, setState] as const;
}

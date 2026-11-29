import { useEffect, useRef, useState } from 'react';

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
  const initialFactoryRef = useRef(initialFactory);
  initialFactoryRef.current = initialFactory;

  const skipNextWriteRef = useRef(false);
  const notifiedQuotaErrorRef = useRef(false);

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
    if (skipNextWriteRef.current) {
      skipNextWriteRef.current = false;
      return;
    }
    try {
      localStorage.setItem(key, JSON.stringify(state));
      notifiedQuotaErrorRef.current = false;
    } catch (err) {
      if (!notifiedQuotaErrorRef.current && typeof window !== 'undefined') {
        notifiedQuotaErrorRef.current = true;
        const isQuota =
          err instanceof DOMException &&
          (err.name === 'QuotaExceededError' || err.name === 'NS_ERROR_DOM_QUOTA_REACHED');
        window.dispatchEvent(
          new CustomEvent('catatku-storage-error', {
            detail: { key, isQuota },
          })
        );
      }
    }
  }, [key, state]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== key || event.storageArea !== window.localStorage) return;
      if (event.newValue === null) return;
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (matchesInitialShape(parsed, initialFactoryRef.current())) {
          skipNextWriteRef.current = true;
          setState(parsed as T);
        }
      } catch {
        // Ignore malformed cross-tab storage payloads
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [key]);

  return [state, setState] as const;
}


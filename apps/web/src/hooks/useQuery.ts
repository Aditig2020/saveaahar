import { useCallback, useEffect, useRef, useState } from "react";

export interface QueryState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  /** Fetch again. With silent=true the current data stays on screen while loading. */
  reload: (silent?: boolean) => Promise<void>;
}

/**
 * Small data-loading hook: runs `fn` when `key` changes, optionally polls, and
 * ignores out-of-date responses.
 */
export function useQuery<T>(fn: () => Promise<T>, key: string, opts: { pollMs?: number; enabled?: boolean } = {}): QueryState<T> {
  const { pollMs, enabled = true } = opts;
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<unknown>(undefined);
  const [loading, setLoading] = useState(enabled);
  const fnRef = useRef(fn);
  const seq = useRef(0);

  useEffect(() => {
    fnRef.current = fn;
  });

  const reload = useCallback(async (silent = false) => {
    const id = ++seq.current;
    if (!silent) setLoading(true);
    try {
      const d = await fnRef.current();
      if (id === seq.current) {
        setData(d);
        setError(undefined);
      }
    } catch (e) {
      if (id === seq.current) setError(e);
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void reload();
  }, [key, enabled, reload]);

  useEffect(() => {
    if (!enabled || !pollMs) return;
    const h = setInterval(() => {
      if (typeof document === "undefined" || document.visibilityState !== "hidden") void reload(true);
    }, pollMs);
    return () => clearInterval(h);
  }, [enabled, pollMs, reload]);

  return { data, error, loading, reload };
}

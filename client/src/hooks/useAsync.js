import { useCallback, useEffect, useState } from 'react';

/**
 * Runs an async function whenever its dependencies change and returns
 * { data, error, loading, reload }. The previous data stays available while
 * a new request is in flight, and responses from outdated requests are ignored.
 */
export function useAsync(fn, deps) {
  const [reloadCount, setReloadCount] = useState(0);
  const requestKey = JSON.stringify([...deps, reloadCount]);
  const [result, setResult] = useState({ key: null, data: null, error: null });

  useEffect(() => {
    let cancelled = false;
    fn().then(
      (data) => !cancelled && setResult({ key: requestKey, data, error: null }),
      (error) => !cancelled && setResult((r) => ({ key: requestKey, data: r.data, error })),
    );
    return () => {
      cancelled = true;
    };
    // `fn` is recreated every render; `requestKey` captures what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);

  const reload = useCallback(() => setReloadCount((n) => n + 1), []);
  const loading = result.key !== requestKey;
  return { data: result.data, error: loading ? null : result.error, loading, reload };
}

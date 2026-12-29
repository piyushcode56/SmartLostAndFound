// Loads data from the API and reloads when the URL changes.
import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

export function useFetch(url) {
  const [state, setState] = useState({ data: null, error: '', loading: true, url });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true; // ignore answers that arrive after the URL changed
    setState((old) => ({ ...old, loading: true, error: '' }));
    api.get(url)
      .then((data) => current && setState({ data, error: '', loading: false, url }))
      .catch((err) => current && setState({ data: null, error: err.message, loading: false, url }));
    return () => {
      current = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // Never hand out data that belongs to a previous URL
  const stale = state.url !== url;
  return { data: stale ? null : state.data, error: stale ? '' : state.error, loading: stale || state.loading, reload };
}

import { useCallback, useEffect, useState } from "react";
import { errorText } from "../services/api";

// Loads data, then refreshes every `ms` while the tab is visible.
export function useData(fetcher, ms) {
  const [state, setState] = useState({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true,
      timer;
    const run = async () => {
      try {
        const data = document.hidden ? null : await fetcher();
        if (live && data !== null) setState({ data, fetcher });
      } catch (e) {
        if (live)
          setState((s) => ({
            data: s.fetcher === fetcher ? s.data : undefined,
            fetcher,
            error: errorText(e),
            status: e.response?.status,
          }));
      }
      if (live && ms) timer = setTimeout(run, ms);
    };
    run();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [fetcher, ms, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  const current = state.fetcher === fetcher ? state : { loading: true };
  return { ...current, reload };
}

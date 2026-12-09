import { useCallback, useRef, useState } from "react";
import { reduce, type Action, type Effect, type VimState } from "./reducer";

// Binds the pure reducer to React; effects are returned so callers can run them outside render.
export function useVim(init: () => VimState) {
  const [state, setState] = useState(init);
  const ref = useRef(state);
  const dispatch = useCallback(
    (action: Action): { effects: Effect[]; handled: boolean; state: VimState } => {
      const r = reduce(ref.current, action);
      ref.current = r.state;
      setState(r.state);
      return r;
    },
    [],
  );
  return [state, dispatch] as const;
}

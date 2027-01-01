import { createContext, useContext, useLayoutEffect } from 'react';

// Per mounted theatre. Do not send a global pagehide, which would also
// stop unrelated tabs, open dialogs or other mounted instances.
export const PauseChannel = createContext<EventTarget | null>(null);
export function useCurtainStop(fn: () => void) {
  const bus = useContext(PauseChannel);
  useLayoutEffect(() => {
    bus?.addEventListener('stop', fn);
    return () => bus?.removeEventListener('stop', fn);
  }, [bus, fn]);
}

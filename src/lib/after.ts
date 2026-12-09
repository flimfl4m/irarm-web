import { useEffect, useState } from 'react';

/** The value the prerendered HTML was made with, then the page's own once React has taken over: hydration always matches. */
export function useAfter<T>(prerendered: T, live: T | undefined | null): T {
  const [v, set] = useState(prerendered);
   
  useEffect(() => { if (live) set(live); }, [live]);
  return v;
}
export function useLive() {
  const [on, set] = useState(false);
   
  useEffect(() => set(true), []);
  return on;
}

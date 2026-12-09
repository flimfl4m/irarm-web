import { useEffect, useState } from 'react';
import seed from '../content/seed.json';
import { getJson } from './api';
import type { Json } from '../routes';

/** /api/news.php?limit=3: the newest posts and the lines' product counts. Asked for once a visit, at the first gesture. */
let asked: Promise<Json> | null = null;
export const fresh = () => (asked ??= getJson('/api/news.php?limit=3').then((r) => (r.status === 200 ? r.body : null)).catch(() => null));

export function useFresh<T>(start: T, pick: (body: Json) => T): T {
  const [v, set] = useState(start);
  useEffect(() => {
    let on = true;
    const ask = () => void fresh().then((b) => { if (on && b) set(pick(b)); });
    const events = ['pointerdown', 'pointermove', 'keydown', 'scroll'] as const;
    const once = () => { events.forEach((e) => removeEventListener(e, once)); ask(); };
    if (asked) ask();
    else events.forEach((e) => addEventListener(e, once, { passive: true }));
    return () => { on = false; events.forEach((e) => removeEventListener(e, once)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- pick is a constant function at every call
  }, []);
  return v;
}
const counts = (b: Json): Record<string, number> => b.counts;
export const useCounts = () => useFresh<Record<string, number>>(seed.counts, counts);

export interface Entry { t: string; u: string; k: 'product' | 'post' | 'page'; x: string }
const ORDER = { product: 0, post: 1, page: 2 };
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[×]/g, 'x');

/** Every word must appear; a match in the title ranks first; products, then posts, then pages. */
export function search(index: Entry[], term: string): Entry[] {
  const words = plain(term).split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  return index
    .map((e) => ({ e, t: plain(e.t), all: plain(`${e.t} ${e.x}`) }))
    .filter((r) => words.every((w) => r.all.includes(w)))
    .map((r) => ({ e: r.e, s: ORDER[r.e.k] * 10 + (words.every((w) => r.t.includes(w)) ? 0 : 5) }))
    .sort((a, b) => a.s - b.s)
    .map((r) => r.e);
}

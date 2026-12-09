import { expect, it } from 'vitest';
import { search, type Entry } from '../../src/lib/search';
const index: Entry[] = [
  { t: 'Contact', u: '/contact/', k: 'page', x: 'Hawk questions' }, { t: 'How far can you shoot', u: '/blog/a/', k: 'post', x: 'a Hawk 640' },
  { t: 'T-Clip 640-35', u: '/product/t/', k: 'product', x: 'sold beside the Hawk 640 × 480' }, { t: 'Hawk 640-50', u: '/product/h/', k: 'product', x: 'Scope' },
];
const find = (q: string) => search(index, q).map((e) => e.u);
it('puts products first, titles before texts', () => expect(find('hawk')).toEqual(['/product/h/', '/product/t/', '/blog/a/', '/contact/']));
it('needs every word', () => expect(find('hawk shoot')).toEqual(['/blog/a/']));
it('ignores case, accents and the multiplication sign', () => expect(find('640 X 480 HÁWK')).toEqual(['/product/t/']));
it('finds nothing for nothing', () => { expect(find('')).toEqual([]); expect(find('zebra')).toEqual([]); });

import { useEffect, useState } from 'react';
import { getJson } from '../lib/api';
import { search, type Entry } from '../lib/search';
import { Dialog } from './Dialog';

const KIND = { product: 'Product', post: 'Article', page: 'Page' };

export default function SearchOverlay({ term, onClose }: { term: string; onClose: () => void }) {
  const [q, setQ] = useState(term);
  const [index, setIndex] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { getJson('/search-index.json').then((r) => setIndex(r.body ?? []), () => setFailed(true)); }, []);
  const hits = search(index ?? [], q).slice(0, 12);
  return (
    <Dialog title="Search" className="dlg-search" onClose={onClose}>
      <label className="search-l">Search products, articles and pages
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} data-first="" />
      </label>
      <p className="search-n" role="status">{failed ? 'Search can’t be loaded right now.' : q.trim() && index ? `${hits.length === 12 ? 'First 12' : hits.length} ${hits.length === 1 ? 'result' : 'results'}` : ''}</p>
      <ul className="search-r">{hits.map((h) => <li key={h.u}><a href={h.u}><i>{KIND[h.k]}</i> <b>{h.t}</b> <span>{h.x}</span></a></li>)}</ul>
    </Dialog>
  );
}

import { useState } from 'react';
import { ApiError, explain, post } from './api';
import { Check, Markdown, Text, ask, toast, useLoad, useOrder } from './ui';

interface Line { id: number; slug: string; name: string; intro_md: string; visible: boolean; products: number; trashed: number; page: boolean }

function Edit({ line, done }: { line: Line | null; done: () => void }) {
  const [v, set] = useState({ name: line?.name ?? '', intro_md: line?.intro_md ?? '', visible: line?.visible ?? true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = async () => {
    try { await post('categories.php', { action: line ? 'save' : 'create', id: line?.id, ...v }); toast('Line saved.'); done(); } catch (e) { toast(explain(e), true); if (e instanceof ApiError) setErrors(e.errors); }
  };
  return (
    <section className="panel">
      <h2>{line ? `Edit ${line.name}` : 'Add a line'}</h2>
      <Text label="Name" value={v.name} set={(name) => set({ ...v, name })} error={errors.name} />
      <Markdown label="Introduction" value={v.intro_md} set={(intro_md) => set({ ...v, intro_md })} rows={5} error={errors.intro_md} />
      {line && <Check label="Show this line and its products on the website" value={v.visible} set={(visible) => set({ ...v, visible })} />}
      <div className="row"><button className="b b-main" onClick={save}>Save line</button><button className="b" onClick={done}>Cancel</button></div>
    </section>
  );
}

export function Lines() {
  const [data, load, err] = useLoad<{ items: Line[] }>('categories.php');
  const [open, setOpen] = useState<Line | 'new' | null>(null);
  const act = async (d: Record<string, unknown>, ok: string) => { try { await post('categories.php', d); toast(ok); } catch (e) { toast(explain(e), true); } load(); };
  const order = useOrder(data?.items ?? [], (n) => act({ action: 'reorder', ids: n.map((l) => l.id) }, 'Order saved.'));
  return (
    <>
      <div className="top"><h1>Lines</h1><button className="b b-main" onClick={() => setOpen('new')}>Add line</button></div>
      <p className="note">The four original lines have a page of their own. A line you add appears on the Products page.</p>
      {err && <p className="err">{err}</p>}
      {open && <Edit key={open === 'new' ? 'new' : open.id} line={open === 'new' ? null : open} done={() => { setOpen(null); load(); }} />}
      <ul className="list">{data?.items.map((l, i) => (
        <li key={l.id} {...order.row(i)}>
          {order.buttons(i, l.name)}
          <div className="grow"><b>{l.name}</b><small>{l.products} products{l.trashed ? `, ${l.trashed} in the Trash` : ''}{l.visible ? '' : ' · hidden'}{l.page ? ` · /${l.slug}/` : ''}</small></div>
          <button className="b" onClick={() => setOpen(l)}>Edit</button>
          {!l.page && l.products + l.trashed === 0 && <button className="b" onClick={async () => { if (await ask(`Delete ${l.name}?`, 'The line is removed for good.', 'Delete')) void act({ action: 'delete', id: l.id }, 'Line deleted.'); }}>Delete</button>}
        </li>
      ))}</ul>
    </>
  );
}

 
import { useCallback, useEffect, useRef, useState, type ClipboardEvent } from 'react';
import { ApiError, explain, get, post, say, upload } from './api';
import { Check, Markdown, Pager, Select, Status, Text, Thumb, ask, published, size, toast, useDirty, useLoad, useOrder } from './ui';
import { Field2, Related } from './Posts';
import models from '../content/schematics.json';

interface Img { id: number; path_base: string; ext: string; widths: number[]; alt: string; caption: string; surface: string; is_primary: boolean }
interface Doc { id: number; title: string; kind: string; file_path: string; file_bytes: number }
interface Group { title: string; rows?: [string, string][]; list?: string[] }
interface Table { title: string; columns: string[]; rows: string[][]; note?: string }
interface Item { id: number; slug: string; name: string; family: string; category_id: number; line: string; status: string; trashed: boolean; image: Img | null; revision: number }
interface Product extends Item {
  sku: string; summary: string; seo_title: string; description_md: string; sensor: string; lens_mm: string; fov_h: string; fov_v: string; optical_mag: string; weight_g: string; size_text: string; video_url: string;
  schematic_model: string; schematic_variant: string; schematic_labels: Record<string, string>; specs: Group[]; tables: Table[]; images: Img[]; documents: Doc[]; related: number[]; ever_published: boolean;
}
interface Line { id: number; name: string }
type Models = Record<string, { label: string; variants: string[]; parts: { key: string; title: string; text: string }[] }>;
const MODELS = models as Models;
const PINNED = 'hawk-640-50';
const trashText = (slug: string) => `It disappears from the website immediately. You can restore it from the Trash.${slug === PINNED ? ' The home page features this product: ask your web agency to change the home page too.' : ''}`;

export function ProductList({ owner }: { owner: boolean }) {
  const [f, set] = useState({ q: '', line: '', status: '', page: 1 });
  const [add, setAdd] = useState<{ name: string; category_id: string } | null>(null);
  const [lines] = useLoad<{ items: Line[] }>('categories.php');
  const [data, load, err] = useLoad<{ items: Item[]; total: number; per: number }>(`products.php?status=${f.status}&line=${f.line}&page=${f.page}&q=${encodeURIComponent(f.q)}`);
  const act = async (p: Item, action: string, ok: string) => {
    try { const r = await post('products.php', { action, id: p.id }); toast(ok); if (action === 'duplicate') { location.hash = `#/products/${r.id}`; return; } } catch (e) { toast(e instanceof ApiError && Object.keys(e.errors).length ? 'Open the product and fill in the summary first.' : explain(e), true); }
    load();
  };
  const sortable = !!f.line && !f.q && !f.status;
  const order = useOrder(data?.items ?? [], async (n) => { try { await post('products.php', { action: 'reorder', category_id: Number(f.line), ids: n.map((p) => p.id) }); toast('Order saved.'); } catch (e) { toast(explain(e), true); } load(); });
  const create = async () => { try { location.hash = `#/products/${(await post('products.php', { action: 'create', ...add })).id}`; } catch (e) { toast(explain(e), true); } };
  const all: [string | number, string][] = (lines?.items ?? []).map((l) => [l.id, l.name]);
  return (
    <>
      <div className="top"><h1>Products</h1><button className="b b-main" onClick={() => setAdd({ name: '', category_id: String(all[0]?.[0] ?? '') })}>Add product</button></div>
      {add && <form className="panel row end" onSubmit={(e) => { e.preventDefault(); void create(); }}><Text label="Name of the new product" value={add.name} set={(name) => setAdd({ ...add, name })} required /><Select label="Product line" value={add.category_id} set={(category_id) => setAdd({ ...add, category_id })} options={all} /><button className="b b-main">Create draft</button><button type="button" className="b" onClick={() => setAdd(null)}>Cancel</button></form>}
      <div className="row end filters"><Text label="Search" type="search" value={f.q} set={(q) => set({ ...f, q, page: 1 })} /><Select label="Line" value={f.line} set={(line) => set({ ...f, line, page: 1 })} options={[['', 'All lines'], ...all]} /><Select label="Show" value={f.status} set={(status) => set({ ...f, status, page: 1 })} options={[['', 'All products'], ['published', 'Published'], ['draft', 'Drafts'], ['trash', 'Trash']]} /></div>
      <p className="note">{sortable ? 'Drag the products, or use the arrows, to change their order.' : 'To change the order, choose a line and clear the other filters.'}</p>
      {err && <p className="err">{err}</p>}
      {data && !data.items.length && <p className="note">Nothing here.</p>}
      <ul className="list">{data?.items.map((p, i) => (
        <li key={p.id} {...(sortable ? order.row(i) : {})}>
          {sortable && order.buttons(i, p.name)}
          <Thumb i={p.image} />
          <div className="grow"><a href={`#/products/${p.id}`}><b>{p.name}</b></a><small>{p.line}{p.family ? ` · ${p.family}` : ''}</small></div>
          <Status s={p.status} trashed={p.trashed} />
          {p.trashed ? <>
            <button className="b" onClick={() => act(p, 'restore', 'Restored.')}>Restore</button>
            {owner && <button className="b" onClick={async () => { if (await ask('Delete permanently?', `${p.name}, its pictures and its documents are removed for good.`, 'Delete permanently')) void act(p, 'delete', 'Deleted.'); }}>Delete permanently</button>}
          </> : <>
            <a className="b" href={`#/products/${p.id}`} aria-label={`Edit ${p.name}`}>Edit</a>
            <button className="b" onClick={() => act(p, 'duplicate', 'Copied as a draft.')}>Duplicate</button>
            <button className="b" onClick={() => act(p, p.status === 'published' ? 'unpublish' : 'publish', p.status === 'published' ? 'Unpublished.' : `Live at /product/${p.slug}/`)}>{p.status === 'published' ? 'Unpublish' : 'Publish'}</button>
            <button className="b" onClick={async () => { if (await ask(`Move ${p.name} to the Trash?`, trashText(p.slug), 'Move to Trash')) void act(p, 'trash', 'Moved to the Trash.'); }}>Move to Trash</button>
          </>}
        </li>
      ))}</ul>
      {data && <Pager page={f.page} per={data.per} total={data.total} go={(page) => set({ ...f, page })} />}
    </>
  );
}

const swap = <T,>(a: T[], i: number, v: T) => a.map((x, k) => (k === i ? v : x));
const drop = <T,>(a: T[], i: number) => a.filter((_, k) => k !== i);

function GroupEdit({ g, set, remove, move }: { g: Group; set: (g: Group) => void; remove: () => void; move: React.ReactNode }) {
  const rows = g.rows ?? [], list = g.list ?? [];
  const rowOrder = useOrder(rows, (r) => set({ ...g, rows: r }));
  const listOrder = useOrder(list, (l) => set({ ...g, list: l }));
  return (
    <fieldset className="group"><legend>{g.title || 'New group'}</legend>
      <div className="row end"><Text label="Group title" value={g.title} set={(title) => set({ ...g, title })} />{move}<button type="button" className="b b-s" onClick={remove}>Remove group</button></div>
      {g.list ? list.map((t, i) => <div className="row" key={i}><input aria-label={`${g.title} item ${i + 1}`} value={t} onChange={(e) => set({ ...g, list: swap(list, i, e.target.value) })} />{listOrder.buttons(i, 'item')}<button type="button" className="b b-s" aria-label={`Remove item ${i + 1}`} onClick={() => set({ ...g, list: drop(list, i) })}>×</button></div>)
        : rows.map((r, i) => <div className="row" key={i}><input aria-label={`${g.title} label ${i + 1}`} value={r[0]} onChange={(e) => set({ ...g, rows: swap(rows, i, [e.target.value, r[1]]) })} /><input className="grow" aria-label={`${g.title} value ${i + 1}`} value={r[1]} onChange={(e) => set({ ...g, rows: swap(rows, i, [r[0], e.target.value]) })} />{rowOrder.buttons(i, 'row')}<button type="button" className="b b-s" aria-label={`Remove row ${i + 1}`} onClick={() => set({ ...g, rows: drop(rows, i) })}>×</button></div>)}
      <button type="button" className="b b-s" onClick={() => set(g.list ? { ...g, list: [...list, ''] } : { ...g, rows: [...rows, ['', '']] })}>{g.list ? 'Add item' : 'Add row'}</button>
    </fieldset>
  );
}

function TableEdit({ t, set, remove }: { t: Table; set: (t: Table) => void; remove: () => void }) {
  // cells copied from a spreadsheet arrive separated by tabs: they fill the grid from the cell they are pasted into
  const paste = (e: ClipboardEvent, r: number, c: number) => {
    const text = e.clipboardData.getData('text/plain');
    if (!/[\t\n]/.test(text.trim())) return;
    e.preventDefault();
    const cells = text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    const all = [t.columns, ...t.rows].map((x) => [...x]);
    const w = Math.min(12, Math.max(t.columns.length, c + Math.max(...cells.map((x) => x.length))));
    cells.forEach((line, i) => { const row = (all[r + i] ??= []); line.forEach((v, k) => { if (c + k < w) row[c + k] = v.trim(); }); });
    const full = all.map((x) => Array.from({ length: w }, (_, k) => x[k] ?? ''));
    set({ ...t, columns: full[0], rows: full.slice(1) });
  };
  const all = [t.columns, ...t.rows];
  const put = (r: number, c: number, v: string) => { const n = all.map((x, i) => (i === r ? swap(x, c, v) : x)); set({ ...t, columns: n[0], rows: n.slice(1) }); };
  return (
    <fieldset className="group"><legend>{t.title || 'New table'}</legend>
      <div className="row end"><Text label="Table title" value={t.title} set={(title) => set({ ...t, title })} /><button type="button" className="b b-s" onClick={remove}>Remove table</button></div>
      <div className="scroll"><table className="cells"><tbody>{all.map((r, i) => <tr key={i}>{r.map((v, c) => <td key={c}><input aria-label={i ? `Row ${i}, column ${c + 1}` : `Heading ${c + 1}`} className={i ? '' : 'head'} value={v} onPaste={(e) => paste(e, i, c)} onChange={(e) => put(i, c, e.target.value)} /></td>)}<td>{i > 0 && <button type="button" className="b b-s" aria-label={`Remove row ${i}`} onClick={() => set({ ...t, rows: drop(t.rows, i - 1) })}>×</button>}</td></tr>)}</tbody></table></div>
      <div className="row"><button type="button" className="b b-s" onClick={() => set({ ...t, rows: [...t.rows, t.columns.map(() => '')] })}>Add row</button><button type="button" className="b b-s" disabled={t.columns.length > 11} onClick={() => set({ ...t, columns: [...t.columns, ''], rows: t.rows.map((r) => [...r, '']) })}>Add column</button><button type="button" className="b b-s" disabled={t.columns.length < 2} onClick={() => set({ ...t, columns: t.columns.slice(0, -1), rows: t.rows.map((r) => r.slice(0, -1)) })}>Remove last column</button></div>
      <Text label="Note under the table" value={t.note ?? ''} set={(note) => set({ ...t, note })} hint="You can paste cells from a spreadsheet into any cell." />
    </fieldset>
  );
}

/** Second lines for the schematic's labels, only from this product's own figures and specification rows. */
export function labelsFrom(p: Pick<Product, 'specs' | 'lens_mm' | 'sensor'>): Record<string, string> {
  const find = (...names: string[]) => { for (const g of p.specs) for (const [k, v] of g.rows ?? []) if (names.some((n) => k.toLowerCase().startsWith(n)) && v.trim()) return v.trim(); return ''; };
  const list = p.specs.flatMap((g) => g.list ?? []);
  const join = (...x: (string | false)[]) => x.filter(Boolean).join(' · ');
  const relief = find('eye relief'), dpt = find('diopter'), lens = find('lens system');
  return Object.fromEntries(Object.entries({
    objective: lens || (p.lens_mm ? `${p.lens_mm} mm lens system` : ''), detector: join(find('detector type', 'detector'), find('noise equivalent', 'netd')), processing: join(find('image processing'), find('refresh rate')),
    connectivity: join(find('wireless'), list.includes('USB video stream') && 'USB video stream', find('memory')), display: join(find('display'), find('graphics')), eyepiece: join(relief && `Eye relief ${relief}`, dpt && `diopter adjustment ${dpt}`),
    power: join(find('battery type', 'power'), find('battery life')), housing: join(find('size'), find('weight')),
  }).filter(([, v]) => v));
}

function SchematicTab({ p, ch, errors }: { p: Product; ch: (d: Partial<Product>) => void; errors: Record<string, string> }) {
  const [html, setHtml] = useState('');
  const m = MODELS[p.schematic_model];
  const { schematic_model, schematic_variant, schematic_labels, name } = p;
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => { if (!schematic_model) setHtml(''); else post('preview.php', { profile: 'schematic', schematic_model, schematic_variant, schematic_labels, name }).then((r) => { if (!off) setHtml(r.html); }, () => undefined); }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [schematic_model, schematic_variant, schematic_labels, name]);
  const fill = () => { const l = labelsFrom(p); ch({ schematic_labels: { ...p.schematic_labels, ...Object.fromEntries(m.parts.filter((x) => l[x.key]).map((x) => [x.key, l[x.key]])) } }); toast('Filled in from the specifications. Check each line.'); };
  return (
    <section className="panel">
      <p className="warn">The exploded view is an illustration. Write only what this product’s specification says.</p>
      <div className="two"><Select label="Model" value={p.schematic_model} error={errors.schematic_model} set={(v) => ch({ schematic_model: v, schematic_variant: MODELS[v]?.variants[0] ?? '', schematic_labels: Object.fromEntries((MODELS[v]?.parts ?? []).map((x) => [x.key, x.text])) })} options={[['', 'None'], ...Object.entries(MODELS).map(([k, x]): [string, string] => [k, x.label])]} />
        {m && <Select label="Lens" value={p.schematic_variant} error={errors.schematic_variant} set={(v) => ch({ schematic_variant: v })} options={m.variants.map((v) => [v, `${v} mm`])} />}</div>
      {m && <><button type="button" className="b" onClick={fill}>Fill from specifications</button>
        <div className="two">{m.parts.map((x, i) => <Text key={x.key} label={`${i + 1}. ${x.title}`} value={p.schematic_labels[x.key] ?? ''} placeholder={x.text} set={(v) => ch({ schematic_labels: { ...p.schematic_labels, [x.key]: v } })} />)}</div></>}
      <div className="sch-preview" dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}

interface Media { p: Product; sync: (d: Partial<Product>) => void; failed: (e: unknown) => Promise<void>; setBusy: (s: string) => void }
function MediaTab({ p, sync, failed, setBusy }: Media) {
  const [over, setOver] = useState(false);
  const rev = useRef(p.revision);
  useEffect(() => { rev.current = p.revision; }, [p.revision]);
  const act = async (d: Record<string, unknown>) => { try { const r = await post('product-images.php', { id: p.id, revision: p.revision, ...d }); sync({ images: r.images, revision: r.revision }); } catch (e) { await failed(e); } };
  const order = useOrder(p.images, (n) => act({ action: 'reorder', ids: n.map((i) => i.id) }));
  const send = async (files: File[]) => {
    for (const f of files) {
      if (f.size > 8 * 1048576) { toast(`${f.name}: ${say('too_large')} Pictures can be up to 8 MB.`, true); continue; }
      const d = new FormData();
      d.set('action', 'upload'); d.set('id', String(p.id)); d.set('revision', String(rev.current)); d.set('alt', p.name); d.set('image', f);
      try { const r = await upload('product-images.php', d, (s) => setBusy(`Uploading ${f.name}: ${Math.round(s * 100)}%`)); rev.current = r.revision; sync({ images: r.images, revision: r.revision }); } catch (e) { if (e instanceof ApiError && e.errors.image) toast(`${f.name}: ${say(e.errors.image)}`, true); else { await failed(e); break; } }
    }
    setBusy('');
  };
  return (
    <section className="panel">
      <div className={`dropzone${over ? ' over' : ''}`} onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={(e) => { setOver(false); if (e.dataTransfer.files.length) { e.preventDefault(); void send([...e.dataTransfer.files]); } }}>
        <label className="b b-main">Choose pictures<input className="file" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void send(f); }} /></label> <span>or drop them here. JPEG, PNG or WebP, up to 8 MB.</span></div>
      <ul className="list">{p.images.map((i, k) => <li key={i.id} {...order.row(k)}>{order.buttons(k, 'picture')}<Thumb i={i} /><ImageFields key={`${i.alt}|${i.caption}`} i={i} save={(d) => act({ action: 'update', image_id: i.id, alt: i.alt, caption: i.caption, surface: i.surface, ...d })} />
        {i.is_primary ? <span className="st st-published">Main picture</span> : <button type="button" className="b" onClick={() => act({ action: 'primary', image_id: i.id })}>Make main</button>}
        <button type="button" className="b" onClick={async () => { if (await ask('Remove this picture?', 'It is removed from the product right away.', 'Remove')) void act({ action: 'remove', image_id: i.id }); }}>Remove</button></li>)}</ul>
    </section>
  );
}
function ImageFields({ i, save }: { i: Img; save: (d: Partial<Img>) => void }) {
  const [alt, setAlt] = useState(i.alt), [caption, setCaption] = useState(i.caption);
  return <div className="grow two"><Text label="Description (alt text)" value={alt} set={setAlt} onBlur={() => alt !== i.alt && save({ alt })} /><Text label="Caption" value={caption} set={setCaption} onBlur={() => caption !== i.caption && save({ caption })} /><Check label="Photo on white (shown on a light plate)" value={i.surface === 'paper'} set={(v) => save({ surface: v ? 'paper' : 'dark' })} /></div>;
}

const KINDS: [string, string][] = [['specification', 'Specification'], ['manual', 'User manual'], ['firmware', 'Firmware'], ['other', 'Other']];
function DocumentsTab({ p, sync, failed, setBusy }: Media) {
  const [v, set] = useState({ title: '', kind: 'specification' });
  const act = async (d: Record<string, unknown>) => { try { const r = await post('product-documents.php', { id: p.id, revision: p.revision, ...d }); sync({ documents: r.documents, revision: r.revision }); } catch (e) { await failed(e); } };
  const order = useOrder(p.documents, (n) => act({ action: 'reorder', ids: n.map((d) => d.id) }));
  const send = async (f: File) => {
    if (f.size > 25 * 1048576) return toast('A PDF can be up to 25 MB.', true);
    const d = new FormData();
    d.set('action', 'upload'); d.set('id', String(p.id)); d.set('revision', String(p.revision)); d.set('title', v.title || f.name.replace(/\.pdf$/i, '')); d.set('kind', v.kind); d.set('document', f);
    try { const r = await upload('product-documents.php', d, (s) => setBusy(`Uploading ${Math.round(s * 100)}%`)); sync({ documents: r.documents, revision: r.revision }); set({ ...v, title: '' }); } catch (e) { if (e instanceof ApiError && e.errors.document) toast(say(e.errors.document), true); else await failed(e); }
    setBusy('');
  };
  return (
    <section className="panel">
      <div className="row end"><Text label="Title" value={v.title} set={(title) => set({ ...v, title })} /><Select label="Kind" value={v.kind} set={(kind) => set({ ...v, kind })} options={KINDS} /><label className="b b-main">Choose a PDF<input className="file" type="file" accept="application/pdf" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void send(f); }} /></label></div>
      <ul className="list">{p.documents.map((d, k) => <li key={d.id} {...order.row(k)}>{order.buttons(k, d.title)}<div className="grow"><a href={d.file_path} target="_blank" rel="noreferrer"><b>{d.title}</b></a><small>{KINDS.find((x) => x[0] === d.kind)?.[1]} · {size(d.file_bytes)}</small></div><button type="button" className="b" onClick={() => { const title = prompt('Title:', d.title); if (title) void act({ action: 'update', document_id: d.id, title, kind: d.kind }); }}>Rename</button><button type="button" className="b" onClick={async () => { if (await ask(`Remove ${d.title}?`, 'It is removed from the product right away.', 'Remove')) void act({ action: 'remove', document_id: d.id }); }}>Remove</button></li>)}</ul>
    </section>
  );
}

const TABS = ['Details', 'Specifications', 'Schematic', 'Media', 'Documents'] as const;
export function ProductEditor({ id }: { id: number }) {
  const [p, setP] = useState<Product | null>(null);
  const [saved, setSaved] = useState('');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Details');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [lines] = useLoad<{ items: Line[] }>('categories.php');
  const take = (n: Product) => { setP(n); setSaved(JSON.stringify(n)); };
  const load = useCallback(() => { get(`products.php?id=${id}`).then((r) => take(r.product), (e) => toast(explain(e), true)); }, [id]);
  useEffect(load, [load]);
  useDirty(!!p && JSON.stringify(p) !== saved);
  const groups = useOrder(p?.specs ?? [], (specs) => setP((x) => x && { ...x, specs }));
  if (!p) return <p>Loading…</p>;
  const ch = (d: Partial<Product>) => setP({ ...p, ...d });
  const t = (k: keyof Product & string, label: string, hint?: string) => <Text label={label} value={String(p[k] ?? '')} set={(v) => ch({ [k]: v })} error={errors[k]} hint={hint} />;
  // uploads are saved at once: keep the open edits and take over only what the upload changed
  const sync = (d: Partial<Product>) => { setP((x) => x && { ...x, ...d }); setSaved((s) => JSON.stringify({ ...(JSON.parse(s) as Product), ...d })); };
  const failed = async (e: unknown) => {
    if (e instanceof ApiError) {
      setErrors(e.errors);
      const k = Object.keys(e.errors)[0];
      if (k) setTab(k === 'specs' ? 'Specifications' : k.startsWith('schematic') ? 'Schematic' : 'Details');
    }
    if (e instanceof ApiError && e.code === 'conflict') { if (await ask('Someone else changed this product', 'Load their version? Your unsaved changes are lost.', 'Load their version')) load(); } else toast(explain(e), true);
  };
  const save = async (then?: string) => {
    setErrors({}); setBusy('Saving…');
    try {
      let r = await post('products.php', { action: 'save', ...p });
      take(r.product);
      if (then) { r = await post('products.php', { action: then, id }); take(r.product); }
      toast(!published(r.publish) ? 'Saved, but the pages could not be rewritten. See the dashboard.' : r.product.status === 'published' ? `Live at /product/${r.product.slug}/` : 'Draft saved.', !published(r.publish));
    } catch (e) { await failed(e); }
    setBusy('');
  };
  const trash = async () => { if (!(await ask(`Move ${p.name} to the Trash?`, trashText(p.slug), 'Move to Trash'))) return; try { await post('products.php', { action: 'trash', id }); setSaved(JSON.stringify(p)); toast('Moved to the Trash.'); setTimeout(() => { location.hash = '#/products'; }); } catch (e) { await failed(e); } };
  const live = p.status === 'published' && !p.trashed;
  return (
    <>
      <div className="top"><div><a href="#/products">← Products</a><h1>{p.name || 'Untitled product'}</h1><Status s={p.status} trashed={p.trashed} /> {live && <a href={`/product/${p.slug}/`} target="_blank" rel="noreferrer">View /product/{p.slug}/</a>}</div>
        <div className="row"><span role="status">{busy}</span><button className="b" disabled={!!busy} onClick={() => save()}>{live ? 'Save' : 'Save draft'}</button>{!p.trashed && (live ? <button className="b" disabled={!!busy} onClick={() => save('unpublish')}>Unpublish</button> : <button className="b b-main" disabled={!!busy} onClick={() => save('publish')}>Publish</button>)}{!p.trashed && <button className="b" disabled={!!busy} onClick={trash}>Move to Trash</button>}</div></div>
      <div className="tabs" role="group" aria-label="Product sections">{TABS.map((x) => <button key={x} type="button" aria-pressed={tab === x} onClick={() => setTab(x)}>{x}</button>)}</div>
      {tab === 'Details' && <>
        <section className="panel">
          <div className="two">{t('name', 'Name')}{t('slug', 'Address: /product/…/', p.ever_published ? 'This product has been live. If you change its address, the old one forwards to it.' : 'Made from the name. Lower-case letters, numbers and hyphens.')}
            <Select label="Product line" value={p.category_id} set={(v) => ch({ category_id: Number(v) })} error={errors.category_id} options={(lines?.items ?? [{ id: p.category_id, name: p.line }]).map((l) => [l.id, l.name])} />{t('family', 'Family', 'A group within the line, such as “Hawk 640”.')}{t('sku', 'SKU')}{t('seo_title', 'Search engine title', 'Empty: “irARM name | line”.')}</div>
          <Field2 label="Summary" value={p.summary} set={(summary) => ch({ summary })} error={errors.summary} max={200} />
        </section>
        <section className="panel"><Markdown label="Description" value={p.description_md} set={(description_md) => ch({ description_md })} error={errors.description_md} /></section>
        <section className="panel"><h2>Key figures</h2><div className="three"><Select label="Sensor" value={p.sensor} set={(sensor) => ch({ sensor })} error={errors.sensor} options={[['', 'None'], ['320', '320'], ['640', '640']]} />{t('lens_mm', 'Lens (mm)')}{t('optical_mag', 'Optical magnification')}{t('fov_h', 'Field of view, horizontal (°)')}{t('fov_v', 'Field of view, vertical (°)')}{t('weight_g', 'Weight (g)')}{t('size_text', 'Size')}</div></section>
        <section className="panel"><Related max={4} self={id} value={p.related} set={(related) => ch({ related })} />{t('video_url', 'Video address', 'YouTube or Vimeo. It plays only after the visitor presses play.')}</section>
      </>}
      {tab === 'Specifications' && <section className="panel">{errors.specs && <p className="err" role="alert">{say(errors.specs)}</p>}
        {p.specs.map((g, i) => <GroupEdit key={i} g={g} set={(n) => ch({ specs: swap(p.specs, i, n) })} remove={() => ch({ specs: drop(p.specs, i) })} move={groups.buttons(i, g.title || 'group')} />)}
        <div className="row"><button type="button" className="b" onClick={() => ch({ specs: [...p.specs, { title: '', rows: [['', '']] }] })}>Add group of rows</button><button type="button" className="b" onClick={() => ch({ specs: [...p.specs, { title: 'Features', list: [''] }] })}>Add list</button><button type="button" className="b" onClick={() => ch({ tables: [...p.tables, { title: '', columns: ['', '', ''], rows: [['', '', '']] }] })}>Add table</button></div>
        {p.tables.map((x, i) => <TableEdit key={i} t={x} set={(n) => ch({ tables: swap(p.tables, i, n) })} remove={() => ch({ tables: drop(p.tables, i) })} />)}</section>}
      {tab === 'Schematic' && <SchematicTab p={p} ch={ch} errors={errors} />}
      {tab === 'Media' && <MediaTab p={p} sync={sync} failed={failed} setBusy={setBusy} />}
      {tab === 'Documents' && <DocumentsTab p={p} sync={sync} failed={failed} setBusy={setBusy} />}
    </>
  );
}

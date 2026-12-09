 
import { useCallback, useEffect, useState } from 'react';
import { ApiError, explain, get, post, say, upload } from './api';
import { Markdown, Pager, Select, Status, Text, Thumb, ask, published, toast, useDirty, useLoad } from './ui';

interface Cover { path_base: string; ext: string; widths: number[]; width: number; height: number }
interface Item { id: number; section: string; slug: string; path: string; title: string; status: string; trashed: boolean; date: string; cover: Cover | null; revision: number }
interface Post extends Item { excerpt: string; body_md: string; cover_alt: string; meta_description: string; related: number[] }
export type Option = { id: number; name: string; line: string };

export function PostList({ owner }: { owner: boolean }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [title, setTitle] = useState<string | null>(null);
  const [data, load, err] = useLoad<{ items: Item[]; total: number; per: number }>(`posts.php?status=${status}&page=${page}&q=${encodeURIComponent(q)}`);
  const act = async (p: Item, action: string, ok: string) => { try { await post('posts.php', { action, id: p.id }); toast(ok); } catch (e) { toast(e instanceof ApiError && Object.keys(e.errors).length ? 'Open the post and fill in the missing fields first.' : explain(e), true); } load(); };
  const add = async () => { try { location.hash = `#/news/${(await post('posts.php', { action: 'create', title })).id}`; } catch (e) { toast(explain(e), true); } };
  return (
    <>
      <div className="top"><h1>News</h1><button className="b b-main" onClick={() => setTitle('')}>Add post</button></div>
      {title !== null && <form className="panel row end" onSubmit={(e) => { e.preventDefault(); void add(); }}><Text label="Title of the new post" value={title} set={setTitle} required /><button className="b b-main">Create draft</button><button type="button" className="b" onClick={() => setTitle(null)}>Cancel</button></form>}
      <div className="row end filters"><Text label="Search" type="search" value={q} set={(v) => { setQ(v); setPage(1); }} /><Select label="Show" value={status} set={(v) => { setStatus(v); setPage(1); }} options={[['', 'All posts'], ['published', 'Published'], ['draft', 'Drafts'], ['trash', 'Trash']]} /></div>
      {err && <p className="err">{err}</p>}
      {data && !data.items.length && <p className="note">Nothing here.</p>}
      <ul className="list">{data?.items.map((p) => (
        <li key={p.id}>
          <Thumb i={p.cover} />
          <div className="grow"><a href={`#/news/${p.id}`}><b>{p.title}</b></a><small>{p.date || 'No date yet'} · {p.path}</small></div>
          <Status s={p.status} trashed={p.trashed} />
          {p.trashed ? <>
            <button className="b" onClick={() => act(p, 'restore', 'Restored.')}>Restore</button>
            {owner && <button className="b" onClick={async () => { if (await ask('Delete permanently?', `“${p.title}” and its pictures are removed for good.`, 'Delete permanently')) void act(p, 'delete', 'Deleted.'); }}>Delete permanently</button>}
          </> : <>
            <button className="b" onClick={() => act(p, p.status === 'published' ? 'unpublish' : 'publish', p.status === 'published' ? 'Unpublished.' : `Live at ${p.path}`)}>{p.status === 'published' ? 'Unpublish' : 'Publish'}</button>
            <button className="b" onClick={async () => { if (await ask(`Move “${p.title}” to the Trash?`, 'It disappears from the website immediately. You can restore it from the Trash.', 'Move to Trash')) void act(p, 'trash', 'Moved to the Trash.'); }}>Move to Trash</button>
          </>}
        </li>
      ))}</ul>
      {data && <Pager page={page} per={data.per} total={data.total} go={setPage} />}
    </>
  );
}

export function Related({ value, set, max, self = 0 }: { value: number[]; set: (v: number[]) => void; max: number; self?: number }) {
  const [data] = useLoad<{ items: Option[] }>('products.php?options=1');
  const rest = (data?.items ?? []).filter((o) => Number(o.id) !== self);
  return (
    <fieldset className="f"><legend>Related products (up to {max})</legend>
      <div className="tags">{value.map((id) => { const o = rest.find((x) => Number(x.id) === id); return <button key={id} type="button" className="b b-s" aria-label={`Remove ${o?.name ?? id}`} onClick={() => set(value.filter((x) => x !== id))}>{o?.name ?? `#${id}`} ×</button>; })}</div>
      {value.length < max && <select aria-label="Add a related product" value="" onChange={(e) => e.target.value && set([...value, Number(e.target.value)])}><option value="">Add a product…</option>{rest.filter((o) => !value.includes(Number(o.id))).map((o) => <option key={o.id} value={o.id}>{o.name} ({o.line})</option>)}</select>}
    </fieldset>
  );
}

export function PostEditor({ id }: { id: number }) {
  const [p, setP] = useState<Post | null>(null);
  const [saved, setSaved] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const take = (n: Post) => { setP(n); setSaved(JSON.stringify(n)); };
  const load = useCallback(() => { get(`posts.php?id=${id}`).then((r) => take(r.post), (e) => toast(explain(e), true)); }, [id]);
  useEffect(load, [load]);
  useDirty(!!p && JSON.stringify(p) !== saved);
  if (!p) return <p>Loading…</p>;
  const ch = (d: Partial<Post>) => setP({ ...p, ...d });
  const failed = async (e: unknown) => {
    if (e instanceof ApiError) setErrors(e.errors);
    if (e instanceof ApiError && e.code === 'conflict') { if (await ask('Someone else changed this post', 'Load their version? Your unsaved changes are lost.', 'Load their version')) load(); } else toast(explain(e), true);
  };
  const save = async (then?: 'publish' | 'unpublish') => {
    setErrors({}); setBusy('Saving…');
    try {
      let r = await post('posts.php', { action: 'save', ...p });
      take(r.post);
      if (then) { r = await post('posts.php', { action: then, id }); take(r.post); }
      toast(!published(r.publish) ? 'Saved, but the pages could not be rewritten. See the dashboard.' : r.post.status === 'published' ? `Live at ${r.post.path}` : 'Draft saved.', !published(r.publish));
    } catch (e) { await failed(e); }
    setBusy('');
  };
  const send = async (file: File, action: 'cover' | 'body', alt = '') => {
    if (file.size > 8 * 1048576) { toast(say('too_large') + ' Pictures can be up to 8 MB.', true); return null; }
    const f = new FormData();
    f.set('action', action); f.set('id', String(id)); f.set('revision', String(p.revision)); f.set('alt', alt); f.set('image', file);
    try { return await upload('post-images.php', f, (s) => setBusy(`Uploading ${Math.round(s * 100)}%`)); } catch (e) { if (e instanceof ApiError && e.errors.image) toast(say(e.errors.image), true); else await failed(e); return null; } finally { setBusy(''); }
  };
  // a picture upload changes the saved post at once: keep the open edits and take only the new cover and revision
  const cover = (r: { cover: Cover | null; revision: number } | null) => { if (!r) return; setP({ ...p, cover: r.cover, revision: r.revision }); setSaved(JSON.stringify({ ...(JSON.parse(saved) as Post), cover: r.cover, revision: r.revision })); };
  return (
    <>
      <div className="top"><div><a href="#/news">← News</a><h1>{p.title || 'Untitled post'}</h1><Status s={p.status} trashed={p.trashed} /> {p.status === 'published' && !p.trashed && <a href={p.path} target="_blank" rel="noreferrer">View {p.path}</a>}</div>
        <div className="row"><span role="status">{busy}</span><button className="b" disabled={!!busy} onClick={() => save()}>{p.status === 'published' ? 'Save' : 'Save draft'}</button>{!p.trashed && (p.status === 'published' ? <button className="b" disabled={!!busy} onClick={() => save('unpublish')}>Unpublish</button> : <button className="b b-main" disabled={!!busy} onClick={() => save('publish')}>Publish</button>)}</div></div>
      <section className="panel">
        <Text label="Title" value={p.title} set={(title) => ch({ title })} error={errors.title} />
        <div className="two">
          <Text label={`Address: /${p.section}/…/`} value={p.slug} set={(slug) => ch({ slug })} error={errors.slug} hint={p.status === 'published' ? 'This post is live. If you change its address, the old one forwards to it.' : undefined} />
          <Text label="Date" type="date" value={p.date} set={(date) => ch({ date })} error={errors.date} hint="Empty: the day it is published." />
        </div>
        <Field2 label="Excerpt" value={p.excerpt} set={(excerpt) => ch({ excerpt })} error={errors.excerpt} max={500} />
        <div className="row end"><Thumb i={p.cover} /><label className="b">{p.cover ? 'Replace cover' : 'Choose cover'}<input className="file" type="file" accept="image/jpeg,image/png,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) cover(await send(f, 'cover')); }} /></label>
          <Text label="Cover description (alt text)" value={p.cover_alt} set={(cover_alt) => ch({ cover_alt })} error={errors.cover_alt} /></div>
      </section>
      <section className="panel">
        <Markdown news label="Text" value={p.body_md} set={(body_md) => ch({ body_md })} rows={26} error={errors.body_md} tools={(insert) => (
          <label className="b b-s">Picture<input className="file" type="file" accept="image/jpeg,image/png,image/webp" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; const alt = prompt('Describe the picture for people who can’t see it:') ?? ''; const r = await send(f, 'body', alt); if (r) insert(r.markdown); }} /></label>
        )} />
      </section>
      <section className="panel"><Field2 label="Search engine description (optional)" value={p.meta_description} set={(meta_description) => ch({ meta_description })} error={errors.meta_description} max={320} /><Related max={3} value={p.related} set={(related) => ch({ related })} /></section>
    </>
  );
}

export function Field2({ label, value, set, error, max }: { label: string; value: string; set: (v: string) => void; error?: string; max: number }) {
  return <Text label={label} value={value} set={set} error={error} hint={<span className={value.length > max ? 'over' : ''}>{value.length} of {max} characters</span>} />;
}

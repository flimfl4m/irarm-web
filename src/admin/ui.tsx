/* eslint-disable @typescript-eslint/no-explicit-any -- plain fetch-on-mount screens */
import { useCallback, useEffect, useId, useRef, useState, type DragEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { explain, get, post, say } from './api';

export function useLoad<T = any>(url: string): [T | null, () => void, string] {
  const [data, set] = useState<T | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { setErr(''); get(url).then(set, (e) => setErr(explain(e))); }, [url]);
  useEffect(load, [load]);
  return [data, load, err];
}

let toastTimer = 0;
/** A short message at the bottom of the screen, announced to screen readers. */
export function toast(text: string, bad = false) {
  const t = document.getElementById('toast')!;
  t.textContent = text;
  t.className = `toast on${bad ? ' bad' : ''}`;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { t.className = 'toast'; }, bad ? 9000 : 5000);
}
export const published = (r: { ok: boolean } | null | undefined) => !r || r.ok;

/** A yes/no question in a dialog. */
export function ask(title: string, text: string, yes: string): Promise<boolean> {
  return new Promise((done) => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.setAttribute('aria-labelledby', 'ask-t');
    const h = document.createElement('h2'), p = document.createElement('p'), f = document.createElement('form'), no = document.createElement('button'), ok = document.createElement('button');
    h.id = 'ask-t'; h.textContent = title; p.textContent = text; f.method = 'dialog';
    no.textContent = 'Cancel'; no.className = 'b'; no.value = ''; ok.textContent = yes; ok.className = 'b b-main'; ok.value = 'yes';
    f.append(no, ok); d.append(h, p, f); document.body.append(d);
    d.addEventListener('close', () => { done(d.returnValue === 'yes'); d.remove(); });
    d.showModal();
  });
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: ReactNode; children: (a: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  const by = [hint ? `${id}-h` : '', error ? `${id}-e` : ''].filter(Boolean).join(' ');
  return (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      {children({ id, ...(error ? { 'aria-invalid': true as const } : {}), ...(by ? { 'aria-describedby': by } : {}) })}
      {hint && <small id={`${id}-h`}>{hint}</small>}
      {error && <p className="err" id={`${id}-e`}>{say(error)}</p>}
    </div>
  );
}
export function Text({ label, value, set, error, hint, ...rest }: { label: string; value: string; set: (v: string) => void; error?: string; hint?: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  return <Field label={label} error={error} hint={hint}>{(a) => <input type="text" {...rest} {...a} value={value} onChange={(e) => set(e.target.value)} />}</Field>;
}
export function Select({ label, value, set, options, error, hint }: { label: string; value: string | number; set: (v: string) => void; options: [string | number, string][]; error?: string; hint?: ReactNode }) {
  return <Field label={label} error={error} hint={hint}>{(a) => <select {...a} value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Field>;
}
export function Check({ label, value, set }: { label: string; value: boolean; set: (v: boolean) => void }) {
  return <label className="check"><input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} /> {label}</label>;
}

/** Markdown with a live preview rendered by the server, the only place Markdown is turned into HTML. */
export function Markdown({ label, value, set, error, news = false, rows = 12, tools }: { label: string; value: string; set: (v: string) => void; error?: string; news?: boolean; rows?: number; tools?: (insert: (text: string) => void) => ReactNode }) {
  const [html, setHtml] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => { post('preview.php', { profile: news ? 'news' : 'lite', markdown: value }).then((r) => { if (!off) setHtml(r.html); }, () => undefined); }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [value, news]);
  const put = (before: string, after = '', line = false) => {
    const t = box.current!, a = t.selectionStart, b = t.selectionEnd;
    const lead = line && a > 0 && value[a - 1] !== '\n' ? '\n' : '';
    set(value.slice(0, a) + lead + before + value.slice(a, b) + after + value.slice(b));
    requestAnimationFrame(() => { t.focus(); t.selectionStart = t.selectionEnd = a + lead.length + before.length + (b - a); });
  };
  const block = (text: string) => put(`\n${text}\n`, '\n', true);
  const btn = (t: string, name: string, go: () => void) => <button key={name} type="button" className="b b-s" title={name} aria-label={/\w/.test(t) && t !== name ? `${t} ${name.toLowerCase()}` : name} onClick={go}>{t}</button>;
  return (
    <div className="md">
      <div className="md-tools" role="group" aria-label={`${label}: formatting`}>
        {btn('B', 'Bold', () => put('**', '**'))}
        {news && btn('I', 'Italic', () => put('*', '*'))}
        {btn('H2', 'Heading', () => put('## ', '', true))}
        {news && btn('H3', 'Small heading', () => put('### ', '', true))}
        {btn('•', 'Bullet list', () => put('- ', '', true))}
        {news && btn('1.', 'Numbered list', () => put('1. ', '', true))}
        {news && btn('“”', 'Quote', () => put('> ', '', true))}
        {btn('Link', 'Link', () => put('[', '](https://)'))}
        {news && btn('Table', 'Table', () => block('| Heading | Heading |\n| --- | --- |\n| Cell | Cell |'))}
        {tools?.(block)}
      </div>
      <div className="md-two">
        <Field label={label} error={error} hint={<>Blank line: new paragraph. <code>**bold**</code> <code>## Heading</code> <code>- list</code> <code>[text](https://…)</code></>}>{(a) => <textarea ref={box} {...a} rows={rows} value={value} onChange={(e) => set(e.target.value)} />}</Field>
        <div className="md-view"><h2 className="lab">Preview</h2><div className="prose" dangerouslySetInnerHTML={{ __html: html }} /></div>
      </div>
    </div>
  );
}

/** Drag and drop within a list, with buttons that do the same from the keyboard. */
export function useOrder<T>(items: T[], change: (next: T[]) => void) {
  const from = useRef(-1);
  const move = (a: number, b: number) => {
    if (a < 0 || b < 0 || b >= items.length || a === b) return;
    const n = [...items];
    n.splice(b, 0, ...n.splice(a, 1));
    change(n);
  };
  return {
    row: (i: number) => ({ draggable: true, onDragStart: (e: DragEvent) => { if ((e.target as HTMLElement).closest('input,textarea')) return; from.current = i; e.dataTransfer.effectAllowed = 'move'; }, onDragOver: (e: DragEvent) => { if (from.current >= 0) e.preventDefault(); }, onDrop: (e: DragEvent) => { if (from.current >= 0) { e.preventDefault(); move(from.current, i); from.current = -1; } } }),
    buttons: (i: number, name: string) => <span className="updown"><button type="button" className="b b-s" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>↑</button><button type="button" className="b b-s" aria-label={`Move ${name} down`} disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>↓</button></span>,
  };
}

export function Pager({ page, per, total, go }: { page: number; per: number; total: number; go: (p: number) => void }) {
  const last = Math.max(1, Math.ceil(total / per));
  return last < 2 ? null : <nav className="pager" aria-label="Pages"><button className="b" disabled={page <= 1} onClick={() => go(page - 1)}>Previous</button><span>{page} of {last}</span><button className="b" disabled={page >= last} onClick={() => go(page + 1)}>Next</button></nav>;
}
export const Thumb = ({ i }: { i: { path_base: string; ext: string; widths: number[]; surface?: string } | null }) => (i ? <img className={`thumb ${i.surface === 'paper' ? 'paper' : ''}`} src={`${i.path_base}.${i.widths[0]}.${i.ext}`} alt="" loading="lazy" /> : <span className="thumb" />);
export const when = (utc: string | null) => (utc ? new Date(`${utc.replace(' ', 'T')}Z`).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '–');
export const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
export const Status = ({ s, trashed }: { s: string; trashed?: boolean }) => <span className={`st st-${trashed ? 'trash' : s}`}>{trashed ? 'In Trash' : s === 'published' ? 'Published' : 'Draft'}</span>;

/** Set while an editor has unsaved changes: leaving then asks first. */
export const guard = { dirty: false };
export function useDirty(dirty: boolean) {
  useEffect(() => {
    guard.dirty = dirty;
    const stop = (e: BeforeUnloadEvent) => { if (guard.dirty) e.preventDefault(); };
    addEventListener('beforeunload', stop);
    return () => { guard.dirty = false; removeEventListener('beforeunload', stop); };
  }, [dirty]);
}

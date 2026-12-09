 
import { useEffect, useState } from 'react';
import { ApiError, explain, post } from './api';
import { Field, Pager, Select, Text, ask, size, toast, useLoad, when } from './ui';

interface Dash { products: Record<string, number>; posts: Record<string, number>; enquiries_new: number; subscribers: number; publisher: { active: boolean; build: string | null; published_build: string | null; at: string | null; files: number; writable: boolean; error: string | null }; server: { gd: boolean; webp: boolean; php: string; uploads_writable: boolean; upload_limit: number; cv_folder: boolean; preview: boolean }; recent: { at: string; user: string | null; action: string; entity: string | null; name: string | null }[] }

export function Dashboard() {
  const [d, load, err] = useLoad<Dash>('dashboard.php');
  const [cv, setCv] = useState('Checking…');
  const [busy, setBusy] = useState(false);
  const has = d?.server.cv_folder, preview = d?.server.preview;
  useEffect(() => {
    if (has === undefined) return;
    if (!has) { setCv('The folder could not be created'); return; }
    if (preview) { setCv('preview'); return; }
    fetch('/uploads/cv/.canary', { cache: 'no-store' }).then((r) => setCv(r.status === 403 ? 'ok' : `open:${r.status}`), () => setCv('Could not be checked'));
  }, [has, preview]);
  if (err) return <p className="err">{err}</p>;
  if (!d) return <p>Loading…</p>;
  const p = d.publisher;
  const pub = !p.active ? 'Not active (development server)' : !p.writable ? 'Not available: the site folder is not writable' : p.error ? `Problem: ${p.error}` : p.build === p.published_build ? 'Up to date' : 'Waiting for the new version';
  const Line = ({ k, v, bad }: { k: string; v: string; bad?: boolean }) => <tr><th scope="row">{k}</th><td className={bad ? 'bad' : ''}>{v}</td></tr>;
  return (
    <>
      <h1>Dashboard</h1>
      {cv.startsWith('open:') && <p className="warn" role="alert"><b>Job applicants’ CVs may be open to the public.</b> The folder uploads/cv/ answered {cv.slice(5)} instead of 403. Tell your web agency now.</p>}
      <div className="stats">
        <a href="#/products"><b>{d.products.published}</b> products live<small>{d.products.draft} drafts</small></a>
        <a href="#/news"><b>{d.posts.published}</b> posts live<small>{d.posts.draft} drafts</small></a>
        <a href="#/enquiries"><b>{d.enquiries_new}</b> new enquiries</a>
        <a href="#/subscribers"><b>{d.subscribers}</b> subscribers</a>
      </div>
      <section className="panel"><h2>Website pages</h2>
        <table className="kv"><tbody>
          <Line k="Static publishing" v={pub} bad={!p.active || !p.writable || !!p.error} />
          <Line k="Last published" v={`${when(p.at)} · ${p.files} files · build ${p.build?.slice(0, 8) ?? '–'}`} />
          <Line k="Picture processing (GD)" v={d.server.gd ? (d.server.webp ? 'Available' : 'Available, without WebP') : 'Missing: pictures can’t be uploaded'} bad={!d.server.gd} />
          <Line k="Uploads folder" v={d.server.uploads_writable ? 'Writable' : 'Not writable'} bad={!d.server.uploads_writable} />
          <Line k="Largest upload" v={size(d.server.upload_limit)} bad={d.server.upload_limit < 8 * 1048576} />
          <Line k="CV folder" v={cv === 'ok' ? 'Closed to the public' : cv === 'preview' ? 'Checked on the web server; the local preview doesn’t read .htaccess' : cv.startsWith('open:') ? `Answered ${cv.slice(5)}, must be 403` : cv} bad={!['ok', 'preview', 'Checking…'].includes(cv)} />
          <Line k="PHP" v={d.server.php} />
        </tbody></table>
        <button className="b" disabled={busy} onClick={async () => { setBusy(true); try { const r = await post('publish.php', {}); toast(`Done: ${r.publish.written} pages rewritten.`); } catch (e) { toast(explain(e), true); } setBusy(false); load(); }}>{busy ? 'Publishing…' : 'Republish all pages'}</button>
      </section>
      <section className="panel"><h2>Recent activity</h2><ul className="plain">{d.recent.map((r, i) => <li key={i}><small>{when(r.at)}</small> {r.user ?? 'System'}: {r.action.replaceAll('_', ' ')} {r.entity} {r.name}</li>)}</ul></section>
    </>
  );
}

interface Enq { id: number; form: string; form_label: string; status: string; name: string; email: string; about: string | null; created_at: string; mail_sent: boolean; phone: string | null; subject: string | null; product_name: string | null; serial: string | null; position: string | null; topic: string | null; message: string | null; page_path: string | null; admin_note: string; handled_at: string | null; handled_by: string | null; files: { id: number; name: string; bytes: number }[] }

function Enquiry({ id }: { id: number }) {
  const [d, load, err] = useLoad<{ enquiry: Enq }>(`enquiries.php?id=${id}`);
  const [note, setNote] = useState<string | null>(null);
  if (err) return <p className="err">{err}</p>;
  if (!d) return <p>Loading…</p>;
  const e = d.enquiry;
  const act = async (action: string, ok: string, more = {}) => { try { await post('enquiries.php', { action, id, ...more }); toast(ok); if (action === 'delete') location.hash = '#/enquiries'; else load(); } catch (x) { toast(explain(x), true); } };
  const rows: [string, string | null][] = [['Email', e.email], ['Phone', e.phone], ['Subject', e.subject], ['Product', e.product_name], ['Serial code', e.serial], ['Topic', e.topic], ['Position', e.position], ['Sent from', e.page_path], ['Received', when(e.created_at)], ['Emailed', e.mail_sent ? 'Yes' : 'No: the email failed, so answer from here'], ['Handled', e.handled_at ? `${when(e.handled_at)} by ${e.handled_by ?? 'a former user'}` : null]];
  return (
    <>
      <div className="top"><div><a href="#/enquiries">← Enquiries</a><h1>{e.name}</h1><p>{e.form_label}</p></div>
        <div className="row">{e.status === 'new' ? <><button className="b b-main" onClick={() => act('handled', 'Marked as handled.')}>Mark handled</button><button className="b" onClick={() => act('spam', 'Marked as spam.')}>Spam</button></> : <button className="b" onClick={() => act('reopen', 'Back in the inbox.')}>Move back to new</button>}
          <button className="b" onClick={async () => { if (await ask('Delete this enquiry?', 'It is removed for good, with any CV.', 'Delete')) void act('delete', 'Deleted.'); }}>Delete</button></div></div>
      <section className="panel"><table className="kv"><tbody>{rows.filter((r) => r[1]).map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{k === 'Email' ? <a href={`mailto:${v}`}>{v}</a> : v}</td></tr>)}</tbody></table>
        {e.files.map((f) => <p key={f.id}><a className="b" href={`/api/admin/enquiry-file.php?id=${f.id}`}>Download CV: {f.name} ({size(f.bytes)})</a></p>)}
        {e.message && <div className="message">{e.message}</div>}</section>
      <section className="panel"><Field label="Note (only admins see it)">{(a) => <textarea {...a} rows={3} value={note ?? e.admin_note} onChange={(x) => setNote(x.target.value)} />}</Field><button className="b" onClick={() => act('note', 'Note saved.', { note: note ?? e.admin_note })}>Save note</button></section>
    </>
  );
}

export function Enquiries({ id }: { id: number }) { return id ? <Enquiry key={id} id={id} /> : <Inbox />; }
function Inbox() {
  const [f, set] = useState({ status: 'new', form: '', q: '', page: 1 });
  const query = `status=${f.status}&form=${f.form}&q=${encodeURIComponent(f.q)}`;
  const [d, , err] = useLoad<{ items: Enq[]; total: number; per: number; counts: Record<string, number>; forms: Record<string, string> }>(`enquiries.php?${query}&page=${f.page}`);
  return (
    <>
      <div className="top"><h1>Enquiries</h1><a className="b" href={`/api/admin/enquiries.php?export=csv&${query}`}>Export CSV</a></div>
      <div className="row end filters"><Text label="Search" type="search" value={f.q} set={(q) => set({ ...f, q, page: 1 })} />
        <Select label="Status" value={f.status} set={(status) => set({ ...f, status, page: 1 })} options={[['new', `New (${d?.counts.new ?? 0})`], ['handled', 'Handled'], ['spam', 'Spam'], ['all', 'All']]} />
        <Select label="Form" value={f.form} set={(form) => set({ ...f, form, page: 1 })} options={[['', 'All forms'], ...Object.entries(d?.forms ?? {})]} /></div>
      {err && <p className="err">{err}</p>}
      {d && !d.items.length && <p className="note">No enquiries here.</p>}
      <ul className="list">{d?.items.map((e) => <li key={e.id}><div className="grow"><a href={`#/enquiries/${e.id}`}><b>{e.name}</b></a><small>{e.form_label}{e.about ? ` · ${e.about}` : ''}</small></div><small>{when(e.created_at)}</small>{!e.mail_sent && <span className="st st-trash">Not emailed</span>}</li>)}</ul>
      {d && <Pager page={f.page} per={d.per} total={d.total} go={(page) => set({ ...f, page })} />}
    </>
  );
}

export function Subscribers() {
  const [f, set] = useState({ status: 'subscribed', q: '', page: 1 });
  const query = `status=${f.status}&q=${encodeURIComponent(f.q)}`;
  const [d, load, err] = useLoad<{ items: { id: number; email: string; name: string | null; consent_at: string }[]; total: number; per: number }>(`subscribers.php?${query}&page=${f.page}`);
  return (
    <>
      <div className="top"><h1>Subscribers</h1><a className="b" href={`/api/admin/subscribers.php?export=csv&${query}`}>Export CSV</a></div>
      <div className="row end filters"><Text label="Search" type="search" value={f.q} set={(q) => set({ ...f, q, page: 1 })} /><Select label="Show" value={f.status} set={(status) => set({ ...f, status, page: 1 })} options={[['subscribed', 'Subscribed'], ['unsubscribed', 'Unsubscribed']]} /></div>
      {err && <p className="err">{err}</p>}
      {d && !d.items.length && <p className="note">Nobody here yet.</p>}
      <ul className="list">{d?.items.map((s) => <li key={s.id}><div className="grow"><b>{s.email}</b><small>{s.name}</small></div><small>Agreed {when(s.consent_at)}</small><button className="b" onClick={async () => { if (await ask(`Remove ${s.email}?`, 'The address is deleted from the list.', 'Remove')) { try { await post('subscribers.php', { action: 'remove', id: s.id }); } catch (e) { toast(explain(e), true); } load(); } }}>Remove</button></li>)}</ul>
      {d && <Pager page={f.page} per={d.per} total={d.total} go={(page) => set({ ...f, page })} />}
    </>
  );
}

export function Users() {
  const [d, load, err] = useLoad<{ items: { id: number; name: string; email: string; role: string; disabled: boolean; last_login_at: string | null }[]; me: number }>('users.php');
  const blank = { name: '', email: '', role: 'editor', password: '' };
  const [v, set] = useState<typeof blank | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const act = async (data: Record<string, unknown>, ok: string) => { setErrors({}); try { await post('users.php', data); toast(ok); load(); return true; } catch (e) { toast(explain(e), true); if (e instanceof ApiError) setErrors(e.errors); return false; } };
  return (
    <>
      <div className="top"><h1>Users</h1><button className="b b-main" onClick={() => set(blank)}>Add user</button></div>
      <p className="note">Editors manage products, lines, news and enquiries. Owners also manage users, subscribers and settings, and can delete permanently.</p>
      {err && <p className="err">{err}</p>}
      {v && <form className="panel" noValidate onSubmit={async (e) => { e.preventDefault(); if (await act({ action: 'create', ...v }, 'User added.')) set(null); }}>
        <div className="two"><Text label="Name" value={v.name} set={(name) => set({ ...v, name })} error={errors.name} /><Text label="Email" type="email" value={v.email} set={(email) => set({ ...v, email })} error={errors.email} />
          <Select label="Role" value={v.role} set={(role) => set({ ...v, role })} options={[['editor', 'Editor'], ['owner', 'Owner']]} /><Text label="Temporary password" autoComplete="off" value={v.password} set={(password) => set({ ...v, password })} error={errors.password} hint="At least 12 characters. They choose their own when they sign in." /></div>
        <div className="row"><button className="b b-main">Add user</button><button type="button" className="b" onClick={() => set(null)}>Cancel</button></div></form>}
      <ul className="list">{d?.items.map((u) => <li key={u.id}><div className="grow"><b>{u.name}</b><small>{u.email} · last sign-in {when(u.last_login_at)}</small></div>
        <select aria-label={`Role of ${u.name}`} value={u.role} onChange={(e) => act({ action: 'role', id: u.id, role: e.target.value }, 'Role changed.')}><option value="editor">Editor</option><option value="owner">Owner</option></select>
        <button className="b" onClick={() => { const password = prompt(`A temporary password for ${u.name} (at least 12 characters):`); if (password) void act({ action: 'temp_password', id: u.id, password }, 'Temporary password set.'); }}>Set password</button>
        {u.id !== d.me && <button className="b" onClick={() => act({ action: u.disabled ? 'enable' : 'disable', id: u.id }, u.disabled ? 'Enabled.' : 'Disabled.')}>{u.disabled ? 'Enable' : 'Disable'}</button>}</li>)}</ul>
    </>
  );
}

export function Settings() {
  const [d, load, err] = useLoad<{ settings: { enquiry_retention_months: number; careers_retention_months: number; enquiries_to: string; mail_from: string } }>('settings.php');
  const [v, set] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  if (err) return <p className="err">{err}</p>;
  if (!d) return <p>Loading…</p>;
  const s = d.settings, a = v.a ?? String(s.enquiry_retention_months), b = v.b ?? String(s.careers_retention_months);
  return (
    <>
      <h1>Settings</h1>
      <form className="panel" noValidate onSubmit={async (e) => { e.preventDefault(); setErrors({}); try { await post('settings.php', { action: 'save', enquiry_retention_months: a, careers_retention_months: b }); toast('Settings saved.'); load(); } catch (x) { toast(explain(x), true); if (x instanceof ApiError) setErrors(x.errors); } }}>
        <div className="two"><Text label="Delete enquiries after (months)" inputMode="numeric" value={a} set={(t) => set({ ...v, a: t })} error={errors.enquiry_retention_months} /><Text label="Delete job applications and CVs after (months)" inputMode="numeric" value={b} set={(t) => set({ ...v, b: t })} error={errors.careers_retention_months} /></div>
        <button className="b b-main">Save settings</button>
      </form>
      <section className="panel"><h2>Email</h2><p>Enquiries are emailed to <b>{s.enquiries_to}</b>, from {s.mail_from}. This is set when the website is deployed.</p></section>
    </>
  );
}

export function Activity() {
  const [page, setPage] = useState(1);
  const [d, , err] = useLoad<{ items: { id: number; at: string; user: string | null; action: string; entity: string | null; entity_id: number | null; detail: Record<string, unknown> }[]; total: number; per: number }>(`audit.php?page=${page}`);
  return (
    <>
      <h1>Activity</h1>
      {err && <p className="err">{err}</p>}
      <div className="scroll"><table className="grid"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Details</th></tr></thead><tbody>{d?.items.map((r) => <tr key={r.id}><td>{when(r.at)}</td><td>{r.user ?? 'System'}</td><td>{r.action.replaceAll('_', ' ')} {r.entity}</td><td>{Object.entries(r.detail).filter(([, x]) => typeof x !== 'object').map(([k, x]) => `${k}: ${String(x)}`).join(' · ')}</td></tr>)}</tbody></table></div>
      {d && <Pager page={page} per={d.per} total={d.total} go={setPage} />}
    </>
  );
}

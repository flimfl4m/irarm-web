 
import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { ApiError, explain, get, post, setCsrf, type User } from './api';
import { Text, guard, toast } from './ui';
import { ProductEditor, ProductList } from './Products';
import { Lines } from './Lines';
import { PostEditor, PostList } from './Posts';
import { Activity, Dashboard, Enquiries, Settings, Subscribers, Users } from './Office';

function useHash() {
  const [hash, set] = useState(location.hash.slice(1) || '/');
  useEffect(() => {
    let now = location.hash;
    let quiet = false;
    const on = () => {
      if (quiet) { quiet = false; return; }
      if (guard.dirty && !confirm('Leave without saving your changes?')) { quiet = true; location.hash = now; return; }
      guard.dirty = false;
      now = location.hash;
      set(location.hash.slice(1) || '/');
      scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash;
}

type Done = (u: User, csrf: string) => void;
function useForm<T extends Record<string, string>>(start: T, send: (v: T) => Promise<void>) {
  const [v, setV] = useState(start);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setMsg('');
    try { await send(v); } catch (x) { setMsg(explain(x)); if (x instanceof ApiError) setErrors(x.errors); }
    setBusy(false);
  };
  const bind = (k: keyof T & string) => ({ value: v[k], set: (t: string) => setV({ ...v, [k]: t }), error: errors[k] });
  return { submit, bind, msg, setMsg, busy, v };
}

function Setup({ done }: { done: Done }) {
  const f = useForm({ token: '', name: '', email: '', password: '' }, async (v) => { const r = await post('setup.php', v); done(r.user, r.csrf); });
  return (
    <form className="gate" onSubmit={f.submit} noValidate>
      <h1>Set up the admin</h1>
      <p>The setup code is in the file <code>private/state/setup-token.txt</code> on the web server. Open it with the hosting file manager or FTP.</p>
      <Text label="Setup code" autoComplete="off" {...f.bind('token')} />
      <Text label="Your name" autoComplete="name" {...f.bind('name')} />
      <Text label="Email" type="email" autoComplete="username" {...f.bind('email')} />
      <Text label="Password" type="password" autoComplete="new-password" hint="At least 12 characters." {...f.bind('password')} />
      <p className="err" role="alert">{f.msg}</p>
      <button className="b b-main" disabled={f.busy}>Create the owner account</button>
    </form>
  );
}
function SignIn({ done }: { done: Done }) {
  const f = useForm({ email: '', password: '' }, async (v) => { const r = await post('session.php', { action: 'login', ...v }); done(r.user, r.csrf); });
  return (
    <form className="gate" onSubmit={f.submit} noValidate>
      <h1>Sign in</h1>
      <Text label="Email" type="email" autoComplete="username" {...f.bind('email')} />
      <Text label="Password" type="password" autoComplete="current-password" {...f.bind('password')} />
      <p className="err" role="alert">{f.msg}</p>
      <button className="b b-main" disabled={f.busy}>Sign in</button>
      <a href="#/forgot">Forgot password?</a>
    </form>
  );
}
function Forgot() {
  const [sent, setSent] = useState(false);
  const f = useForm({ email: '' }, async (v) => { await post('password.php', { action: 'forgot', ...v }); setSent(true); });
  return (
    <form className="gate" onSubmit={f.submit} noValidate>
      <h1>Forgot password</h1>
      {sent ? <p role="status">If that address belongs to an admin, a link is on its way. It works once, for 30 minutes.</p> : <><Text label="Email" type="email" autoComplete="username" {...f.bind('email')} /><p className="err" role="alert">{f.msg}</p><button className="b b-main" disabled={f.busy}>Send the link</button></>}
      <a href="#/">Back to sign in</a>
    </form>
  );
}
function Reset({ token }: { token: string }) {
  const f = useForm({ password: '' }, async (v) => { await post('password.php', { action: 'reset', token, ...v }); toast('Password changed. Sign in with it.'); location.hash = '#/'; });
  return (
    <form className="gate" onSubmit={f.submit} noValidate>
      <h1>Choose a new password</h1>
      <Text label="New password" type="password" autoComplete="new-password" hint="At least 12 characters." {...f.bind('password')} />
      <p className="err" role="alert">{f.msg}</p>
      <button className="b b-main" disabled={f.busy}>Save password</button>
      <a href="#/forgot">Get a new link</a>
    </form>
  );
}
function ChangePassword({ forced, done }: { forced: boolean; done: () => void }) {
  const f = useForm({ current: '', password: '' }, async (v) => { await post('password.php', { action: 'change', ...v }); toast('Password changed.'); done(); });
  return (
    <form className="gate" onSubmit={f.submit} noValidate>
      <h1>Change password</h1>
      {forced && <p>You signed in with a temporary password. Choose your own.</p>}
      <Text label="Current password" type="password" autoComplete="current-password" {...f.bind('current')} />
      <Text label="New password" type="password" autoComplete="new-password" hint="At least 12 characters." {...f.bind('password')} />
      <p className="err" role="alert">{f.msg}</p>
      <button className="b b-main" disabled={f.busy}>Save password</button>
    </form>
  );
}

const NAV: [string, string, boolean][] = [['/', 'Dashboard', false], ['/products', 'Products', false], ['/lines', 'Lines', false], ['/news', 'News', false], ['/enquiries', 'Enquiries', false], ['/subscribers', 'Subscribers', true], ['/users', 'Users', true], ['/settings', 'Settings', true], ['/activity', 'Activity', false]];

function Screen({ hash, user, refresh }: { hash: string; user: User; refresh: () => void }) {
  const owner = user.role === 'owner';
  const [, section, id] = hash.split('/');
  if (section === 'products') return id ? <ProductEditor key={id} id={Number(id)} /> : <ProductList owner={owner} />;
  if (section === 'news') return id ? <PostEditor key={id} id={Number(id)} /> : <PostList owner={owner} />;
  if (section === 'lines') return <Lines />;
  if (section === 'enquiries') return <Enquiries id={id ? Number(id) : 0} />;
  if (section === 'activity') return <Activity />;
  if (section === 'password') return <ChangePassword forced={false} done={() => { refresh(); location.hash = '#/'; }} />;
  if (owner && section === 'subscribers') return <Subscribers />;
  if (owner && section === 'users') return <Users />;
  if (owner && section === 'settings') return <Settings />;
  return <Dashboard />;
}

function App() {
  const hash = useHash();
  const [state, set] = useState<{ user: User | null; setup: boolean } | null>(null);
  const [down, setDown] = useState('');
  const load = () => { get('session.php').then((r) => { setCsrf(r.csrf); set({ user: r.user, setup: r.setupRequired }); }, (e) => setDown(explain(e))); };
  useEffect(() => {
    load();
    const out = () => { guard.dirty = false; set((s) => s && { ...s, user: null }); toast('Your session has ended. Sign in again.', true); };
    addEventListener('irarm:signed-out', out);
    return () => removeEventListener('irarm:signed-out', out);
  }, []);
  if (down) return <main className="gate"><h1>irARM admin</h1><p role="alert">{down}</p><button className="b" onClick={() => location.reload()}>Try again</button></main>;
  if (!state) return <main className="gate"><p>Loading…</p></main>;
  const done: Done = (user, csrf) => { setCsrf(csrf); set({ user, setup: false }); };
  if (!state.user) return <main>{state.setup ? <Setup done={done} /> : hash === '/forgot' ? <Forgot /> : hash.startsWith('/reset/') ? <Reset token={hash.slice(7)} /> : <SignIn done={done} />}</main>;
  const user = state.user;
  if (user.must_change_password) return <main><ChangePassword forced done={load} /></main>;
  const here = `/${hash.split('/')[1]}`;
  const leave = async () => { await post('session.php', { action: 'logout' }).catch(() => undefined); guard.dirty = false; location.hash = '#/'; location.reload(); };
  return (
    <div className="shell">
      <header className="side">
        <a className="brand" href="#/">irARM <span>admin</span></a>
        <nav aria-label="Admin">{NAV.filter((n) => !n[2] || user.role === 'owner').map(([to, t]) => <a key={to} href={`#${to}`} aria-current={here === to ? 'page' : undefined}>{t}</a>)}</nav>
        <div className="me"><span>{user.name}</span><a href="#/password">Change password</a><a href="/" target="_blank" rel="noreferrer">View website</a><button className="b" onClick={leave}>Sign out</button></div>
      </header>
      <main className="main"><Screen hash={hash} user={user} refresh={load} /></main>
    </div>
  );
}

createRoot(document.getElementById('admin')!).render(<StrictMode><App /><div id="toast" className="toast" role="status" /></StrictMode>);

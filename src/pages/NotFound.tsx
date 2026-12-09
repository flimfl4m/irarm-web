import { PageHead, Reticle } from '../components/ui';

export default function NotFound() {
  return (
    <div className="nf"><PageHead title="Nothing in sight" eyebrow="Page not found"><p className="lead">This page has moved or never existed.</p><div className="actions"><a className="btn btn-dot" href="/products/">Our products</a><button type="button" className="btn btn-line" data-open="search">Search</button><a className="btn btn-line" href="/">Home</a></div></PageHead><Reticle /></div>
  );
}

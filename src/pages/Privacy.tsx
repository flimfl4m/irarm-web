import blocks from '../content/privacy.json';

export default function Privacy() {
  return (
    <div className="paper"><div className="wrap privacy">
      <header><h1 tabIndex={-1}>Privacy Policy</h1></header>
      <nav aria-label="Contents" className="toc"><ul>{blocks.filter((b) => b.t === 'h2').map((b) => <li key={b.id}><a href={`#${b.id}`} dangerouslySetInnerHTML={{ __html: b.html! }} /></li>)}</ul></nav>
      <div className="prose">
        {blocks.map((b, i) => {
          const html = { __html: b.html ?? '' };
          if (b.t === 'ul') return <ul key={i}>{b.items!.map((t, k) => <li key={k} dangerouslySetInnerHTML={{ __html: t }} />)}</ul>;
           
          return b.t === 'h2' ? <h2 key={i} id={b.id} dangerouslySetInnerHTML={html} /> : b.t === 'h3' ? <h3 key={i} id={b.id} dangerouslySetInnerHTML={html} /> : <p key={i} dangerouslySetInnerHTML={html} />;
        })}
      </div>
    </div></div>
  );
}

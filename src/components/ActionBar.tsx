import { SITE } from '../content/site';

/** Phones: the two actions, always in reach. */
export function ActionBar() {
  return (
    <section className="bar" aria-label="Quick contact">
      <button type="button" className="btn btn-dot" data-open="pricing">Request Pricing</button>
      <a className="btn btn-line" href={SITE.tel}>Call</a>
    </section>
  );
}

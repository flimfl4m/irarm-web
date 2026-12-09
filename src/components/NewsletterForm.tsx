import { useForm } from '../lib/forms';
import { Field, Honeypot } from './Field';

export function NewsletterForm() {
  const f = useForm('/api/newsletter.php');
  return (
    <section className="news-form" aria-labelledby="nl-h">
      <h2 id="nl-h">Newsletter</h2>
      {f.state === 'done' ? <div ref={f.done} tabIndex={-1}><p>Thank you. Check your inbox for a confirmation.</p></div> : (
        <form onSubmit={f.submit} noValidate>
          <Field errors={f.errors} name="name" label="Name" max={100} auto="name" />
          <Field errors={f.errors} name="email" label="Email" type="email" required max={190} auto="email" />
          <label className="check"><input type="checkbox" name="consent" value="1" required aria-invalid={f.errors.consent ? true : undefined} aria-describedby={f.errors.consent ? 'nl-c' : undefined} /> <span>I agree to the <a href="/privacy/">Privacy Policy</a></span></label>
          {f.errors.consent && <p className="fld-err" id="nl-c">Please tick the box to subscribe.</p>}
          <Honeypot />
          <button type="submit" className="btn btn-line" aria-disabled={f.state === 'busy'}>Subscribe</button>
          <p className="form-fail" role="alert">{f.failure}</p>
        </form>
      )}
    </section>
  );
}

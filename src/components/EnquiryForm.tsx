import { useEffect, useState } from 'react';
import { SITE } from '../content/site';
import jobs from '../content/jobs.json';
import { getJson } from '../lib/api';
import { useForm } from '../lib/forms';
import type { Json } from '../routes';
import { Field, Honeypot } from './Field';

type Form = 'pricing' | 'contact' | 'support' | 'careers';
const THANKS: Record<Form, string> = { pricing: 'Your pricing request is with us.', contact: 'Your message is with us.', support: 'Your request is with us.', careers: 'Your application is with us.' };

/** The published products, for the product selects. */
function useProducts(on: boolean) {
  const [lines, set] = useState<{ name: string; items: { slug: string; name: string }[] }[]>([]);
  useEffect(() => {
    if (on) void getJson('/api/catalog.php').then(({ body }) => body?.ok && set(body.lines.filter((l: Json) => l.count).map((l: Json) => ({ name: l.name, items: l.matrix }))), () => undefined);
  }, [on]);
  return lines;
}

export default function EnquiryForm({ form, product, productName, preset = {} }: { form: Form; product?: string; productName?: string; preset?: Record<string, string> }) {
  const f = useForm('/api/enquiry.php');
  const pick = (form === 'pricing' && !productName) || form === 'support';
  const lines = useProducts(pick);
  if (f.state === 'done') {
    return <div className="form-done" ref={f.done} tabIndex={-1}><h3>Thank you</h3><p>{THANKS[form]} We will answer by email.</p></div>;
  }
  const field = { errors: f.errors };
  return (
    <>
      <form className="form" onSubmit={f.submit} noValidate data-form={form}>
        <input type="hidden" name="form" value={form} />
        {productName && <input type="hidden" name="product" value={product} />}
        {productName && <p className="form-for">Product: <b>{productName}</b></p>}
        <Field {...field} name="name" label={form === 'pricing' ? 'Name or Company' : 'Name'} required max={100} min={2} auto={form === 'pricing' ? 'organization' : 'name'} />
        <Field {...field} name="email" label="Email" type="email" required max={190} auto="email" />
        {form !== 'support' && <Field {...field} name="phone" label="Phone number" type="tel" required={form === 'careers'} max={40} auto="tel" />}
        {form === 'contact' && <Field {...field} name="subject" label="Subject" required max={150} value={preset.subject} key={preset.subject} />}
        {form === 'support' && (
          <Field {...field} name="topic" label="What do you need?" required value={preset.topic ?? 'manual'}>
            <option value="manual">User manual</option><option value="firmware">Firmware</option><option value="warranty">Warranty</option><option value="other">Something else</option>
          </Field>
        )}
        {pick && (
          <Field {...field} name="product" label="Product" value={product && lines.length ? product : ''}>
            <option value="">Not sure yet</option>
            {lines.map((l) => <optgroup key={l.name} label={l.name}>{l.items.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}</optgroup>)}
          </Field>
        )}
        {form === 'support' && <Field {...field} name="serial" label="Serial number" max={60} />}
        {form === 'careers' && (
          <Field {...field} name="position" label="Position" required value={preset.position ?? ''}>
            <option value="" disabled>Choose a position</option>
            {jobs.map((j) => <option key={j.key} value={j.key}>{j.title}</option>)}<option value="other">Other</option>
          </Field>
        )}
        <Field {...field} name="message" label={form === 'careers' ? 'Motivation letter' : 'Message'} area required={form === 'contact' || form === 'careers'} max={5000} min={form === 'contact' || form === 'careers' ? 10 : 0} />
        {form === 'careers' && <Field {...field} name="cv" label="Upload your CV" type="file" required accept=".pdf,.doc,.docx" hint="PDF, DOC or DOCX, up to 10 MB." />}
        <Honeypot />
        <div className="form-end">
          <button type="submit" className="btn btn-dot" aria-disabled={f.state === 'busy'}>{f.state === 'busy' ? 'Sending…' : form === 'careers' ? 'Apply' : form === 'pricing' ? 'Request Pricing' : 'Send'}</button>
          <p className="form-note">We use these details only to answer your enquiry. See our <a href="/privacy/">Privacy Policy</a>.</p>
        </div>
        <p className="form-fail" role="alert">{f.failure && <>{f.failure} {f.state === 'failed' && <><a href={SITE.tel}>{SITE.phone}</a> · <a href={`mailto:${SITE.email}`}>{SITE.email}</a></>}</>}</p>
      </form>
      <noscript><p className="form-nojs">This form needs JavaScript. Call <a href={SITE.tel}>{SITE.phone}</a> or email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p></noscript>
    </>
  );
}

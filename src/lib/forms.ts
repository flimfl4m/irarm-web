import { useEffect, useRef, useState, type FormEvent } from 'react';

export const MESSAGES: Record<string, string> = {
  required: 'Please fill this in.', invalid_email: 'Please enter a valid email address.', invalid_phone: 'Use digits, spaces, + ( ) . / - only.', too_short: 'Please write a little more.', too_long: 'This is too long.',
  invalid: 'Please check this.', invalid_option: 'Please choose one.', not_found: 'Please choose a product from the list.', consent: 'Please tick the box to subscribe.', invalid_file: 'Please choose a PDF, DOC or DOCX file.',
  file_too_large: 'The file is larger than 10 MB.', too_large: 'The file is larger than 10 MB.', too_fast: 'That was quick. Please press Send once more.',
};
const FAIL = 'We could not send this. Nothing you typed is lost: please try again, or call or email us.';

/** Checks one field the way Forms.php does. */
function problem(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string {
  const v = el.value.trim();
  if (el instanceof HTMLInputElement && el.type === 'checkbox') return el.required && !el.checked ? 'consent' : '';
  if (el instanceof HTMLInputElement && el.type === 'file') {
    const f = el.files?.[0];
    if (!f) return el.required ? 'required' : '';
    return f.size > 10 * 1024 * 1024 ? 'file_too_large' : /\.(pdf|docx?)$/i.test(f.name) ? '' : 'invalid_file';
  }
  if (!v) return el.required ? 'required' : '';
  if (el.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'invalid_email';
  if (el.name === 'phone' && !/^[+0-9 ()./-]{5,40}$/.test(v)) return 'invalid_phone';
  if (el.name === 'serial' && !/^[A-Za-z0-9-]+$/.test(v)) return 'invalid';
  const min = Number(el.dataset.min ?? 0);
  return v.length < min ? 'too_short' : '';
}

/** Shared behaviour of every form: checked on submit, sent with fetch, errors by field, focus on the first one. */
export function useForm(url: string) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'failed'>('idle');
  const began = useRef(0);
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => { began.current = performance.now(); }, []);
  useEffect(() => { if (state === 'done') done.current?.focus(); }, [state]);

  const show = (form: HTMLFormElement, e: Record<string, string>) => {
    setErrors(e);
    const first = [...form.elements].find((x) => (x as HTMLInputElement).name in e) as HTMLElement | undefined;
    (first ?? form.querySelector<HTMLElement>('[type=submit]'))?.focus();
  };
  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (state === 'busy') return;
    const form = ev.currentTarget;
    const e: Record<string, string> = {};
    for (const el of form.elements) if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) && el.name) { const p = problem(el); if (p) e[el.name] = p; }
    if (Object.keys(e).length) return show(form, e);
    setErrors({});
    setState('busy');
    const body = new FormData(form);
    body.set('_elapsed', String(Math.round(performance.now() - began.current)));
    body.set('page', location.pathname);
    try {
      const r = await fetch(url, { method: 'POST', body, headers: { Accept: 'application/json' } });
      const j = await r.json();
      if (r.ok && j.ok) return setState('done');
      setState(j.errors ? 'idle' : 'failed');
      if (j.errors) show(form, j.errors);
    } catch {
      setState('failed');
    }
  };
  return { errors, state, submit, done, failure: state === 'failed' ? FAIL : errors._form ? MESSAGES[errors._form] : '' };
}

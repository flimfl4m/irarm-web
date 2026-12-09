// Calls to /api/admin/. Every POST carries the session's CSRF token; a lost session sends the app back to the sign-in page.
/* eslint-disable @typescript-eslint/no-explicit-any -- the admin's JSON is checked by PHP and typed where it is used */
export interface User { id: number; name: string; email: string; role: 'owner' | 'editor'; must_change_password: boolean }
export class ApiError extends Error {
  constructor(public status: number, public code: string, public errors: Record<string, string> = {}) { super(code); }
}
let csrf = '';
export const setCsrf = (t: string | null) => { csrf = t ?? ''; };

async function call(url: string, init?: RequestInit): Promise<any> {
  let r: Response;
  try { r = await fetch(`/api/admin/${url}`, { credentials: 'same-origin', ...init }); } catch { throw new ApiError(0, 'offline'); }
  const j = await r.json().catch(() => null);
  if (!j) throw new ApiError(r.status, r.status === 413 ? 'too_large' : 'server_error');
  if (!r.ok || j.ok === false) {
    if (r.status === 401 && j.error === 'unauthorized') dispatchEvent(new Event('irarm:signed-out'));
    throw new ApiError(r.status, j.error ?? 'invalid', j.errors ?? {});
  }
  return j;
}
export const get = (url: string) => call(url);
export const post = (url: string, data: Record<string, unknown> | FormData) =>
  call(url, { method: 'POST', headers: { 'X-CSRF-Token': csrf, ...(data instanceof FormData ? {} : { 'Content-Type': 'application/json' }) }, body: data instanceof FormData ? data : JSON.stringify(data) });

/** An upload with progress (fetch can't report it). */
export function upload(url: string, data: FormData, progress: (share: number) => void): Promise<any> {
  return new Promise((done, stop) => {
    const x = new XMLHttpRequest();
    x.open('POST', `/api/admin/${url}`);
    x.setRequestHeader('X-CSRF-Token', csrf);
    x.upload.onprogress = (e) => e.lengthComputable && progress(e.loaded / e.total);
    x.onerror = () => stop(new ApiError(0, 'offline'));
    x.onload = () => {
      let j: any = null;
      try { j = JSON.parse(x.responseText); } catch { /* a server page, not JSON */ }
      if (x.status < 300 && j?.ok) done(j); else stop(new ApiError(x.status, j?.error ?? (x.status === 413 ? 'too_large' : 'server_error'), j?.errors ?? {}));
    };
    x.send(data);
  });
}

const TEXT: Record<string, string> = {
  required: 'Fill this in.', too_long: 'This is too long.', too_short: 'This is too short.', invalid: 'Check this.', invalid_number: 'Enter a number in a sensible range.', invalid_option: 'Choose one of the options.',
  invalid_slug: 'Use lower-case letters, numbers and single hyphens.', slug_taken: 'This address is already in use.', slug_reserved: 'This address is reserved for an old link. Choose another.', invalid_email: 'Enter a valid email address.',
  email_taken: 'Someone already has this email address.', invalid_video: 'Paste a YouTube or Vimeo address.', invalid_date: 'Enter a valid date.', future_date: 'The date can’t be in the future.', half_row: 'A specification row needs both a label and a value.',
  no_file: 'Choose a file.', too_large: 'This file is too large.', upload_failed: 'The upload failed. Try again.', invalid_image: 'Use a JPEG, PNG or WebP picture.', image_dimensions: 'The picture must be between 16 and 6000 pixels a side.',
  gd_missing: 'This server can’t process pictures (the PHP extension GD is missing).', invalid_pdf: 'Use a PDF file.', invalid_token: 'This code or link isn’t valid any more.', wrong_password: 'That isn’t your current password.',
  too_weak: 'Choose a password that is harder to guess.', password_too_short: 'Use at least 12 characters.', password_is_email: 'Don’t use your email address as the password.',
  login_failed: 'The email or password is wrong, or there were too many attempts. Wait 15 minutes and try again.', rate_limited: 'Too many attempts. Wait 15 minutes and try again.', offline: 'The server can’t be reached. Check your connection.',
  server_error: 'Something went wrong on the server. Nothing was saved.', forbidden: 'Only an owner can do this.', forbidden_origin: 'This request was refused. Reload the page.', csrf: 'Your session has changed. Reload the page.', conflict: 'Someone else changed this meanwhile.',
  unauthorized: 'Your session has ended. Sign in again.', not_found: 'This no longer exists.', in_trash: 'Restore it from the Trash first.', line_not_empty: 'This line still has products (the Trash counts too). Move or delete them first.',
  last_owner: 'There must be at least one active owner.', cannot_disable_self: 'You can’t disable yourself.', already_set_up: 'The admin is already set up. Sign in instead.',
};
export const say = (code: string) => TEXT[code] ?? 'Check this.';
export const explain = (e: unknown) => (e instanceof ApiError ? (Object.keys(e.errors).length ? 'Check the marked fields.' : say(e.code)) : 'Something went wrong.');

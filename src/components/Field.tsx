import { useId, type ReactNode } from 'react';
import { MESSAGES } from '../lib/forms';

interface Props { name: string; label: string; errors: Record<string, string>; type?: string; required?: boolean; max?: number; min?: number; area?: boolean; hint?: string; auto?: string; accept?: string; value?: string; children?: ReactNode }

export function Field({ name, label, errors, type = 'text', required, max, min, area, hint, auto, accept, value, children }: Props) {
  const id = useId();
  const err = errors[name];
  const common = { id, name, required, 'aria-invalid': err ? true : undefined, 'aria-describedby': [err && `${id}-e`, hint && `${id}-h`].filter(Boolean).join(' ') || undefined, 'data-min': min, autoComplete: auto, defaultValue: type === 'file' ? undefined : value };
  return (
    <div className={area || type === 'file' ? 'fld fld-wide' : 'fld'}>
      <label htmlFor={id}>{label}{required ? '' : ' (optional)'}</label>
      <div className="fld-in">
        {children ? <select {...common} key={value}>{children}</select> : area ? <textarea {...common} maxLength={max} rows={5} /> : <input {...common} maxLength={max} type={type} accept={accept} />}
        <span className="acq" aria-hidden="true" />
      </div>
      {hint && <p className="fld-hint" id={`${id}-h`}>{hint}</p>}
      {err && <p className="fld-err" id={`${id}-e`}>{MESSAGES[err] ?? MESSAGES.invalid}</p>}
    </div>
  );
}

/** A field people never see; a robot that fills it is ignored. */
export const Honeypot = () => <div className="hp" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>;

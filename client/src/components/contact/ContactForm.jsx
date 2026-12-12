import { useRef, useState } from 'react';
import { ContactError, FIELD_NAMES, sendContact } from '../../api/contact.js';
import { useT } from '../../i18n/useT.js';
import Button from '../ui/Button.jsx';

const MAX = { name: 100, email: 200, subject: 150, body: 5000 };
const EMPTY = { name: '', email: '', subject: '', body: '' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Retourne { champ: cle de message }. */
function validate(values) {
  const errors = {};
  for (const f of FIELD_NAMES) {
    const v = values[f].trim();
    if (v === '') errors[f] = 'error.required';
    else if (v.length > MAX[f]) errors[f] = 'error.tooLong';
    else if (f === 'email' && !EMAIL_RE.test(v)) errors[f] = 'error.email';
  }
  return errors;
}

const inputCls =
  'min-h-touch w-full rounded-md border border-border bg-surface px-3 py-2 font-body text-base text-text ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-[invalid=true]:border-danger';

export default function ContactForm() {
  const t = useT('contact');
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({}); // champ -> cle de message
  const [phase, setPhase] = useState('idle'); // idle | sending | success | error
  const [statusKey, setStatusKey] = useState(null);
  const inFlight = useRef(false); // garde synchrone : un seul envoi a la fois (double clic, Entree repetee)
  const refs = useRef({});

  const onChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((er) => (er[name] ? { ...er, [name]: undefined } : er));
  };

  const focusFirst = (errs) => {
    const first = FIELD_NAMES.find((f) => errs[f]);
    if (first) refs.current[first]?.focus();
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (inFlight.current) return;
    const website = e.currentTarget.elements.website?.value ?? '';
    const local = validate(values);
    if (Object.keys(local).length > 0) {
      setErrors(local);
      setPhase('error');
      setStatusKey('status.invalid');
      focusFirst(local);
      return;
    }
    inFlight.current = true;
    setErrors({});
    setPhase('sending');
    setStatusKey(null);
    try {
      await sendContact({
        name: values.name.trim(),
        email: values.email.trim(),
        subject: values.subject.trim(),
        body: values.body.trim(),
        website,
      });
      setValues(EMPTY);
      setPhase('success');
      setStatusKey('status.success');
    } catch (err) {
      const kind = err instanceof ContactError ? err.kind : 'server';
      setPhase('error');
      if (kind === 'validation') {
        const serverErrs = {};
        for (const f of FIELD_NAMES) if (err.fields[f]) serverErrs[f] = 'error.server';
        setErrors(serverErrs);
        setStatusKey('status.invalid');
        focusFirst(serverErrs);
      } else {
        setStatusKey(`status.${kind}`);
      }
    } finally {
      inFlight.current = false;
    }
  };

  const sending = phase === 'sending';
  const props = (name) => ({
    id: `contact-${name}`,
    name,
    value: values[name],
    onChange,
    maxLength: MAX[name],
    required: true,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': `contact-${name}-error`,
    ref: (el) => {
      refs.current[name] = el;
    },
    className: inputCls,
    readOnly: sending,
  });
  const row = (name, label, control) => (
    <div className="flex flex-col gap-1">
      <label htmlFor={`contact-${name}`} className="font-medium">
        {label}
      </label>
      {control}
      <p id={`contact-${name}-error`} className="m-0 min-h-[1.25rem] text-sm text-danger">
        {errors[name] ? t(errors[name]) : ''}
      </p>
    </div>
  );

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={sending} className="flex flex-col gap-3">
      <p className="m-0 text-muted">{t('form.required')}</p>
      {row('name', t('label.name'), <input type="text" autoComplete="name" {...props('name')} />)}
      {row('email', t('label.email'), <input type="email" autoComplete="email" inputMode="email" spellCheck={false} {...props('email')} />)}
      {row('subject', t('label.subject'), <input type="text" autoComplete="off" {...props('subject')} />)}
      {row('body', t('label.body'), <textarea rows={7} autoComplete="off" {...props('body')} />)}

      {/* Piege a robots : hors ecran, hors tabulation, ignore des lecteurs d'ecran. */}
      <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
        <label htmlFor="contact-website">{t('label.website')}</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div>
        <Button type="submit" aria-disabled={sending || undefined} className={sending ? 'cursor-wait opacity-70' : undefined}>
          {sending ? t('sending') : t('submit')}
        </Button>
      </div>
      <p
        role="status"
        aria-live="polite"
        data-phase={phase}
        className={phase === 'success' ? 'm-0 text-success' : 'm-0 text-danger'}
      >
        {statusKey ? t(statusKey) : ''}
      </p>
    </form>
  );
}

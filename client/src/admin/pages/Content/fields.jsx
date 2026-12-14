import Button from '../../../components/ui/Button.jsx';
import { newLoc } from '../../validation/site.js';

export const inputCls =
  'min-h-touch w-full rounded-md border border-border bg-bg px-3 py-2 text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-[invalid=true]:border-danger';

export const idOf = (sid, path) => `${sid}-${String(path).replace(/\./g, '-')}`;

/** Champ avec label, aide et erreur liees (aria-describedby, aria-invalid). */
export function Field({ id, label, required, hint, error, children }) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-err` : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      {hint ? (
        <p id={`${id}-hint`} className="m-0 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined, 'aria-required': required ? 'true' : undefined })}
      {error ? (
        <p id={`${id}-err`} className="m-0 text-sm text-danger">
          <span aria-hidden="true">! </span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function TextInput({ area, ...p }) {
  return area ? <textarea rows={4} {...p} className={inputCls} /> : <input type="text" {...p} className={inputCls} />;
}

/** FR et EN cote a cote (une colonne sous 640 px). */
function LocPair({ sid, path, label, value, onChange, errors, area, required }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 font-semibold">{label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {['fr', 'en'].map((l) => (
          <Field key={l} id={idOf(sid, `${path}.${l}`)} label={`${label} (${l.toUpperCase()})`} required={required} error={errors[`${path}.${l}`]}>
            {(a) => <TextInput area={area} lang={l} value={value[l]} onChange={(e) => onChange({ ...value, [l]: e.target.value })} {...a} />}
          </Field>
        ))}
      </div>
    </fieldset>
  );
}

function LocList({ sid, path, f, label, value, onChange, errors, t }) {
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-1 font-semibold">{label}</legend>
      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {value.map((item, i) => (
          <li key={item._k} className="rounded-md border border-border p-3">
            <LocPair
              sid={sid}
              path={`${path}.${i}`}
              label={`${label} ${i + 1}`}
              value={item}
              area={f.area}
              errors={errors}
              t={t}
              onChange={(v) => onChange(value.map((x, j) => (j === i ? { _k: x._k, ...v } : x)))}
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="secondary" aria-disabled={i === 0 || undefined} onClick={() => i > 0 && move(i, -1)} aria-label={`${t('moveUp')} : ${label} ${i + 1}`}>
                {t('moveUp')}
              </Button>
              <Button variant="secondary" aria-disabled={i === value.length - 1 || undefined} onClick={() => i < value.length - 1 && move(i, 1)} aria-label={`${t('moveDown')} : ${label} ${i + 1}`}>
                {t('moveDown')}
              </Button>
              <Button variant="secondary" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`${t('remove')} : ${label} ${i + 1}`}>
                {t('remove')}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {errors[path] ? (
        <p className="mt-1 text-sm text-danger">
          <span aria-hidden="true">! </span>
          {errors[path]}
        </p>
      ) : null}
      <Button variant="secondary" className="mt-3" disabled={value.length >= f.maxItems} onClick={() => onChange([...value, newLoc()])}>
        {t('add')} : {label}
      </Button>
    </fieldset>
  );
}

function Contact({ sid, path, label, value, onChange, errors, t }) {
  const kind = path === 'email' ? 'email' : 'phone';
  const id = idOf(sid, `${path}.value`);
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border p-3">
      <Field id={id} label={label} error={errors[`${path}.value`]}>
        {(a) => <input type={kind === 'email' ? 'email' : 'tel'} autoComplete="off" value={value.value} onChange={(e) => onChange({ ...value, value: e.target.value })} {...a} className={inputCls} />}
      </Field>
      <label className="inline-flex min-h-touch items-center gap-2">
        <input type="checkbox" className="h-5 w-5" checked={value.visible} onChange={(e) => onChange({ ...value, visible: e.target.checked })} />
        {t(`publish.${kind}`)}
      </label>
    </div>
  );
}

/** Rendu d'un champ du modele (validation/site.js). */
export function FieldInput({ sid, f, path, value, onChange, errors, t }) {
  const label = t(`field.${f.name}`);
  const err = errors[path];
  if (f.type === 'loc') return <LocPair {...{ sid, path, label, value, onChange, errors }} area={f.area} />;
  if (f.type === 'locList') return <LocList {...{ sid, path, f, label, value, onChange, errors, t }} />;
  if (f.type === 'contact') return <Contact {...{ sid, path, label, value, onChange, errors, t }} />;
  if (f.type === 'select') {
    return (
      <Field id={idOf(sid, path)} label={label} error={err}>
        {(a) => (
          <select value={value} onChange={(e) => onChange(e.target.value)} {...a} className={inputCls}>
            {f.options.map((o) => (
              <option key={o} value={o}>
                {t(`option.${o}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
    );
  }
  return (
    <Field id={idOf(sid, path)} label={label} required={f.required} error={err}>
      {(a) => <TextInput value={value} onChange={(e) => onChange(e.target.value)} {...(f.type === 'url' ? { inputMode: 'url', autoComplete: 'off' } : {})} {...a} />}
    </Field>
  );
}

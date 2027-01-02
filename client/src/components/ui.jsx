import { useEffect, useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePage } from '../hooks.js';

// A status stays in the page while empty: screen readers only announce a change
// inside one they already know. An alert is announced when it appears.
export function Notice({ tone = 'info', children }) {
  if (tone === 'error') return children ? <p className="notice error" role="alert">{children}</p> : null;
  return <p className={`notice ${tone}`} role="status">{children || null}</p>;
}

// A message handed over by the page before this one, such as "Saved."
export function PageMessage() {
  const { state } = useLocation();
  const [text, setText] = useState('');
  useEffect(() => { setText(state?.message ?? ''); }, [state]);
  return <Notice>{text}</Notice>;
}

export function LoadError({ error, retry }) {
  // The button goes away with the error, so the focus moves to what holds both.
  function again(e) {
    e.currentTarget.closest('[tabindex="-1"]')?.focus({ preventScroll: true });
    retry();
  }
  return (
    <div className="state" role="alert">
      <p>{error.message}</p>
      <button type="button" className="primary" onClick={again}>Try again</button>
    </div>
  );
}

export function Empty({ title, children }) {
  return <div className="state"><p>{title}</p>{children}</div>;
}

export function SkeletonRows({ count = 4 }) {
  return (
    <div className="skeletons">
      <p className="visually-hidden" role="status">Loading</p>
      {Array.from({ length: count }, (_, i) => (
        <div className="row skeleton" key={i} aria-hidden="true">
          <span className="thumb" /><span className="lines"><i /><i /><i /></span>
        </div>
      ))}
    </div>
  );
}

export function Field({ label, hint, error, as: Tag = 'input', ...props }) {
  const id = useId();
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={Boolean(error)} aria-describedby={notes || undefined} {...props} />
      {hint && <p className="hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p className="field-error" id={`${id}-error`} role="alert">{error}</p>}
    </div>
  );
}

// A button that asks first, in place. onConfirm may throw: the message shows here.
export function Confirm({ label, question, yes, onConfirm, disabled }) {
  const [step, setStep] = useState('idle');
  const [error, setError] = useState('');
  const busy = step === 'busy';

  const blocked = busy || disabled;

  async function confirm() {
    if (blocked) return;
    setStep('busy');
    setError('');
    try {
      await onConfirm();
      setStep('idle');
    } catch (e) {
      setError(e.message);
      setStep('asking');
    }
  }

  if (step === 'idle' || step === 'cancelled') {
    return (
      <button type="button" className="danger" disabled={disabled} autoFocus={step === 'cancelled'} onClick={() => setStep('asking')}>
        {label}
      </button>
    );
  }
  return (
    <div className="confirm" role="group" aria-label={question}>
      <p>{question}</p>
      <div className="actions">
        <button type="button" className="danger solid" aria-disabled={blocked} onClick={confirm}>{busy ? 'Please wait…' : yes}</button>
        <button type="button" autoFocus disabled={busy} onClick={() => { setError(''); setStep('cancelled'); }}>Cancel</button>
      </div>
      <Notice tone="error">{error}</Notice>
    </div>
  );
}

// A whole page that is only a heading, a sentence and a way forward.
export function MessagePage({ title, text, children }) {
  usePage(title, text);
  return (
    <div className="page">
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="actions">{children}</div>
    </div>
  );
}

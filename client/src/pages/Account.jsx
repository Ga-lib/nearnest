import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, titleOf } from '../api.js';
import { useAuth } from '../auth.jsx';
import ListingRow from '../components/ListingRow.jsx';
import { Confirm, Empty, Field, LoadError, Notice, PageMessage, SkeletonRows } from '../components/ui.jsx';
import { useFieldErrors, useLoad, usePage } from '../hooks.js';

const LOGIN = { title: 'Log in', about: 'Log in to NearNest to save homes, contact owners and manage your listings.', button: 'Log in', busy: 'Logging in…', other: 'New here? Sign up' };
const REGISTER = { title: 'Sign up', about: 'Create a NearNest account to save homes, contact owners and add your own place.', button: 'Create account', busy: 'Creating account…', other: 'I already have an account' };

export function Login() {
  const { user, enter } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { errors, check, clear, fromServer } = useFieldErrors();
  const login = mode === 'login';
  const text = login ? LOGIN : REGISTER;
  const from = state?.from ?? '/';
  usePage(text.title, text.about);
  useEffect(() => { if (user) navigate(from, { replace: true }); }, [user, from, navigate]);

  async function submit(e) {
    e.preventDefault();
    const target = e.currentTarget;
    setError('');
    if (!check(target)) return;
    const { name, ...rest } = form;
    setBusy(true);
    try {
      await enter(mode, login ? rest : { name, ...rest });
    } catch (err) {
      setError(fromServer(err, target));
    } finally {
      setBusy(false);
    }
  }
  const input = (name, label, props) => (
    <Field label={label} name={name} required value={form[name]} error={errors[name]}
      onChange={(e) => setForm({ ...form, [name]: e.target.value })} {...props} />
  );
  return (
    <div className="page narrow">
      <h1>{text.title}</h1>
      <PageMessage />
      <form className="panel" onSubmit={submit} noValidate>
        {!login && input('name', 'Name', { autoComplete: 'name', minLength: 2, maxLength: 60 })}
        {input('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {input('password', 'Password', login
          ? { type: 'password', autoComplete: 'current-password' }
          : { type: 'password', autoComplete: 'new-password', minLength: 8, hint: 'At least 8 characters.' })}
        <p className="hint">This is a portfolio demo. Do not use a password you use elsewhere.</p>
        <Notice tone="error">{error}</Notice>
        <button className="primary" disabled={busy}>{busy ? text.busy : text.button}</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => { setMode(login ? 'register' : 'login'); setError(''); clear(); }}>{text.other}</button>
      </form>
    </div>
  );
}

// The loading and error states of a list. children gets the items.
function Items({ list, children }) {
  if (list.error) return <LoadError error={list.error} retry={list.reload} />;
  return list.data ? children(list.data.items) : <SkeletonRows />;
}

export function Saved() {
  const { user } = useAuth();
  const list = useLoad('/me/favourites');
  const heading = useRef(null);
  const count = user.favourites.length;
  const before = useRef(count);
  usePage('Saved homes', 'The rooms and flats in Dhaka that you saved on NearNest.');
  // Un-saving takes the row away together with its focused heart.
  useEffect(() => { if (count !== before.current) heading.current.focus({ preventScroll: true }); }, [count]);
  return (
    <div className="page">
      <h1 ref={heading} tabIndex={-1}>Saved homes</h1>
      <Items list={list}>
        {(items) => {
          const shown = items.filter((l) => user.favourites.includes(l.id));
          return shown.length
            ? <ul className="rows boxed">{shown.map((l) => <ListingRow key={l.id} listing={l} />)}</ul>
            : <Empty title="Nothing saved yet. Tap the heart on a home to keep it here."><Link className="button primary" to="/">Search homes</Link></Empty>;
        }}
      </Items>
    </div>
  );
}

// An email or phone number becomes a link. Anything else stays text.
function Contact({ value }) {
  const text = value.trim();
  if (/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(text)) return <a href={`mailto:${text}`}>{text}</a>;
  const number = text.replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6);
  const digits = number.replace(/\D/g, '');
  if (/^\+?[\d\s().-]+$/.test(number) && digits.length >= 7 && digits.length <= 15) {
    return <a href={`tel:${number.startsWith('+') ? '+' : ''}${digits}`}>{text}</a>;
  }
  return text;
}

export function Mine() {
  const listings = useLoad('/me/listings');
  const enquiries = useLoad('/me/enquiries');
  const add = <Link className="button primary" to="/add">Add your place</Link>;
  usePage('My listings', 'Your own listings on NearNest and the messages people sent about them.');
  return (
    <div className="page">
      <div className="heading"><h1>My listings</h1>{listings.data?.items.length > 0 && add}</div>
      <PageMessage />
      <Items list={listings}>
        {(items) => (items.length ? (
          <ul className="rows boxed">
            {items.map((l) => (
              <ListingRow key={l.id} listing={l} tag={l.status === 'removed' && 'Removed by an admin'}
                action={l.status === 'active'
                  ? <Link className="button" to={`/edit/${l.id}`} aria-label={`Edit ${titleOf(l)} and its photos`}>Edit</Link>
                  : <span />} />
            ))}
          </ul>
        ) : <Empty title="You have no listings yet.">{add}</Empty>)}
      </Items>
      <h2>Enquiries</h2>
      <Items list={enquiries}>
        {(items) => (items.length ? (
          <ul className="rows boxed">
            {items.map((e) => (
              <li className="entry" key={e.id}>
                <h3>{e.from} about {e.listing}</h3>
                <p>{e.message}</p>
                <p className="contact">Contact: <Contact value={e.contact} /></p>
              </li>
            ))}
          </ul>
        ) : <Empty title="No enquiries yet. Messages about your listings will show here." />)}
      </Items>
    </div>
  );
}

function Report({ report: r, onStart, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function dismiss() {
    setBusy(true);
    setError('');
    onStart();
    try {
      await api(`/admin/reports/${r.id}/dismiss`, { method: 'POST' });
      onDone('Report dismissed.');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  async function remove() {
    onStart();
    await api(`/admin/listings/${r.listing.id}/remove`, { method: 'POST' });
    onDone('Listing removed.');
  }
  return (
    <li className="entry">
      <h3><Link to={`/listing/${r.listing.id}`}>{titleOf(r.listing)}</Link></h3>
      <p>{r.reason}</p>
      <div className="actions">
        <Confirm label="Remove listing" question="Remove this listing?" yes="Yes, remove" onConfirm={remove} disabled={busy} />
        <button type="button" disabled={busy} onClick={dismiss}>{busy ? 'Dismissing…' : 'Dismiss'}</button>
      </div>
      <Notice tone="error">{error}</Notice>
    </li>
  );
}

export function Admin() {
  const reports = useLoad('/admin/reports');
  const [message, setMessage] = useState('');
  const heading = useRef(null);
  usePage('Open reports', 'Reports about NearNest listings that an admin still has to check.');

  // The report goes away together with its focused button.
  function done(text) {
    setMessage(text);
    reports.reload();
    heading.current.focus({ preventScroll: true });
  }
  return (
    <div className="page">
      <h1 ref={heading} tabIndex={-1}>Open reports</h1>
      <Notice>{message}</Notice>
      <Items list={reports}>
        {(items) => (items.length ? (
          <ul className="rows boxed">
            {items.map((r) => <Report key={r.id} report={r} onStart={() => setMessage('')} onDone={done} />)}
          </ul>
        ) : <Empty title="No open reports."><Link className="button" to="/">Search homes</Link></Empty>)}
      </Items>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, taka } from '../api.js';
import { useAuth } from '../auth.jsx';
import ListingCard from '../components/ListingCard.jsx';

export function Login() {
  const { user, enter } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  useEffect(() => { if (user) navigate('/', { replace: true }); }, [user, navigate]);

  async function submit(e) {
    e.preventDefault();
    const { name, ...rest } = form;
    try {
      await enter(mode, mode === 'login' ? rest : { name, ...rest });
    } catch (err) {
      setError(err.message);
    }
  }
  const input = (key, text, props) => (
    <label>{text}<input required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} /></label>
  );
  return (
    <main className="page">
      <form className="panel" onSubmit={submit}>
        <h1>{mode === 'login' ? 'Log in' : 'Sign up'}</h1>
        {mode === 'register' && input('name', 'Name', { autoComplete: 'name', minLength: 2 })}
        {input('email', 'Email', { type: 'email', autoComplete: 'email' })}
        {input('password', 'Password', { type: 'password', minLength: mode === 'login' ? 1 : 8, autoComplete: mode === 'login' ? 'current-password' : 'new-password' })}
        <button className="primary">{mode === 'login' ? 'Log in' : 'Create account'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
          {mode === 'login' ? 'New here? Sign up' : 'I already have an account'}
        </button>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="meta">This is a portfolio demo. Do not use a password you use elsewhere.</p>
      </form>
    </main>
  );
}

function useList(path) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api(path).then((d) => setItems(d.items)).catch((e) => setError(e.message)), [path]);
  useEffect(() => { load(); }, [load]);
  return { items, error, load };
}

export function Saved() {
  const { user } = useAuth();
  const { items, error } = useList('/me/favourites');
  const shown = items?.filter((l) => user.favourites.includes(l.id));
  return (
    <main className="page">
      <h1>Saved homes</h1>
      {error && <p className="error">{error}</p>}
      {shown?.length === 0 && <p className="empty">Nothing saved yet. Tap ♡ on a home.</p>}
      {shown?.map((l) => <ListingCard key={l.id} listing={l} />)}
    </main>
  );
}

export function Mine() {
  const listings = useList('/me/listings');
  const enquiries = useList('/me/enquiries');
  return (
    <main className="page">
      <h1>My listings</h1>
      <Link className="button primary" to="/add">Add your place</Link>
      {listings.error && <p className="error">{listings.error}</p>}
      {listings.items?.length === 0 && <p className="empty">You have no listings yet.</p>}
      {listings.items?.map((l) => (
        <div className="panel" key={l.id}>
          <Link to={`/listing/${l.id}`}>{l.title}</Link>
          <span>{taka(l.price)} · {l.area}{l.status === 'removed' && ' · removed by an admin'}</span>
          {l.status === 'active' && <Link to={`/edit/${l.id}`}>Edit and photos</Link>}
        </div>
      ))}
      <h2>Enquiries</h2>
      {enquiries.error && <p className="error">{enquiries.error}</p>}
      {enquiries.items?.length === 0 && <p className="empty">No enquiries yet.</p>}
      {enquiries.items?.map((e) => (
        <div className="panel" key={e.id}>
          <strong>{e.from} about {e.listing}</strong>
          <span>{e.message}</span>
          <span>Contact: {e.contact}</span>
        </div>
      ))}
    </main>
  );
}

export function Admin() {
  const reports = useList('/admin/reports');
  async function act(path) {
    try {
      await api(path, { method: 'POST' });
      reports.load();
    } catch (e) {
      alert(e.message);
    }
  }
  return (
    <main className="page">
      <h1>Open reports</h1>
      {reports.error && <p className="error">{reports.error}</p>}
      {reports.items?.length === 0 && <p className="empty">No open reports.</p>}
      {reports.items?.map((r) => (
        <div className="panel" key={r.id}>
          <Link to={`/listing/${r.listing.id}`}>{r.listing.title}</Link>
          <span>{r.reason}</span>
          <div className="row">
            <button onClick={() => confirm('Remove this listing?') && act(`/admin/listings/${r.listing.id}/remove`)}>Remove listing</button>
            <button onClick={() => act(`/admin/reports/${r.id}/dismiss`)}>Dismiss</button>
          </div>
        </div>
      ))}
    </main>
  );
}

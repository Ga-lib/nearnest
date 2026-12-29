import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, label, taka } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Heart } from '../components/ListingCard.jsx';
import { createMap } from '../map.js';

function Send({ title, path, fields, done }) {
  const [values, setValues] = useState({});
  const [status, setStatus] = useState('');
  async function submit(e) {
    e.preventDefault();
    try {
      await api(path, { method: 'POST', body: values });
      setStatus(done);
      e.target.reset();
    } catch (err) {
      setStatus(err.message);
    }
  }
  return (
    <form onSubmit={submit} className="panel">
      <h2>{title}</h2>
      {fields.map(([name, text, long]) => {
        const Tag = long ? 'textarea' : 'input';
        return (
          <label key={name}>{text}
            <Tag required minLength={5} maxLength={long ? 500 : 120} onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))} />
          </label>
        );
      })}
      <button className="primary">Send</button>
      {status && <p role="status">{status}</p>}
    </form>
  );
}

export default function Listing() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const element = useRef(null);

  useEffect(() => { api(`/listings/${id}`).then(setData).catch((e) => setError(e.message)); }, [id, user]);

  useEffect(() => {
    if (!data) return undefined;
    const at = [data.listing.location.lat, data.listing.location.lng];
    const map = createMap(element.current, at, 15);
    L.circle(at, { radius: 200, color: '#1f5c4d' }).addTo(map);
    return () => map.remove();
  }, [data]);

  if (error) return <main className="page"><p className="error">{error}</p><Link to="/">Back to search</Link></main>;
  if (!data) return <main className="page">Loading…</main>;
  const l = data.listing;

  async function remove() {
    if (!confirm('Delete this listing for good?')) return;
    try {
      await api(`/listings/${id}`, { method: 'DELETE' });
      navigate('/mine');
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <main className="page">
      {l.photos.length > 0 && <div className="gallery">{l.photos.map((p) => <img key={p} src={p} alt={l.title} />)}</div>}
      <div className="row spread"><h1>{l.title}</h1><Heart id={l.id} /></div>
      {l.isDemo && <p className="notice">Fictional demo listing. This home does not exist.</p>}
      <p className="price">{taka(l.price)} <small>/ month</small></p>
      <p>{label(l.type)} · {l.rooms} {l.rooms === 1 ? 'room' : 'rooms'}{l.sizeSqft ? ` · ${l.sizeSqft} sq ft` : ''} · {l.area}</p>
      <p>{l.description}</p>
      <div ref={element} className="map small" />
      <p className="meta">The circle shows the approximate spot. The exact address is not public.</p>
      {data.canEdit && (
        <div className="row">
          <Link className="button" to={`/edit/${l.id}`}>Edit</Link>
          <button onClick={remove}>Delete</button>
        </div>
      )}
      {!user && <p><Link to="/login">Log in</Link> to contact the owner or report this listing.</p>}
      {user && !data.canEdit && !l.isDemo && (
        <Send title="Ask the owner" path={`/listings/${id}/enquiries`} done="Sent. The owner will see your contact."
          fields={[['message', 'Your message', true], ['contact', 'Your phone or email (only the owner sees it)', false]]} />
      )}
      {user && (
        <details><summary>Report this listing</summary>
          <Send title="Report" path={`/listings/${id}/report`} done="Thank you. An admin will check it." fields={[['reason', 'What is wrong?', true]]} />
        </details>
      )}
    </main>
  );
}

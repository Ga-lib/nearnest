import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, label, shrink } from '../api.js';
import { createMap, DHAKA, pin } from '../map.js';

const BLANK = { title: '', description: '', type: 'flat', price: '', rooms: 1, sizeSqft: '', area: 'Mirpur', address: '', phone: '', location: null };

export default function ListingForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(id ? null : BLANK);
  const [options, setOptions] = useState({ areas: [], types: [] });
  const [photos, setPhotos] = useState([]);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const element = useRef(null);
  const marker = useRef(null);
  const map = useRef(null);
  const loaded = Boolean(form);

  useEffect(() => { api('/options').then(setOptions).catch(() => {}); }, []);
  useEffect(() => {
    if (!id) return;
    api(`/listings/${id}/private`).then(({ listing: l }) => {
      setForm({ ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, l[k] ?? ''])), location: l.exactLocation });
      setPhotos(l.photos);
    }).catch((e) => setStatus(e.message));
  }, [id]);

  function move(latlng) {
    const location = { lat: +latlng.lat.toFixed(6), lng: +latlng.lng.toFixed(6) };
    if (marker.current) marker.current.setLatLng(location);
    else marker.current = L.marker(location, { icon: pin('Home', true) }).addTo(map.current);
    setForm((f) => ({ ...f, location }));
  }

  useEffect(() => {
    if (!loaded) return undefined;
    map.current = createMap(element.current, form.location ?? DHAKA, form.location ? 16 : 12);
    map.current.on('click', (e) => move(e.latlng));
    if (form.location) move(form.location);
    return () => { map.current.remove(); marker.current = null; };
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) return <main className="page">{status || 'Loading…'}</main>;

  const input = (name, text, props = {}) => (
    <label>{text}<input value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required {...props} /></label>
  );
  const select = (name, text, values) => (
    <label>{text}
      <select value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })}>
        {values.map((v) => <option key={v} value={v}>{label(v)}</option>)}
      </select>
    </label>
  );

  async function save(e) {
    e.preventDefault();
    if (!form.location) return setStatus('Tap the map to set the location.');
    setBusy(true);
    try {
      const body = { ...form, price: Number(form.price), rooms: Number(form.rooms), sizeSqft: form.sizeSqft === '' ? null : Number(form.sizeSqft) };
      const { listing } = await api(id ? `/listings/${id}` : '/listings', { method: id ? 'PUT' : 'POST', body });
      navigate(id ? `/listing/${id}` : `/edit/${listing.id}`, { replace: true });
      setStatus(id ? 'Saved.' : 'Saved. Now add photos below.');
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function addPhoto(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setStatus('Uploading…');
    try {
      const data = new FormData();
      data.append('photo', await shrink(file), 'photo.jpg');
      const { listing } = await api(`/listings/${id}/photos`, { method: 'POST', form: data });
      setPhotos(listing.photos);
      setStatus('Photo added.');
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removePhoto(url) {
    try {
      const { listing } = await api(`/listings/${id}/photos/${url.split('/').pop()}`, { method: 'DELETE' });
      setPhotos(listing.photos);
    } catch (err) {
      setStatus(err.message);
    }
  }

  return (
    <main className="page">
      <h1>{id ? 'Edit listing' : 'Add your place'}</h1>
      <form onSubmit={save} className="panel">
        {input('title', 'Title', { minLength: 8, maxLength: 100 })}
        <label>Description (no phone numbers or exact address)
          <textarea maxLength={1500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        {select('type', 'Type', options.types)}
        {input('price', 'Rent per month (৳)', { type: 'number', min: 500, max: 1000000 })}
        {input('rooms', 'Rooms', { type: 'number', min: 1, max: 20 })}
        {input('sizeSqft', 'Size in sq ft (optional)', { type: 'number', min: 50, max: 20000, required: false })}
        {select('area', 'Area', options.areas)}
        {input('address', 'Exact address (private)', { minLength: 5, maxLength: 200 })}
        {input('phone', 'Phone (private)', { type: 'tel' })}
        <span>Tap the map where the home is. Others only see a point 80 to 200 m away.</span>
        <div ref={element} className="map small" />
        <button className="primary" disabled={busy}>Save</button>
        {status && <p role="status">{status}</p>}
      </form>
      {id && (
        <section className="panel">
          <h2>Photos ({photos.length} of 5)</h2>
          <div className="gallery">
            {photos.map((p) => <figure key={p}><img src={p} alt="Your place" /><button onClick={() => removePhoto(p)}>Remove</button></figure>)}
          </div>
          {photos.length < 5 && <input type="file" accept="image/jpeg,image/png,image/webp" onChange={addPhoto} disabled={busy} />}
        </section>
      )}
    </main>
  );
}

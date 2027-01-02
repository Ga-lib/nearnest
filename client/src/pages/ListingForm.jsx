import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, label, shrink } from '../api.js';
import { CameraIcon, LocateIcon, PinIcon } from '../components/icons.jsx';
import { Confirm, Field, LoadError, Notice, PageMessage, SkeletonRows } from '../components/ui.jsx';
import { useFieldErrors, useLoad, usePage } from '../hooks.js';
import { BANGLADESH, createMap, DHAKA, pin } from '../map.js';

const BLANK = { title: '', description: '', type: 'flat', price: '', rooms: 1, sizeSqft: '', area: 'Mirpur', address: '', phone: '', location: null };
const MAX_PHOTOS = 5;

// The map and its two buttons, so a location can also be set without tapping.
function LocationPicker({ value, error, onChange, onError }) {
  const element = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const asked = useRef(0); // a location only counts for the latest question
  const [locating, setLocating] = useState(false);

  function mark(location) {
    if (marker.current) marker.current.setLatLng(location);
    else marker.current = L.marker(location, { icon: pin('Home', true), interactive: false, keyboard: false }).addTo(map.current);
  }

  function place(latlng) {
    const location = { lat: +latlng.lat.toFixed(6), lng: +latlng.lng.toFixed(6) };
    asked.current += 1;
    setLocating(false);
    if (!BANGLADESH.contains(location)) return onError('That spot is outside Bangladesh. Choose another one.');
    mark(location);
    onChange(location);
  }

  useEffect(() => {
    map.current = createMap(element.current, value ?? DHAKA, value ? 16 : 12);
    map.current.on('click', (e) => place(e.latlng));
    // Only marked, not chosen again: rounding it would move the public point.
    if (value) mark(value);
    return () => {
      asked.current += 1;
      map.current.remove();
      map.current = null;
      marker.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function locate() {
    if (locating) return;
    if (!navigator.geolocation) return onError('This browser cannot share a location. Use the map instead.');
    setLocating(true);
    const turn = asked.current += 1;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (turn !== asked.current) return;
        const at = { lat: coords.latitude, lng: coords.longitude };
        if (BANGLADESH.contains(at)) map.current.setView(at, 16, { animate: false });
        place(at);
      },
      () => {
        if (turn !== asked.current) return;
        setLocating(false);
        onError('Location is off or blocked. Use the map instead.');
      },
      { timeout: 10000 },
    );
  }

  return (
    <div className="field" role="group" aria-label="Spot on the map">
      <p>Tap the map where the home is, or use a button below.</p>
      <p className="hint">Others only see a point 80 to 200 m away.</p>
      <div ref={element} className="map small" role="region" aria-label="Map for choosing the spot" />
      <div className="actions">
        <button type="button" onClick={() => place(map.current.getCenter())}><PinIcon size={18} />Use map centre</button>
        <button type="button" aria-disabled={locating} onClick={locate}><LocateIcon size={18} />{locating ? 'Locating…' : 'Use my location'}</button>
      </div>
      <p className="hint" role="status">{value ? `Spot set: ${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}` : 'No spot set yet.'}</p>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

function Photos({ id, initial }) {
  const [photos, setPhotos] = useState(initial);
  // One change at a time, so the last answer always has the right photo list.
  const [busy, setBusy] = useState(''); // 'adding' or 'removing'
  const heading = useRef(null);
  const list = useRef(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function add(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy('adding');
    setMessage('');
    setError('');
    try {
      const data = new FormData();
      data.append('photo', await shrink(file), 'photo.jpg');
      const { listing } = await api(`/listings/${id}/photos`, { method: 'POST', form: data });
      setPhotos(listing.photos);
      setMessage('Photo added.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  async function remove(url) {
    setMessage('');
    setError('');
    setBusy('removing');
    try {
      const { listing } = await api(`/listings/${id}/photos/${url.split('/').pop()}`, { method: 'DELETE' });
      // The photo goes away together with its focused button.
      if (list.current?.contains(document.activeElement)) heading.current.focus({ preventScroll: true });
      setPhotos(listing.photos);
      setMessage('Photo removed.');
    } finally {
      setBusy('');
    }
  }

  return (
    <section className="panel">
      <h2 ref={heading} tabIndex={-1}>Photos ({photos.length} of {MAX_PHOTOS})</h2>
      {photos.length > 0 && (
        <ul className="photo-grid" ref={list}>
          {photos.map((url, i) => (
            <li key={url}>
              <img src={url} alt={`Your place, photo ${i + 1}`} />
              <Confirm label="Remove" question="Remove this photo?" yes="Yes, remove" onConfirm={() => remove(url)} disabled={Boolean(busy)} />
            </li>
          ))}
        </ul>
      )}
      {photos.length < MAX_PHOTOS && (
        <div>
          <input type="file" id="photo" className="visually-hidden" accept="image/jpeg,image/png,image/webp" onChange={add} disabled={Boolean(busy)} />
          <label htmlFor="photo" className="button"><CameraIcon />{busy === 'adding' ? 'Uploading…' : 'Add a photo'}</label>
        </div>
      )}
      <Notice>{message}</Notice>
      <Notice tone="error">{error}</Notice>
    </section>
  );
}

function Editor({ id, initial, options }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [spotError, setSpotError] = useState('');
  const { errors, check, fromServer } = useFieldErrors();

  const field = (name, text, props = {}) => (
    <Field label={text} name={name} required value={form[name]} error={errors[name]}
      onChange={(e) => setForm((f) => ({ ...f, [name]: e.target.value }))} {...props} />
  );
  const select = (name, text, values) => field(name, text, {
    as: 'select', children: values.map((v) => <option key={v} value={v}>{label(v)}</option>),
  });

  async function save(e) {
    e.preventDefault();
    const target = e.currentTarget;
    setError('');
    setSpotError(form.location ? '' : 'Set the spot where the home is.');
    if (!check(target)) return;
    if (!form.location) return target.querySelector('.map').focus();
    setBusy(true);
    try {
      const body = { ...form, price: Number(form.price), rooms: Number(form.rooms), sizeSqft: form.sizeSqft === '' ? null : Number(form.sizeSqft) };
      const { listing } = await api(id ? `/listings/${id}` : '/listings', { method: id ? 'PUT' : 'POST', body });
      // The next page shows the message: this form is gone by then.
      const message = id ? 'Saved.' : 'Saved. Now add photos below.';
      navigate(id ? `/listing/${id}` : `/edit/${listing.id}`, { replace: true, state: { message } });
    } catch (err) {
      setError(fromServer(err, target));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="panel" noValidate>
      <fieldset>
        <legend>About the home</legend>
        {field('title', 'Title', { minLength: 8, maxLength: 100 })}
        {field('description', 'Description (optional)', { as: 'textarea', maxLength: 1500, required: false, hint: 'No phone numbers or exact address.' })}
        {select('type', 'Type', options.types)}
        <div className="three">
          {field('price', 'Rent per month (৳)', { type: 'number', inputMode: 'numeric', min: 500, max: 1000000 })}
          {field('rooms', 'Rooms', { type: 'number', inputMode: 'numeric', min: 1, max: 20 })}
          {field('sizeSqft', 'Size in sq ft (optional)', { type: 'number', inputMode: 'numeric', min: 50, max: 20000, required: false })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Location</legend>
        {select('area', 'Area', options.areas)}
        <LocationPicker value={form.location} error={spotError} onError={setSpotError}
          onChange={(location) => { setSpotError(''); setForm((f) => ({ ...f, location })); }} />
      </fieldset>
      <fieldset>
        <legend>Private details</legend>
        <p className="hint">Only you and the admin can see these.</p>
        {field('address', 'Exact address', { minLength: 5, maxLength: 200, autoComplete: 'street-address' })}
        {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}
      </fieldset>
      <Notice tone="error">{error}</Notice>
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
    </form>
  );
}

function EditPage({ id, options }) {
  const { data, error, reload } = useLoad(`/listings/${id}/private`);
  if (error) return <LoadError error={error} retry={reload} />;
  if (!data) return <SkeletonRows />;
  const l = data.listing;
  const initial = { ...Object.fromEntries(Object.keys(BLANK).map((k) => [k, l[k] ?? ''])), location: l.exactLocation };
  return <><Photos id={id} initial={l.photos} /><Editor id={id} initial={initial} options={options} /></>;
}

export default function ListingForm() {
  const { id } = useParams();
  const options = useLoad('/options');
  const title = id ? 'Edit listing' : 'Add your place';
  usePage(title, id
    ? 'Change the details, spot and photos of your listing on NearNest.'
    : 'Add your room or flat in Dhaka to NearNest. The exact address stays private.');

  let content = <SkeletonRows />;
  if (options.error) content = <LoadError error={options.error} retry={options.reload} />;
  else if (options.data) content = id ? <EditPage id={id} options={options.data} /> : <Editor initial={BLANK} options={options.data} />;
  return (
    <div className="page">
      <h1>{title}</h1>
      <PageMessage />
      {content}
    </div>
  );
}

import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, label, roomCount, taka, titleOf } from '../api.js';
import { useAuth } from '../auth.jsx';
import { BackIcon, DownIcon } from '../components/icons.jsx';
import { Heart, Photo } from '../components/ListingRow.jsx';
import { Confirm, Field, LoadError, MessagePage, Notice, PageMessage, SkeletonRows } from '../components/ui.jsx';
import { useFieldErrors, useLoad, usePage } from '../hooks.js';
import { createMap } from '../map.js';

function Send({ path, fields, button, done }) {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const { errors, check, fromServer } = useFieldErrors();

  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setSent(false);
    setError('');
    if (!check(form)) return;
    setBusy(true);
    try {
      await api(path, { method: 'POST', body: Object.fromEntries(new FormData(form)) });
      form.reset();
      setSent(true);
    } catch (err) {
      setError(fromServer(err, form));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate>
      {fields.map((field) => <Field key={field.name} required minLength={5} error={errors[field.name]} {...field} />)}
      <Notice tone="error">{error}</Notice>
      <Notice>{sent && done}</Notice>
      <button className="primary" disabled={busy}>{busy ? 'Sending…' : button}</button>
    </form>
  );
}

function SmallMap({ location }) {
  const element = useRef(null);
  const { lat, lng } = location;
  useEffect(() => {
    const map = createMap(element.current, [lat, lng], 15);
    L.circle([lat, lng], { radius: 200, className: 'range', interactive: false }).addTo(map);
    return () => map.remove();
  }, [lat, lng]);
  return <div ref={element} className="map small" role="region" aria-label="Map of the approximate spot" />;
}

const back = <Link className="back" to="/"><BackIcon />Back to results</Link>;

export default function Listing() {
  const { id } = useParams();
  const { user, ready, error: authError, check } = useAuth();
  const navigate = useNavigate();
  const { data, error, reload } = useLoad(`/listings/${id}`, user?.id);
  const l = data?.listing;
  usePage(
    l ? titleOf(l) : 'Listing',
    l ? `${label(l.type)} for rent in ${l.area}, Dhaka: ${roomCount(l.rooms)}, ${taka(l.price)} a month.${l.isDemo ? ' Fictional demo listing.' : ''}`
      : 'A room or flat for rent in Dhaka, with its price, size and approximate spot on the map.',
  );

  if (error?.status === 404 || error?.status === 400) {
    return <MessagePage title="Listing not found" text="It may have been deleted or removed."><Link className="button primary" to="/">Search homes</Link></MessagePage>;
  }
  if (!l) {
    return <div className="page">{back}<h1 className="visually-hidden">Listing</h1>{error ? <LoadError error={error} retry={reload} /> : <SkeletonRows />}</div>;
  }

  async function remove() {
    await api(`/listings/${id}`, { method: 'DELETE' });
    navigate('/mine', { state: { message: 'Listing deleted.' } });
  }
  const photos = l.isDemo || !l.photos.length ? [undefined] : l.photos;

  return (
    <div className="page wide">
      {back}
      <PageMessage />
      <div className="columns">
        <div className="column">
          <div className={`gallery${photos.length > 1 ? ' many' : ''}`} role="group" aria-label="Photos" tabIndex={photos.length > 1 ? 0 : undefined}>
            {photos.map((src, i) => <Photo key={src ?? 'none'} listing={l} src={src} alt={`${titleOf(l)}, photo ${i + 1} of ${photos.length}`} iconSize={56} />)}
          </div>
          <div className="heading">
            <div>
              <p className="price large">{taka(l.price)} <small>/ month</small></p>
              <h1>{titleOf(l)}</h1>
            </div>
            <Heart listing={l} />
          </div>
          {l.isDemo && <p className="notice info"><span className="tag">Demo</span> Fictional demo listing. This home does not exist.</p>}
          <dl className="facts">
            <div><dt>Type</dt><dd>{label(l.type)}</dd></div>
            <div><dt>Rooms</dt><dd>{roomCount(l.rooms)}</dd></div>
            {l.sizeSqft && <div><dt>Size</dt><dd>{l.sizeSqft} sq ft</dd></div>}
            <div><dt>Area</dt><dd>{l.area}</dd></div>
          </dl>
          {l.description && <p className="description">{l.description}</p>}
        </div>

        <div className="column">
          <section>
            <h2>Where it is</h2>
            <SmallMap location={l.location} />
            <p className="hint">The circle shows the approximate spot. The exact address is not public.</p>
          </section>
          {data.canEdit && (
            <section className="panel">
              <h2>Manage this listing</h2>
              <div className="actions">
                <Link className="button" to={`/edit/${l.id}`}>Edit</Link>
                <Confirm label="Delete" question="Delete this listing for good?" yes="Yes, delete" onConfirm={remove} />
              </div>
            </section>
          )}
          {!user && authError && (
            <p className="panel"><span>We could not check your log-in. <button type="button" className="link" onClick={check}>Try again</button></span></p>
          )}
          {!user && ready && !authError && (
            <p className="panel"><span><Link to="/login" state={{ from: `/listing/${id}` }}>Log in</Link> to contact the owner or report this listing.</span></p>
          )}
          {user && !data.canEdit && !l.isDemo && (
            <section className="panel">
              <h2>Ask the owner</h2>
              <Send path={`/listings/${id}/enquiries`} button="Send message" done="Sent. The owner will see your contact."
                fields={[
                  { name: 'message', label: 'Your message', as: 'textarea', maxLength: 500 },
                  { name: 'contact', label: 'Your phone or email', hint: 'Only the owner sees it.', maxLength: 120 },
                ]} />
            </section>
          )}
          {user && (
            <details className="panel">
              <summary>Report this listing<DownIcon /></summary>
              <Send path={`/listings/${id}/report`} button="Send report" done="Thank you. An admin will check it."
                fields={[{ name: 'reason', label: 'What is wrong?', as: 'textarea', maxLength: 500 }]} />
            </details>
          )}
        </div>
      </div>
    </div>
  );
}

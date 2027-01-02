import { Fragment, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { distance, label, roomCount, taka, titleOf } from '../api.js';
import { useAuth } from '../auth.jsx';
import { showMessage } from '../status.js';
import { HeartIcon, PinIcon, TypeIcon } from './icons.jsx';

export function Heart({ listing }) {
  const { user, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [busy, setBusy] = useState(false);
  const saved = Boolean(user?.favourites.includes(listing.id));

  async function toggle() {
    if (busy) return;
    setBusy(true);
    try {
      if (!(await toggleFavourite(listing.id))) navigate('/login', { state: { from: pathname } });
    } catch (e) {
      showMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" className="heart" aria-pressed={saved} aria-label={`Save ${titleOf(listing)}`} aria-busy={busy} aria-disabled={busy} onClick={toggle}>
      <HeartIcon size={22} filled={saved} />
    </button>
  );
}

// A demo listing shows its type, not a picture of a home that does not exist.
export function Photo({ listing: l, src = l.photos[0], alt = '', iconSize = 28 }) {
  const [failed, setFailed] = useState(false);
  if (src && !l.isDemo && !failed) return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} />;
  return <span className="tile"><TypeIcon type={l.type} size={iconSize} />{!l.isDemo && 'No photo'}</span>;
}

// The dot has its own element because Overpass draws it without any width.
const dotted = (...parts) => parts.filter(Boolean).map((part, i) => (
  <Fragment key={part}>{i > 0 && <span className="separator"> · </span>}{part}</Fragment>
));

// onShow adds "show on map" to the picture. action replaces the heart.
export default function ListingRow({ listing: l, active, onShow, onOpen, rowRef, tag, action }) {
  return (
    <li ref={rowRef} className={`row${active ? ' active' : ''}`}>
      {onShow ? (
        <button type="button" className="thumb" aria-label={`Show ${titleOf(l)} on the map`} onClick={() => onShow(l.id)}>
          <Photo listing={l} />
          <span className="thumb-pin"><PinIcon size={14} /></span>
        </button>
      ) : <span className="thumb"><Photo listing={l} /></span>}
      <Link to={`/listing/${l.id}`} className="summary" onClick={() => onOpen?.(l.id)}>
        <span className="line">
          <span className="price">{taka(l.price)} <small>/ month</small></span>
          {l.isDemo && <span className="tag">Demo</span>}
          {tag && <span className="tag danger">{tag}</span>}
        </span>
        <span className="title">{titleOf(l)}</span>
        <span className="meta">{dotted(label(l.type), roomCount(l.rooms), l.sizeSqft && `${l.sizeSqft} sq ft`)}</span>
        <span className="meta">{dotted(l.area, l.distanceM !== undefined && `about ${distance(l.distanceM)} away`)}</span>
      </Link>
      {action ?? <Heart listing={l} />}
    </li>
  );
}

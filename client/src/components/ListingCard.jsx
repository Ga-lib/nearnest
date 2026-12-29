import { Link, useNavigate } from 'react-router-dom';
import { distance, label, taka } from '../api.js';
import { useAuth } from '../auth.jsx';

export function Heart({ id }) {
  const { user, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const saved = user?.favourites.includes(id);
  return (
    <button className={`heart${saved ? ' saved' : ''}`} aria-pressed={Boolean(saved)}
      aria-label={saved ? 'Remove from saved' : 'Save'}
      onClick={(e) => {
        e.stopPropagation();
        if (!user) return navigate('/login');
        toggleFavourite(id).catch((err) => alert(err.message));
      }}>
      {saved ? '♥' : '♡'}
    </button>
  );
}

export default function ListingCard({ listing: l, active, onSelect, cardRef }) {
  return (
    <article ref={cardRef} className={`card${active ? ' active' : ''}`} onClick={() => onSelect?.(l.id)}>
      {l.photos[0] ? <img src={l.photos[0]} alt="" loading="lazy" /> : <div className="noimg">No photo</div>}
      <div className="info">
        <div className="price">{taka(l.price)} <small>/ month</small></div>
        <Link to={`/listing/${l.id}`} className="title">{l.title}</Link>
        <div className="meta">
          {label(l.type)} · {l.rooms} {l.rooms === 1 ? 'room' : 'rooms'}{l.sizeSqft ? ` · ${l.sizeSqft} sq ft` : ''}
        </div>
        <div className="meta">
          {l.area}{l.distanceM !== undefined && ` · about ${distance(l.distanceM)}`}
          {l.isDemo && <span className="badge">Fictional demo</span>}
        </div>
      </div>
      <Heart id={l.id} />
    </article>
  );
}

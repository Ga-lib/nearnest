import L from 'leaflet';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, label, taka } from '../api.js';
import ListingCard from '../components/ListingCard.jsx';
import { createMap, pin } from '../map.js';

const EMPTY = { type: '', area: '', rooms: '', minPrice: '', maxPrice: '', minSize: '', maxSize: '' };
// Kept while the app is open, so "back" returns to the same search. Not put in
// the URL: it can hold the visitor's position.
let remembered = { place: { mode: 'all' }, filters: EMPTY, sort: '', radiusKm: 3, page: 1 };

const short = (price) => (price >= 1000 ? `৳${+(price / 1000).toFixed(1)}k` : taka(price));

function query({ place, filters, sort, radiusKm, page }) {
  const q = new URLSearchParams({ page, limit: 20 });
  for (const [k, v] of Object.entries(filters)) if (v !== '') q.set(k, v);
  if (sort) q.set('sort', sort);
  if (place.center) {
    q.set('lat', place.center.lat);
    q.set('lng', place.center.lng);
    q.set('radiusKm', radiusKm);
  }
  if (place.bbox) q.set('bbox', place.bbox);
  return q.toString();
}

export default function Search() {
  const [search, setSearch] = useState(remembered);
  const [options, setOptions] = useState({ areas: [], types: [] });
  const [data, setData] = useState({ items: [], total: 0, pages: 0 });
  const [state, setState] = useState('loading');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [moved, setMoved] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const element = useRef(null);
  const map = useRef(null);
  const layers = useRef({});
  const markers = useRef(new Map());
  const cards = useRef(new Map());
  const programmatic = useRef(false);
  const droppingRef = useRef(false);
  droppingRef.current = dropping;

  // Any change to the search goes back to page 1.
  const change = useCallback((patch) => {
    setSearch((s) => (remembered = { ...s, page: 1, ...patch }));
    setMoved(false);
  }, []);

  useEffect(() => { api('/options').then(setOptions).catch(() => {}); }, []);

  useEffect(() => {
    const m = createMap(element.current);
    map.current = m;
    layers.current = { results: L.layerGroup().addTo(m), centre: L.layerGroup().addTo(m) };
    m.on('moveend', () => { if (!programmatic.current) setMoved(true); });
    m.on('click', (e) => {
      if (!droppingRef.current) return;
      setDropping(false);
      change({ place: { mode: 'pin', center: { lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) } }, sort: '' });
    });
    return () => m.remove();
  }, [change]);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    // Waits a moment, so dragging the slider sends one request, not dozens.
    const timer = setTimeout(() => {
      api(`/listings?${query(search)}`, { signal: controller.signal })
        .then((d) => { setData(d); setState('ready'); setSelected(null); })
        .catch((e) => { if (e.name !== 'AbortError') { setError(e.message); setState('error'); } });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search]);

  // Markers always show exactly the cards in the list.
  useEffect(() => {
    const { results, centre } = layers.current;
    const m = map.current;
    results.clearLayers();
    centre.clearLayers();
    markers.current.clear();
    for (const l of data.items) {
      const marker = L.marker([l.location.lat, l.location.lng], { icon: pin(short(l.price)), title: l.title, alt: l.title })
        .on('click', () => {
          setSelected(l.id);
          cards.current.get(l.id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      marker.addTo(results);
      markers.current.set(l.id, marker);
    }
    const { place, radiusKm } = search;
    programmatic.current = true;
    if (place.center) {
      const circle = L.circle(place.center, { radius: radiusKm * 1000, color: '#1f5c4d', weight: 1, fillOpacity: 0.06 }).addTo(centre);
      L.circleMarker(place.center, { radius: 7, color: '#fff', weight: 2, fillColor: '#1d4ed8', fillOpacity: 1 }).addTo(centre);
      m.fitBounds(circle.getBounds(), { animate: false });
    } else if (!place.bbox && data.items.length) {
      m.fitBounds(L.latLngBounds(data.items.map((l) => l.location)), { animate: false, padding: [30, 30], maxZoom: 15 });
    }
    programmatic.current = false;
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    for (const l of data.items) {
      const marker = markers.current.get(l.id);
      marker?.setIcon(pin(short(l.price), l.id === selected)).setZIndexOffset(l.id === selected ? 1000 : 0);
    }
  }, [selected, data]);

  function select(id) {
    setSelected(id);
    const marker = markers.current.get(id);
    if (marker && !map.current.getBounds().contains(marker.getLatLng())) {
      programmatic.current = true;
      map.current.panTo(marker.getLatLng(), { animate: false });
      programmatic.current = false;
    }
  }

  function nearMe() {
    if (!navigator.geolocation) return setError('This browser cannot share a location. Drop a pin instead.'), setState('error');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => change({ place: { mode: 'near', center: { lat: +coords.latitude.toFixed(5), lng: +coords.longitude.toFixed(5) } }, sort: '' }),
      () => { setError('Location is off or blocked. Drop a pin instead.'); setState('error'); },
      { timeout: 10000 },
    );
  }

  function searchArea() {
    const b = map.current.getBounds();
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)).toFixed(5);
    const bbox = [clamp(b.getWest(), 88, 92.7), clamp(b.getSouth(), 20.5, 26.7), clamp(b.getEast(), 88, 92.7), clamp(b.getNorth(), 20.5, 26.7)].join(',');
    change({ place: { mode: 'area', bbox }, sort: search.sort === 'distance' ? '' : search.sort });
  }

  const { place, filters, sort, radiusKm, page } = search;
  const active = Object.values(filters).filter((v) => v !== '').length;
  const field = (name, placeholder) => (
    <input type="number" inputMode="numeric" min="0" placeholder={placeholder} aria-label={placeholder}
      value={filters[name]} onChange={(e) => change({ filters: { ...filters, [name]: e.target.value } })} />
  );
  const choice = (name, placeholder, values) => (
    <select aria-label={placeholder} value={filters[name]} onChange={(e) => change({ filters: { ...filters, [name]: e.target.value } })}>
      <option value="">{placeholder}</option>
      {values.map((v) => <option key={v} value={v}>{typeof v === 'number' ? `${v}+ rooms` : label(v)}</option>)}
    </select>
  );

  return (
    <main className="search">
      <section className="controls">
        <div className="row">
          <button className={place.mode === 'near' ? 'on' : ''} onClick={nearMe}>Near me</button>
          <button className={dropping || place.mode === 'pin' ? 'on' : ''} onClick={() => setDropping(!dropping)}>
            {dropping ? 'Tap the map…' : 'Drop a pin'}
          </button>
          <button aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>Filters{active ? ` (${active})` : ''}</button>
          {(place.mode !== 'all' || active > 0) && <button className="link" onClick={() => change({ place: { mode: 'all' }, filters: EMPTY, sort: '' })}>Reset</button>}
        </div>
        {place.center && (
          <label className="slider">
            Within <strong>{radiusKm} km</strong>
            <input type="range" min="0.5" max="15" step="0.5" value={radiusKm} onChange={(e) => change({ radiusKm: +e.target.value })} />
          </label>
        )}
        {showFilters && (
          <div className="filters">
            {choice('type', 'Any type', options.types)}
            {choice('area', 'Any area', options.areas)}
            {choice('rooms', 'Any rooms', [1, 2, 3, 4])}
            {field('minPrice', 'Min price ৳')}
            {field('maxPrice', 'Max price ৳')}
            {field('minSize', 'Min sq ft')}
            {field('maxSize', 'Max sq ft')}
          </div>
        )}
      </section>

      <section className={`mapbox${dropping ? ' dropping' : ''}`}>
        {/* Leaflet adds its own classes here, so React must never change this className. */}
        <div ref={element} className="map" />
        {moved && !dropping && <button className="area" onClick={searchArea}>Search this area</button>}
      </section>

      <section className="results" aria-busy={state === 'loading'}>
        <div className="row spread">
          <span role="status">{state === 'loading' ? 'Searching…' : `${data.total} ${data.total === 1 ? 'home' : 'homes'}`}</span>
          <select aria-label="Sort" value={sort || (place.center ? 'distance' : 'newest')} onChange={(e) => change({ sort: e.target.value })}>
            {place.center && <option value="distance">Nearest first</option>}
            <option value="newest">Newest first</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
        {state === 'error' && <p className="error">{error}</p>}
        {state === 'ready' && data.items.length === 0 && <p className="empty">Nothing here. Try a wider distance or fewer filters.</p>}
        {data.items.map((l) => (
          <ListingCard key={l.id} listing={l} active={l.id === selected} onSelect={select}
            cardRef={(node) => (node ? cards.current.set(l.id, node) : cards.current.delete(l.id))} />
        ))}
        {data.pages > 1 && (
          <div className="row spread">
            <button disabled={page <= 1} onClick={() => change({ page: page - 1 })}>Previous</button>
            <span>Page {page} of {data.pages}</span>
            <button disabled={page >= data.pages} onClick={() => change({ page: page + 1 })}>Next</button>
          </div>
        )}
      </section>
    </main>
  );
}

import L from 'leaflet';
import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { api, taka, titleOf } from '../api.js';
import Filters from '../components/Filters.jsx';
import { FilterIcon, ListIcon, LocateIcon, MapIcon, PinIcon } from '../components/icons.jsx';
import ListingRow from '../components/ListingRow.jsx';
import { Empty, LoadError, Notice, SkeletonRows } from '../components/ui.jsx';
import { useLoad, usePage } from '../hooks.js';
import { arrangePins, BANGLADESH, centreMark, createMap, dot } from '../map.js';
import { showMessage } from '../status.js';

const EMPTY = { type: '', area: '', rooms: '', minPrice: '', maxPrice: '', minSize: '', maxSize: '' };
const NOTHING = { items: [], total: 0, pages: 0 };
// Kept while the app is open, so "back" returns to the same search. Not put in
// the URL: it can hold the visitor's position.
let remembered = { place: { mode: 'all' }, filters: EMPTY, sort: '', radiusKm: 3, page: 1 };
let view = {}; // where the map was, and whether the visitor moved it there
let framed = null; // the search that the map was last moved to show
let opened = null; // the listing that was opened from the list

const short = (price) => (price >= 1000 ? `৳${+(price / 1000).toFixed(1)}k` : taka(price));
const round = ({ lat, lng }) => ({ lat: +lat.toFixed(5), lng: +lng.toFixed(5) });
const homes = (n) => `${n} ${n === 1 ? 'home' : 'homes'}`;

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
  const [data, setData] = useState(NOTHING);
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);
  const [tries, setTries] = useState(0);
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState(null);
  const [moved, setMoved] = useState(Boolean(view.moved));
  const [dropping, setDropping] = useState(false);
  const [locating, setLocating] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [listOnly, setListOnly] = useState(false);
  const options = useLoad('/options');
  const element = useRef(null);
  const results = useRef(null);
  const pinButton = useRef(null);
  const map = useRef(null);
  const layers = useRef({});
  const pins = useRef(new Map());
  const rows = useRef(new Map());
  const programmatic = useRef(false);
  const pendingFit = useRef(null);
  const asked = useRef(0); // a location only counts for the latest question
  // What the map's own event handlers need to know right now.
  const now = useRef({});
  now.current = { dropping, selected };
  usePage('', 'Find rooms and flats for rent in Dhaka on a map. Portfolio project with fictional demo listings.');

  const stopLocating = useCallback(() => {
    asked.current += 1;
    setLocating(false);
  }, []);

  // Any change to the search goes back to page 1.
  const change = useCallback((patch) => {
    if (patch.place) stopLocating();
    setSearch((s) => (remembered = { ...s, page: 1, ...patch }));
    setMoved(false);
    view.moved = false;
    setNote('');
    showMessage('');
  }, [stopLocating]);

  const dropAt = useCallback((latlng) => {
    setDropping(false);
    change({ place: { mode: 'pin', center: round(latlng) }, sort: '' });
  }, [change]);

  // Moves the map without offering "Search this area".
  const quietly = useCallback((move) => {
    programmatic.current = true;
    move();
    programmatic.current = false;
  }, []);

  // Waits while the map is hidden, because a hidden map has no size.
  const fit = useCallback(() => {
    if (!pendingFit.current || !element.current.clientHeight) return;
    quietly(pendingFit.current);
    pendingFit.current = null;
  }, [quietly]);

  useEffect(() => {
    const m = createMap(element.current, view.center, view.zoom);
    map.current = m;
    layers.current = { centre: L.layerGroup().addTo(m), results: L.layerGroup().addTo(m) };
    m.on('movestart', () => {
      if (programmatic.current) return;
      setMoved(true);
      view.moved = true;
    });
    m.on('moveend', () => {
      view = { ...view, center: m.getCenter(), zoom: m.getZoom() };
      arrangePins(m, pins.current, now.current.selected);
    });
    m.on('resize', fit);
    m.on('click', (e) => { if (now.current.dropping) dropAt(e.latlng); });
    return () => { stopLocating(); m.remove(); };
  }, [dropAt, fit, stopLocating]);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    // Waits a moment, so dragging the slider sends one request, not dozens.
    const timer = setTimeout(() => {
      api(`/listings?${query(search)}`, { signal: controller.signal })
        .then((d) => {
          // The remembered page is gone when homes were removed meanwhile.
          if (d.total > 0 && search.page > d.pages) return change({ page: d.pages });
          setData(d);
          setState('ready');
          setSelected(d.items.some((l) => l.id === opened) ? opened : null);
        })
        .catch((e) => {
          if (controller.signal.aborted) return;
          setData({ ...NOTHING }); // a new object, so the map is drawn again too
          setError(e);
          setState('error');
        });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, tries, change]);

  // Pins always show exactly the homes in the list.
  useEffect(() => {
    const m = map.current;
    const { centre } = layers.current;
    layers.current.results.clearLayers();
    centre.clearLayers();
    pins.current.clear();
    for (const l of data.items) {
      const marker = L.marker(l.location, { icon: dot(), title: `${titleOf(l)}, ${taka(l.price)}`, keyboard: false })
        .on('click', (e) => {
          // With "Drop a pin" on, a price label is just a spot on the map.
          if (now.current.dropping) return dropAt(m.mouseEventToLatLng(e.originalEvent));
          setSelected(l.id);
          showRow(l.id, 'smooth');
        });
      marker.addTo(layers.current.results);
      pins.current.set(l.id, { marker, text: short(l.price) });
    }
    const { place, radiusKm } = search;
    let bounds = null;
    let options = {};
    if (place.center) {
      const circle = L.circle(place.center, { radius: radiusKm * 1000, className: 'range', interactive: false }).addTo(centre);
      L.marker(place.center, { icon: centreMark(), interactive: false, keyboard: false, zIndexOffset: 500 }).addTo(centre);
      bounds = circle.getBounds();
    } else if (!place.bbox && data.items.length) {
      bounds = L.latLngBounds(data.items.map((l) => l.location));
      options = { padding: [36, 36], maxZoom: 15 };
    }
    // Coming back to the same search keeps the visitor's own pan and zoom.
    pendingFit.current = bounds && framed !== search
      ? () => { m.fitBounds(bounds, { animate: false, ...options }); framed = search; }
      : null;
    fit();
    if (opened && data.items.length) {
      showRow(opened, 'auto');
      opened = null;
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { arrangePins(map.current, pins.current, selected); }, [selected, data]);

  function showRow(id, behavior) {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    rows.current.get(id)?.scrollIntoView({ behavior: still ? 'auto' : behavior, block: 'nearest' });
  }

  function showOnMap(id) {
    setSelected(id);
    setListOnly(false);
    const at = pins.current.get(id).marker.getLatLng();
    if (!map.current.getBounds().contains(at)) quietly(() => map.current.panTo(at, { animate: false }));
    // In a low window the map scrolls away with the page. Waits until it shows again.
    requestAnimationFrame(() => element.current?.scrollIntoView({ block: 'nearest' }));
  }

  function nearMe() {
    if (locating) return;
    setDropping(false);
    if (!navigator.geolocation) return setNote('This browser cannot share a location. Drop a pin instead.');
    setLocating(true);
    setNote('');
    const turn = asked.current += 1;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (turn !== asked.current) return;
        change({ place: { mode: 'near', center: round({ lat: coords.latitude, lng: coords.longitude }) }, sort: '' });
      },
      () => {
        if (turn !== asked.current) return;
        setLocating(false);
        setNote('Location is off or blocked. Drop a pin instead.');
      },
      { timeout: 10000 },
    );
  }

  function searchArea() {
    const b = map.current.getBounds();
    const lng = (v) => +Math.min(BANGLADESH.getEast(), Math.max(BANGLADESH.getWest(), v)).toFixed(5);
    const lat = (v) => +Math.min(BANGLADESH.getNorth(), Math.max(BANGLADESH.getSouth(), v)).toFixed(5);
    const [west, south, east, north] = [lng(b.getWest()), lat(b.getSouth()), lng(b.getEast()), lat(b.getNorth())];
    if (west >= east || south >= north) return showMessage('This area is outside Bangladesh. Move the map and try again.');
    change({ place: { mode: 'area', bbox: [west, south, east, north].join(',') }, sort: search.sort === 'distance' ? '' : search.sort });
    focusResults();
  }

  // For a button that goes away when used.
  function focusResults() {
    results.current.focus({ preventScroll: true });
  }

  function reset() {
    setDropping(false);
    change({ place: { mode: 'all' }, filters: EMPTY, sort: '' });
  }

  // On a phone the page scrolls, on a desktop only the list does.
  function toTop() {
    results.current.scrollTop = 0;
    results.current.scrollIntoView({ block: 'start' });
    focusResults();
  }

  function turnTo(next) {
    change({ page: next });
    toTop();
  }

  function closeFilters() {
    flushSync(() => setShowFilters(false)); // the page has its new height before it scrolls
    toTop();
  }

  const { place, filters, sort, radiusKm, page } = search;
  const active = Object.values(filters).filter((v) => v !== '').length;
  const loading = state === 'loading';
  const changed = place.mode !== 'all' || active > 0;
  const canReset = changed || locating; // Reset also stops a "Near me" that is still waiting
  const showText = { loading: 'Searching…', ready: `Show ${homes(data.total)}`, error: 'Close filters' }[state];

  return (
    <div className={`search${listOnly ? ' list-only' : ''}`}>
      <h1 className="visually-hidden">Rooms and flats for rent in Dhaka</h1>
      <section className="controls" aria-label="Search">
        <div className="control-row">
          <button type="button" aria-pressed={place.mode === 'near'} aria-disabled={locating} onClick={nearMe}>
            <LocateIcon size={18} />{locating ? 'Locating…' : 'Near me'}
          </button>
          <button type="button" ref={pinButton} aria-pressed={dropping || place.mode === 'pin'} onClick={() => { stopLocating(); setDropping(!dropping); setListOnly(false); }}>
            <PinIcon size={18} />{dropping ? 'Cancel pin' : 'Drop a pin'}
          </button>
          <button type="button" aria-expanded={showFilters} aria-controls="filters" onClick={() => setShowFilters(!showFilters)}>
            <FilterIcon size={18} />Filters{active > 0 && ` (${active})`}
          </button>
          <button type="button" className="quiet" aria-disabled={!canReset} onClick={() => canReset && reset()}>Reset</button>
        </div>
        {place.center && (
          <label className="slider">
            <span>Within <strong>{radiusKm} km</strong></span>
            <input type="range" min="0.5" max="15" step="0.5" value={radiusKm} onChange={(e) => change({ radiusKm: +e.target.value })} />
          </label>
        )}
        <Notice tone="error">{note}</Notice>
        {showFilters && (
          <Filters filters={filters} options={options} showText={showText} onClose={closeFilters}
            onChange={(patch) => change({ filters: { ...filters, ...patch } })} />
        )}
      </section>

      <section className={`mapbox${dropping ? ' dropping' : ''}`} aria-label="Map">
        {/* Leaflet adds its own classes here, so React must never change this className. */}
        <div ref={element} className="map" />
        {dropping && (
          <div className="over-map">
            <p role="status">Tap the map, or</p>
            <button type="button" onClick={() => { dropAt(map.current.getCenter()); pinButton.current.focus({ preventScroll: true }); }}>Use map centre</button>
          </div>
        )}
        {moved && !dropping && <button type="button" className="over-map" onClick={searchArea}>Search this area</button>}
      </section>

      <section className="results" id="results" ref={results} tabIndex={-1} aria-label="Results" aria-busy={loading}>
        <div className="results-head">
          <p role="status">{loading ? 'Searching…' : state === 'ready' && homes(data.total)}</p>
          <button type="button" className="quiet phone-only" onClick={() => setListOnly(!listOnly)}>
            {listOnly ? <MapIcon size={18} /> : <ListIcon size={18} />}{listOnly ? 'Show map' : 'List only'}
          </button>
          <select aria-label="Sort" value={sort || (place.center ? 'distance' : 'newest')} onChange={(e) => change({ sort: e.target.value })}>
            {place.center && <option value="distance">Nearest first</option>}
            <option value="newest">Newest first</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
        {state === 'error' && <LoadError error={error} retry={() => setTries(tries + 1)} />}
        {state === 'ready' && data.items.length === 0 && (
          <Empty title="No homes match this search. Try a wider distance or fewer filters.">
            {changed && <button type="button" className="primary" onClick={() => { reset(); focusResults(); }}>Reset search</button>}
          </Empty>
        )}
        {loading && data.items.length === 0 && <SkeletonRows />}
        <ul className="rows">
          {data.items.map((l) => (
            <ListingRow key={l.id} listing={l} active={l.id === selected} onShow={showOnMap} onOpen={(id) => { opened = id; }}
              rowRef={(node) => (node ? rows.current.set(l.id, node) : rows.current.delete(l.id))} />
          ))}
        </ul>
        {data.pages > 1 && (
          <div className="pager">
            <button type="button" disabled={loading || page <= 1} onClick={() => turnTo(page - 1)}>Previous</button>
            <span>Page {page} of {data.pages}</span>
            <button type="button" disabled={loading || page >= data.pages} onClick={() => turnTo(page + 1)}>Next</button>
          </div>
        )}
      </section>
    </div>
  );
}

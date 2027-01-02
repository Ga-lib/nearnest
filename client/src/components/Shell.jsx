import { useEffect, useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { showMessage, useStatus } from '../status.js';
import { CloseIcon, HeartIcon, HomeIcon, PersonIcon, PlusIcon, SearchIcon, ShieldIcon } from './icons.jsx';

function StatusBar() {
  const { waking, message } = useStatus();
  const bar = useRef(null);
  // The map sticks below the bar, so style.css needs its height.
  useEffect(() => {
    const element = bar.current;
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty('--bar', `${element.offsetHeight}px`));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="status-bar" ref={bar}>
      <p role="status">{waking && 'Waking the server. Free hosting sleeps when idle, so this can take up to a minute.'}</p>
      {message && (
        <div className="message">
          <p role="alert">{message}</p>
          <button type="button" className="icon-button" aria-label="Close message" onClick={() => showMessage('')}><CloseIcon /></button>
        </div>
      )}
    </div>
  );
}

// Moves the focus, without putting a #hash in the address.
function SkipLink({ to, children }) {
  return (
    <a className="skip" href={`#${to}`} onClick={(e) => {
      e.preventDefault();
      const target = document.getElementById(to);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: 'start' });
    }}>{children}</a>
  );
}

export default function Shell({ children }) {
  const { user, ready, error, logout } = useAuth();
  const { pathname } = useLocation();
  const main = useRef(null);
  const previous = useRef(pathname);
  const searching = pathname === '/';
  const admin = user?.role === 'admin';
  // With an error nobody knows yet, so neither "Log in" nor the account shows.
  const guest = ready && !user && !error;
  const from = { from: pathname };

  // A new page starts at its top, for the eye and for a screen reader.
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    showMessage('');
    window.scrollTo(0, 0);
    main.current.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className={`app${searching ? ' app-search' : ''}`}>
      {searching ? <SkipLink to="results">Skip to results</SkipLink> : <SkipLink to="main">Skip to content</SkipLink>}
      <header>
        <Link to="/" className="brand"><span className="station" />NearNest</Link>
        <nav className="top-nav" aria-label="Main">
          <NavLink to="/" end>Search</NavLink>
          <NavLink to="/saved">Saved</NavLink>
          <NavLink to="/mine">My listings</NavLink>
          {admin && <NavLink to="/admin">Admin</NavLink>}
          <Link to="/add" className="button primary">Add your place</Link>
          {guest && <NavLink to="/login" state={from}>Log in</NavLink>}
        </nav>
        {(user || error) && <button type="button" className="quiet" onClick={() => { logout(); showMessage('You are logged out.'); }}>Log out</button>}
      </header>
      <StatusBar />
      <main id="main" ref={main} tabIndex={-1}>{children}</main>
      <nav className="tabs" aria-label="Main">
        <NavLink to="/" end><SearchIcon size={22} />Search</NavLink>
        <NavLink to="/saved"><HeartIcon size={22} />Saved</NavLink>
        <NavLink to="/add"><PlusIcon size={22} />Add</NavLink>
        <NavLink to="/mine"><HomeIcon size={22} />Mine</NavLink>
        {admin && <NavLink to="/admin"><ShieldIcon size={22} />Admin</NavLink>}
        {guest && <NavLink to="/login" state={from}><PersonIcon size={22} />Log in</NavLink>}
      </nav>
    </div>
  );
}

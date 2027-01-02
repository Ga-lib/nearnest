import '@fontsource-variable/overpass/wght.css';
import { StrictMode, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth.jsx';
import Shell from './components/Shell.jsx';
import { LoadError, MessagePage, SkeletonRows } from './components/ui.jsx';
import { Admin, Login, Mine, Saved } from './pages/Account.jsx';
import Listing from './pages/Listing.jsx';
import ListingForm from './pages/ListingForm.jsx';
import Search from './pages/Search.jsx';
import { useStatus } from './status.js';
import './style.css';

const searchLink = <Link className="button primary" to="/">Search homes</Link>;

function Private({ children, admin }) {
  const { user, ready, error, check } = useAuth();
  const { pathname } = useLocation();
  const { message } = useStatus();
  // Whoever was already in here has just logged out, or their log-in has expired.
  const wasIn = useRef(false);
  if (user) wasIn.current = true;
  if (!ready) return <div className="page"><SkeletonRows /></div>;
  if (error && !user) return <div className="page"><LoadError error={error} retry={check} /></div>;
  if (!user) {
    const text = wasIn.current ? message : 'Log in to continue. You will then go to the page you asked for.';
    return <Navigate to="/login" replace state={{ from: pathname, message: text }} />;
  }
  if (admin && user.role !== 'admin') return <MessagePage title="Admins only" text="Your account cannot open this page.">{searchLink}</MessagePage>;
  return children;
}

function App() {
  return (
    <Shell>
      <Routes>
        <Route path="/" element={<Search />} />
        <Route path="/listing/:id" element={<Listing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/saved" element={<Private><Saved /></Private>} />
        <Route path="/mine" element={<Private><Mine /></Private>} />
        <Route path="/add" element={<Private><ListingForm key="new" /></Private>} />
        <Route path="/edit/:id" element={<Private><ListingForm key="edit" /></Private>} />
        <Route path="/admin" element={<Private admin><Admin /></Private>} />
        <Route path="*" element={<MessagePage title="Page not found" text="This address does not lead anywhere. It may be old or mistyped.">{searchLink}</MessagePage>} />
      </Routes>
    </Shell>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider><App /></AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

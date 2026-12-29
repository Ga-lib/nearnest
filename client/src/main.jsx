import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth.jsx';
import { Admin, Login, Mine, Saved } from './pages/Account.jsx';
import Listing from './pages/Listing.jsx';
import ListingForm from './pages/ListingForm.jsx';
import Search from './pages/Search.jsx';
import './style.css';

function Private({ children, admin }) {
  const { user, ready } = useAuth();
  if (!ready) return <main className="page">Loading…</main>;
  if (!user || (admin && user.role !== 'admin')) return <Navigate to="/login" replace />;
  return children;
}

function App() {
  const { user, logout } = useAuth();
  return (
    <>
      <header>
        <Link to="/" className="brand">NearNest</Link>
        <nav>
          {user ? (
            <>
              <NavLink to="/saved">Saved</NavLink>
              <NavLink to="/mine">Mine</NavLink>
              {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
              <button className="link" onClick={logout}>Log out</button>
            </>
          ) : <NavLink to="/login">Log in</NavLink>}
        </nav>
      </header>
      <Routes>
        <Route path="/" element={<Search />} />
        <Route path="/listing/:id" element={<Listing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/saved" element={<Private><Saved /></Private>} />
        <Route path="/mine" element={<Private><Mine /></Private>} />
        <Route path="/add" element={<Private><ListingForm key="new" /></Private>} />
        <Route path="/edit/:id" element={<Private><ListingForm key="edit" /></Private>} />
        <Route path="/admin" element={<Private admin><Admin /></Private>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider><App /></AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

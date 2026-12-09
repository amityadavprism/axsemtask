import { useEffect, useState } from 'react';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Home from './pages/Home';
import Profile from './pages/Profile';

const API = import.meta.env.VITE_API_URL || '/api';

function Dashboard({ user, token, path, navigate, onUpdate, onLogout }) {
  const [menuOpen, setMenuOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('orbit-theme') || 'light');
  const [results, setResults] = useState([]);
  const [adminMessage, setAdminMessage] = useState('');
  const [searching, setSearching] = useState(false);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next); localStorage.setItem('orbit-theme', next);
  }
  async function search(event) {
    event.preventDefault(); setSearching(true);
    try {
      const response = await fetch(`${API}/auth/search?q=${encodeURIComponent(query)}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await response.json(); setResults(response.ok ? data.users : []);
    } finally { setSearching(false); }
  }
  async function signOut() {
    try { await fetch(`${API}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); } finally { onLogout(); }
  }

  const activePage = path === '/profile' ? 'profile' : path === '/admin' ? 'admin' : 'home';
  useEffect(() => {
    if (activePage !== 'admin') return;
    fetch(`${API}/auth/admin`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => { const data = await response.json(); if (!response.ok) throw new Error(data.message); setAdminMessage(data.message); })
      .catch((error) => setAdminMessage(error.message));
  }, [activePage, token]);
  return <div className={`app-shell theme-${theme}`}>
    <Navbar user={user} onMenu={() => setMenuOpen((open) => !open)} onHome={() => navigate('/dashboard')} onProfile={() => navigate('/profile')} onTheme={toggleTheme} theme={theme} onSearch={search} query={query} setQuery={setQuery} searching={searching} results={results} />
    <div className="app-body">
      {menuOpen && <Sidebar user={user} activePage={activePage} navigate={navigate} onLogout={signOut} onClose={() => setMenuOpen(false)} />}
      <main className="page-area">
        {activePage === 'profile' ? <Profile user={user} token={token} onUpdate={onUpdate} onLogout={onLogout} /> : activePage === 'admin' ? <section className="content-card"><h1>Admin</h1><p>{adminMessage || 'Loading…'}</p></section> : <Home user={user} />}
      </main>
    </div>
  </div>;
}
export default Dashboard;

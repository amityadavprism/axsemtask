import { useEffect, useState } from 'react';
import Dashboard from './Dashboard';
import Login from './Login';
import Register from './Register';

const API = import.meta.env.VITE_API_URL || '/api';

export function ProtectedRoute({ session, children, role }) {
  if (!session) return <LoginScreen />;
  if (role && session.user.role !== role) return <section className="access-denied"><h1>Access denied</h1><p>This page is for administrators.</p></section>;
  return children;
}

function LoginScreen() {
  return <div className="auth-screen"><Login onSuccess={() => {}} onSwitch={() => {}} /></div>;
}

function App() {
  const [mode, setMode] = useState('login');
  const [path, setPath] = useState(window.location.pathname);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem('orbit-user') || 'null');
    const token = localStorage.getItem('orbit-token');
    if (!user || !token) { setLoading(false); return; }
    fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        const next = { user: data.user, token };
        localStorage.setItem('orbit-user', JSON.stringify(data.user));
        setSession(next);
      })
      .catch(() => { localStorage.removeItem('orbit-user'); localStorage.removeItem('orbit-token'); })
      .finally(() => setLoading(false));
  }, []);

  function navigate(to) {
    window.history.pushState({}, '', to);
    setPath(to);
  }
  function handleLogin(user, token) {
    localStorage.setItem('orbit-user', JSON.stringify(user));
    localStorage.setItem('orbit-token', token);
    setSession({ user, token });
    navigate('/dashboard');
  }
  function handleLogout() {
    localStorage.removeItem('orbit-user'); localStorage.removeItem('orbit-token');
    setSession(null); setMode('login'); navigate('/login');
  }
  function handleUpdate(user) {
    localStorage.setItem('orbit-user', JSON.stringify(user));
    setSession((current) => ({ ...current, user }));
  }

  if (loading) return <div className="loading-screen">Loading…</div>;
  if (!session) return <main className="auth-wrap"><nav className="auth-nav"><button onClick={() => setMode('login')}>Sign in</button><button onClick={() => setMode('register')}>Create account</button></nav>{mode === 'register' ? <Register onSuccess={handleLogin} onSwitch={() => setMode('login')} /> : <Login onSuccess={handleLogin} onSwitch={() => setMode('register')} />}</main>;

  return <ProtectedRoute session={session} role={path === '/admin' ? 'admin' : undefined}><Dashboard user={session.user} token={session.token} path={path} navigate={navigate} onUpdate={handleUpdate} onLogout={handleLogout} /></ProtectedRoute>;
}

export default App;

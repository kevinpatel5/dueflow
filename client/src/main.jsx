import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api } from './api';
import Auth from './Auth';
import Workspace from './Workspace';
import './styles.css';

function App() {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api('/auth/me').then(setUser, () => setUser(null));
    const out = () => setUser(null);
    window.addEventListener('signed-out', out);
    return () => window.removeEventListener('signed-out', out);
  }, []);

  if (user === undefined) return <p className="center">Loading…</p>;
  return user
    ? <Workspace key={user._id} user={user} onSignOut={() => api('/auth/logout', { method: 'POST' }).then(() => setUser(null))} />
    : <Auth onSignIn={setUser} />;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

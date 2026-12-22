import { useCallback, useEffect, useState } from 'react';
import { adminApi, adminToken, api } from '../api';
import Icon from './admin/AdminIcon';
import { useStore } from '../store';
import LibraryPanel from './admin/LibraryPanel';
import UploadPanel from './admin/UploadPanel';
import '../styles/admin.css';

export default function Admin() {
  const { notify } = useStore();
  const [session, setSession] = useState(null); // null = checking, false = needs token
  const [checkError, setCheckError] = useState('');
  const [tab, setTab] = useState('upload');
  const [categories, setCategories] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  const check = useCallback(async () => {
    setCheckError('');
    try {
      setSession(await adminApi.session());
    } catch (e) {
      setSession(false);
      if (e.status !== 401) setCheckError(e.message);
      else if (adminToken.get()) setCheckError('That token was not accepted.');
    }
  }, []);

  const reloadCategories = useCallback(() => api.categories().then(setCategories).catch(() => {}), []);

  useEffect(() => { check(); }, [check]);
  useEffect(() => { if (session) reloadCategories(); }, [session, reloadCategories]);
  useEffect(() => {
    document.title = 'Admin · AIStockBazar';
    return () => { document.title = 'AIStockBazar — India\'s image archive'; };
  }, []);

  const signOut = useCallback(() => { adminToken.set(''); setSession(false); }, []);
  const expired = useCallback(() => { adminToken.set(''); setSession(false); setCheckError('Your admin session ended. Enter the token again.'); }, []);

  if (session === null) {
    return <section className="wrap sec-pad"><p className="t-sm muted">Checking access…</p></section>;
  }
  if (session === false) return <SignIn error={checkError} onSubmit={(t) => { adminToken.set(t); check(); }} />;

  return (
    <section className="wrap admin">
      <div className="row between g16 admin-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="t-h2">Image <em>library</em></h1>
        </div>
        {session.protected && <button type="button" className="btn btn-sm btn-ghost" onClick={signOut}>Sign out</button>}
      </div>

      {!session.protected && (
        <div className="alert warn" role="note">
          <Icon name="alert" />
          <span>The server has no <code>ADMIN_TOKEN</code> set, so anyone who finds this page can upload and delete images.
            Set one before going live.</span>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Admin sections">
        {[['upload', 'Upload'], ['library', 'Library']].map(([id, label]) => (
          <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`}
            className={`tab ${tab === id ? 'is-active' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {/* Both panels stay mounted so switching tabs never loses a half-filled upload. */}
      <div role="tabpanel" id="panel-upload" aria-labelledby="tab-upload" hidden={tab !== 'upload'}>
        <UploadPanel session={session} categories={categories} reloadCategories={reloadCategories} onUnauthorized={expired}
          onUploaded={(n) => { notify(`Uploaded ${n} image${n === 1 ? '' : 's'}`); setRefreshKey((k) => k + 1); reloadCategories(); }} />
      </div>
      <div role="tabpanel" id="panel-library" aria-labelledby="tab-library" hidden={tab !== 'library'}>
        <LibraryPanel categories={categories} reloadCategories={reloadCategories} refreshKey={refreshKey}
          notify={notify} onUnauthorized={expired} />
      </div>
    </section>
  );
}

function SignIn({ error, onSubmit }) {
  const [token, setToken] = useState('');
  return (
    <section className="wrap sec-pad">
      <form className="admin-card signin col g16" onSubmit={(e) => { e.preventDefault(); if (token.trim()) onSubmit(token.trim()); }}>
        <p className="eyebrow">Admin</p>
        <h1 className="t-h2">Sign in to <em>upload</em></h1>
        <p className="t-sm muted">Enter the admin token set on the server (<code>ADMIN_TOKEN</code>). It is kept only for this browser tab.</p>
        <div className="field">
          <label className="t-label" htmlFor="admin-token">Admin token</label>
          <input id="admin-token" className={`input ${error ? 'is-error' : ''}`} type="password" autoComplete="current-password"
            value={token} onChange={(e) => setToken(e.target.value)} autoFocus />
          {error && <p className="help err">{error}</p>}
        </div>
        <button type="submit" className="btn btn-primary">Continue</button>
      </form>
    </section>
  );
}

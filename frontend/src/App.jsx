import { Suspense, lazy } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import Home from './pages/Home';
import { useStore } from './store';

const Admin = lazy(() => import('./pages/Admin'));

function AdminPage() {
  const { notice } = useStore();
  return (
    <div className="adm">
      <header className="adm-bar">
        <div className="wrap bar">
          <Link to="/" className="logo" aria-label="AIStockBazar home"><img src="/arc/arc.svg" alt="" /><span><b>AI</b>STOCKBAZAR</span></Link>
          <Link to="/">Back to the archive</Link>
        </div>
      </header>
      <Suspense fallback={<p className="wrap sec-pad t-sm muted">Loading…</p>}>
        <Admin />
      </Suspense>
      <div id="notice" role="status">{notice}</div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/admin" element={<AdminPage />} />
      <Route path="*" element={<Home />} />
    </Routes>
  );
}

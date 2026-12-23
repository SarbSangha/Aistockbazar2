import { useEffect, useState } from 'react';
import { api, authApi } from '../api';
import { useAuth } from '../auth';
import { formatINR, kindName } from '../catalog';
import Icon, { Svg } from '../icons';
import { useHome } from '../pages/Home';
import { useStore } from '../store';
import Tile from './Tile';
import { useDialog } from './useDialog';

export default function ImageModal() {
  const h = useHome();
  const ref = useDialog(!!h.modal, h.onModalClosed);
  // Keep the last content while the dialog animates shut.
  const [shown, setShown] = useState(null);
  useEffect(() => { if (h.modal) setShown(h.modal); }, [h.modal]);
  useEffect(() => { if (h.modal && ref.current) ref.current.scrollTop = 0; }, [h.modal, ref]);

  return (
    <dialog id="modal" ref={ref} aria-labelledby="modalTitle">
      <button type="button" id="close" aria-label="Close" onClick={() => h.closeModal()}><Icon name="close" /></button>
      <div id="contents">
        {shown?.view === 'detail' && <Detail item={shown.item} list={shown.list} />}
        {shown?.view === 'library' && <Library list={shown.list} />}
      </div>
    </dialog>
  );
}

function Detail({ item, list }) {
  const h = useHome();
  const { saved } = useStore();
  const on = saved.includes(item.code);
  return (
    <div className="detail">
      <img src={item.preview} alt={item.title} width={item.width} height={item.height} style={{ backgroundColor: item.color }} />
      <div>
        <h2 id="modalTitle">{item.title}</h2>
        <p>{item.category} · {kindName(item.kind)} · licence from {formatINR(item.price_inr)}</p>
        <div className="actions">
          <button type="button" className="yellow" onClick={() => h.download(item.code)}><Svg name="download" />Download preview</button>
          <button type="button" className="outline save" data-like={item.code} aria-pressed={on}
            onClick={(e) => h.toggleSave(item.code, e.currentTarget)}>
            <Svg name="heart" />{on ? 'Saved' : 'Save'}
          </button>
        </div>
        <p>Free watermarked JPG for layout and review.</p>
        <p role="status" id="result">{h.detailStatus}</p>
        <LicenceBox item={item} />
        <div className="actions">
          {list ? (
            <button type="button" onClick={() => h.openLibrary(list)}>Back to {list === 'saved' ? 'saved images' : 'downloads'}</button>
          ) : (
            <button type="button" onClick={() => { h.closeModal('stay'); h.browse({ category: item.category_slug }); }}>More in {item.category}</button>
          )}
          <button type="button" className="similar" onClick={() => h.closeModal({ similar: { code: item.code, title: item.title } })}>
            <Svg name="image" /> Find similar
          </button>
        </div>
      </div>
    </div>
  );
}

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Licensed originals: sign in, spend a credit once, then download any time. */
function LicenceBox({ item }) {
  const h = useHome();
  const { user, account, requireUser, refreshAccount } = useAuth();
  const [licensed, setLicensed] = useState(null); // null = unknown
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    setMsg('');
    if (!user) { setLicensed(false); return undefined; }
    let live = true;
    setLicensed(null);
    authApi.licences({ codes: item.code, page_size: 1 })
      .then((r) => live && setLicensed(r.total > 0)).catch(() => live && setLicensed(false));
    return () => { live = false; };
  }, [user, item.code]);

  const fetchOriginal = async () => {
    const blob = await authApi.original(item.code);
    saveBlob(blob, `AIStockBazar-${item.code}${EXT[blob.type] || '.jpg'}`);
  };

  const run = (fn) => async () => {
    setBusy(true); setMsg('');
    try { await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };

  const license = run(async () => {
    const r = await authApi.license(item.code);
    setLicensed(true);
    await fetchOriginal();
    setMsg(r.spent ? `Licensed. ${r.credits} credit${r.credits === 1 ? '' : 's'} left.` : 'Downloaded again.');
    refreshAccount().catch(() => {});
  });

  const plans = () => { h.closeModal('stay'); setTimeout(() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' }), 50); };

  let body;
  if (!user) {
    body = (
      <>
        <p>Need it without the watermark? License the full-resolution original with a plan.</p>
        <div className="actions">
          <button type="button" className="outline" onClick={() => requireUser(() => {}, 'Sign in to license full-resolution originals.')}>Sign in to license</button>
        </div>
      </>
    );
  } else if (licensed) {
    body = (
      <>
        <p className="ok">You’ve licensed this image.</p>
        <div className="actions">
          <button type="button" className="outline" disabled={busy} onClick={run(fetchOriginal)}>{busy ? 'Downloading…' : 'Download original'}</button>
        </div>
      </>
    );
  } else if (licensed === null || !account) {
    body = <p>Checking your licences…</p>;
  } else if (account.credits > 0) {
    body = (
      <>
        <p>Standard licence, full resolution, no watermark. Uses 1 of your {account.credits} credit{account.credits === 1 ? '' : 's'}.</p>
        <div className="actions">
          <button type="button" className="outline" disabled={busy} onClick={license}>{busy ? 'Licensing…' : 'License and download'}</button>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <p>You have no download credits. Choose a plan or pack to license originals.</p>
        <div className="actions"><button type="button" className="outline" onClick={plans}>See plans</button></div>
      </>
    );
  }
  return (
    <div className="licence-box">
      {body}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}

function Library({ list }) {
  const h = useHome();
  const { saved, downloads, remember } = useStore();
  const codes = list === 'saved' ? saved : downloads;
  const isSaved = list === 'saved';
  const [items, setItems] = useState(null);
  const key = codes.join(',');

  useEffect(() => {
    let cancelled = false;
    if (!key) { setItems([]); return undefined; }
    api.images({ codes: key, page_size: 100 }).then((res) => {
      if (cancelled) return;
      const byCode = new Map(remember(res.items).map((x) => [x.code, x]));
      setItems(key.split(',').map((c) => byCode.get(c)).filter(Boolean)); // newest first, as saved
    }).catch(() => !cancelled && setItems('error'));
    return () => { cancelled = true; };
  }, [key, remember]);

  const count = Array.isArray(items) ? items.length : codes.length;
  return (
    <>
      <h2 id="modalTitle">{isSaved ? 'Saved images' : 'My downloads'}</h2>
      <p>
        {items === 'error' ? 'I can’t reach the archive right now. Please try again.'
          : count ? `${isSaved ? 'Your lightbox' : 'Your preview history'} on this device.`
            : isSaved ? 'Tap the heart on an image to keep it here.' : 'Open an image and download a preview to see it here.'}
      </p>
      {Array.isArray(items) && items.length > 0 && (
        <div className="grid">{items.map((item) => <Tile key={item.code} item={item} sizes="(max-width:960px) 42vw, 280px" />)}</div>
      )}
      {Array.isArray(items) && !items.length && (
        <div className="actions"><button type="button" className="yellow" onClick={() => { h.closeModal('stay'); h.browse(); }}>Browse images</button></div>
      )}
    </>
  );
}

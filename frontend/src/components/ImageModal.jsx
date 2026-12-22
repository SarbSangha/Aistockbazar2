import { useEffect, useState } from 'react';
import { api } from '../api';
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

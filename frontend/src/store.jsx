import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { mediaUrl } from './api';

const StoreContext = createContext(null);

/** API image → what the page and the robot use. */
export function normalize(img) {
  return {
    ...img,
    src: mediaUrl(img.url), // 960 px: the robot's print, large cards
    thumb: mediaUrl(img.thumb_url), // 480 px: grid cards
    preview: mediaUrl(img.preview_url), // 1600 px, watermarked: the detail view
  };
}

// Saved images and download history stay in this browser, as in the original archive.
const KEYS = { saved: 'arc2-saved', downloads: 'arc2-downloads' };
const read = (k) => {
  try {
    const v = JSON.parse(localStorage.getItem(KEYS[k]) || '[]');
    return Array.isArray(v) ? v.filter((c) => typeof c === 'string').slice(0, 500) : [];
  } catch {
    return [];
  }
};
const write = (k, codes) => {
  try { localStorage.setItem(KEYS[k], JSON.stringify(codes)); } catch { /* private mode or full */ }
};

export function StoreProvider({ children }) {
  const [notice, setNotice] = useState('');
  const timer = useRef(0);
  const notify = useCallback((text, ms = 1800) => {
    clearTimeout(timer.current);
    setNotice(text);
    timer.current = setTimeout(() => setNotice(''), ms);
  }, []);

  // Every image the page has seen, by code (the robot and the dialogs look them up).
  const cache = useRef(new Map());
  const remember = useCallback((items) => {
    const out = items.map((raw) => {
      const item = raw.src ? raw : normalize(raw);
      cache.current.set(item.code, item);
      return item;
    });
    return out;
  }, []);
  const lookup = useCallback((code) => cache.current.get(code) || null, []);

  const [saved, setSaved] = useState(() => read('saved'));
  const [downloads, setDownloads] = useState(() => read('downloads'));
  const savedRef = useRef(saved);
  savedRef.current = saved;

  /** Returns true when the image is now saved. */
  const toggleSaved = useCallback((code) => {
    const on = !savedRef.current.includes(code);
    const next = on ? [code, ...savedRef.current] : savedRef.current.filter((c) => c !== code);
    savedRef.current = next;
    setSaved(next);
    write('saved', next);
    return on;
  }, []);
  const addDownload = useCallback((code) => {
    setDownloads((d) => {
      const next = [code, ...d.filter((c) => c !== code)];
      write('downloads', next);
      return next;
    });
  }, []);

  const value = useMemo(() => ({
    notice, notify, remember, lookup, saved, downloads, toggleSaved, addDownload, savedRef,
  }), [notice, notify, remember, lookup, saved, downloads, toggleSaved, addDownload]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  return useContext(StoreContext);
}

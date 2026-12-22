import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api, mediaUrl } from '../api';
import { createArcEngine } from '../arc/engine';
import { PAGE_SIZE, VIDEO_PRINTS, deck } from '../catalog';
import { useFinder } from '../finder';
import { useStore } from '../store';
import Archive from '../components/Archive';
import Collections from '../components/Collections';
import Companion from '../components/Companion';
import Footer from '../components/Footer';
import Guide from '../components/Guide';
import Header from '../components/Header';
import Hero from '../components/Hero';
import ImageModal from '../components/ImageModal';
import Pricing from '../components/Pricing';

const HomeContext = createContext(null);
export const useHome = () => useContext(HomeContext);

const NO_FILTERS = { q: '', category: '', type: '', collection: '' };
const isFiltered = (f) => !!(f.q || f.category || f.type || f.collection);

/** The home page: ARC-1's archive. Holds the page state; components read it through useHome(). */
export default function Home() {
  const store = useStore();
  const { remember, lookup, notify, savedRef, toggleSaved, addDownload } = store;
  const engineRef = useRef(null);
  const [params] = useSearchParams();

  /* ---------- catalogue ---------- */
  const [categories, setCategories] = useState([]);
  const [collections, setCollections] = useState([]);
  const collectionsRef = useRef([]);
  const [filters, setFilters] = useState(() => ({ ...NO_FILTERS, q: params.get('q') || '' }));
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], total: 0, hasMore: false, status: 'loading', page: 0 });
  const [reload, setReload] = useState(0);

  useEffect(() => {
    api.categories().then(setCategories).catch(() => {});
    api.collections().then((list) => {
      const shown = list.filter((c) => c.count > 0);
      collectionsRef.current = shown;
      setCollections(shown);
    }).catch(() => {});
    // The prints in the video, so "View image" on the robot opens at once.
    api.images({ codes: VIDEO_PRINTS.map((p) => p.code).join(','), page_size: 3 }).then((r) => remember(r.items)).catch(() => {});
  }, [remember]);

  /* ---------- hero search ---------- */
  const [heroQ, setHeroQ] = useState(filters.q);
  const [heroKind, setHeroKind] = useState('');
  const [found, setFound] = useState(null); // { item, text }

  const archiveChanged = useRef(() => {});
  useEffect(() => {
    let cancelled = false;
    setResult((r) => ({ ...r, status: 'loading' }));
    api.images({
      q: filters.q, category: filters.category, kind: filters.type, collection: filters.collection,
      page, page_size: PAGE_SIZE,
    }).then((res) => {
      if (cancelled) return;
      const items = remember(res.items);
      setResult((r) => ({
        items: page === 1 ? items : [...r.items, ...items], total: res.total, hasMore: res.has_more, status: 'ready', page,
      }));
      if (page === 1) archiveChanged.current(items);
    }).catch((e) => {
      if (!cancelled) setResult((r) => ({ ...r, status: 'error', error: e.message }));
    });
    return () => { cancelled = true; };
  }, [filters, page, reload, remember]);

  useEffect(() => { setHeroQ(filters.q); setHeroKind(filters.type); }, [filters]);

  archiveChanged.current = (items) => {
    setFound(null);
    const engine = engineRef.current;
    engine?.archiveChanged();
    engine?.offer(isFiltered(filters) ? items[0] || null : null);
  };

  const scrollToArchive = () => document.getElementById('archive')?.scrollIntoView();
  const browse = useCallback(({ q = '', category = '', collection = '', type = '' } = {}) => {
    setFilters({ q, category, collection, type });
    setPage(1);
    scrollToArchive();
  }, []);
  const setCategory = useCallback((category) => { setFilters((f) => ({ ...f, category })); setPage(1); }, []);
  const setType = useCallback((type) => { setFilters((f) => ({ ...f, type })); setPage(1); }, []);
  const loadMore = useCallback(() => setPage((p) => p + 1), []);
  const retry = useCallback(() => setReload((n) => n + 1), []);

  /* ---------- live suggestions under the search bar ---------- */
  const liveRequest = useRef(0);
  const suggest = useCallback((item, text) => {
    setFound({ item, text });
    engineRef.current?.offer(item);
  }, []);
  const clearFound = useCallback(() => { setFound(null); engineRef.current?.offer(null); }, []);
  const live = useCallback((phrase, kind) => {
    const id = ++liveRequest.current;
    if (!phrase.trim()) { clearFound(); return; }
    setTimeout(async () => {
      if (id !== liveRequest.current) return; // typed again
      try {
        const res = await api.images({ q: phrase.trim(), kind, page_size: 1 });
        if (id !== liveRequest.current) return;
        const [item] = remember(res.items);
        if (item) suggest(item, item.title + (res.total > 1 ? ' · ' + res.total + ' matches' : ''));
        else suggest(null, 'No match yet. Try “Holi” or “Kerala”.');
      } catch { /* the archive search still works on submit */ }
    }, 140);
  }, [clearFound, remember, suggest]);

  const surprises = useRef([]);
  const surprise = useCallback(async () => {
    liveRequest.current++;
    if (!surprises.current.length) {
      try {
        surprises.current = deck(remember((await api.images({ sort: 'random', page_size: 24 })).items));
      } catch { notify('ARC-1 can’t reach the archive right now.'); return; }
    }
    const picked = found?.item;
    if (surprises.current.length > 1 && surprises.current.at(-1)?.code === picked?.code) surprises.current.reverse();
    const x = surprises.current.pop();
    if (!x) return;
    setHeroQ(''); setHeroKind('');
    suggest(x, x.title);
    engineRef.current?.delight();
  }, [found, notify, remember, suggest]);

  /* ---------- menus ---------- */
  const [panel, setPanel] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const togglePanel = useCallback((name) => setPanel((p) => (p === name ? null : name)), []);

  /* ---------- dialogs ---------- */
  const [modal, setModal] = useState(null); // { view: 'detail', item, list, fromGuide } | { view: 'library', list }
  const [detailStatus, setDetailStatus] = useState('');
  const modalRef = useRef(null);
  modalRef.current = modal;
  const afterModal = useRef(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [help, setHelp] = useState(null); // null: the finder; else collections | pricing | licensing
  const finder = useFinder({ remember, savedRef });

  const preview = useCallback(async (code, { fromGuide = false } = {}) => {
    let item = lookup(code);
    if (!item) {
      try { [item] = remember([await api.image(code)]); } catch { item = null; }
    }
    if (!item) { notify('That image is no longer in the archive.'); return; }
    setDetailStatus('');
    setModal((m) => ({ view: 'detail', item, list: m?.list || null, fromGuide }));
  }, [lookup, notify, remember]);
  const openLibrary = useCallback((list) => setModal({ view: 'library', list }), []);
  /** next: null (back to the finder if the image came from it), 'stay' (the page moves on), or { similar }. */
  const closeModal = useCallback((next = null) => {
    afterModal.current = { next, last: modalRef.current }; // the close event fires after the state is cleared
    setModal(null);
  }, []);

  const openGuide = useCallback(({ restore = false } = {}) => {
    if (!restore) {
      setHelp(null);
      const term = heroQ.trim();
      if (term) { finder.setPrompt(term); finder.choose('query', term); } else finder.choose('all');
    }
    setGuideOpen(true);
  }, [finder, heroQ]);
  const closeGuide = useCallback(() => setGuideOpen(false), []);
  const assist = useCallback((mode) => {
    if (mode === 'home' || mode === 'archive') openGuide();
    else { setHelp(mode); setGuideOpen(true); }
  }, [openGuide]);

  // After the image dialog closes: back to the finder, or on to "Find similar".
  const onModalClosed = useCallback(() => {
    // Closed by our own button (afterModal set), or by Esc and the backdrop (state still set).
    const pending = afterModal.current;
    afterModal.current = null;
    const last = pending ? pending.last : modalRef.current, next = pending?.next;
    setModal(null);
    if (next === 'stay') return;
    if (next?.similar) {
      finder.choose('similar', next.similar.code, next.similar.title);
      setHelp(null);
      setGuideOpen(true);
    } else if (last?.fromGuide) setGuideOpen(true);
  }, [finder]);
  const onGuideClosed = useCallback(() => { setGuideOpen(false); setHelp(null); }, []);

  useEffect(() => { engineRef.current?.dialogsChanged(); }, [modal, guideOpen]);

  /* ---------- saving and downloading ---------- */
  const toggleSave = useCallback((code, button) => {
    const on = toggleSaved(code);
    engineRef.current?.fileChanged(on, button);
    const feedback = on ? `I saved “${lookup(code)?.title || 'that image'}” for you.` : 'Removed from Saved.';
    if (document.getElementById('guide')?.open) {
      finder.setAnswer(feedback);
      if (!engineRef.current?.reduced) {
        document.querySelector('#guide .g-top img')?.animate(
          [{ transform: 'rotate(0deg)' }, { transform: 'rotate(12deg)' }, { transform: 'rotate(0deg)' }], { duration: 480 });
      }
    } else if (modalRef.current?.view === 'detail') setDetailStatus(feedback);
    else if (!modalRef.current) notify(feedback, 2300);
  }, [finder, lookup, notify, toggleSaved]);

  const download = useCallback(async (code) => {
    setDetailStatus('Preparing your preview…');
    try {
      const blob = await api.preview(code);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `AIStockBazar-${code}-preview.jpg`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      addDownload(code);
      setDetailStatus('Preview added to My downloads.');
    } catch {
      setDetailStatus('Could not prepare the preview. Please try again.');
    }
  }, [addDownload]);

  /* ---------- ARC-1 ---------- */
  const actions = useRef({});
  actions.current = { preview, assist };
  useEffect(() => {
    let engine = null, cancelled = false;
    Promise.all([import('../arc/data/track.js'), import('../arc/data/grips.js'), import('../arc/data/silhouettes.js')])
      .then(([track, grips, silhouettes]) => {
        if (cancelled) return;
        engine = createArcEngine({ track: track.default, grips: grips.default, silhouettes: silhouettes.default }, {
          prints: () => VIDEO_PRINTS.map((p) => lookup(p.code) || p),
          getItem: lookup,
          setCover: (i) => {
            const c = collectionsRef.current[i];
            return c?.cover_url ? { code: 'set-' + c.slug, title: c.name, src: mediaUrl(c.cover_url) } : null;
          },
          modalOpen: () => !!document.getElementById('modal')?.open,
          guideOpen: () => !!document.getElementById('guide')?.open,
          onView: (code) => actions.current.preview(code),
          onAssist: (mode) => actions.current.assist(mode),
        });
        engineRef.current = engine;
      })
      .catch(() => { /* the page works without the animation */ });
    return () => { cancelled = true; engine?.destroy(); engineRef.current = null; };
  }, [lookup]);

  /* ---------- page-wide keys and clicks ---------- */
  useEffect(() => {
    const onClick = (e) => {
      const b = e.target.closest?.('button');
      if (!b?.dataset.panel) setPanel(null);
      if (!b?.closest('#hamb') && !b?.dataset.panel) setNavOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { setPanel(null); setNavOpen(false); }
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName);
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !document.querySelector('dialog[open]')) {
        e.preventDefault(); document.getElementById('q')?.focus();
      }
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  }, []);

  // /?q=diwali opens straight on those results.
  useEffect(() => {
    if (params.get('q')) setTimeout(scrollToArchive, 50);
  }, [params]);

  const value = useMemo(() => ({
    categories, collections, filters, filtered: isFiltered(filters), result,
    browse, setCategory, setType, loadMore, retry,
    heroQ, setHeroQ, heroKind, setHeroKind, found, live, clearFound, surprise,
    panel, togglePanel, navOpen, setNavOpen,
    modal, detailStatus, preview, openLibrary, closeModal, onModalClosed,
    guideOpen, help, setHelp, finder, openGuide, closeGuide, onGuideClosed,
    toggleSave, download, engineRef,
  }), [categories, collections, filters, result, browse, setCategory, setType, loadMore, retry, heroQ, heroKind,
    found, live, clearFound, surprise, panel, togglePanel, navOpen, modal, detailStatus, preview, openLibrary,
    closeModal, onModalClosed, guideOpen, help, finder, openGuide, closeGuide, onGuideClosed, toggleSave, download]);

  return (
    <HomeContext.Provider value={value}>
      <Header />
      <main>
        <Hero />
        <Archive />
        <Collections />
        <Pricing />
      </main>
      <Footer />
      <ImageModal />
      <Companion />
      <Guide />
      <div id="notice" role="status">{store.notice}</div>
    </HomeContext.Provider>
  );
}

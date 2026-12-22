import { useLayoutEffect, useRef } from 'react';
import { TYPES, typeLabel } from '../catalog';
import Icon from '../icons';
import { useHome } from '../pages/Home';
import CategoryButtons from './CategoryButtons';
import Tile from './Tile';

export default function Archive() {
  const h = useHome();
  const { filters, filtered, result, categories, collections } = h;
  const categoryName = categories.find((c) => c.slug === filters.category)?.name || filters.category;
  const collectionName = collections.find((c) => c.slug === filters.collection)?.name;
  const heading = filters.q ? `Results for “${filters.q}”` : collectionName || (filters.collection ? 'Collection' : '') || categoryName || 'Fresh from the archive';
  const summary = [`${result.total} ${result.total === 1 ? 'image' : 'images'}`, categoryName, typeLabel(filters.type)].filter(Boolean).join('  ·  ');
  const grid = useRef(null);
  const firstNew = useRef(-1);

  // Filtered results arrive with a short cascade, as in the original.
  useLayoutEffect(() => {
    if (result.status !== 'ready' || !grid.current) return;
    if (result.page > 1 && firstNew.current >= 0) {
      grid.current.querySelectorAll('.pic')[firstNew.current]?.focus({ preventScroll: true });
      firstNew.current = -1;
    } else if (result.page === 1 && filtered && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      [...grid.current.querySelectorAll('.tile')].slice(0, 12).forEach((el, i) => el.animate(
        [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 280, delay: Math.min(i, 7) * 42, fill: 'backwards', easing: 'ease-out' }));
    }
  }, [result, filtered]);

  return (
    <section id="archive" className="wrap block">
      <div className="title">
        <h2 id="heading">{heading}</h2>
        <div className="tools">
          <div id="types">
            {TYPES.map((t) => (
              <button type="button" key={t.label} data-type={t.value} aria-pressed={filters.type === t.value} onClick={() => h.setType(t.value)}>{t.label}</button>
            ))}
          </div>
          <div className="position">
            <button type="button" className={`outline${filters.category ? ' active' : ''}`} data-panel="filter"
              aria-expanded={h.panel === 'filter'} onClick={() => h.togglePanel('filter')}>
              <Icon name="filter" /> Filters
            </button>
            <div id="filter" className="popup" hidden={h.panel !== 'filter'}><CategoryButtons /></div>
          </div>
        </div>
      </div>
      <div id="summary" aria-live="polite" hidden={!filtered}>
        <span>{summary}</span>
        <button type="button" id="reset" onClick={() => h.browse()}>Clear all <Icon name="close" /></button>
      </div>
      <div className="grid" id="grid" ref={grid} aria-busy={result.status === 'loading'}>
        {result.items.map((item) => <Tile key={item.code} item={item} />)}
        {result.status === 'ready' && !result.items.length && (
          <div className="empty">
            <h3>I couldn’t find a match.</h3>
            <p>Try a shorter search or clear your filters.</p>
            <button type="button" className="yellow" onClick={() => h.browse()}>Browse all images</button>
          </div>
        )}
        {result.status === 'error' && !result.items.length && (
          <div className="empty">
            <h3>I can’t reach the archive right now.</h3>
            <p>Check your connection and try again.</p>
            <button type="button" className="yellow" onClick={h.retry}>Try again</button>
          </div>
        )}
      </div>
      <button type="button" id="more" className="outline" hidden={!result.hasMore}
        disabled={result.status === 'loading'}
        onClick={() => { firstNew.current = result.items.length; h.loadMore(); }}>
        Load more images <Icon name="plus" />
      </button>
    </section>
  );
}

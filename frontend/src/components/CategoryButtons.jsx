import { useHome } from '../pages/Home';

/** "All categories" plus each category with its count. `fresh` starts a new browse (Explore menu). */
export default function CategoryButtons({ fresh }) {
  const { categories, filters, browse, setCategory } = useHome();
  const all = categories.reduce((n, c) => n + c.count, 0);
  const rows = [{ slug: '', name: 'All categories', count: all }, ...categories.filter((c) => c.count > 0)];
  return rows.map((c) => (
    <button key={c.slug || 'all'} type="button" data-cat={c.slug} aria-pressed={filters.category === c.slug}
      onClick={() => (fresh ? browse({ category: c.slug }) : setCategory(c.slug))}>
      {c.name}<span>{c.count}</span>
    </button>
  ));
}

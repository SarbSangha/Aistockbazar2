import { mediaUrl } from '../api';
import { useHome } from '../pages/Home';

export default function Collections() {
  const { collections, browse } = useHome();
  return (
    <section id="collections">
      <div className="wrap block">
        <h2>Curated collections</h2>
        <div id="sets">
          {collections.map((c, i) => (
            <button type="button" className="set" key={c.slug} data-set={i} onClick={() => browse({ collection: c.slug })}>
              {c.cover_url && <img loading="lazy" src={mediaUrl(c.cover_url)} alt="" />}
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

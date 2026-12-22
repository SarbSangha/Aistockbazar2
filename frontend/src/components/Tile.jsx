import { Svg } from '../icons';
import { useHome } from '../pages/Home';
import { useStore } from '../store';

/** One picture card with its save heart. `onOpen` overrides what a click does. */
export default function Tile({ item, onOpen, sizes = '(max-width:740px) 46vw, (max-width:960px) 31vw, 24vw' }) {
  const { preview, toggleSave } = useHome();
  const { saved } = useStore();
  const on = saved.includes(item.code);
  return (
    <div className="tile">
      <button type="button" className="pic" data-view={item.code} style={{ backgroundColor: item.color }}
        onClick={() => (onOpen ? onOpen(item) : preview(item.code))}>
        <img loading="lazy" src={item.thumb} srcSet={`${item.thumb} 480w, ${item.src} 960w`} sizes={sizes} alt="" />
        <span>{item.title}</span>
      </button>
      <button type="button" className="like" data-like={item.code} aria-label={`Save ${item.title}`} aria-pressed={on}
        onClick={(e) => toggleSave(item.code, e.currentTarget)}>
        <Svg name="heart" />
      </button>
    </div>
  );
}

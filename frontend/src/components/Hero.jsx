import { memo, useCallback, useRef } from 'react';
import { TRENDING, VIDEO_PRINTS } from '../catalog';
import Icon from '../icons';
import { useHome } from '../pages/Home';

/** The video stage. The engine draws on its canvases and moves them: it must never re-render. */
const Movie = memo(function Movie({ onAskHere }) {
  return (
    <div className="movie">
      <img id="vault" alt="" src="/arc/vault.webp" fetchPriority="high" />
      <video poster="/arc/cover.jpg" muted playsInline loop preload="auto"
        aria-label="ARC-1 retrieves pictures from the archive and holds them out for you.">
        <source src="/arc/archive.mp4" type="video/mp4" />
        <source src="/arc/archive.webm" type="video/webm" />
      </video>
      <div id="shelf" inert>
        {[2, 0, 1].map((i) => (
          <button type="button" key={i} data-view={VIDEO_PRINTS[i].code}><img alt={VIDEO_PRINTS[i].title} src={VIDEO_PRINTS[i].src} /></button>
        ))}
      </div>
      <canvas id="print" width="2136" height="1424" aria-hidden="true" />
      <canvas id="signals" width="2136" height="1424" aria-hidden="true" />
      <button type="button" id="hello" aria-label="Say hello to ARC-1" />
      <div id="speech" role="status" hidden />
      <button type="button" id="held" aria-label="View image held by ARC-1"><span><Icon name="image" />View image</span></button>
      <button type="button" id="askHere" aria-haspopup="dialog" onClick={onAskHere}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z" /><path d="M7 9h10M7 13h6" /></svg>
        Ask ARC-1
      </button>
      <button type="button" id="pause" aria-label="Pause video" />
    </div>
  );
});

export default function Hero() {
  const h = useHome();
  const openRef = useRef(h.openGuide);
  openRef.current = h.openGuide;
  const onAskHere = useCallback(() => openRef.current(), []);

  return (
    <section id="hero">
      <Movie onAskHere={onAskHere} />
      <div className="wrap intro">
        <div className="status"><span></span> ARC-1 ONLINE <span className="wave" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></span></div>
        <h1>Ask for a picture.<br /><em>ARC-1 fetches it.</em></h1>
        <p>I’m ARC-1. I keep our Indian photos and illustrations organised. Start typing and I’ll show you a match.</p>
        <form id="search" role="search" onSubmit={(e) => { e.preventDefault(); h.browse({ q: h.heroQ.trim(), type: h.heroKind }); }}>
          <div className="choose">
            <Icon name="image" />
            <select aria-label="Image type" id="kind" value={h.heroKind}
              onChange={(e) => { h.setHeroKind(e.target.value); h.live(h.heroQ, e.target.value); }}>
              <option value="">All images</option><option value="photo">Photos</option><option value="illustration">Illustrations</option>
            </select>
            <Icon name="down" />
          </div>
          <input id="q" type="search" placeholder="Search the archive..." aria-label="Search the archive" maxLength={96} autoComplete="off"
            value={h.heroQ} onChange={(e) => { h.setHeroQ(e.target.value); h.live(e.target.value, h.heroKind); }}
            onKeyDown={(e) => { if (e.key === 'Escape') h.clearFound(); }} />
          <button className="yellow" aria-label="Search"><Icon name="search" /><span>Search</span></button>
        </form>
        <div className="trends">
          <strong>Trending</strong>
          {TRENDING.map((t) => <button type="button" key={t} data-q={t} onClick={() => h.browse({ q: t })}>{t}</button>)}
          <button type="button" id="surprise" onClick={h.surprise}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><g transform="rotate(-15 12 12)"><rect x="3" y="3" width="18" height="18" rx="4" /><path strokeLinecap="round" strokeWidth="3" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01" /></g></svg>
            Surprise me
          </button>
        </div>
        <div id="found" role="status" hidden={!h.found}>
          <span>{h.found?.text}</span>
          <button type="button" id="inspect" hidden={!h.found?.item} onClick={() => h.found?.item && h.preview(h.found.item.code)}>View image</button>
          <button type="button" id="dismiss" aria-label="Dismiss suggestion" onClick={() => { h.clearFound(); document.getElementById('q')?.focus(); }}>
            <Icon name="close" />
          </button>
        </div>
      </div>
    </section>
  );
}

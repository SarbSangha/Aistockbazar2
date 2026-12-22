import { useLayoutEffect, useRef, useState } from 'react';
import { mediaUrl } from '../api';
import { MOODS, PRICES, formatINR } from '../catalog';
import Icon, { Svg } from '../icons';
import { useHome } from '../pages/Home';
import { useStore } from '../store';
import Tile from './Tile';
import { useDialog } from './useDialog';

const LABELS = { collections: 'Pick a set', pricing: 'Plan finder', licensing: 'Licence help' };

/** "Ask ARC-1": the image finder, plus a helper for whichever section the robot is beside. */
export default function Guide() {
  const h = useHome();
  const { finder } = h;
  const { saved } = useStore();
  const ref = useDialog(h.guideOpen, h.onGuideClosed);
  const prompt = useRef(null);
  const picks = useRef(null);

  // New picks pop in.
  useLayoutEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !picks.current) return;
    picks.current.querySelectorAll('.pic').forEach((el, i) => el.animate(
      [{ transform: 'scale(.93)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 190, delay: 35 * i, fill: 'backwards' }));
  }, [finder.page]);

  const openPick = (item) => { h.closeGuide(); h.preview(item.code, { fromGuide: true }); };
  const toFinder = () => { h.setHelp(null); finder.choose('all'); setTimeout(() => prompt.current?.focus(), 0); };

  return (
    <dialog id="guide" ref={ref} aria-labelledby="guideTitle">
      <div className="g-top">
        <img src="/arc/buddy.webp" alt="" />
        <div><h2 id="guideTitle">Ask ARC-1</h2><p>{LABELS[h.help] || 'Image finder'}</p></div>
        <button type="button" id="gd-close" aria-label="Close image finder" onClick={h.closeGuide}><Icon name="close" /></button>
      </div>
      <div id="localHelp" hidden={!h.help}>
        {h.help === 'collections' && <CollectionPicker />}
        {h.help === 'pricing' && <PlanFinder count={saved.length} />}
        {h.help === 'licensing' && <LicenceHelp />}
        {h.help && <button type="button" className="goFinder" onClick={toFinder}>Open image finder</button>}
      </div>
      <div className="g-body">
        <p className="g-lead">What would you like to find?</p>
        <form id="prompt" onSubmit={(e) => {
          e.preventDefault();
          const term = finder.prompt.trim();
          finder.choose(term ? 'query' : 'all', term);
          prompt.current?.blur();
        }}>
          <input ref={prompt} aria-label="Describe a picture" placeholder="Try “a family at home”" maxLength={100} autoComplete="off"
            value={finder.prompt} onChange={(e) => finder.setPrompt(e.target.value)} />
          <button className="yellow" aria-label="Find pictures"><Icon name="search" /></button>
        </form>
        <div id="moods" role="group" aria-label="Pick a mood">
          {MOODS.map((m) => (
            <button type="button" key={m.key} data-mood={m.key} aria-pressed={finder.mood === m.key}
              onClick={() => finder.choose(finder.mood === m.key ? 'all' : 'mood', m.key)}>
              <Svg name={m.key} />{m.label}
            </button>
          ))}
        </div>
        <div className="g-results">
          <p id="answer" aria-live="polite">{finder.answer}</p>
          <div id="picks" ref={picks} aria-busy={finder.busy}>
            {finder.page.map((item) => <Tile key={item.code} item={item} onOpen={openPick} sizes="200px" />)}
          </div>
        </div>
        <div className="g-bottom">
          <button type="button" id="shuffle" disabled={finder.pool.length < 5} onClick={finder.shuffle}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 6h2c6 0 7 12 13 12h3m-4-4 4 4-4 4M3 18h2c2 0 3-1 4-2.5M15 7c1-1 2-1 4-1h2m-4-4 4 4-4 4" /></svg>
            New picks
          </button>
          <button type="button" id="bySaved" disabled={!saved.length} aria-pressed={finder.source === 'saved'}
            title={saved.length ? 'Find pictures like your favourites' : 'Save an image to get suggestions'}
            onClick={() => finder.choose('saved')}>Based on my saves</button>
        </div>
      </div>
    </dialog>
  );
}

function CollectionPicker() {
  const { collections, closeGuide, browse } = useHome();
  return (
    <>
      <p className="g-lead">Which collection should I fetch?</p>
      {collections.map((c) => (
        <button type="button" key={c.slug} className="choice" onClick={() => { closeGuide(); browse({ collection: c.slug }); }}>
          {c.cover_url && <img src={mediaUrl(c.cover_url)} alt="" />}
          {c.name}
          <small>{c.count} images</small>
        </button>
      ))}
    </>
  );
}

function PlanFinder({ count }) {
  const { setHelp } = useHome();
  const [value, setValue] = useState(String(Math.max(1, Math.min(25, count))));
  const n = Number(value);
  const valid = Number.isInteger(n) && n >= 1 && n <= 25;
  let answer = null;
  if (valid) {
    const costs = [
      [PRICES.single * n, 'Single images', `Starting price for ${n}${n === 1 ? ' image.' : ' images.'}`],
      [PRICES.pack * Math.ceil(n / PRICES.packSize), 'Image pack', `Each pack covers ${PRICES.packSize} images for 12 months.`],
      [PRICES.subscription, 'Subscription', `Up to ${PRICES.subscriptionDownloads} downloads each month. This plan renews monthly.`],
    ];
    if (n > 10 && n < 20) costs.push([PRICES.pack + PRICES.single * (n - 10), 'Image pack + singles', `One 10-image pack and ${n - 10}${n === 11 ? ' single image.' : ' single images.'}`]);
    const [price, label, note] = costs.sort((a, b) => a[0] - b[0])[0];
    const onwards = label === 'Single images' || label === 'Image pack + singles' ? ' onwards' : '';
    answer = <><strong>{label} · {formatINR(price)}{onwards}</strong>{note}</>;
  }
  return (
    <>
      <p className="g-lead">How many images do you need?</p>
      <label className="planInput">Images this month
        <input type="number" min="1" max="25" step="1" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <output>{valid ? answer : 'Enter a whole number from 1 to 25.'}</output>
      <small>Estimate based on the listed starting prices, before GST. Size and licence can change the total.</small>
      <button type="button" className="choice" onClick={() => setHelp('licensing')}>Help me choose a licence</button>
    </>
  );
}

const USES = [
  ['A draft or mockup', 'Watermarked preview', 'Open a picture and select Download preview. Use this copy for layout and review.'],
  ['A website, ad or printed campaign', 'Standard licence', 'This covers websites, advertising and print marketing. Use a licensed original for publication.'],
  ['Merchandise or products for resale', 'Extended licence', 'This is the option for products you sell, such as a T-shirt or a printed mug.'],
];

function LicenceHelp() {
  const { setHelp } = useHome();
  const [chosen, setChosen] = useState(-1);
  return (
    <>
      <p className="g-lead">Where will you use the image?</p>
      {USES.map(([option], i) => (
        <button type="button" key={option} className="choice" aria-pressed={chosen === i} onClick={() => setChosen(i)}>{option}</button>
      ))}
      <output>{chosen >= 0 && <><strong>{USES[chosen][1]}</strong>{USES[chosen][2]}</>}</output>
      <button type="button" className="choice" onClick={() => setHelp('pricing')}>Compare image plans</button>
    </>
  );
}

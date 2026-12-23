// Line icons from the ARC-1 design (24 px grid). `Icon` for React, `iconSvg` for the engine.
const art = {
  calm: '<path d="M2 7q2.5-2.7 5 0t5 0 5 0 5 0M2 12q2.5-2.7 5 0t5 0 5 0 5 0M2 17q2.5-2.7 5 0t5 0 5 0 5 0"/>',
  festive: '<path d="M9.5 4.5c1.2 5.8 2.1 6.8 7.5 8.2-5.4 1.3-6.3 2.4-7.5 8.3C8.3 15.1 7.4 14 2 12.7c5.4-1.4 6.3-2.4 7.5-8.2Z" fill="currentColor" stroke-width="1.2"/><path d="M18 2v6m-3-3h6m-1 12v4m-2-2h4"/>',
  warm: '<circle cx="12" cy="12" r="4.6"/><path d="M12 1.5v2.4M12 20.1v2.4M1.5 12h2.4m16.2 0h2.4M4.6 4.6l1.7 1.7m11.4 11.4 1.7 1.7m0-14.8-1.7 1.7M6.3 17.7l-1.7 1.7"/>',
  bold: '<path d="M14.7 1.8 3.9 13.7h6.7l-1.4 8.5L20.1 10h-6.8Z" fill="currentColor" stroke-width="1.4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  heart: '<path d="M12 21S2 14.8 2 8.5C2 3 8 1 12 6c4-5 10-3 10 2.5C22 14.8 12 21 12 21Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 18 5-5 3 3 5-6 5 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  filter: '<path d="M3 7h5m4 0h9M3 17h9m4 0h5"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  play: '<path d="M6 3v18l14-9z" fill="currentColor"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  // Used by the admin pages.
  upload: '<path d="M12 21V9m-5 5 5-5 5 5M4 9V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  retry: '<path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  'eye-off': '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  'arrow-left': '<path d="M19 12H5m6-6-6 6 6 6"/>',
  'chev-left': '<path d="m15 6-6 6 6 6"/>',
  'chev-right': '<path d="m9 6 6 6-6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c.8-4.2 4-6.5 8-6.5s7.2 2.3 8 6.5"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
};

const open = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';

export const iconSvg = (name) => open + (art[name] || '') + '</svg>';

/** <Icon name="heart" />: renders inside an <i> like the original markup, so the CSS sizes match. */
export default function Icon({ name, className, size }) {
  const style = size === 'lg' ? { width: 26, height: 26 } : size === 'sm' ? { width: 16, height: 16 } : undefined;
  return <i className={className} data-icon={name} style={style} dangerouslySetInnerHTML={{ __html: iconSvg(name) }} />;
}

/** The bare svg (no <i>), for places the original put the svg straight in a button. */
export function Svg({ name }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: art[name] || '' }} />;
}

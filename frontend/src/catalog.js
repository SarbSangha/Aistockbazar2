// Fixed parts of the ARC-1 archive that are baked into the design and the video.

/** The three photographs rendered into the hero video, in the order the robot holds them.
 *  Their codes are seeded by the backend (app/seed.py); `src` is a local copy so the
 *  shelf works before the API answers. */
export const VIDEO_PRINTS = [
  { code: 'ARC-0', title: 'Holi in full colour', src: '/arc/prints/0.jpg' },
  { code: 'ARC-1', title: 'Sunrise in the Himalayas', src: '/arc/prints/1.jpg' },
  { code: 'ARC-2', title: 'Hawa Mahal, Jaipur', src: '/arc/prints/2.jpg' },
];

export const MOODS = [
  { key: 'calm', label: 'Calm' },
  { key: 'festive', label: 'Festive' },
  { key: 'warm', label: 'Warm' },
  { key: 'bold', label: 'Bold' },
];

export const TYPES = [
  { value: '', label: 'All' },
  { value: 'photo', label: 'Photos' },
  { value: 'illustration', label: 'Illustrations' },
];
export const typeLabel = (kind) => ({ photo: 'Photos', illustration: 'Illustrations', vector: 'Vectors' }[kind] || '');
export const kindName = (kind) => ({ photo: 'Photo', illustration: 'Illustration', vector: 'Vector' }[kind] || 'Image');

export const TRENDING = ['Diwali', 'Indian family', 'Jaipur', 'Chai'];

// Starting prices shown on the page and used by ARC-1's plan finder (before GST).
export const PRICES = { single: 999, pack: 7999, packSize: 10, subscription: 9999, subscriptionDownloads: 25 };

export const PAGE_SIZE = 12;

export const formatINR = (n) => '₹' + Number(n).toLocaleString('en-IN');

/** Fisher–Yates shuffle into a new array. */
export const deck = (a) => {
  const items = a.slice();
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

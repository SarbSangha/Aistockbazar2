import { useCallback, useRef, useState } from 'react';
import { api } from './api';
import { MOODS, deck } from './catalog';

/** ARC-1's image finder: picks by mood, by words, by the visitor's saves or like one image. */
export function useFinder({ remember, savedRef }) {
  const [state, setState] = useState({ mood: '', source: 'all', pool: [], page: [], answer: '', busy: false });
  const [prompt, setPrompt] = useState('');
  const request = useRef(0);

  const choose = useCallback(async (mode, value = '', title = '') => {
    const id = ++request.current;
    if (mode !== 'query') setPrompt('');
    setState((s) => ({ ...s, mood: mode === 'mood' ? value : '', source: mode, busy: true }));
    let pool = [], answer = '';
    try {
      if (mode === 'mood') {
        pool = remember((await api.images({ mood: value, page_size: 48 })).items);
        const label = MOODS.find((m) => m.key === value)?.label || value;
        answer = `My picks for a ${label.toLowerCase()} mood.`;
      } else if (mode === 'query') {
        const res = await api.images({ q: value, page_size: 48 });
        pool = remember(res.items);
        const n = res.total;
        answer = n ? `I found ${n}${n === 1 ? ' match.' : ' matches.'}${n > 4 ? ' Here are four.' : ''}`
          : 'I couldn’t find that. Try a mood or a place like Jaipur.';
      } else if (mode === 'saved' || mode === 'similar') {
        pool = remember(mode === 'saved' ? await api.recommend(savedRef.current) : await api.similar(value));
        answer = !pool.length ? 'No more matches. Try a mood above.'
          : mode === 'saved' ? 'Inspired by your saved images.' : `More like “${title}”.`;
      } else {
        const items = remember((await api.images({ sort: 'random', page_size: 24 })).items);
        // Photos first, then illustrations, as in the original finder.
        pool = [...deck(items.filter((x) => x.kind === 'photo')), ...deck(items.filter((x) => x.kind !== 'photo'))];
        answer = 'A few picks to get you started.';
      }
    } catch {
      answer = 'I can’t reach the archive right now. Please try again.';
    }
    if (id !== request.current) return; // a newer choice won
    setState((s) => ({ ...s, pool, page: pool.slice(0, 4), answer, busy: false }));
  }, [remember, savedRef]);

  const shuffle = useCallback(() => {
    setState((s) => {
      const unused = s.pool.filter((x) => !s.page.includes(x));
      const next = [...deck(unused), ...deck(s.page)];
      return { ...s, page: next.slice(0, 4), answer: 'Here’s another selection.' };
    });
  }, []);

  const setAnswer = useCallback((answer) => setState((s) => ({ ...s, answer })), []);

  return { ...state, prompt, setPrompt, choose, shuffle, setAnswer };
}

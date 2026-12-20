import { useEffect, useState } from 'react';

// Card colours, handed out in order so neighbouring cards differ
export const COLORS = ['#ff8fc0', '#7cc4ff', '#b7f037', '#ffb03a', '#b9a2ff', '#ffe14d'];

export const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  heart: 'M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
  comment: 'M4 5h16v11H11l-5 4v-4H4Z',
  bookmark: 'M6 4h12v16l-6-5-6 5Z',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
  pen: 'M4 20l1-4L16 5l3 3L8 19l-4 1Z',
  sound: 'M4 10v4h4l5 4V6L8 10ZM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11',
  stop: 'M7 7h10v10H7Z',
  dice: 'M5 5h14v14H5ZM9 9v.01M15 9v.01M12 12v.01M9 15v.01M15 15v.01',
  image: 'M4 5h16v14H4ZM4 16l5-5 4 4 2-2 5 5M15.500 9v.01',
};

export const formatDate = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const readingTime = (text) => `${Math.max(1, Math.round(text.trim().split(/\s+/).length / 200))} min read`;

// Story text without the formatting marks, for previews and reading aloud
export const plainText = (text) =>
  text
    .replace(/\[([^\]\n]+)\]\(https?:\/\/[^\s)]+\)/g, '$1')
    .replace(/^\s*(#{1,2}|>|[-*]|\d+\.)\s+/gm, '')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/`([^`\n]+)`/g, '$1');

export const loadJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
export const saveJson = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// Pages live in the address after the #, so every story, tag and author has its own link
export const go = (path) => { window.location.hash = path; };
export const authorPath = (post) => `/author/${post.owner || '-'}/${encodeURIComponent(post.author)}`;

const decode = (part) => {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
};

const parse = () => {
  const [page, a = '', b = ''] = window.location.hash.replace(/^#\/?/, '').split('/').map(decode);
  if (page === 'post' && a) return { page, id: a };
  if (page === 'tag' && a) return { page, tag: a };
  if (page === 'author' && b) return { page, owner: a, name: b };
  if (page === 'saved' || page === 'admin') return { page };
  return { page: 'home' };
};

// Opening a story keeps the list that was behind it
const nextRoute = (old) => {
  const now = parse();
  return now.page === 'post'
    ? { ...old, postId: now.id }
    : { list: now, listHash: window.location.hash || '#/', postId: null };
};

export const useRoute = () => {
  const [route, setRoute] = useState(() => nextRoute({ list: { page: 'home' }, listHash: '#/' }));
  useEffect(() => {
    const update = () => setRoute(nextRoute);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
};

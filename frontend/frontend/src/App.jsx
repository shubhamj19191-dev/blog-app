import { useState, useEffect, useRef } from 'react';
import { Cover, Crowd, Avatar } from './Cover.jsx';
import './App.css';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000') + '/api/posts';
const REFRESH_MS = 5000; // how often to look for other people's changes
const EMPTY_FORM = { title: '', author: '', content: '' };

const request = async (url, options) => {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
};

// The API treats the search text as a regex, so escape special characters like ( or ?
const searchUrl = (text) =>
  `${API}?search=${encodeURIComponent(text.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))}`;

const formatDate = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

const readingTime = (text) => `${Math.max(1, Math.round(text.trim().split(/\s+/).length / 200))} min read`;

function Icon({ path }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

// Card colours, handed out in order so neighbouring cards differ
const COLORS = ['#ff8fc0', '#7cc4ff', '#b7f037', '#ffb03a', '#b9a2ff', '#ffe14d'];

const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  heart: 'M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  close: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z',
};

const startTheme = () =>
  localStorage.getItem('theme') ||
  (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

// Ids of the posts this browser has already liked
const readLiked = () => {
  try {
    const ids = JSON.parse(localStorage.getItem('likedPosts'));
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
};

// Native <dialog>: handles focus trapping and the Escape key for us
function Modal({ labelledBy, className, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

function Byline({ post }) {
  return (
    <div className="byline">
      <Avatar name={post.author} />
      <div>
        <strong>{post.author}</strong>
        <span>
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time> · {readingTime(post.content)}
        </span>
      </div>
    </div>
  );
}

function Actions({ post, liked, onLike, onDelete }) {
  return (
    <div className="actions">
      <button
        className="like"
        aria-pressed={liked}
        aria-label={`Like ${post.title}, ${post.likes} likes`}
        title={liked ? 'You liked this' : 'Like'}
        onClick={() => onLike(post._id)}
      >
        <Icon path={ICONS.heart} /> {post.likes}
      </button>
      <button className="round trash" aria-label={`Delete ${post.title}`} title="Delete" onClick={() => onDelete(post)}>
        <Icon path={ICONS.trash} />
      </button>
    </div>
  );
}

function Card({ post, color, featured, onOpen, ...actions }) {
  return (
    <article className={featured ? 'card featured' : 'card'} style={{ '--card': color }}>
      <div className="art"><Cover id={post._id} color={color} /></div>
      <div className="card-body">
        <h2><button onClick={() => onOpen(post._id)}>{post.title}</button></h2>
        <p className="excerpt">{post.content}</p>
        {featured && <span className="more">Read it <Icon path={ICONS.arrow} /></span>}
        <div className="card-foot">
          <Byline post={post} />
          <Actions post={post} {...actions} />
        </div>
      </div>
    </article>
  );
}

function App() {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [reload, setReload] = useState(0);
  const [writing, setWriting] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [toast, setToast] = useState('');
  const sync = useRef({ pending: 0, version: 0 });
  const [readingId, setReadingId] = useState(null);
  const [liked, setLiked] = useState(readLiked);
  const [theme, setTheme] = useState(startTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  // Load posts on open, after changes, and shortly after the user stops typing a search
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const data = await request(searchUrl(search), { signal: controller.signal });
        setPosts(data);
        setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }, search ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, reload]);

  // Keep the page live: new posts, likes and deletes by other people appear without a refresh
  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    const check = async () => {
      if (checking || document.hidden) return;
      checking = true;
      const { version } = sync.current;
      try {
        const data = await request(searchUrl(search), { signal: controller.signal });
        // Skip this result if the user liked, published or deleted something meanwhile: it may be out of date
        if (sync.current.pending === 0 && sync.current.version === version) {
          setPosts(data);
          setStatus('ready');
        }
      } catch {
        // Keep showing the current posts and try again next time
      } finally {
        checking = false;
      }
    };
    const timer = setInterval(check, REFRESH_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      controller.abort();
    };
  }, [search]);

  // Every change goes through here, so the live check knows when one is in progress
  const sendChange = async (url, options) => {
    sync.current.pending += 1;
    try {
      return await request(url, options);
    } finally {
      sync.current.pending -= 1;
      sync.current.version += 1;
    }
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const retry = () => { setStatus('loading'); setReload((n) => n + 1); };
  const openEditor = () => { setDialogError(''); setErrors({}); setWriting(true); };
  const askDelete = (post) => { setDialogError(''); setToDelete(post); };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm({ ...form, [name]: value });
    setErrors({ ...errors, [name]: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const missing = {};
    if (!form.title.trim()) missing.title = 'Add a title';
    if (!form.author.trim()) missing.author = 'Add your name';
    if (!form.content.trim()) missing.content = 'Write something before publishing';
    setErrors(missing);
    const first = Object.keys(missing)[0];
    if (first) { e.currentTarget.elements[first].focus(); return; }

    setBusy(true);
    setDialogError('');
    try {
      await sendChange(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      setForm({ ...EMPTY_FORM, author: form.author });
      setWriting(false);
      setSearch('');
      setSort('newest');
      setReload((n) => n + 1);
      setToast('Story published');
    } catch {
      setDialogError("Your story wasn't published. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // One like per post in this browser. Show it immediately, undo it if the server refuses.
  const handleLike = async (id) => {
    const saved = readLiked();
    if (saved.includes(id)) {
      setLiked(saved);
      setToast('You already liked this story');
      return;
    }
    const addLikes = (n) =>
      setPosts((list) => list.map((p) => (p._id === id ? { ...p, likes: p.likes + n } : p)));
    const saveLiked = (ids) => {
      localStorage.setItem('likedPosts', JSON.stringify(ids));
      setLiked(ids);
    };
    saveLiked([...saved, id]);
    addLikes(1);
    try {
      await sendChange(`${API}/${id}/like`, { method: 'PUT' });
    } catch {
      saveLiked(readLiked().filter((likedId) => likedId !== id));
      addLikes(-1);
      setToast("Your like wasn't saved. Try again.");
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setDialogError('');
    try {
      await sendChange(`${API}/${toDelete._id}`, { method: 'DELETE' });
      setPosts((list) => list.filter((p) => p._id !== toDelete._id));
      setToDelete(null);
      setReadingId(null);
      setToast('Story deleted');
    } catch {
      setDialogError("The story wasn't deleted. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const shown = sort === 'liked' ? [...posts].sort((a, b) => b.likes - a.likes) : posts;
  const reading = posts.find((p) => p._id === readingId);
  const query = search.trim();
  // Counted from the oldest post, so a post keeps its colour when new ones arrive
  const colorOf = (post) => COLORS[(posts.length - 1 - posts.indexOf(post)) % COLORS.length];

  const field = (name, label, Tag = 'input', props = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <Tag
        id={name}
        name={name}
        value={form[name]}
        onChange={handleChange}
        aria-invalid={Boolean(errors[name])}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        {...props}
      />
      {errors[name] && <p className="error" id={`${name}-error`}>{errors[name]}</p>}
    </div>
  );

  return (
    <>
      <header className="nav">
        <div className="wrap">
          <span className="brand">Blog!</span>
          <div className="search">
            <Icon path={ICONS.search} />
            <input
              id="search"
              type="search"
              aria-label="Search posts by title"
              placeholder="Search by title"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button
            className="round"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <Icon path={theme === 'dark' ? ICONS.sun : ICONS.moon} />
          </button>
          <button className="primary" onClick={openEditor}>
            <Icon path={ICONS.plus} /> Write
          </button>
        </div>
      </header>

      {!query && (
        <section className="hero">
          <div className="wrap">
            <div>
              <h1>Read it. Write it. Like it.</h1>
              <button className="primary" onClick={openEditor}>Write a story</button>
            </div>
            <Crowd />
          </div>
        </section>
      )}
      {!query && posts.length > 0 && (
        <div className="ticker" aria-hidden="true">
          {[0, 1].map((half) => (
            <div key={half}>
              {Array.from({ length: Math.ceil(12 / posts.length) }, () => posts.slice(0, 12)).flat().map((p, i) => (
                <span key={i}>{p.title}</span>
              ))}
            </div>
          ))}
        </div>
      )}

      <main className="wrap">
        <div className="intro">
          <div>
            <h2>{query ? 'Search results' : sort === 'liked' ? 'Most liked' : 'Fresh stories'}</h2>
            {status === 'ready' && (
              <p role="status">
                {posts.length} {posts.length === 1 ? 'story' : 'stories'}
                {query && ` matching “${query}”`}
              </p>
            )}
          </div>
          {status === 'ready' && posts.length > 1 && (
            <div className="sort" role="group" aria-label="Sort stories">
              <button aria-pressed={sort === 'newest'} onClick={() => setSort('newest')}>Newest</button>
              <button aria-pressed={sort === 'liked'} onClick={() => setSort('liked')}>Most liked</button>
            </div>
          )}
        </div>

        {status === 'loading' && (
          <div className="grid" role="status" aria-label="Loading stories">
            {[1, 2, 3, 4].map((n) => (
              <div className={n === 1 ? 'card featured skeleton' : 'card skeleton'} key={n} aria-hidden="true">
                <div className="art" />
                <div className="card-body"><i className="big" /><i /><i /></div>
              </div>
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="notice" role="alert">
            <div className="art"><Cover id="offline" color="#ff8fc0" /></div>
            <h2>Stories couldn’t be loaded</h2>
            <p>The blog server isn’t responding. Make sure it’s running, then try again.</p>
            <button className="primary" onClick={retry}>Try again</button>
          </div>
        )}

        {status === 'ready' && posts.length === 0 && (
          <div className="notice">
            <div className="art"><Cover id="nothing" color="#7cc4ff" /></div>
            <h2>{query ? 'No matching stories' : 'No stories yet'}</h2>
            <p>{query ? `No title contains “${query}”.` : 'Write the first one and it will appear here.'}</p>
            {query
              ? <button className="primary" onClick={() => setSearch('')}>Clear search</button>
              : <button className="primary" onClick={openEditor}>Write a story</button>}
          </div>
        )}

        {status === 'ready' && posts.length > 0 && (
          <div className="grid">
            {shown.map((p, i) => (
              <Card
                key={p._id}
                post={p}
                color={colorOf(p)}
                featured={i === 0 && !query}
                liked={liked.includes(p._id)}
                onOpen={setReadingId}
                onLike={handleLike}
                onDelete={askDelete}
              />
            ))}
          </div>
        )}
      </main>

      {reading && (
        <Modal className="reader" labelledBy="reader-title" onClose={() => setReadingId(null)}>
          <button className="round close" aria-label="Close story" onClick={() => setReadingId(null)}>
            <Icon path={ICONS.close} />
          </button>
          <div className="art" style={{ '--card': colorOf(reading) }}><Cover id={reading._id} color={colorOf(reading)} /></div>
          <div className="story">
            <h2 id="reader-title">{reading.title}</h2>
            <div className="card-foot">
              <Byline post={reading} />
              <Actions post={reading} liked={liked.includes(reading._id)} onLike={handleLike} onDelete={askDelete} />
            </div>
            <p className="content">{reading.content}</p>
          </div>
        </Modal>
      )}

      {writing && (
        <Modal className="editor" labelledBy="editor-title" onClose={() => !busy && setWriting(false)}>
          <form onSubmit={handleSubmit} noValidate>
            <button type="button" className="round close" aria-label="Close" disabled={busy} onClick={() => setWriting(false)}>
              <Icon path={ICONS.close} />
            </button>
            <h2 id="editor-title">Write a story</h2>
            {field('title', 'Title', 'input', { autoFocus: true })}
            {field('author', 'Your name', 'input', { autoComplete: 'name' })}
            {field('content', 'Story', 'textarea', { rows: 8 })}
            {dialogError && <p className="error" role="alert">{dialogError}</p>}
            <div className="dialog-actions">
              <button type="button" className="secondary" disabled={busy} onClick={() => setWriting(false)}>Cancel</button>
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish story'}</button>
            </div>
          </form>
        </Modal>
      )}

      {toDelete && (
        <Modal className="confirm" labelledBy="delete-title" onClose={() => !busy && setToDelete(null)}>
          <h2 id="delete-title">Delete this story?</h2>
          <p>“{toDelete.title}” will be permanently deleted.</p>
          {dialogError && <p className="error" role="alert">{dialogError}</p>}
          <div className="dialog-actions">
            <button className="secondary" disabled={busy} onClick={() => setToDelete(null)}>Cancel</button>
            <button className="danger" disabled={busy} onClick={handleDelete}>{busy ? 'Deleting…' : 'Delete story'}</button>
          </div>
        </Modal>
      )}

      <div className="toast" role="status">{toast && <span>{toast}</span>}</div>
    </>
  );
}

export default App;

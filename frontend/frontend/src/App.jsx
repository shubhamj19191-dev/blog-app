import { useState, useEffect, useRef } from 'react';
import './App.css';

const API = (import.meta.env.VITE_API_URL || 'http://localhost:5000') + '/api/posts';
const EMPTY_FORM = { title: '', author: '', content: '' };
const LONG_POST = 420;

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

const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.5 4.5',
  heart: 'M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20Z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  close: 'M6 6l12 12M18 6 6 18',
  pen: 'M4 20l1-4L16 5l3 3L8 19l-4 1Z',
};

// Native <dialog>: handles focus trapping and the Escape key for us
function Modal({ labelledBy, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
    >
      {children}
    </dialog>
  );
}

function Post({ post, onLike, onDelete }) {
  const [open, setOpen] = useState(false);
  const isLong = post.content.length > LONG_POST;
  return (
    <article className="post">
      <div className="meta">
        <strong>{post.author}</strong>
        <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time>
        <span>{readingTime(post.content)}</span>
      </div>
      <div className="post-main">
        <h2>{post.title}</h2>
        <p className={isLong && !open ? 'content clamped' : 'content'}>{post.content}</p>
        {isLong && (
          <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Show less' : 'Read more'}
          </button>
        )}
        <div className="actions">
          <button className="like" aria-label={`Like ${post.title}, ${post.likes} likes`} onClick={() => onLike(post._id)}>
            <Icon path={ICONS.heart} /> {post.likes}
          </button>
          <button className="quiet" aria-label={`Delete ${post.title}`} onClick={() => onDelete(post)}>
            <Icon path={ICONS.trash} /> Delete
          </button>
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
      await request(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      setForm({ ...EMPTY_FORM, author: form.author });
      setWriting(false);
      setSearch('');
      setSort('newest');
      setReload((n) => n + 1);
      setToast('Post published');
    } catch {
      setDialogError("Your post wasn't published. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  // Show the like immediately, undo it if the server refuses
  const handleLike = async (id) => {
    const addLikes = (n) =>
      setPosts((list) => list.map((p) => (p._id === id ? { ...p, likes: p.likes + n } : p)));
    addLikes(1);
    try {
      await request(`${API}/${id}/like`, { method: 'PUT' });
    } catch {
      addLikes(-1);
      setToast("Your like wasn't saved. Try again.");
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setDialogError('');
    try {
      await request(`${API}/${toDelete._id}`, { method: 'DELETE' });
      setPosts((list) => list.filter((p) => p._id !== toDelete._id));
      setToDelete(null);
      setToast('Post deleted');
    } catch {
      setDialogError("The post wasn't deleted. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const shown = sort === 'liked' ? [...posts].sort((a, b) => b.likes - a.likes) : posts;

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
      <header className="masthead">
        <div className="wrap">
          <h1>Blog</h1>
          <div className="tools">
            <div className="search">
              <Icon path={ICONS.search} />
              <input
                type="search"
                aria-label="Search posts by title"
                placeholder="Search by title"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button className="primary" onClick={openEditor}>
              <Icon path={ICONS.pen} /> Write a post
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        {status === 'ready' && posts.length > 0 && (
          <div className="bar">
            <p role="status">
              {posts.length} {posts.length === 1 ? 'post' : 'posts'}
              {search.trim() && ` matching “${search.trim()}”`}
            </p>
            <div className="sort" role="group" aria-label="Sort posts">
              <button aria-pressed={sort === 'newest'} onClick={() => setSort('newest')}>Newest</button>
              <button aria-pressed={sort === 'liked'} onClick={() => setSort('liked')}>Most liked</button>
            </div>
          </div>
        )}

        {status === 'loading' && (
          <div role="status" aria-label="Loading posts">
            {[1, 2, 3].map((n) => (
              <div className="post skeleton" key={n} aria-hidden="true">
                <div className="meta"><i /><i /></div>
                <div className="post-main"><i className="big" /><i /><i /></div>
              </div>
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="notice" role="alert">
            <h2>Posts couldn’t be loaded</h2>
            <p>The blog server isn’t responding. Make sure it’s running, then try again.</p>
            <button className="primary" onClick={retry}>Try again</button>
          </div>
        )}

        {status === 'ready' && posts.length === 0 && (
          <div className="notice">
            <h2>{search.trim() ? 'No matching posts' : 'No posts yet'}</h2>
            <p>{search.trim() ? `No title contains “${search.trim()}”.` : 'Write the first one and it will appear here.'}</p>
            {search.trim()
              ? <button className="secondary" onClick={() => setSearch('')}>Clear search</button>
              : <button className="primary" onClick={openEditor}>Write a post</button>}
          </div>
        )}

        {status === 'ready' && shown.map((p) => (
          <Post key={p._id} post={p} onLike={handleLike} onDelete={askDelete} />
        ))}
      </main>

      {writing && (
        <Modal labelledBy="editor-title" onClose={() => !busy && setWriting(false)}>
          <form onSubmit={handleSubmit} noValidate>
            <div className="dialog-head">
              <h2 id="editor-title">Write a post</h2>
              <button type="button" className="close" aria-label="Close" disabled={busy} onClick={() => setWriting(false)}>
                <Icon path={ICONS.close} />
              </button>
            </div>
            {field('title', 'Title', 'input', { autoFocus: true })}
            {field('author', 'Your name', 'input', { autoComplete: 'name' })}
            {field('content', 'Post', 'textarea', { rows: 9 })}
            {dialogError && <p className="error" role="alert">{dialogError}</p>}
            <div className="dialog-actions">
              <button type="button" className="secondary" disabled={busy} onClick={() => setWriting(false)}>Cancel</button>
              <button type="submit" className="primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish post'}</button>
            </div>
          </form>
        </Modal>
      )}

      {toDelete && (
        <Modal labelledBy="delete-title" onClose={() => !busy && setToDelete(null)}>
          <h2 id="delete-title">Delete this post?</h2>
          <p>“{toDelete.title}” will be permanently deleted.</p>
          {dialogError && <p className="error" role="alert">{dialogError}</p>}
          <div className="dialog-actions">
            <button className="secondary" disabled={busy} onClick={() => setToDelete(null)}>Cancel</button>
            <button className="danger" disabled={busy} onClick={handleDelete}>{busy ? 'Deleting…' : 'Delete post'}</button>
          </div>
        </Modal>
      )}

      <div className="toast" role="status">{toast && <span>{toast}</span>}</div>
    </>
  );
}

export default App;

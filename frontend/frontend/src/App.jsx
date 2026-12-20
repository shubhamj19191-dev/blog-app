import { useCallback, useEffect, useRef, useState } from 'react';
import { getToken, listPosts, request, setToken } from './api.js';
import { COLORS, go, loadJson, plainText, saveJson, useRoute } from './lib.js';
import { Avatar, Cover, Crowd } from './Cover.jsx';
import { Art, Byline, CloseButton, Icon, LikeButton, Modal, SaveButton } from './ui.jsx';
import Admin from './Admin.jsx';
import Auth from './Auth.jsx';
import Editor from './Editor.jsx';
import Reader from './Reader.jsx';
import './App.css';

const REFRESH_MS = 5000; // how often to look for other people's changes
const PAGE_SIZE = 10;
const MAX_POSTS = 200; // the most the server sends at once
const SORTS = [['newest', 'Newest'], ['liked', 'Most liked'], ['discussed', 'Most discussed'], ['viewed', 'Most viewed']];

const startTheme = () =>
  localStorage.getItem('theme') ||
  (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function Card({ post, color, featured, saved, onLike, onSave }) {
  return (
    <article className={featured ? 'card featured' : 'card'} style={{ '--card': color }}>
      <Art post={post} color={color} />
      <div className="card-body">
        {post.tags.length > 0 && (
          <div className="tags">{post.tags.slice(0, 3).map((t) => <a key={t} href={`#/tag/${encodeURIComponent(t)}`}>#{t}</a>)}</div>
        )}
        <h2><a href={`#/post/${post._id}`}>{post.title}</a></h2>
        <p className="excerpt">{plainText(post.content)}</p>
        {featured && <span className="more">Read it <Icon name="arrow" /></span>}
        <div className="card-foot">
          <Byline post={post} />
          <div className="actions">
            <LikeButton post={post} onLike={onLike} />
            <a className="button" href={`#/post/${post._id}`} aria-label={`${post.comments} comments on ${post.title}`}><Icon name="comment" /> {post.comments}</a>
            <SaveButton post={post} saved={saved} onSave={onSave} />
          </div>
        </div>
      </div>
    </article>
  );
}

function App() {
  const { list, listHash, postId } = useRoute();
  const [user, setUser] = useState(null);
  const [restoring, setRestoring] = useState(() => Boolean(getToken())); // checking a saved login
  const [theme, setTheme] = useState(startTheme);
  const [posts, setPosts] = useState([]);
  const [total, setTotal] = useState(0);
  const [tags, setTags] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [reload, setReload] = useState(0);
  const [opened, setOpened] = useState(null); // the story in the reader
  const [savedIds, setSavedIds] = useState(() => loadJson('saved', []));
  const [dialog, setDialog] = useState(null); // { type: 'auth' | 'editor' | 'account' | 'delete', ... }
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [toast, setToast] = useState('');
  const sync = useRef({ pending: 0, version: 0 });

  const query = search.trim();
  const home = list.page === 'home' && !query;
  const adminPage = list.page === 'admin' && !query;
  const refresh = () => setReload((n) => n + 1);
  const closeDialog = () => setDialog(null);
  const closeStory = () => go(listHash);

  // What to ask the server for, as text so effects only rerun when it really changes
  const params = JSON.stringify({
    sort,
    limit,
    ...(query && { search: query }),
    ...(list.page === 'tag' && { tag: list.tag }),
    ...(list.page === 'author' && (list.owner !== '-' ? { owner: list.owner } : { author: list.name })),
    ...(list.page === 'saved' && { ids: savedIds.join(',') }),
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Stay logged in between visits
  useEffect(() => {
    const restore = async () => {
      if (!getToken()) return;
      try {
        setUser(await request('/auth/me'));
      } catch (err) {
        if (err.status === 401) setToken(null);
      } finally {
        setRestoring(false);
      }
    };
    restore();
  }, []);

  // Load the list, then keep it live: other people's changes appear without a refresh
  useEffect(() => {
    const controller = new AbortController();
    let checking = false;
    const load = async (first) => {
      if (checking || (document.hidden && !first)) return;
      checking = true;
      const { version } = sync.current;
      try {
        const result = await listPosts(JSON.parse(params), controller.signal);
        // Skip this result if the user liked or deleted something meanwhile: it may be out of date
        if (sync.current.pending === 0 && sync.current.version === version) {
          setPosts(result.posts);
          setTotal(result.total);
          setStatus('ready');
        }
      } catch {
        if (first && !controller.signal.aborted) setStatus('error');
      } finally {
        checking = false;
      }
    };
    const start = setTimeout(() => load(true), query ? 250 : 0);
    const timer = setInterval(() => load(false), REFRESH_MS);
    const wake = () => load(false);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      controller.abort();
    };
  }, [params, query, reload, user]);

  useEffect(() => {
    const load = async () => {
      try {
        setTags(await request('/posts/tags'));
      } catch {
        // The page works without the tag list
      }
    };
    load();
  }, [reload]);

  const loadStory = useCallback(async (id, signal) => {
    const { version } = sync.current;
    try {
      const post = await request(`/posts/${id}`, { signal });
      if (sync.current.pending === 0 && sync.current.version === version) setOpened(post);
    } catch (err) {
      if (err.status === 404) {
        setToast('This story is no longer available');
        go('/');
      }
    }
  }, []);

  // Count one view per visit, show the story and keep it live
  useEffect(() => {
    if (!postId) return;
    const controller = new AbortController();
    const open = async () => {
      const seen = JSON.parse(sessionStorage.getItem('seen') || '[]');
      if (!seen.includes(postId)) {
        sessionStorage.setItem('seen', JSON.stringify([...seen, postId]));
        await request(`/posts/${postId}/view`, { method: 'POST' }).catch(() => {});
      }
      if (!controller.signal.aborted) loadStory(postId, controller.signal);
    };
    open();
    const timer = setInterval(() => { if (!document.hidden) loadStory(postId, controller.signal); }, REFRESH_MS);
    return () => { clearInterval(timer); controller.abort(); };
  }, [postId, reload, user, loadStory]);

  // Likes and deletes go through here, so the live check knows when one is in progress
  const sendChange = async (path, options) => {
    sync.current.pending += 1;
    try {
      return await request(path, options);
    } finally {
      sync.current.pending -= 1;
      sync.current.version += 1;
    }
  };

  const askLogin = (reason) => setDialog({ type: 'auth', reason });
  const write = () =>
    setDialog(user ? { type: 'editor' } : { type: 'auth', reason: 'Log in to write a story.', then: 'editor' });

  // Show the like immediately, undo it if the server refuses
  const handleLike = async (post) => {
    if (!user) {
      askLogin('Log in to like stories.');
      return;
    }
    const liked = !post.likedByMe;
    const patch = (value) => {
      const change = (p) =>
        p?._id === post._id && p.likedByMe !== value ? { ...p, likedByMe: value, likes: p.likes + (value ? 1 : -1) } : p;
      setPosts((all) => all.map(change));
      setOpened(change);
    };
    patch(liked);
    try {
      await sendChange(`/posts/${post._id}/like`, { method: liked ? 'PUT' : 'DELETE' });
    } catch (err) {
      patch(!liked);
      if (err.status === 401) {
        setToken(null);
        setUser(null);
        askLogin('Your login has expired. Please log in again.');
      } else setToast('Your like wasn’t saved. Try again.');
    }
  };

  const handleSave = (id) => {
    const now = loadJson('saved', []);
    const next = now.includes(id) ? now.filter((saved) => saved !== id) : [id, ...now];
    saveJson('saved', next);
    setSavedIds(next);
    setToast(now.includes(id) ? 'Removed from saved' : 'Saved for later');
  };

  const handleDelete = async () => {
    const { post } = dialog;
    setBusy(true);
    setDialogError('');
    try {
      await sendChange(`/posts/${post._id}`, { method: 'DELETE' });
      closeDialog();
      closeStory();
      refresh();
      setToast('Story deleted');
    } catch (err) {
      setDialogError(err.status ? err.message : 'The story wasn’t deleted. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaved = (post) => {
    if (dialog.post) setOpened(post);
    else {
      localStorage.removeItem('draft');
      setSearch('');
      setSort('newest');
      go('/');
    }
    setToast(dialog.post ? 'Story updated' : 'Story published');
    closeDialog();
    refresh();
  };

  const handleLogin = (account, isNew) => {
    setUser(account);
    setToast(isNew ? `Welcome, ${account.name}!` : `Welcome back, ${account.name}!`);
    setDialog(dialog.then ? { type: dialog.then } : null);
  };

  const logout = async () => {
    closeDialog();
    await request('/auth/logout', { method: 'POST' }).catch(() => {});
    setToken(null);
    setUser(null);
    setToast('Logged out');
  };

  const surprise = async () => {
    try {
      go(`/post/${(await request('/posts/random'))._id}`);
    } catch (err) {
      setToast(err.status ? err.message : 'The blog server isn’t responding.');
    }
  };

  // Counted from the oldest story, so colours stay put when new ones arrive
  const colorAt = (index) => COLORS[Math.max(0, total - 1 - index) % COLORS.length];
  const openedIndex = posts.findIndex((p) => p._id === postId);
  const saved = list.page === 'saved';
  const title = query
    ? 'Search results'
    : { home: 'Fresh stories', tag: `#${list.tag}`, author: list.name, saved: 'Saved stories' }[list.page];

  return (
    <>
      <header className="nav">
        <div className="wrap">
          <a className="brand" href="#/" onClick={() => setSearch('')}>Blog!</a>
          <div className="search">
            <Icon name="search" />
            <input
              id="search"
              type="search"
              aria-label="Search stories by title"
              placeholder="Search by title"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setLimit(PAGE_SIZE); }}
            />
          </div>
          <button
            className="round"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          {user
            ? <button className="round me" aria-label="Your account" onClick={() => setDialog({ type: 'account' })}><Avatar name={user.name} /></button>
            : <button className="login" onClick={() => askLogin('')}>Log in</button>}
          <button className="primary write" aria-label="Write a story" onClick={write}><Icon name="plus" /> <span>Write</span></button>
        </div>
      </header>

      {home && (
        <section className="hero">
          <div className="wrap">
            <div>
              <h1>Read it. Write it. Like it.</h1>
              <button className="primary" onClick={write}>Write a story</button>
            </div>
            <Crowd />
          </div>
        </section>
      )}
      {home && posts.length > 0 && (
        <div className="ticker" aria-hidden="true">
          {[0, 1].map((half) => (
            <div key={half}>
              {Array.from({ length: Math.ceil(12 / posts.length) }, () => posts.slice(0, 12)).flat().map((p, i) => <span key={i}>{p.title}</span>)}
            </div>
          ))}
        </div>
      )}

      {adminPage && (
        <main className="wrap">
          {user?.admin && <Admin reload={reload} notify={setToast} onDeletePost={(post) => { setDialogError(''); setDialog({ type: 'delete', post }); }} />}
          {!user?.admin && !restoring && (
            <div className="notice admin-closed">
              <h2>Admins only</h2>
              <p>{user ? 'This account isn’t an admin.' : 'Log in with the admin account to open this page.'}</p>
              {user ? <a className="button primary" href="#/">Back to the blog</a> : <button className="primary" onClick={() => askLogin('')}>Log in</button>}
            </div>
          )}
        </main>
      )}

      {!adminPage && <main className="wrap">
        <div className="intro">
          <div>
            <h2>{title}</h2>
            {status === 'ready' && <p role="status">{total} {total === 1 ? 'story' : 'stories'}</p>}
          </div>
          <label className="sort">
            Sort by
            <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              {SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        <nav className="chips" aria-label="Browse stories">
          <a href="#/" aria-current={list.page === 'home' ? 'page' : undefined}>All</a>
          <a href="#/saved" aria-current={saved ? 'page' : undefined}><Icon name="bookmark" /> Saved</a>
          <button onClick={surprise}><Icon name="dice" /> Surprise me</button>
          {tags.map((t) => <a key={t} href={`#/tag/${encodeURIComponent(t)}`} aria-current={list.tag === t ? 'page' : undefined}>#{t}</a>)}
        </nav>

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
            <button className="primary" onClick={() => { setStatus('loading'); refresh(); }}>Try again</button>
          </div>
        )}

        {status === 'ready' && posts.length === 0 && (
          <div className="notice">
            <div className="art"><Cover id="nothing" color="#7cc4ff" /></div>
            <h2>{query ? 'No matching stories' : saved ? 'Nothing saved yet' : 'No stories yet'}</h2>
            <p>
              {query
                ? `No title contains “${query}”.`
                : saved ? 'Tap the bookmark on any story to keep it here.' : 'Write the first one and it will appear here.'}
            </p>
            {query && <button className="primary" onClick={() => setSearch('')}>Clear search</button>}
            {!query && saved && <a className="button primary" href="#/">Browse stories</a>}
            {!query && !saved && <button className="primary" onClick={write}>Write a story</button>}
          </div>
        )}

        {status === 'ready' && posts.length > 0 && (
          <>
            <div className="grid">
              {posts.map((p, i) => (
                <Card
                  key={p._id}
                  post={p}
                  color={colorAt(i)}
                  featured={i === 0 && home}
                  saved={savedIds.includes(p._id)}
                  onLike={handleLike}
                  onSave={handleSave}
                />
              ))}
            </div>
            {posts.length < total && limit < MAX_POSTS && (
              <button className="load-more" onClick={() => setLimit(limit + PAGE_SIZE)}>Load more stories</button>
            )}
          </>
        )}
      </main>}

      {postId && opened?._id === postId && (
        <Reader
          key={postId}
          post={opened}
          color={openedIndex < 0 ? COLORS[0] : colorAt(openedIndex)}
          user={user}
          saved={savedIds.includes(postId)}
          onSave={handleSave}
          onLike={handleLike}
          onEdit={(post) => setDialog({ type: 'editor', post })}
          onDelete={(post) => { setDialogError(''); setDialog({ type: 'delete', post }); }}
          onLogin={() => askLogin('Log in to comment.')}
          onChanged={refresh}
          onClose={closeStory}
          notify={setToast}
        />
      )}

      {dialog?.type === 'auth' && <Auth reason={dialog.reason} onDone={handleLogin} onClose={closeDialog} />}
      {dialog?.type === 'editor' && <Editor post={dialog.post} onSaved={handleSaved} onClose={closeDialog} />}

      {dialog?.type === 'account' && user && (
        <Modal className="confirm" labelledBy="account-title" onClose={closeDialog}>
          <CloseButton onClick={closeDialog} />
          <h2 id="account-title">{user.name}</h2>
          <p>{user.email}{user.admin && ' · Admin'}</p>
          <div className="menu">
            {user.admin && <a className="button primary" href="#/admin" onClick={closeDialog}>Admin page</a>}
            <a className="button" href={`#/author/${user._id}/${encodeURIComponent(user.name)}`} onClick={closeDialog}>My stories</a>
            <a className="button" href="#/saved" onClick={closeDialog}>Saved stories</a>
            <button onClick={logout}>Log out</button>
          </div>
        </Modal>
      )}

      {dialog?.type === 'delete' && (
        <Modal className="confirm" labelledBy="delete-title" onClose={() => !busy && closeDialog()}>
          <h2 id="delete-title">Delete this story?</h2>
          <p>“{dialog.post.title}” and its comments will be permanently deleted.</p>
          {dialogError && <p className="error" role="alert">{dialogError}</p>}
          <div className="dialog-actions">
            <button disabled={busy} onClick={closeDialog}>Cancel</button>
            <button className="danger" disabled={busy} onClick={handleDelete}>{busy ? 'Deleting…' : 'Delete story'}</button>
          </div>
        </Modal>
      )}

      {/* A popover stays above open dialogs */}
      {toast && (
        <div key={toast} className="toast" role="status" popover="manual" ref={(el) => { if (el && !el.matches(':popover-open')) el.showPopover(); }}>
          <span>{toast}</span>
        </div>
      )}
    </>
  );
}

export default App;

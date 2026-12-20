import { useEffect, useState } from 'react';
import { listFrom, request } from './api.js';
import { Avatar } from './Cover.jsx';
import { formatDate } from './lib.js';
import { Modal } from './ui.jsx';

const PAGE_SIZE = 20;
const MAX_ROWS = 200; // the most the server sends at once
const TABS = [
  ['users', 'Users', '/admin/users', 'Search by name or email'],
  ['posts', 'Stories', '/posts', 'Search by title'],
  ['comments', 'Comments', '/admin/comments', 'Search by name or text'],
];
const STATS = [['users', 'Users'], ['posts', 'Stories'], ['comments', 'Comments'], ['likes', 'Likes'], ['views', 'Views'], ['blocked', 'Blocked']];

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export default function Admin({ reload, onDeletePost, notify }) {
  const [tab, setTab] = useState('users');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [version, setVersion] = useState(0);
  const [stats, setStats] = useState(null);
  const [result, setResult] = useState({ tab: null, items: [], total: 0 });
  const [failed, setFailed] = useState(false);
  const [toDelete, setToDelete] = useState(null); // a comment
  const [busy, setBusy] = useState(false);

  const [, , path, placeholder] = TABS.find(([id]) => id === tab);
  const query = search.trim();

  // Load the numbers and the open list, then refresh them every 10 seconds
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [numbers, list] = await Promise.all([
          request('/admin/stats', { signal: controller.signal }),
          listFrom(path, { limit, ...(query && { search: query }) }, controller.signal),
        ]);
        setStats(numbers);
        setResult({ tab, ...list });
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    };
    const start = setTimeout(load, query ? 250 : 0);
    const timer = setInterval(() => { if (!document.hidden) load(); }, 10000);
    return () => { clearTimeout(start); clearInterval(timer); controller.abort(); };
  }, [tab, path, query, limit, version, reload]);

  const change = async (url, options, message) => {
    setBusy(true);
    try {
      await request(url, options);
      setVersion((n) => n + 1);
      setToDelete(null);
      notify(message);
    } catch (err) {
      notify(err.status ? err.message : 'That didn’t work. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const open = (id) => { setTab(id); setSearch(''); setLimit(PAGE_SIZE); };
  const ready = result.tab === tab;

  const rows = {
    users: (u) => (
      <li key={u._id}>
        <Avatar name={u.name} />
        <div>
          <p>
            <a href={`#/author/${u._id}/${encodeURIComponent(u.name)}`}>{u.name}</a>
            {u.admin && <span className="badge">Admin</span>}
            {u.blocked && <span className="badge blocked">Blocked</span>}
          </p>
          <p className="hint">{u.email}</p>
          <p className="hint">Joined {formatDate(u.createdAt)} · {plural(u.posts, 'story', 'stories')} · {plural(u.comments, 'comment', 'comments')}</p>
        </div>
        {!u.admin && (
          <button
            className={u.blocked ? '' : 'danger'}
            disabled={busy}
            aria-label={`${u.blocked ? 'Unblock' : 'Block'} ${u.name}`}
            onClick={() => change(`/admin/users/${u._id}/blocked`, { method: 'PUT', body: { blocked: !u.blocked } }, u.blocked ? `${u.name} is unblocked` : `${u.name} is blocked`)}
          >
            {u.blocked ? 'Unblock' : 'Block'}
          </button>
        )}
      </li>
    ),
    posts: (p) => (
      <li key={p._id}>
        <Avatar name={p.author} />
        <div>
          <p><a href={`#/post/${p._id}`}>{p.title}</a></p>
          <p className="hint">{p.author} · {formatDate(p.createdAt)}</p>
          <p className="hint">{plural(p.likes, 'like', 'likes')} · {plural(p.comments, 'comment', 'comments')} · {plural(p.views, 'view', 'views')}</p>
        </div>
        <button className="danger" aria-label={`Delete ${p.title}`} onClick={() => onDeletePost(p)}>Delete</button>
      </li>
    ),
    comments: (c) => (
      <li key={c._id}>
        <Avatar name={c.name} />
        <div>
          <p className="said">{c.text}</p>
          <p className="hint">
            {c.name} · {formatDate(c.createdAt)}
            {c.post && <> · on <a href={`#/post/${c.post._id}`}>{c.post.title}</a></>}
          </p>
        </div>
        {c.post && <button className="danger" aria-label={`Delete comment by ${c.name}`} onClick={() => setToDelete(c)}>Delete</button>}
      </li>
    ),
  };

  return (
    <section className="admin">
      <h1>Admin</h1>
      <dl className="stats">
        {STATS.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{stats ? stats[key].toLocaleString() : '–'}</dd></div>)}
      </dl>

      <div className="admin-bar">
        <div className="tabs" role="group" aria-label="What to manage">
          {TABS.map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => open(id)}>{label}</button>)}
        </div>
        <input id="admin-search" type="search" aria-label={placeholder} placeholder={placeholder} value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE_SIZE); }} />
      </div>

      {failed && <p className="error" role="alert">This list couldn’t be updated. Trying again every few seconds.</p>}
      {!ready && !failed && <p className="hint" role="status">Loading…</p>}
      {ready && result.items.length === 0 && <p className="hint">{query ? `Nothing matches “${query}”.` : 'Nothing here yet.'}</p>}
      {ready && result.items.length > 0 && <ul className="rows">{result.items.map(rows[tab])}</ul>}
      {ready && result.items.length < result.total && limit < MAX_ROWS && (
        <button className="load-more" onClick={() => setLimit(limit + PAGE_SIZE)}>Show more</button>
      )}

      {toDelete && (
        <Modal className="confirm" labelledBy="comment-title" onClose={() => !busy && setToDelete(null)}>
          <h2 id="comment-title">Delete this comment?</h2>
          <p>“{toDelete.text}” by {toDelete.name} will be permanently deleted.</p>
          <div className="dialog-actions">
            <button disabled={busy} onClick={() => setToDelete(null)}>Cancel</button>
            <button className="danger" disabled={busy} onClick={() => change(`/posts/${toDelete.post._id}/comments/${toDelete._id}`, { method: 'DELETE' }, 'Comment deleted')}>
              {busy ? 'Deleting…' : 'Delete comment'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}

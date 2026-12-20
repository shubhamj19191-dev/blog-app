import { useEffect, useState } from 'react';
import { listPosts, request } from './api.js';
import { Avatar } from './Cover.jsx';
import { formatDate, plainText } from './lib.js';
import Markdown from './Markdown.jsx';
import { Art, Byline, CloseButton, Icon, LikeButton, Modal, SaveButton } from './ui.jsx';

const canSpeak = 'speechSynthesis' in window;

function Comments({ post, user, onLogin, onChanged, notify }) {
  const [comments, setComments] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const path = `/posts/${post._id}/comments`;

  // Reloads after every change, and every 5 seconds for other people's comments
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        setComments(await request(path, { signal: controller.signal }));
      } catch {
        // Keep what is on screen and try again next time
      }
    };
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 5000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [path, version, user]);

  const send = async (url, options, fallback) => {
    try {
      await request(url, options);
      setVersion((n) => n + 1);
      onChanged();
      return true;
    } catch (err) {
      notify(err.status ? err.message : fallback);
      return false;
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    if (await send(path, { method: 'POST', body: { text } }, 'Your comment wasn’t posted. Try again.')) setText('');
    setBusy(false);
  };

  return (
    <section className="comments">
      <h3>{comments?.length ? `Comments (${comments.length})` : 'Comments'}</h3>
      {user ? (
        <form onSubmit={submit}>
          <textarea id="comment" aria-label="Write a comment" placeholder="Say something nice" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
          <button className="primary" disabled={busy || !text.trim()}>{busy ? 'Posting…' : 'Post comment'}</button>
        </form>
      ) : (
        <button onClick={onLogin}>Log in to comment</button>
      )}
      {comments?.length === 0 && <p className="hint">No comments yet. Be the first.</p>}
      <ul>
        {comments?.map((c) => (
          <li key={c._id}>
            <Avatar name={c.name} />
            <div>
              <p className="who"><strong>{c.name}</strong> <time dateTime={c.createdAt}>{formatDate(c.createdAt)}</time></p>
              <p className="said">{c.text}</p>
            </div>
            {c.canDelete && (
              <button
                className="text"
                aria-label={`Delete comment by ${c.name}`}
                onClick={() => send(`${path}/${c._id}`, { method: 'DELETE' }, 'The comment wasn’t deleted. Try again.')}
              >
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Share({ post, notify }) {
  const url = `${window.location.origin}${window.location.pathname}#/post/${post._id}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      notify('Link copied');
    } catch {
      window.prompt('Copy this link', url);
    }
  };
  const link = (href, name) => <a className="button" target="_blank" rel="noopener noreferrer" href={href}>{name}</a>;
  return (
    <>
      <button onClick={copy}><Icon name="share" /> Copy link</button>
      {link(`https://wa.me/?text=${encodeURIComponent(`${post.title} ${url}`)}`, 'WhatsApp')}
      {link(`https://x.com/intent/post?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(url)}`, 'X')}
    </>
  );
}

function Listen({ post }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => window.speechSynthesis.cancel(), []);
  const toggle = () => {
    window.speechSynthesis.cancel();
    if (playing) {
      setPlaying(false);
      return;
    }
    // Short pieces, because some browsers stop in the middle of long text
    const parts = `${post.title}.\n${plainText(post.content)}`.match(/[^.!?।\n]+[.!?।\n]*/g) || [];
    parts.forEach((part, i) => {
      const speech = new SpeechSynthesisUtterance(part);
      if (i === parts.length - 1) speech.onend = () => setPlaying(false);
      window.speechSynthesis.speak(speech);
    });
    setPlaying(parts.length > 0);
  };
  return (
    <button aria-pressed={playing} onClick={toggle}>
      <Icon name={playing ? 'stop' : 'sound'} /> {playing ? 'Stop' : 'Listen'}
    </button>
  );
}

export default function Reader({ post, color, user, saved, onSave, onLike, onEdit, onDelete, onLogin, onChanged, onClose, notify }) {
  const [related, setRelated] = useState([]);
  const tag = post.tags[0];

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const { posts } = await listPosts(tag ? { tag, limit: 4 } : { sort: 'liked', limit: 4 }, controller.signal);
        setRelated(posts.filter((p) => p._id !== post._id).slice(0, 3));
      } catch {
        // Related stories are a bonus; the page works without them
      }
    };
    load();
    return () => controller.abort();
  }, [tag, post._id]);

  return (
    <Modal className="reader" labelledBy="reader-title" onClose={onClose}>
      <CloseButton aria-label="Close story" onClick={onClose} />
      <Art post={post} color={color} />
      <div className="story">
        {post.tags.length > 0 && (
          <div className="tags">{post.tags.map((t) => <a key={t} href={`#/tag/${encodeURIComponent(t)}`}>#{t}</a>)}</div>
        )}
        <h2 id="reader-title">{post.title}</h2>
        <div className="card-foot">
          <Byline post={post} />
          <div className="actions">
            <LikeButton post={post} onLike={onLike} />
            <SaveButton post={post} saved={saved} onSave={onSave} />
            {post.canEdit && <button className="round" aria-label="Edit story" title="Edit" onClick={() => onEdit(post)}><Icon name="pen" /></button>}
            {post.canDelete && <button className="round trash" aria-label="Delete story" title="Delete" onClick={() => onDelete(post)}><Icon name="trash" /></button>}
          </div>
        </div>
        <div className="story-tools">
          {canSpeak && <Listen post={post} />}
          <Share post={post} notify={notify} />
          <span className="hint">{post.views} {post.views === 1 ? 'view' : 'views'}</span>
        </div>
        <Markdown text={post.content} />
        <Comments post={post} user={user} onLogin={onLogin} onChanged={onChanged} notify={notify} />
        {related.length > 0 && (
          <section className="related">
            <h3>{tag ? 'More like this' : 'Popular stories'}</h3>
            {related.map((p) => <a key={p._id} href={`#/post/${p._id}`}><span>{p.title}</span><Icon name="arrow" /></a>)}
          </section>
        )}
      </div>
    </Modal>
  );
}

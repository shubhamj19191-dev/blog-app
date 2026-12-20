import { useEffect, useRef } from 'react';
import { Avatar, Cover } from './Cover.jsx';
import { imageUrl } from './api.js';
import { authorPath, formatDate, readingTime, ICONS } from './lib.js';

export function Icon({ name }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}

// Native <dialog>: handles focus trapping and the Escape key for us
export function Modal({ labelledBy, className, onClose, closeOnBackdrop = true, children }) {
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
      onCancel={(e) => {
        if (e.target !== ref.current) return; // a file picker inside was cancelled, not the dialog
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => { if (closeOnBackdrop && e.target === ref.current) onClose(); }}
    >
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

export function CloseButton(props) {
  return <button type="button" className="round close" aria-label="Close" {...props}><Icon name="close" /></button>;
}

export function Art({ post, color }) {
  return (
    <div className="art" style={{ '--card': color }}>
      {post.image
        ? <img src={imageUrl(post.image)} alt="" loading="lazy" />
        : <Cover id={post._id} color={color} />}
    </div>
  );
}

export function Byline({ post }) {
  return (
    <div className="byline">
      <Avatar name={post.author} />
      <div>
        <a href={`#${authorPath(post)}`}>{post.author}</a>
        <span>
          <time dateTime={post.createdAt}>{formatDate(post.createdAt)}</time> · {readingTime(post.content)}
          {post.editedAt && ' · edited'}
        </span>
      </div>
    </div>
  );
}

export function LikeButton({ post, onLike }) {
  return (
    <button
      className="like"
      aria-pressed={post.likedByMe}
      aria-label={`Like ${post.title}, ${post.likes} likes`}
      onClick={() => onLike(post)}
    >
      <Icon name="heart" /> {post.likes}
    </button>
  );
}

export function SaveButton({ post, saved, onSave }) {
  return (
    <button
      className="round save"
      aria-pressed={saved}
      aria-label={`Save ${post.title}`}
      title={saved ? 'Remove from saved' : 'Save for later'}
      onClick={() => onSave(post._id)}
    >
      <Icon name="bookmark" />
    </button>
  );
}

export function Field({ id, label, hint, error, as: Tag = 'input', ...props }) {
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} name={id} aria-invalid={Boolean(error)} aria-describedby={note ? `${id}-note` : undefined} {...props} />
      {note && <p className={error ? 'error' : 'hint'} id={`${id}-note`}>{note}</p>}
    </div>
  );
}

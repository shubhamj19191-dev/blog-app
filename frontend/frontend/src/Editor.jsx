import { useEffect, useRef, useState } from 'react';
import { imageUrl, request, uploadImage } from './api.js';
import { loadJson, saveJson } from './lib.js';
import Markdown from './Markdown.jsx';
import { CloseButton, Field, Icon, Modal } from './ui.jsx';

const EMPTY = { title: '', tags: '', content: '', image: null };

// Each tool wraps the selected text in formatting marks
const TOOLS = [
  ['Bold', 'B', (s) => `**${s || 'bold text'}**`],
  ['Italic', 'I', (s) => `*${s || 'italic text'}*`],
  ['Heading', 'H', (s) => `\n# ${s || 'Heading'}\n`],
  ['List', 'List', (s) => `\n${(s || 'List item').split('\n').map((line) => `- ${line}`).join('\n')}\n`],
  ['Quote', 'Quote', (s) => `\n> ${s || 'Quote'}\n`],
  ['Link', 'Link', (s) => `[${s || 'link text'}](https://example.com)`],
];

export default function Editor({ post, onSaved, onClose }) {
  const [form, setForm] = useState(() =>
    post
      ? { title: post.title, tags: post.tags.join(', '), content: post.content, image: post.image || null }
      : { ...EMPTY, ...loadJson('draft', {}) });
  const [errors, setErrors] = useState({});
  const [failed, setFailed] = useState('');
  const [busy, setBusy] = useState(''); // '' | 'image' | 'save'
  const [preview, setPreview] = useState(false);
  const textarea = useRef(null);

  // Unfinished stories are kept in this browser until they are published
  useEffect(() => {
    if (!post) saveJson('draft', form);
  }, [post, form]);

  const change = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: '' });
  };

  const format = (wrap) => {
    const { selectionStart: start, selectionEnd: end, value } = textarea.current;
    const added = wrap(value.slice(start, end));
    setForm({ ...form, content: value.slice(0, start) + added + value.slice(end) });
    requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(start + added.length, start + added.length);
    });
  };

  const pickImage = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setBusy('image');
    setFailed('');
    try {
      const image = await uploadImage(file);
      setForm((now) => ({ ...now, image }));
    } catch (err) {
      setFailed(err.status ? err.message : 'That image couldn’t be uploaded. Try a JPG or PNG.');
    } finally {
      setBusy('');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const missing = {};
    if (!form.title.trim()) missing.title = 'Add a title';
    if (!form.content.trim()) missing.content = 'Write something before publishing';
    setErrors(missing);
    if (missing.title || missing.content) {
      setPreview(false);
      return;
    }
    setBusy('save');
    setFailed('');
    try {
      onSaved(await request(post ? `/posts/${post._id}` : '/posts', {
        method: post ? 'PUT' : 'POST',
        body: { ...form, tags: form.tags.split(',') },
      }));
    } catch (err) {
      setFailed(err.status ? err.message : 'Your story wasn’t saved. Check your connection and try again.');
      setBusy('');
    }
  };

  return (
    <Modal className="editor" labelledBy="editor-title" closeOnBackdrop={!post} onClose={() => !busy && onClose()}>
      <form onSubmit={submit} noValidate>
        <CloseButton disabled={Boolean(busy)} onClick={onClose} />
        <h2 id="editor-title">{post ? 'Edit story' : 'Write a story'}</h2>
        <Field id="title" label="Title" autoFocus maxLength={150} value={form.title} onChange={change} error={errors.title} />

        <div className="field">
          <span className="label">Cover photo</span>
          {form.image ? (
            <div className="photo">
              <img src={imageUrl(form.image)} alt="Your cover" />
              <button type="button" onClick={() => setForm({ ...form, image: null })}>Remove photo</button>
            </div>
          ) : (
            <label className="upload">
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pickImage} disabled={Boolean(busy)} />
              <Icon name="image" /> {busy === 'image' ? 'Uploading…' : 'Add a photo, or keep the cartoon'}
            </label>
          )}
        </div>

        <div className="toolbar">
          {!preview && TOOLS.map(([name, face, wrap]) => (
            <button type="button" key={name} aria-label={name} title={name} onClick={() => format(wrap)}>{face}</button>
          ))}
          <button type="button" className="toggle" aria-pressed={preview} onClick={() => setPreview(!preview)}>Preview</button>
        </div>
        {preview ? (
          <div className="preview"><Markdown text={form.content || 'Nothing to preview yet.'} /></div>
        ) : (
          <Field id="content" label="Story" as="textarea" ref={textarea} rows={9} maxLength={50000} value={form.content} onChange={change} error={errors.content} />
        )}

        <Field id="tags" label="Tags" placeholder="react, travel" hint="Up to 5, separated by commas" value={form.tags} onChange={change} />
        {failed && <p className="error" role="alert">{failed}</p>}
        <div className="dialog-actions">
          {!post && <span className="hint">Draft saved in this browser</span>}
          <button type="button" disabled={Boolean(busy)} onClick={onClose}>Cancel</button>
          <button className="primary" disabled={Boolean(busy)}>
            {busy === 'save' ? 'Saving…' : post ? 'Save changes' : 'Publish story'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

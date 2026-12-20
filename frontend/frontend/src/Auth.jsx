import { useState } from 'react';
import { request, setToken } from './api.js';
import { CloseButton, Field, Modal } from './ui.jsx';

export default function Auth({ reason, onDone, onClose }) {
  const [joining, setJoining] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token, user } = await request(joining ? '/auth/signup' : '/auth/login', { method: 'POST', body: form });
      setToken(token);
      onDone(user, joining);
    } catch (err) {
      setError(err.status ? err.message : 'The blog server isn’t responding. Try again.');
      setBusy(false);
    }
  };

  return (
    <Modal className="auth" labelledBy="auth-title" onClose={onClose}>
      <CloseButton onClick={onClose} />
      <h2 id="auth-title">{joining ? 'Join the blog' : 'Welcome back'}</h2>
      {reason && <p className="hint">{reason}</p>}
      <form onSubmit={submit}>
        {joining && (
          <Field id="name" label="Your name" autoComplete="name" required maxLength={40} value={form.name} onChange={change} />
        )}
        <Field id="email" label="Email" type="email" autoComplete="email" required autoFocus value={form.email} onChange={change} />
        <Field
          id="password"
          label="Password"
          type="password"
          required
          minLength={joining ? 8 : undefined}
          maxLength={128}
          autoComplete={joining ? 'new-password' : 'current-password'}
          hint={joining ? 'At least 8 characters' : undefined}
          value={form.password}
          onChange={change}
        />
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary wide" disabled={busy}>
          {busy ? 'One moment…' : joining ? 'Create account' : 'Log in'}
        </button>
      </form>
      <p className="switch">
        {joining ? 'Already have an account?' : 'New here?'}{' '}
        <button type="button" className="text" onClick={() => { setJoining(!joining); setError(''); }}>
          {joining ? 'Log in' : 'Create an account'}
        </button>
      </p>
    </Modal>
  );
}

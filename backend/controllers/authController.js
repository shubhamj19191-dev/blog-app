const crypto = require('crypto');
const { promisify } = require('util');
const User = require('../models/User');
const Session = require('../models/Session');
const { hashToken, isAdmin } = require('../middleware/auth');

const scrypt = promisify(crypto.scrypt);
const SESSION_DAYS = 30;
const text = (value) => (typeof value === 'string' ? value : '');

const hashPassword = async (password) => {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(password, salt, 64)).toString('hex')}`;
};

const passwordMatches = async (password, stored) => {
  const [salt, hash] = stored.split(':');
  return crypto.timingSafeEqual(await scrypt(password, salt, 64), Buffer.from(hash, 'hex'));
};

const publicUser = (user) => ({ _id: user._id, name: user.name, email: user.email, admin: isAdmin(user) });

const startSession = async (user) => {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await Session.create({ tokenHash: hashToken(token), user: user._id, expiresAt });
  return { token, user: publicUser(user) };
};

// Slow down password guessing: 10 wrong tries per email every 15 minutes
const failures = new Map();
const WINDOW = 15 * 60 * 1000;
setInterval(() => {
  for (const [key, entry] of failures) if (entry.until < Date.now()) failures.delete(key);
}, WINDOW).unref();

const signup = async (req, res) => {
  const name = text(req.body?.name).trim();
  const email = text(req.body?.email).trim().toLowerCase();
  const password = text(req.body?.password);
  if (!name || name.length > 40) return res.status(400).json({ message: 'Enter a name of up to 40 characters' });
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address' });
  if (password.length < 8 || password.length > 128) return res.status(400).json({ message: 'Use a password of at least 8 characters' });
  try {
    const user = await User.create({ name, email, passwordHash: await hashPassword(password) });
    res.status(201).json(await startSession(user));
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'An account with this email already exists' });
    throw err;
  }
};

const login = async (req, res) => {
  const email = text(req.body?.email).trim().toLowerCase();
  const password = text(req.body?.password).slice(0, 128);
  const entry = failures.get(email);
  if (entry && entry.until > Date.now() && entry.count >= 10) {
    return res.status(429).json({ message: 'Too many tries. Wait 15 minutes and try again' });
  }
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await passwordMatches(password, user.passwordHash))) {
    const current = entry && entry.until > Date.now() ? entry : { count: 0, until: Date.now() + WINDOW };
    failures.set(email, { ...current, count: current.count + 1 });
    return res.status(401).json({ message: 'Wrong email or password' });
  }
  failures.delete(email);
  if (user.blocked) return res.status(403).json({ message: 'This account has been blocked' });
  res.json(await startSession(user));
};

const me = (req, res) => res.json(publicUser(req.user));

const logout = async (req, res) => {
  await req.session.deleteOne();
  res.json({ message: 'Logged out' });
};

module.exports = { signup, login, me, logout };

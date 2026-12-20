const crypto = require('crypto');
const Session = require('../models/Session');

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// Finds out who is asking, if anyone. Sets req.user and req.session.
const loadUser = async (req, res, next) => {
  const [scheme, token] = (req.get('authorization') || '').split(' ');
  if (scheme === 'Bearer' && token) {
    const session = await Session.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).populate('user');
    if (session?.user && !session.user.blocked) {
      req.user = session.user;
      req.session = session;
    }
  }
  next();
};

const requireUser = (req, res, next) =>
  req.user ? next() : res.status(401).json({ message: 'Please log in first' });

// Set ADMIN_EMAIL in .env (after signing up with it) to let that account delete any post or comment
const isAdmin = (user) =>
  Boolean(user && process.env.ADMIN_EMAIL && user.email === process.env.ADMIN_EMAIL.trim().toLowerCase());

const requireAdmin = (req, res, next) =>
  isAdmin(req.user) ? next() : res.status(403).json({ message: 'Only the admin can do this' });

module.exports = { hashToken, loadUser, requireUser, requireAdmin, isAdmin };

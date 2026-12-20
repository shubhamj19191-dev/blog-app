const User = require('../models/User');
const Session = require('../models/Session');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const { isAdmin } = require('../middleware/auth');
const escapeRegex = require('../utils/escapeRegex');

const readList = ({ search, limit }) => ({
  pattern: typeof search === 'string' && search.trim()
    ? { $regex: escapeRegex(search.trim().slice(0, 100)), $options: 'i' }
    : null,
  max: Math.min(Math.max(parseInt(limit, 10) || 20, 1), 200)
});

const getStats = async (req, res) => {
  const [users, blocked, posts, comments, [sums]] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ blocked: true }),
    Post.countDocuments(),
    Comment.countDocuments(),
    Post.aggregate([{ $group: { _id: null, likes: { $sum: '$likes' }, views: { $sum: '$views' } } }])
  ]);
  res.json({ users, blocked, posts, comments, likes: sums?.likes || 0, views: sums?.views || 0 });
};

// How many documents each of these users has, as { userId: count }
const countFor = async (Model, field, ids) => {
  const rows = await Model.aggregate([
    { $match: { [field]: { $in: ids } } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } }
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
};

const getUsers = async (req, res) => {
  const { pattern, max } = readList(req.query);
  const filter = pattern ? { $or: [{ name: pattern }, { email: pattern }] } : {};
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).limit(max).lean(),
    User.countDocuments(filter)
  ]);
  const ids = users.map((user) => user._id);
  const [posts, comments] = await Promise.all([countFor(Post, 'owner', ids), countFor(Comment, 'user', ids)]);
  res.set('X-Total-Count', String(total));
  res.json(users.map((user) => ({
    _id: user._id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    blocked: Boolean(user.blocked),
    admin: isAdmin(user),
    posts: posts[user._id] || 0,
    comments: comments[user._id] || 0
  })));
};

const getComments = async (req, res) => {
  const { pattern, max } = readList(req.query);
  const filter = pattern ? { $or: [{ name: pattern }, { text: pattern }] } : {};
  const [comments, total] = await Promise.all([
    Comment.find(filter).sort({ createdAt: -1 }).limit(max).populate('post', 'title').lean(),
    Comment.countDocuments(filter)
  ]);
  res.set('X-Total-Count', String(total));
  res.json(comments.map(({ _id, name, text, createdAt, post }) => ({ _id, name, text, createdAt, post })));
};

// Blocking also logs the person out everywhere. Their posts stay until you delete them.
const setBlocked = async (req, res) => {
  if (typeof req.body?.blocked !== 'boolean') return res.status(400).json({ message: 'Bad request' });
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (isAdmin(user)) return res.status(400).json({ message: 'The admin can’t be blocked' });
  user.blocked = req.body.blocked;
  await user.save();
  if (user.blocked) await Session.deleteMany({ user: user._id });
  res.json({ blocked: user.blocked });
};

module.exports = { getStats, getUsers, getComments, setBlocked };

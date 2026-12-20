const mongoose = require('mongoose');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Image = require('../models/Image');
const { isAdmin } = require('../middleware/auth');

const SORTS = {
  newest:    { createdAt: -1 },
  liked:     { likes: -1, createdAt: -1 },
  discussed: { comments: -1, createdAt: -1 },
  viewed:    { views: -1, createdAt: -1 }
};

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isOwner = (post, user) => Boolean(user && post.owner && post.owner.equals(user._id));

const cleanTags = (tags) => {
  const list = (Array.isArray(tags) ? tags : [])
    .map((tag) => text(tag).toLowerCase().replace(/\s+/g, '-').replace(/[^\p{L}\p{M}\p{N}-]/gu, '').slice(0, 24))
    .filter(Boolean);
  return [...new Set(list)].slice(0, 5);
};

// What the browser gets: never the list of who liked the post
const toPublic = (post, user) => ({
  _id: post._id,
  title: post.title,
  author: post.author,
  owner: post.owner,
  content: post.content,
  tags: post.tags || [],
  image: post.image,
  likes: post.likes || 0,
  comments: post.comments || 0,
  views: post.views || 0,
  createdAt: post.createdAt,
  editedAt: post.editedAt,
  likedByMe: Boolean(user && post.likedBy?.some((id) => id.equals(user._id))),
  canEdit: isOwner(post, user),
  canDelete: isOwner(post, user) || isAdmin(user)
});

// Checks title, content, tags and image for both new and edited posts
const readForm = async (req) => {
  const title = text(req.body?.title);
  const content = text(req.body?.content);
  if (!title || !content) return { error: 'Title and content are required' };
  if (title.length > 150) return { error: 'Keep the title under 150 characters' };
  if (content.length > 50000) return { error: 'This story is too long' };
  const image = req.body.image || undefined;
  if (image && !(mongoose.isValidObjectId(image) && (await Image.exists({ _id: image, owner: req.user._id })))) {
    return { error: 'That image could not be used. Upload it again' };
  }
  return { values: { title, content, tags: cleanTags(req.body.tags), image } };
};

// GET all posts - search by title, filter by tag, author or ids, and sort
const getPosts = async (req, res) => {
  const { search, tag, owner, author, ids, sort, limit } = req.query;
  const filter = {};
  if (text(search)) filter.title = { $regex: escapeRegex(text(search).slice(0, 150)), $options: 'i' };
  if (text(tag)) filter.tags = text(tag);
  if (mongoose.isValidObjectId(text(owner))) filter.owner = text(owner);
  else if (text(author)) Object.assign(filter, { author: text(author), owner: null });
  if (typeof ids === 'string') filter._id = { $in: ids.split(',').filter((id) => mongoose.isValidObjectId(id)).slice(0, 200) };

  const max = Math.min(Math.max(parseInt(limit, 10) || 200, 1), 200);
  const order = Object.hasOwn(SORTS, text(sort)) ? SORTS[sort] : SORTS.newest;
  const [posts, total] = await Promise.all([
    Post.find(filter).sort(order).limit(max).lean(),
    Post.countDocuments(filter)
  ]);
  res.set('X-Total-Count', String(total));
  res.json(posts.map((post) => toPublic(post, req.user)));
};

const getPost = async (req, res) => {
  const post = await Post.findById(req.params.id).lean();
  if (!post) return res.status(404).json({ message: 'Post not found' });
  res.json(toPublic(post, req.user));
};

// GET the most used tags
const getTags = async (req, res) => {
  const tags = await Post.aggregate([
    { $unwind: '$tags' },
    { $group: { _id: '$tags', count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } },
    { $limit: 12 }
  ]);
  res.json(tags.map((tag) => tag._id));
};

const getRandomPost = async (req, res) => {
  const [post] = await Post.aggregate([{ $sample: { size: 1 } }, { $project: { _id: 1 } }]);
  if (!post) return res.status(404).json({ message: 'There are no posts yet' });
  res.json(post);
};

const createPost = async (req, res) => {
  const { error, values } = await readForm(req);
  if (error) return res.status(400).json({ message: error });
  const post = await Post.create({ ...values, author: req.user.name, owner: req.user._id });
  res.status(201).json(toPublic(post, req.user));
};

const updatePost = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (!isOwner(post, req.user)) return res.status(403).json({ message: 'You can only edit your own posts' });
  const { error, values } = await readForm(req);
  if (error) return res.status(400).json({ message: error });
  const oldImage = post.image;
  post.set({ ...values, editedAt: new Date() });
  await post.save();
  if (oldImage && !oldImage.equals(post.image)) await Image.deleteOne({ _id: oldImage });
  res.json(toPublic(post, req.user));
};

// PUT = like, DELETE = unlike. The filter makes a second like from the same person do nothing.
const setLike = (liked) => async (req, res) => {
  const me = req.user._id;
  await Post.updateOne(
    { _id: req.params.id, likedBy: liked ? { $ne: me } : me },
    liked ? { $inc: { likes: 1 }, $addToSet: { likedBy: me } } : { $inc: { likes: -1 }, $pull: { likedBy: me } },
    { timestamps: false }
  );
  return getPost(req, res);
};

const addView = async (req, res) => {
  await Post.updateOne({ _id: req.params.id }, { $inc: { views: 1 } }, { timestamps: false });
  res.status(204).end();
};

const deletePost = async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ message: 'Post not found' });
  if (!isOwner(post, req.user) && !isAdmin(req.user)) {
    return res.status(403).json({ message: 'You can only delete your own posts' });
  }
  await post.deleteOne();
  await Promise.all([
    Comment.deleteMany({ post: post._id }),
    post.image && Image.deleteOne({ _id: post.image })
  ]);
  res.json({ message: 'Post deleted' });
};

module.exports = {
  getPosts, getPost, getTags, getRandomPost, createPost, updatePost,
  likePost: setLike(true), unlikePost: setLike(false), addView, deletePost
};

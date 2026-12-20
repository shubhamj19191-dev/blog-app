const Comment = require('../models/Comment');
const Post = require('../models/Post');
const { isAdmin } = require('../middleware/auth');

const toPublic = (comment, post, user) => ({
  _id: comment._id,
  name: comment.name,
  text: comment.text,
  createdAt: comment.createdAt,
  canDelete: Boolean(user && (comment.user.equals(user._id) || post.owner?.equals(user._id) || isAdmin(user)))
});

const getComments = async (req, res) => {
  const post = await Post.findById(req.params.id).select('owner').lean();
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const comments = await Comment.find({ post: post._id }).sort({ createdAt: -1 }).limit(200).lean();
  res.json(comments.map((comment) => toPublic(comment, post, req.user)));
};

const addComment = async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ message: 'Write a comment first' });
  if (text.length > 1000) return res.status(400).json({ message: 'Keep comments under 1000 characters' });
  const post = await Post.findByIdAndUpdate(req.params.id, { $inc: { comments: 1 } }, { timestamps: false }).lean();
  if (!post) return res.status(404).json({ message: 'Post not found' });
  const comment = await Comment.create({ post: post._id, user: req.user._id, name: req.user.name, text });
  res.status(201).json(toPublic(comment, post, req.user));
};

// Allowed for the person who wrote it, the post's author and the admin
const deleteComment = async (req, res) => {
  const [post, comment] = await Promise.all([
    Post.findById(req.params.id).select('owner').lean(),
    Comment.findOne({ _id: req.params.commentId, post: req.params.id })
  ]);
  if (!post || !comment) return res.status(404).json({ message: 'Comment not found' });
  if (!toPublic(comment, post, req.user).canDelete) {
    return res.status(403).json({ message: 'You can only delete your own comments' });
  }
  const { deletedCount } = await comment.deleteOne();
  if (deletedCount) await Post.updateOne({ _id: post._id }, { $inc: { comments: -1 } }, { timestamps: false });
  res.json({ message: 'Comment deleted' });
};

module.exports = { getComments, addComment, deleteComment };

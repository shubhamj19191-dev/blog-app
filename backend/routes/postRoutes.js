const express = require('express');
const router = express.Router();
const { requireUser } = require('../middleware/auth');
const posts = require('../controllers/postController');
const comments = require('../controllers/commentController');

router.get('/', posts.getPosts);
router.post('/', requireUser, posts.createPost);
router.get('/tags', posts.getTags);
router.get('/random', posts.getRandomPost);

router.get('/:id', posts.getPost);
router.put('/:id', requireUser, posts.updatePost);
router.delete('/:id', requireUser, posts.deletePost);
router.post('/:id/view', posts.addView);
router.put('/:id/like', requireUser, posts.likePost);
router.delete('/:id/like', requireUser, posts.unlikePost);

router.get('/:id/comments', comments.getComments);
router.post('/:id/comments', requireUser, comments.addComment);
router.delete('/:id/comments/:commentId', requireUser, comments.deleteComment);

module.exports = router;

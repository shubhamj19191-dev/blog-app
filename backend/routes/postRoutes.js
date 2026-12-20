const express = require('express');
const router = express.Router();
const { getPosts, createPost, likePost, deletePost } = require('../controllers/postController');

router.get('/', getPosts);
router.post('/', createPost);
router.put('/:id/like', likePost);
router.delete('/:id', deletePost);

module.exports = router;
const express = require('express');
const router = express.Router();
const { requireUser } = require('../middleware/auth');
const { uploadImage, getImage } = require('../controllers/imageController');

router.post('/', requireUser, express.raw({ type: 'image/*', limit: '2mb' }), uploadImage);
router.get('/:id', getImage);

module.exports = router;

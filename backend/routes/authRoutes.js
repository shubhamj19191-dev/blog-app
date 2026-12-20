const express = require('express');
const router = express.Router();
const { requireUser } = require('../middleware/auth');
const { signup, login, me, logout } = require('../controllers/authController');

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', requireUser, me);
router.post('/logout', requireUser, logout);

module.exports = router;

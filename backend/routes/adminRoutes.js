const express = require('express');
const router = express.Router();
const { requireUser, requireAdmin } = require('../middleware/auth');
const { getStats, getUsers, getComments, setBlocked } = require('../controllers/adminController');

router.use(requireUser, requireAdmin);
router.get('/stats', getStats);
router.get('/users', getUsers);
router.put('/users/:id/blocked', setBlocked);
router.get('/comments', getComments);

module.exports = router;

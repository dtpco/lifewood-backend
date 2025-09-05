const express = require('express');

const { registerUser, loginUser, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.post('/register', registerUser); // Use this to create initial admin user
router.post('/login', loginUser);
router.get('/me', protect, getMe); // Example of a protected route

module.exports = router;
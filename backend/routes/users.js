var express = require('express');
var router = express.Router();
var userController = require('../controllers/userController');
const { authenticateToken } = require('../util/middleware/authMiddleware');

// Public routes (no authentication required)
router.post('/login', userController.loginUser);
router.post('/register', userController.registerUser);
router.post('/extract-email', userController.getEmail);

// Protected routes (authentication required)
router.get('/profile', authenticateToken, userController.getUserProfile);
router.put('/profile', authenticateToken, userController.updateUserProfile);
router.put('/change-password', authenticateToken, userController.changePassword);

module.exports = router;
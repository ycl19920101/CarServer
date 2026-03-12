const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authenticateToken, authenticateRefreshToken, rateLimit } = require('../middleware/authMiddleware');

// Apply rate limiting to all auth routes
router.use(rateLimit(100, 15 * 60 * 1000)); // 100 requests per 15 minutes

// Public routes
router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/send-code', rateLimit(5, 60 * 1000), authController.sendVerificationCode); // 5 requests per minute
router.post('/login-sms', authController.loginWithSMS);
router.post('/biometric-login', authController.loginWithBiometric);
router.post('/forgot-password', rateLimit(3, 60 * 1000), authController.forgotPassword); // 3 requests per minute
router.post('/reset-password', authController.resetPassword);
router.post('/refresh', authenticateRefreshToken, authController.refreshToken);

// Protected routes (require authentication)
router.post('/change-password', authenticateToken, authController.changePassword);
router.get('/me', authenticateToken, authController.getCurrentUser);
router.post('/logout', authenticateToken, authController.logout);

module.exports = router;

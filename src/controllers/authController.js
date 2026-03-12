const AuthService = require('../services/authService');

/**
 * Authentication Controller
 * Handles HTTP requests for authentication endpoints
 */

/**
 * Standard success response
 */
function successResponse(res, data, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
}

/**
 * Standard error response
 */
function errorResponse(res, error, statusCode = 400) {
  // If error is an object with code/message from AuthService
  if (error.code) {
    // Map error codes to HTTP status codes
    const statusMap = {
      1001: 400, // Parameter error
      1002: 400, // Already exists
      1003: 400, // Verification code error
      1004: 400, // Verification code expired
      2001: 401, // Not logged in
      2002: 401, // Token expired
      2003: 401, // Invalid credentials
      2004: 401, // Invalid refresh token
      3001: 403, // No permission
      4001: 404, // Not found
      5001: 429, // Too many requests
      9001: 500  // Server error
    };

    return res.status(statusMap[error.code] || statusCode).json({
      success: false,
      message: error.message,
      error: {
        code: error.code,
        details: error.details || null
      }
    });
  }

  // Generic error
  console.error('Controller error:', error);
  return res.status(statusCode).json({
    success: false,
    message: error.message || 'An error occurred',
    error: {
      code: 9001,
      details: process.env.NODE_ENV === 'development' ? error.stack : null
    }
  });
}

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
exports.register = async (req, res) => {
  try {
    const result = await AuthService.register(req.body);
    successResponse(res, result, 'Registration successful', 201);
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/login
 * @desc    Login with username/email and password
 * @access  Public
 */
exports.login = async (req, res) => {
  try {
    const result = await AuthService.login(req.body);
    successResponse(res, result, 'Login successful');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/send-code
 * @desc    Send SMS verification code
 * @access  Public
 */
exports.sendVerificationCode = async (req, res) => {
  try {
    const result = await AuthService.sendVerificationCode(req.body);
    successResponse(res, result, 'Verification code sent');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/login-sms
 * @desc    Login with SMS verification code
 * @access  Public
 */
exports.loginWithSMS = async (req, res) => {
  try {
    const result = await AuthService.loginWithSMS(req.body);
    successResponse(res, result, 'SMS login successful');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/biometric-login
 * @desc    Login with biometric authentication (using stored refresh token)
 * @access  Public
 */
exports.loginWithBiometric = async (req, res) => {
  try {
    const result = await AuthService.loginWithBiometric(req.body);
    successResponse(res, result, 'Biometric login successful');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/change-password
 * @desc    Change password for authenticated user
 * @access  Private
 */
exports.changePassword = async (req, res) => {
  try {
    const result = await AuthService.changePassword(req.user.user_id, req.body);
    successResponse(res, result, 'Password changed successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Request password reset email
 * @access  Public
 */
exports.forgotPassword = async (req, res) => {
  try {
    const result = await AuthService.forgotPassword(req.body);
    successResponse(res, result, 'If an account exists with this email, a password reset link has been sent');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/reset-password
 * @desc    Reset password with token
 * @access  Public
 */
exports.resetPassword = async (req, res) => {
  try {
    const result = await AuthService.resetPassword(req.body);
    successResponse(res, result, 'Password reset successful');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token using refresh token
 * @access  Public (requires valid refresh token)
 */
exports.refreshToken = async (req, res) => {
  try {
    const refresh_token = req.refreshToken?.token;
    const result = await AuthService.refreshToken(refresh_token);
    successResponse(res, result, 'Token refreshed successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   GET /api/auth/me
 * @desc    Get current user information
 * @access  Private
 */
exports.getCurrentUser = async (req, res) => {
  try {
    const result = await AuthService.getCurrentUser(req.user.user_id);
    successResponse(res, result, 'User information retrieved');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user and revoke tokens
 * @access  Private
 */
exports.logout = async (req, res) => {
  try {
    // Get refresh token from header if present
    const authHeader = req.headers['authorization'];
    const refresh_token = authHeader && authHeader.split(' ')[1];

    const result = await AuthService.logout(req.user.user_id, refresh_token);
    successResponse(res, result, 'Logout successful');
  } catch (error) {
    errorResponse(res, error);
  }
};

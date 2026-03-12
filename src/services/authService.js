const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');
const UserModel = require('../models/user');
const RefreshTokenModel = require('../models/refreshToken');
const VerificationCodeModel = require('../models/verificationCode');
const PasswordResetTokenModel = require('../models/passwordResetToken');
const { generateAccessToken, generateRefreshToken, generateResetToken } = require('../config/jwt');

// Bcrypt rounds from environment or default to 10
const BCRYPT_ROUNDS = parseInt(process.env.BCRYPT_ROUNDS) || 10;

/**
 * Error codes for authentication operations
 */
const AuthErrors = {
  USER_NOT_FOUND: 'USER_NOT_FOUND',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  USERNAME_EXISTS: 'USERNAME_EXISTS',
  EMAIL_EXISTS: 'EMAIL_EXISTS',
  PHONE_EXISTS: 'PHONE_EXISTS',
  INVALID_CODE: 'INVALID_CODE',
  CODE_EXPIRED: 'CODE_EXPIRED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED'
};

/**
 * Authentication Service
 * Handles all authentication business logic
 */
class AuthService {
  /**
   * Register a new user
   * @param {Object} userData - User registration data
   * @param {string} userData.username - Username
   * @param {string} userData.password - Plain text password
   * @param {string} [userData.email] - Email address
   * @param {string} [userData.phone] - Phone number
   * @returns {Object} Created user with tokens
   */
  static async register(userData) {
    const { username, password, email, phone } = userData;

    // Validate input
    if (!username || !password) {
      throw { code: 1001, message: 'Username and password are required' };
    }

    // Check if username exists
    const existingUser = UserModel.findByUsername(username);
    if (existingUser) {
      throw { code: 1002, message: 'Username already exists' };
    }

    // Check if email exists
    if (email) {
      const existingEmail = UserModel.findByEmail(email);
      if (existingEmail) {
        throw { code: 1002, message: 'Email already exists' };
      }
    }

    // Check if phone exists
    if (phone) {
      const existingPhone = UserModel.findByPhone(phone);
      if (existingPhone) {
        throw { code: 1002, message: 'Phone already exists' };
      }
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Create user
    const user = UserModel.create({
      username,
      password_hash,
      email,
      phone
    });

    // Generate tokens
    const tokens = this.generateTokens(user.id);

    return {
      user: UserModel.toPublic(user),
      tokens
    };
  }

  /**
   * Login with username/email and password
   * @param {Object} credentials - Login credentials
   * @param {string} credentials.identifier - Username or email
   * @param {string} credentials.password - Password
   * @param {string} [credentials.device_name] - Device name for refresh token
   * @param {string} [credentials.device_id] - Device ID
   * @param {boolean} [credentials.remember_me] - Remember me flag
   * @returns {Object} User with tokens
   */
  static async login(credentials) {
    const { identifier, password, device_name, device_id, remember_me } = credentials;

    // Validate input
    if (!identifier || !password) {
      throw { code: 1001, message: 'Identifier and password are required' };
    }

    // Find user by username or email
    const user = UserModel.findByUsernameOrEmail(identifier);

    if (!user) {
      throw { code: 2003, message: 'Username or password incorrect' };
    }

    // Verify password
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      throw { code: 2003, message: 'Username or password incorrect' };
    }

    // Update last login
    UserModel.updateLastLogin(user.id);

    // Generate tokens
    const tokens = this.generateTokens(user.id, {
      device_name,
      device_id,
      remember_me
    });

    return {
      user: UserModel.toPublic(user),
      tokens
    };
  }

  /**
   * Login with SMS verification code
   * @param {Object} credentials - SMS login credentials
   * @param {string} credentials.phone - Phone number
   * @param {string} credentials.code - Verification code
   * @param {string} [credentials.device_name] - Device name
   * @param {string} [credentials.device_id] - Device ID
   * @returns {Object} User with tokens
   */
  static async loginWithSMS(credentials) {
    const { phone, code, device_name, device_id } = credentials;

    // Validate input
    if (!phone || !code) {
      throw { code: 1001, message: 'Phone and verification code are required' };
    }

    // Find user by phone
    const user = UserModel.findByPhone(phone);

    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    // Verify code
    const verificationCode = VerificationCodeModel.findByPhoneAndCode(phone, code);
    const codeValidation = VerificationCodeModel.isValid(verificationCode);

    if (!codeValidation.valid) {
      const errorCode = codeValidation.message === 'Verification code expired' ? 1004 : 1003;
      throw { code: errorCode, message: codeValidation.message };
    }

    // Mark code as used
    VerificationCodeModel.markAsUsed(verificationCode.id);

    // Update last login
    UserModel.updateLastLogin(user.id);

    // Generate tokens
    const tokens = this.generateTokens(user.id, {
      device_name,
      device_id
    });

    return {
      user: UserModel.toPublic(user),
      tokens
    };
  }

  /**
   * Login with biometric data (uses saved tokens)
   * @param {Object} credentials - Biometric login credentials
   * @param {string} credentials.refresh_token - Stored refresh token
   * @param {string} [credentials.device_name] - Device name
   * @param {string} [credentials.device_id] - Device ID
   * @returns {Object} User with new tokens
   */
  static async loginWithBiometric(credentials) {
    const { refresh_token, device_name, device_id } = credentials;

    if (!refresh_token) {
      throw { code: 2004, message: 'Refresh token required' };
    }

    // Find refresh token in database
    const refreshToken = RefreshTokenModel.findByToken(refresh_token);

    if (!refreshToken || !RefreshTokenModel.isValid(refreshToken)) {
      throw { code: 2004, message: 'Invalid or expired refresh token' };
    }

    // Get user
    const user = UserModel.findById(refreshToken.user_id);

    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    // Generate new tokens
    const tokens = this.generateTokens(user.id, {
      device_name: device_name || refreshToken.device_name,
      device_id: device_id || refreshToken.device_id
    });

    // Revoke old token
    RefreshTokenModel.revoke(refresh_token);

    return {
      user: UserModel.toPublic(user),
      tokens
    };
  }

  /**
   * Send verification code via SMS
   * @param {Object} data - SMS data
   * @param {string} data.phone - Phone number
   * @param {string} data.type - Code type (register, login, reset)
   * @returns {Object} Result with code info
   */
  static async sendVerificationCode(data) {
    const { phone, type } = data;

    if (!phone || !type) {
      throw { code: 1001, message: 'Phone and type are required' };
    }

    // Check if user exists for login/reset
    if (type === 'login' || type === 'reset') {
      const user = UserModel.findByPhone(phone);
      if (!user) {
        throw { code: 4001, message: 'User not found' };
      }
    }

    // Check if user exists for register (should not exist)
    if (type === 'register') {
      const user = UserModel.findByPhone(phone);
      if (user) {
        throw { code: 1002, message: 'Phone already registered' };
      }
    }

    // Generate 6-digit code
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // Create verification code record
    VerificationCodeModel.create({ phone, code, type });

    // In development, log the code
    if (process.env.NODE_ENV === 'development') {
      console.log(`Verification code for ${phone}: ${code}`);
    }

    // TODO: Send SMS via SMS provider
    // For now, just return success
    return {
      phone,
      type,
      message: 'Verification code sent successfully',
      // Only include in development
      ...(process.env.NODE_ENV === 'development' && { code })
    };
  }

  /**
   * Change password for authenticated user
   * @param {string} user_id - User ID
   * @param {Object} passwordData - Password data
   * @param {string} passwordData.old_password - Current password
   * @param {string} passwordData.new_password - New password
   * @returns {Object} Updated user
   */
  static async changePassword(user_id, passwordData) {
    const { old_password, new_password } = passwordData;

    if (!old_password || !new_password) {
      throw { code: 1001, message: 'Old and new passwords are required' };
    }

    // Get user
    const user = UserModel.findById(user_id);
    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    // Verify old password
    const isValid = await bcrypt.compare(old_password, user.password_hash);
    if (!isValid) {
      throw { code: 2003, message: 'Current password incorrect' };
    }

    // Hash new password
    const password_hash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);

    // Update password
    const updatedUser = UserModel.update(user_id, { password_hash });

    // Revoke all refresh tokens for security
    RefreshTokenModel.revokeAllByUserId(user_id);

    return UserModel.toPublic(updatedUser);
  }

  /**
   * Request password reset
   * @param {Object} data - Reset request data
   * @param {string} data.email - User email
   * @returns {Object} Reset result
   */
  static async forgotPassword(data) {
    const { email } = data;

    if (!email) {
      throw { code: 1001, message: 'Email is required' };
    }

    // Find user by email
    const user = UserModel.findByEmail(email);
    if (!user) {
      // Don't reveal if user exists or not for security
      return {
        message: 'If an account exists with this email, a password reset link has been sent'
      };
    }

    // Create reset token
    const resetToken = PasswordResetTokenModel.create(user.id);

    // TODO: Send email with reset link
    // For now, just log in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`Password reset token for ${email}: ${resetToken.token}`);
    }

    return {
      message: 'Password reset email sent successfully',
      // Only include in development
      ...(process.env.NODE_ENV === 'development' && { token: resetToken.token })
    };
  }

  /**
   * Reset password with token
   * @param {Object} data - Reset data
   * @param {string} data.token - Reset token
   * @param {string} data.password - New password
   * @returns {Object} Result
   */
  static async resetPassword(data) {
    const { token, password } = data;

    if (!token || !password) {
      throw { code: 1001, message: 'Token and password are required' };
    }

    // Find reset token
    const resetToken = PasswordResetTokenModel.findByToken(token);
    const tokenValidation = PasswordResetTokenModel.isValid(resetToken);

    if (!tokenValidation.valid) {
      throw { code: 1004, message: 'Invalid or expired reset token' };
    }

    // Get user
    const user = UserModel.findById(resetToken.user_id);
    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    // Hash new password
    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    // Update password
    UserModel.update(user.id, { password_hash });

    // Mark token as used
    PasswordResetTokenModel.markAsUsed(token);

    // Revoke all refresh tokens for security
    RefreshTokenModel.revokeAllByUserId(user.id);

    return {
      message: 'Password reset successfully'
    };
  }

  /**
   * Refresh access token using refresh token
   * @param {string} refresh_token - Refresh token
   * @returns {Object} New tokens
   */
  static async refreshToken(refresh_token) {
    if (!refresh_token) {
      throw { code: 2004, message: 'Refresh token required' };
    }

    // Find refresh token in database
    const refreshToken = RefreshTokenModel.findByToken(refresh_token);

    if (!refreshToken || !RefreshTokenModel.isValid(refreshToken)) {
      throw { code: 2004, message: 'Invalid or expired refresh token' };
    }

    // Get user
    const user = UserModel.findById(refreshToken.user_id);
    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    // Generate new tokens
    const tokens = this.generateTokens(user.id, {
      device_name: refreshToken.device_name,
      device_id: refreshToken.device_id
    });

    // Revoke old token
    RefreshTokenModel.revoke(refresh_token);

    return {
      user: UserModel.toPublic(user),
      tokens
    };
  }

  /**
   * Logout user
   * @param {string} user_id - User ID
   * @param {string} [refresh_token] - Specific refresh token to revoke
   * @returns {Object} Result
   */
  static async logout(user_id, refresh_token) {
    if (refresh_token) {
      // Revoke specific token
      RefreshTokenModel.revoke(refresh_token);
    } else {
      // Revoke all tokens for user
      RefreshTokenModel.revokeAllByUserId(user_id);
    }

    return {
      message: 'Logged out successfully'
    };
  }

  /**
   * Get current user info
   * @param {string} user_id - User ID
   * @returns {Object} User data
   */
  static getCurrentUser(user_id) {
    const user = UserModel.findById(user_id);

    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    return UserModel.toPublic(user);
  }

  /**
   * Generate access and refresh tokens
   * @param {string} user_id - User ID
   * @param {Object} [options] - Token options
   * @param {string} [options.device_name] - Device name
   * @param {string} [options.device_id] - Device ID
   * @param {boolean} [options.remember_me] - Remember me flag
   * @returns {Object} Tokens
   */
  static generateTokens(user_id, options = {}) {
    const payload = {
      user_id,
      iat: Date.now()
    };

    const access_token = generateAccessToken(payload);
    const refresh_token_str = generateRefreshToken(payload);

    // Save refresh token to database
    const expiresAt = new Date();
    if (options.remember_me) {
      expiresAt.setDate(expiresAt.getDate() + 7); // 7 days
    } else {
      expiresAt.setDate(expiresAt.getDate() + 1); // 1 day
    }

    RefreshTokenModel.create({
      user_id,
      token: refresh_token_str,
      device_name: options.device_name,
      device_id: options.device_id
    }, expiresAt);

    return {
      access_token,
      refresh_token: refresh_token_str,
      expires_in: 3600 // 1 hour in seconds
    };
  }

  /**
   * Clean up expired data (should be run periodically)
   */
  static cleanup() {
    const expiredCodes = VerificationCodeModel.deleteExpired();
    const expiredTokens = RefreshTokenModel.deleteExpired();
    const expiredResetTokens = PasswordResetTokenModel.deleteExpired();

    return {
      expiredCodes,
      expiredTokens,
      expiredResetTokens
    };
  }
}

module.exports = AuthService;

const jwt = require('jsonwebtoken');

// JWT configuration
const JWT_SECRET = process.env.JWT_SECRET || 'your-default-secret-change-in-production';
const JWT_ACCESS_EXPIRATION = process.env.JWT_ACCESS_EXPIRATION || '1h';
const JWT_REFRESH_EXPIRATION = process.env.JWT_REFRESH_EXPIRATION || '7d';
const JWT_RESET_EXPIRATION = process.env.JWT_RESET_EXPIRATION || '15m';

/**
 * Generate access token
 * @param {Object} payload - Token payload
 * @returns {string} Access token
 */
function generateAccessToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_ACCESS_EXPIRATION
  });
}

/**
 * Generate refresh token
 * @param {Object} payload - Token payload
 * @returns {string} Refresh token
 */
function generateRefreshToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRATION
  });
}

/**
 * Generate password reset token
 * @param {Object} payload - Token payload
 * @returns {string} Reset token
 */
function generateResetToken(payload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_RESET_EXPIRATION
  });
}

/**
 * Verify access token
 * @param {string} token - Access token
 * @returns {Object} Decoded payload
 * @throws {Error} If token is invalid
 */
function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Verify refresh token
 * @param {string} token - Refresh token
 * @returns {Object} Decoded payload
 * @throws {Error} If token is invalid
 */
function verifyRefreshToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Verify reset token
 * @param {string} token - Reset token
 * @returns {Object} Decoded payload
 * @throws {Error} If token is invalid
 */
function verifyResetToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Decode token without verification (useful for getting token info)
 * @param {string} token - Token string
 * @returns {Object|null} Decoded payload or null
 */
function decodeToken(token) {
  try {
    return jwt.decode(token);
  } catch (error) {
    return null;
  }
}

/**
 * Get token expiration time
 * @param {string} token - Token string
 * @returns {Date|null} Expiration date or null
 */
function getTokenExpiration(token) {
  const decoded = decodeToken(token);
  if (!decoded || !decoded.exp) {
    return null;
  }
  return new Date(decoded.exp * 1000);
}

/**
 * Check if token is expired
 * @param {string} token - Token string
 * @returns {boolean} True if expired, false otherwise
 */
function isTokenExpired(token) {
  const expiration = getTokenExpiration(token);
  if (!expiration) {
    return true;
  }
  return expiration < new Date();
}

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  generateResetToken,
  verifyAccessToken,
  verifyRefreshToken,
  verifyResetToken,
  decodeToken,
  getTokenExpiration,
  isTokenExpired
};

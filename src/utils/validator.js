/**
 * Validation Utility
 * Provides various validation functions for user input
 */

/**
 * Validate username
 * @param {string} username - Username to validate
 * @returns {Object} Validation result {valid: boolean, message?: string}
 */
function validateUsername(username) {
  if (!username) {
    return { valid: false, message: 'Username is required' };
  }

  if (typeof username !== 'string') {
    return { valid: false, message: 'Username must be a string' };
  }

  if (username.length < 3) {
    return { valid: false, message: 'Username must be at least 3 characters' };
  }

  if (username.length > 50) {
    return { valid: false, message: 'Username must not exceed 50 characters' };
  }

  // Allow alphanumeric, underscore, and hyphen
  const usernameRegex = /^[a-zA-Z0-9_-]+$/;
  if (!usernameRegex.test(username)) {
    return { valid: false, message: 'Username can only contain letters, numbers, underscores, and hyphens' };
  }

  return { valid: true };
}

/**
 * Validate email address
 * @param {string} email - Email to validate
 * @returns {Object} Validation result
 */
function validateEmail(email) {
  if (!email) {
    return { valid: false, message: 'Email is required' };
  }

  if (typeof email !== 'string') {
    return { valid: false, message: 'Email must be a string' };
  }

  // Basic email regex
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return { valid: false, message: 'Invalid email format' };
  }

  if (email.length > 254) {
    return { valid: false, message: 'Email must not exceed 254 characters' };
  }

  return { valid: true };
}

/**
 * Validate phone number
 * @param {string} phone - Phone number to validate
 * @returns {Object} Validation result
 */
function validatePhone(phone) {
  if (!phone) {
    return { valid: false, message: 'Phone number is required' };
  }

  if (typeof phone !== 'string') {
    return { valid: false, message: 'Phone number must be a string' };
  }

  // Remove any non-digit characters
  const digits = phone.replace(/\D/g, '');

  if (digits.length < 10 || digits.length > 15) {
    return { valid: false, message: 'Phone number must be between 10 and 15 digits' };
  }

  return { valid: true };
}

/**
 * Validate password strength
 * @param {string} password - Password to validate
 * @param {Object} options - Validation options
 * @param {number} [options.minLength=8] - Minimum length
 * @param {boolean} [options.requireUppercase=true] - Require uppercase letter
 * @param {boolean} [options.requireLowercase=true] - Require lowercase letter
 * @param {boolean} [options.requireNumber=true] - Require number
 * @param {boolean} [options.requireSpecial=false] - Require special character
 * @returns {Object} Validation result
 */
function validatePassword(password, options = {}) {
  const {
    minLength = 8,
    requireUppercase = true,
    requireLowercase = true,
    requireNumber = true,
    requireSpecial = false
  } = options;

  if (!password) {
    return { valid: false, message: 'Password is required' };
  }

  if (typeof password !== 'string') {
    return { valid: false, message: 'Password must be a string' };
  }

  if (password.length < minLength) {
    return { valid: false, message: `Password must be at least ${minLength} characters` };
  }

  if (password.length > 128) {
    return { valid: false, message: 'Password must not exceed 128 characters' };
  }

  if (requireUppercase && !/[A-Z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one uppercase letter' };
  }

  if (requireLowercase && !/[a-z]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one lowercase letter' };
  }

  if (requireNumber && !/\d/.test(password)) {
    return { valid: false, message: 'Password must contain at least one number' };
  }

  if (requireSpecial && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    return { valid: false, message: 'Password must contain at least one special character' };
  }

  return { valid: true };
}

/**
 * Calculate password strength score
 * @param {string} password - Password to evaluate
 * @returns {Object} Strength info {score: number, level: string, suggestions: string[]}
 */
function getPasswordStrength(password) {
  let score = 0;
  const suggestions = [];

  if (!password) {
    return { score: 0, level: 'none', suggestions: ['Password is required'] };
  }

  // Length bonus
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;

  // Character variety
  if (/[a-z]/.test(password)) score += 1;
  else suggestions.push('Add lowercase letters');

  if (/[A-Z]/.test(password)) score += 1;
  else suggestions.push('Add uppercase letters');

  if (/\d/.test(password)) score += 1;
  else suggestions.push('Add numbers');

  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score += 1;
  else suggestions.push('Add special characters');

  // Determine level
  let level = 'weak';
  if (score >= 4) level = 'medium';
  if (score >= 6) level = 'strong';

  return { score, level, suggestions };
}

/**
 * Validate verification code
 * @param {string} code - Verification code to validate
 * @param {number} [length=6] - Expected length
 * @returns {Object} Validation result
 */
function validateVerificationCode(code, length = 6) {
  if (!code) {
    return { valid: false, message: 'Verification code is required' };
  }

  if (typeof code !== 'string') {
    return { valid: false, message: 'Verification code must be a string' };
  }

  if (code.length !== length) {
    return { valid: false, message: `Verification code must be ${length} digits` };
  }

  if (!/^\d+$/.test(code)) {
    return { valid: false, message: 'Verification code must contain only digits' };
  }

  return { valid: true };
}

/**
 * Validate token string
 * @param {string} token - Token to validate
 * @returns {Object} Validation result
 */
function validateToken(token) {
  if (!token) {
    return { valid: false, message: 'Token is required' };
  }

  if (typeof token !== 'string') {
    return { valid: false, message: 'Token must be a string' };
  }

  if (token.length < 10) {
    return { valid: false, message: 'Invalid token format' };
  }

  return { valid: true };
}

/**
 * Validate device info
 * @param {Object} deviceInfo - Device information
 * @returns {Object} Validation result
 */
function validateDeviceInfo(deviceInfo = {}) {
  const errors = [];

  if (deviceInfo.device_name && typeof deviceInfo.device_name !== 'string') {
    errors.push('Device name must be a string');
  }

  if (deviceInfo.device_id && typeof deviceInfo.device_id !== 'string') {
    errors.push('Device ID must be a string');
  }

  if (errors.length > 0) {
    return { valid: false, message: errors.join(', ') };
  }

  return { valid: true };
}

/**
 * Validate identifier (username or email)
 * @param {string} identifier - Identifier to validate
 * @returns {Object} Validation result
 */
function validateIdentifier(identifier) {
  if (!identifier) {
    return { valid: false, message: 'Username or email is required' };
  }

  if (typeof identifier !== 'string') {
    return { valid: false, message: 'Identifier must be a string' };
  }

  if (identifier.includes('@')) {
    return validateEmail(identifier);
  }

  return validateUsername(identifier);
}

/**
 * Validate registration data
 * @param {Object} data - Registration data
 * @returns {Object} Validation result
 */
function validateRegistration(data) {
  const { username, password, email, phone } = data;

  const errors = [];

  // Username is required
  const usernameResult = validateUsername(username);
  if (!usernameResult.valid) {
    errors.push(usernameResult.message);
  }

  // Password is required
  const passwordResult = validatePassword(password);
  if (!passwordResult.valid) {
    errors.push(passwordResult.message);
  }

  // Email is optional but if provided, must be valid
  if (email && email.trim() !== '') {
    const emailResult = validateEmail(email);
    if (!emailResult.valid) {
      errors.push(emailResult.message);
    }
  }

  // Phone is optional but if provided, must be valid
  if (phone && phone.trim() !== '') {
    const phoneResult = validatePhone(phone);
    if (!phoneResult.valid) {
      errors.push(phoneResult.message);
    }
  }

  // At least email or phone should be provided
  if (!email && !phone) {
    errors.push('Either email or phone is required');
  }

  if (errors.length > 0) {
    return { valid: false, message: errors.join(', ') };
  }

  return { valid: true };
}

/**
 * Validate login data
 * @param {Object} data - Login data
 * @returns {Object} Validation result
 */
function validateLogin(data) {
  const { identifier, password } = data;

  const errors = [];

  const identifierResult = validateIdentifier(identifier);
  if (!identifierResult.valid) {
    errors.push(identifierResult.message);
  }

  if (!password || password.length === 0) {
    errors.push('Password is required');
  }

  if (errors.length > 0) {
    return { valid: false, message: errors.join(', ') };
  }

  return { valid: true };
}

/**
 * Validate change password data
 * @param {Object} data - Change password data
 * @returns {Object} Validation result
 */
function validateChangePassword(data) {
  const { old_password, new_password } = data;

  const errors = [];

  if (!old_password || old_password.length === 0) {
    errors.push('Current password is required');
  }

  const passwordResult = validatePassword(new_password);
  if (!passwordResult.valid) {
    errors.push(passwordResult.message);
  }

  if (old_password && new_password && old_password === new_password) {
    errors.push('New password must be different from current password');
  }

  if (errors.length > 0) {
    return { valid: false, message: errors.join(', ') };
  }

  return { valid: true };
}

/**
 * Sanitize user input (remove potentially dangerous characters)
 * @param {string} input - Input to sanitize
 * @returns {string} Sanitized input
 */
function sanitizeInput(input) {
  if (typeof input !== 'string') {
    return input;
  }
  return input.trim().replace(/[<>]/g, '');
}

/**
 * Express middleware for request validation
 * @param {Function} validator - Validation function to use
 */
function validateRequest(validator) {
  return (req, res, next) => {
    const result = validator(req.body);
    if (!result.valid) {
      return res.status(400).json({
        success: false,
        message: result.message,
        error: {
          code: 1001,
          details: result.message
        }
      });
    }
    next();
  };
}

module.exports = {
  validateUsername,
  validateEmail,
  validatePhone,
  validatePassword,
  getPasswordStrength,
  validateVerificationCode,
  validateToken,
  validateDeviceInfo,
  validateIdentifier,
  validateRegistration,
  validateLogin,
  validateChangePassword,
  sanitizeInput,
  validateRequest
};

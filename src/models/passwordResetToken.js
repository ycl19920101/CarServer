const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * Password Reset Token Model
 * Handles password reset tokens
 */
class PasswordResetTokenModel {
  /**
   * Create a new password reset token
   * @param {string} user_id - User ID
   * @param {number} expires_in_minutes - Expiration time in minutes
   * @returns {Object} Created password reset token
   */
  static create(user_id, expires_in_minutes = 15) {
    const db = getDatabase();

    // Mark all existing tokens for this user as used
    db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE user_id = ? AND used = 0').run(user_id);

    const expiresAt = new Date(Date.now() + expires_in_minutes * 60 * 1000).toISOString();
    const token = uuidv4() + '-' + Date.now().toString(36);

    const resetToken = {
      token: token,
      user_id: user_id,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
      used: false
    };

    const stmt = db.prepare(`
      INSERT INTO password_reset_tokens (token, user_id, expires_at, created_at, used)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(
      resetToken.token,
      resetToken.user_id,
      resetToken.expires_at,
      resetToken.created_at,
      resetToken.used ? 1 : 0
    );

    return resetToken;
  }

  /**
   * Find password reset token by token string
   * @param {string} token - Token string
   * @returns {Object|null} Password reset token or null
   */
  static findByToken(token) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM password_reset_tokens WHERE token = ?');
    const result = stmt.get(token);

    if (!result) return null;

    // Convert boolean
    result.used = result.used === 1;

    return result;
  }

  /**
   * Mark password reset token as used
   * @param {string} token - Token string
   * @returns {boolean} Success status
   */
  static markAsUsed(token) {
    const db = getDatabase();
    const stmt = db.prepare('UPDATE password_reset_tokens SET used = 1 WHERE token = ?');
    const result = stmt.run(token);
    return result.changes > 0;
  }

  /**
   * Delete expired tokens
   * @returns {number} Number of tokens deleted
   */
  static deleteExpired() {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM password_reset_tokens WHERE expires_at < ?');
    const result = stmt.run(new Date().toISOString());
    return result.changes;
  }

  /**
   * Check if token is valid
   * @param {Object} token - Token object
   * @returns {Object} Validation result {valid: boolean, message?: string}
   */
  static isValid(token) {
    if (!token) {
      return { valid: false, message: 'Invalid reset token' };
    }

    if (token.used) {
      return { valid: false, message: 'Reset token already used' };
    }

    if (new Date(token.expires_at) < new Date()) {
      return { valid: false, message: 'Reset token expired' };
    }

    return { valid: true };
  }
}

module.exports = PasswordResetTokenModel;

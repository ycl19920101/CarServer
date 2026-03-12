const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * Refresh Token Model
 * Handles refresh token storage and validation
 */
class RefreshTokenModel {
  /**
   * Create a new refresh token
   * @param {Object} tokenData - Token data
   * @param {string} tokenData.user_id - User ID
   * @param {string} tokenData.token - Token string
   * @param {string} [tokenData.device_name] - Device name
   * @param {string} [tokenData.device_id] - Device ID
   * @param {string} expires_at - Expiration date
   * @returns {Object} Created refresh token
   */
  static create(tokenData, expires_at) {
    const db = getDatabase();

    const refreshToken = {
      id: uuidv4(),
      user_id: tokenData.user_id,
      token: tokenData.token,
      device_name: tokenData.device_name || null,
      device_id: tokenData.device_id || null,
      expires_at: expires_at instanceof Date ? expires_at.toISOString() : expires_at,
      created_at: new Date().toISOString(),
      last_used_at: new Date().toISOString(),
      is_revoked: false
    };

    const stmt = db.prepare(`
      INSERT INTO refresh_tokens (id, user_id, token, device_name, device_id, expires_at, created_at, last_used_at, is_revoked)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      refreshToken.id,
      refreshToken.user_id,
      refreshToken.token,
      refreshToken.device_name,
      refreshToken.device_id,
      refreshToken.expires_at,
      refreshToken.created_at,
      refreshToken.last_used_at,
      refreshToken.is_revoked ? 1 : 0
    );

    return refreshToken;
  }

  /**
   * Find refresh token by token string
   * @param {string} token - Token string
   * @returns {Object|null} Refresh token or null
   */
  static findByToken(token) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM refresh_tokens WHERE token = ?');
    const result = stmt.get(token);

    if (!result) return null;

    // Convert boolean
    result.is_revoked = result.is_revoked === 1;

    return result;
  }

  /**
   * Find all refresh tokens for a user
   * @param {string} user_id - User ID
   * @returns {Array} Array of refresh tokens
   */
  static findByUserId(user_id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM refresh_tokens WHERE user_id = ? ORDER BY created_at DESC');
    const results = stmt.all(user_id);

    return results.map(t => ({ ...t, is_revoked: t.is_revoked === 1 }));
  }

  /**
   * Update last used timestamp
   * @param {string} token - Token string
   */
  static updateLastUsed(token) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE refresh_tokens SET last_used_at = ? WHERE token = ?
    `);
    stmt.run(new Date().toISOString(), token);
  }

  /**
   * Revoke a refresh token
   * @param {string} token - Token string
   * @returns {boolean} Success status
   */
  static revoke(token) {
    const db = getDatabase();
    const stmt = db.prepare('UPDATE refresh_tokens SET is_revoked = 1 WHERE token = ?');
    const result = stmt.run(token);
    return result.changes > 0;
  }

  /**
   * Revoke all refresh tokens for a user
   * @param {string} user_id - User ID
   * @returns {number} Number of tokens revoked
   */
  static revokeAllByUserId(user_id) {
    const db = getDatabase();
    const stmt = db.prepare('UPDATE refresh_tokens SET is_revoked = 1 WHERE user_id = ?');
    const result = stmt.run(user_id);
    return result.changes;
  }

  /**
   * Delete expired tokens
   * @returns {number} Number of tokens deleted
   */
  static deleteExpired() {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM refresh_tokens WHERE expires_at < ?');
    const result = stmt.run(new Date().toISOString());
    return result.changes;
  }

  /**
   * Check if token is valid
   * @param {Object} token - Token object
   * @returns {boolean} Valid status
   */
  static isValid(token) {
    if (!token) return false;
    if (token.is_revoked) return false;
    if (new Date(token.expires_at) < new Date()) return false;
    return true;
  }
}

module.exports = RefreshTokenModel;

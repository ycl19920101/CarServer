const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * Verification Code Model
 * Handles SMS verification codes
 */
class VerificationCodeModel {
  /**
   * Create a new verification code
   * @param {Object} codeData - Code data
   * @param {string} codeData.phone - Phone number
   * @param {string} codeData.code - Verification code
   * @param {string} codeData.type - Code type (register, login, reset)
   * @param {number} expires_in_minutes - Expiration time in minutes
   * @returns {Object} Created verification code
   */
  static create(codeData, expires_in_minutes = 5) {
    const db = getDatabase();

    // Mark all existing codes for this phone as used
    db.prepare('UPDATE verification_codes SET used = 1 WHERE phone = ? AND used = 0').run(codeData.phone);

    const expiresAt = new Date(Date.now() + expires_in_minutes * 60 * 1000).toISOString();

    const verificationCode = {
      id: uuidv4(),
      phone: codeData.phone,
      code: codeData.code,
      type: codeData.type,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
      used: false
    };

    const stmt = db.prepare(`
      INSERT INTO verification_codes (id, phone, code, type, expires_at, created_at, used)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      verificationCode.id,
      verificationCode.phone,
      verificationCode.code,
      verificationCode.type,
      verificationCode.expires_at,
      verificationCode.created_at,
      verificationCode.used ? 1 : 0
    );

    return verificationCode;
  }

  /**
   * Find verification code by phone and code
   * @param {string} phone - Phone number
   * @param {string} code - Verification code
   * @returns {Object|null} Verification code or null
   */
  static findByPhoneAndCode(phone, code) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM verification_codes
      WHERE phone = ? AND code = ? AND used = 0
      ORDER BY created_at DESC LIMIT 1
    `);
    const result = stmt.get(phone, code);

    if (!result) return null;

    // Convert boolean
    result.used = result.used === 1;

    return result;
  }

  /**
   * Mark verification code as used
   * @param {string} id - Code ID
   * @returns {boolean} Success status
   */
  static markAsUsed(id) {
    const db = getDatabase();
    const stmt = db.prepare('UPDATE verification_codes SET used = 1 WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Delete expired codes
   * @returns {number} Number of codes deleted
   */
  static deleteExpired() {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM verification_codes WHERE expires_at < ?');
    const result = stmt.run(new Date().toISOString());
    return result.changes;
  }

  /**
   * Check if code is valid
   * @param {Object} code - Code object
   * @returns {Object} Validation result {valid: boolean, message?: string}
   */
  static isValid(code) {
    if (!code) {
      return { valid: false, message: 'Invalid verification code' };
    }

    if (code.used) {
      return { valid: false, message: 'Verification code already used' };
    }

    if (new Date(code.expires_at) < new Date()) {
      return { valid: false, message: 'Verification code expired' };
    }

    return { valid: true };
  }
}

module.exports = VerificationCodeModel;

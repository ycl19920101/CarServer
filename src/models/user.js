const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * User Model
 * Handles all database operations for users
 */
class UserModel {
  /**
   * Create a new user
   * @param {Object} userData - User data
   * @param {string} userData.username - Username
   * @param {string} userData.password_hash - Hashed password
   * @param {string} [userData.email] - Email (optional)
   * @param {string} [userData.phone] - Phone number (optional)
   * @returns {Object} Created user
   */
  static create(userData) {
    const db = getDatabase();

    const user = {
      id: uuidv4(),
      username: userData.username,
      email: userData.email || null,
      phone: userData.phone || null,
      password_hash: userData.password_hash,
      avatar: userData.avatar || null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      last_login_at: null
    };

    const stmt = db.prepare(`
      INSERT INTO users (id, username, email, phone, password_hash, avatar, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        user.id,
        user.username,
        user.email,
        user.phone,
        user.password_hash,
        user.avatar,
        user.created_at,
        user.updated_at
      );
      return user;
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        if (error.message.includes('username')) {
          throw new Error('Username already exists');
        }
        if (error.message.includes('email')) {
          throw new Error('Email already exists');
        }
        if (error.message.includes('phone')) {
          throw new Error('Phone already exists');
        }
      }
      throw error;
    }
  }

  /**
   * Find user by ID
   * @param {string} id - User ID
   * @returns {Object|null} User or null
   */
  static findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
    return stmt.get(id) || null;
  }

  /**
   * Find user by username
   * @param {string} username - Username
   * @returns {Object|null} User or null
   */
  static findByUsername(username) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    return stmt.get(username) || null;
  }

  /**
   * Find user by email
   * @param {string} email - Email address
   * @returns {Object|null} User or null
   */
  static findByEmail(email) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
    return stmt.get(email) || null;
  }

  /**
   * Find user by phone
   * @param {string} phone - Phone number
   * @returns {Object|null} User or null
   */
  static findByPhone(phone) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM users WHERE phone = ?');
    return stmt.get(phone) || null;
  }

  /**
   * Find user by username or email
   * @param {string} identifier - Username or email
   * @returns {Object|null} User or null
   */
  static findByUsernameOrEmail(identifier) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM users WHERE username = ? OR email = ?
    `);
    return stmt.get(identifier, identifier) || null;
  }

  /**
   * Update user data
   * @param {string} id - User ID
   * @param {Object} updates - Fields to update
   * @returns {Object|null} Updated user or null
   */
  static update(id, updates) {
    const db = getDatabase();

    const allowedFields = ['username', 'email', 'phone', 'password_hash', 'avatar'];
    const fields = [];
    const values = [];

    for (const [key, value] of Object.entries(updates)) {
      if (allowedFields.includes(key)) {
        fields.push(`${key} = ?`);
        values.push(value);
      }
    }

    if (fields.length === 0) {
      return this.findById(id);
    }

    values.push(id);

    const stmt = db.prepare(`
      UPDATE users SET ${fields.join(', ')} WHERE id = ?
    `);

    stmt.run(...values);

    return this.findById(id);
  }

  /**
   * Update last login timestamp
   * @param {string} id - User ID
   */
  static updateLastLogin(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE users SET last_login_at = ? WHERE id = ?
    `);
    stmt.run(new Date().toISOString(), id);
  }

  /**
   * Delete user by ID
   * @param {string} id - User ID
   * @returns {boolean} Success status
   */
  static delete(id) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM users WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Get user public data (without password hash)
   * @param {Object} user - User object
   * @returns {Object} User public data
   */
  static toPublic(user) {
    if (!user) return null;
    const { password_hash, ...publicUser } = user;
    return publicUser;
  }
}

module.exports = UserModel;

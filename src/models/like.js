const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * Like Model
 * Handles all database operations for likes
 * Supports both posts and comments
 */
class LikeModel {
  /**
   * Target types
   */
  static TARGET_TYPES = {
    POST: 'post',
    COMMENT: 'comment'
  };

  /**
   * Create a new like
   * @param {Object} likeData - Like data
   * @returns {Object} Created like
   */
  static create(likeData) {
    const db = getDatabase();

    const like = {
      id: uuidv4(),
      user_id: likeData.user_id,
      target_type: likeData.target_type,
      target_id: likeData.target_id,
      created_at: new Date().toISOString()
    };

    const stmt = db.prepare(`
      INSERT INTO likes (id, user_id, target_type, target_id, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        like.id,
        like.user_id,
        like.target_type,
        like.target_id,
        like.created_at
      );
      return like;
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        return null; // Already liked
      }
      throw error;
    }
  }

  /**
   * Delete a like
   * @param {string} userId - User ID
   * @param {string} targetType - Target type ('post' or 'comment')
   * @param {string} targetId - Target ID
   * @returns {boolean} Success status
   */
  static delete(userId, targetType, targetId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      DELETE FROM likes
      WHERE user_id = ? AND target_type = ? AND target_id = ?
    `);
    const result = stmt.run(userId, targetType, targetId);
    return result.changes > 0;
  }

  /**
   * Toggle like status
   * @param {Object} likeData - Like data
   * @returns {Object} Result with liked status
   */
  static toggle(likeData) {
    const db = getDatabase();

    // Check if already liked
    const existingLike = this.findByUserAndTarget(
      likeData.user_id,
      likeData.target_type,
      likeData.target_id
    );

    if (existingLike) {
      // Unlike
      this.delete(likeData.user_id, likeData.target_type, likeData.target_id);
      return { liked: false, like: null };
    } else {
      // Like
      const like = this.create(likeData);
      return { liked: true, like };
    }
  }

  /**
   * Find like by user and target
   * @param {string} userId - User ID
   * @param {string} targetType - Target type
   * @param {string} targetId - Target ID
   * @returns {Object|null} Like or null
   */
  static findByUserAndTarget(userId, targetType, targetId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM likes
      WHERE user_id = ? AND target_type = ? AND target_id = ?
    `);
    return stmt.get(userId, targetType, targetId) || null;
  }

  /**
   * Check if user has liked a target
   * @param {string} userId - User ID
   * @param {string} targetType - Target type
   * @param {string} targetId - Target ID
   * @returns {boolean} Whether user has liked
   */
  static hasLiked(userId, targetType, targetId) {
    return this.findByUserAndTarget(userId, targetType, targetId) !== null;
  }

  /**
   * Get like count for a target
   * @param {string} targetType - Target type
   * @param {string} targetId - Target ID
   * @returns {number} Like count
   */
  static getLikeCount(targetType, targetId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT COUNT(*) as count FROM likes
      WHERE target_type = ? AND target_id = ?
    `);
    const result = stmt.get(targetType, targetId);
    return result.count;
  }

  /**
   * Get like status for multiple targets by a user
   * @param {string} userId - User ID
   * @param {string} targetType - Target type
   * @param {Array} targetIds - Array of target IDs
   * @returns {Object} Map of target_id to liked status
   */
  static getLikeStatusForTargets(userId, targetType, targetIds) {
    if (!targetIds || targetIds.length === 0) {
      return {};
    }

    const db = getDatabase();
    const placeholders = targetIds.map(() => '?').join(',');
    const stmt = db.prepare(`
      SELECT target_id FROM likes
      WHERE user_id = ? AND target_type = ? AND target_id IN (${placeholders})
    `);

    const results = stmt.all(userId, targetType, ...targetIds);

    const likeMap = {};
    targetIds.forEach(id => {
      likeMap[id] = false;
    });
    results.forEach(row => {
      likeMap[row.target_id] = true;
    });

    return likeMap;
  }

  /**
   * Delete all likes for a target (used when target is deleted)
   * @param {string} targetType - Target type
   * @param {string} targetId - Target ID
   * @returns {number} Number of deleted likes
   */
  static deleteByTarget(targetType, targetId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      DELETE FROM likes WHERE target_type = ? AND target_id = ?
    `);
    const result = stmt.run(targetType, targetId);
    return result.changes;
  }
}

module.exports = LikeModel;

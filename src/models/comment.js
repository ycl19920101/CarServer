const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * Comment Model
 * Handles all database operations for comments
 */
class CommentModel {
  /**
   * Create a new comment
   * @param {Object} commentData - Comment data
   * @returns {Object} Created comment
   */
  static create(commentData) {
    const db = getDatabase();

    const comment = {
      id: uuidv4(),
      post_id: commentData.post_id,
      user_id: commentData.user_id,
      parent_id: commentData.parent_id || null,
      reply_to_user_id: commentData.reply_to_user_id || null,
      content: commentData.content,
      like_count: 0,
      status: commentData.status || 'published',
      created_at: new Date().toISOString(),
      deleted_at: null
    };

    const stmt = db.prepare(`
      INSERT INTO comments (id, post_id, user_id, parent_id, reply_to_user_id, content, like_count, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      comment.id,
      comment.post_id,
      comment.user_id,
      comment.parent_id,
      comment.reply_to_user_id,
      comment.content,
      comment.like_count,
      comment.status,
      comment.created_at
    );

    return comment;
  }

  /**
   * Find comment by ID
   * @param {string} id - Comment ID
   * @returns {Object|null} Comment or null
   */
  static findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM comments WHERE id = ? AND deleted_at IS NULL');
    return stmt.get(id) || null;
  }

  /**
   * Find all comments for a post (top-level only)
   * @param {string} postId - Post ID
   * @param {Object} options - Query options
   * @returns {Object} Comments and total count
   */
  static findByPostId(postId, options = {}) {
    const db = getDatabase();
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    // Get top-level comments (parent_id is null)
    const commentsStmt = db.prepare(`
      SELECT * FROM comments
      WHERE post_id = ? AND parent_id IS NULL AND deleted_at IS NULL AND status = 'published'
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `);
    const comments = commentsStmt.all(postId, limit, offset);

    // Get total count
    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM comments
      WHERE post_id = ? AND parent_id IS NULL AND deleted_at IS NULL AND status = 'published'
    `);
    const countResult = countStmt.get(postId);

    return {
      comments,
      total: countResult.total,
      hasMore: offset + comments.length < countResult.total
    };
  }

  /**
   * Find replies to a comment
   * @param {string} parentId - Parent comment ID
   * @param {Object} options - Query options
   * @returns {Array} Replies
   */
  static findReplies(parentId, options = {}) {
    const db = getDatabase();
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    const stmt = db.prepare(`
      SELECT * FROM comments
      WHERE parent_id = ? AND deleted_at IS NULL AND status = 'published'
      ORDER BY created_at ASC
      LIMIT ? OFFSET ?
    `);

    return stmt.all(parentId, limit, offset);
  }

  /**
   * Soft delete comment
   * @param {string} id - Comment ID
   * @returns {boolean} Success status
   */
  static delete(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE comments SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL
    `);
    const result = stmt.run(new Date().toISOString(), id);
    return result.changes > 0;
  }

  /**
   * Increment like count
   * @param {string} id - Comment ID
   */
  static incrementLikeCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE comments SET like_count = like_count + 1 WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Decrement like count
   * @param {string} id - Comment ID
   */
  static decrementLikeCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE comments SET like_count = MAX(0, like_count - 1) WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Get comment with author info
   * @param {string} id - Comment ID
   * @returns {Object|null} Comment with author info
   */
  static findByIdWithAuthor(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT c.*, u.username as author_name, u.avatar as author_avatar
      FROM comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.id = ? AND c.deleted_at IS NULL
    `);
    return stmt.get(id) || null;
  }

  /**
   * Get all comments for a post with author info
   * @param {string} postId - Post ID
   * @param {Object} options - Query options
   * @returns {Object} Comments with author info and total count
   */
  static findByPostIdWithAuthor(postId, options = {}) {
    const db = getDatabase();
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    // Get top-level comments with author info
    const commentsStmt = db.prepare(`
      SELECT c.*, u.username as author_name, u.avatar as author_avatar
      FROM comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ? AND c.parent_id IS NULL AND c.deleted_at IS NULL AND c.status = 'published'
      ORDER BY c.created_at DESC
      LIMIT ? OFFSET ?
    `);
    const comments = commentsStmt.all(postId, limit, offset);

    // Get total count
    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM comments
      WHERE post_id = ? AND parent_id IS NULL AND deleted_at IS NULL AND status = 'published'
    `);
    const countResult = countStmt.get(postId);

    return {
      comments,
      total: countResult.total,
      hasMore: offset + comments.length < countResult.total
    };
  }

  /**
   * Get replies with author info
   * @param {string} parentId - Parent comment ID
   * @param {Object} options - Query options
   * @returns {Array} Replies with author info
   */
  static findRepliesWithAuthor(parentId, options = {}) {
    const db = getDatabase();
    const limit = options.limit || 50;
    const offset = options.offset || 0;

    const stmt = db.prepare(`
      SELECT c.*, u.username as author_name, u.avatar as author_avatar,
             ru.username as reply_to_user_name
      FROM comments c
      LEFT JOIN users u ON c.user_id = u.id
      LEFT JOIN users ru ON c.reply_to_user_id = ru.id
      WHERE c.parent_id = ? AND c.deleted_at IS NULL AND c.status = 'published'
      ORDER BY c.created_at ASC
      LIMIT ? OFFSET ?
    `);

    return stmt.all(parentId, limit, offset);
  }

  /**
   * Count all comments for a post (including replies)
   * @param {string} postId - Post ID
   * @returns {number} Total count
   */
  static countByPostId(postId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT COUNT(*) as total FROM comments
      WHERE post_id = ? AND deleted_at IS NULL AND status = 'published'
    `);
    const result = stmt.get(postId);
    return result.total;
  }
}

module.exports = CommentModel;

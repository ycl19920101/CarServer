const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * Post Model
 * Handles all database operations for posts
 */
class PostModel {
  /**
   * Create a new post
   * @param {Object} postData - Post data
   * @returns {Object} Created post
   */
  static create(postData) {
    const db = getDatabase();

    const post = {
      id: uuidv4(),
      user_id: postData.user_id,
      title: postData.title,
      content: postData.content,
      status: postData.status || 'published',
      view_count: 0,
      like_count: 0,
      comment_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null
    };

    const stmt = db.prepare(`
      INSERT INTO posts (id, user_id, title, content, status, view_count, like_count, comment_count, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      post.id,
      post.user_id,
      post.title,
      post.content,
      post.status,
      post.view_count,
      post.like_count,
      post.comment_count,
      post.created_at,
      post.updated_at
    );

    return post;
  }

  /**
   * Find post by ID
   * @param {string} id - Post ID
   * @returns {Object|null} Post or null
   */
  static findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM posts WHERE id = ? AND deleted_at IS NULL');
    return stmt.get(id) || null;
  }

  /**
   * Find posts by user ID
   * @param {string} userId - User ID
   * @param {Object} options - Query options
   * @returns {Array} Posts
   */
  static findByUserId(userId, options = {}) {
    const db = getDatabase();
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    const stmt = db.prepare(`
      SELECT * FROM posts
      WHERE user_id = ? AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `);

    return stmt.all(userId, limit, offset);
  }

  /**
   * Get all posts with pagination
   * @param {Object} options - Query options
   * @returns {Object} Posts and total count
   */
  static findAll(options = {}) {
    const db = getDatabase();
    const limit = options.limit || 20;
    const offset = options.offset || 0;
    const status = options.status || 'published';

    // Get posts
    const postsStmt = db.prepare(`
      SELECT * FROM posts
      WHERE status = ? AND deleted_at IS NULL
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `);
    const posts = postsStmt.all(status, limit, offset);

    // Get total count
    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM posts
      WHERE status = ? AND deleted_at IS NULL
    `);
    const countResult = countStmt.get(status);

    return {
      posts,
      total: countResult.total,
      hasMore: offset + posts.length < countResult.total
    };
  }

  /**
   * Update post
   * @param {string} id - Post ID
   * @param {Object} updates - Fields to update
   * @returns {Object|null} Updated post or null
   */
  static update(id, updates) {
    const db = getDatabase();

    const allowedFields = ['title', 'content', 'status'];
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
      UPDATE posts SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL
    `);

    stmt.run(...values);

    return this.findById(id);
  }

  /**
   * Soft delete post
   * @param {string} id - Post ID
   * @returns {boolean} Success status
   */
  static delete(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE posts SET deleted_at = ? WHERE id = ? AND deleted_at IS NULL
    `);
    const result = stmt.run(new Date().toISOString(), id);
    return result.changes > 0;
  }

  /**
   * Increment view count
   * @param {string} id - Post ID
   */
  static incrementViewCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE posts SET view_count = view_count + 1 WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Increment like count
   * @param {string} id - Post ID
   */
  static incrementLikeCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE posts SET like_count = like_count + 1 WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Decrement like count
   * @param {string} id - Post ID
   */
  static decrementLikeCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE posts SET like_count = MAX(0, like_count - 1) WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Increment comment count
   * @param {string} id - Post ID
   */
  static incrementCommentCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE posts SET comment_count = comment_count + 1 WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Decrement comment count
   * @param {string} id - Post ID
   */
  static decrementCommentCount(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE posts SET comment_count = MAX(0, comment_count - 1) WHERE id = ?
    `);
    stmt.run(id);
  }

  /**
   * Get post with author info
   * @param {string} id - Post ID
   * @returns {Object|null} Post with author info
   */
  static findByIdWithAuthor(id) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT p.*, u.username as author_name, u.avatar as author_avatar
      FROM posts p
      LEFT JOIN users u ON p.user_id = u.id
      WHERE p.id = ? AND p.deleted_at IS NULL
    `);
    return stmt.get(id) || null;
  }

  /**
   * Get all posts with author info
   * @param {Object} options - Query options
   * @returns {Object} Posts with author info and total count
   */
  static findAllWithAuthor(options = {}) {
    const db = getDatabase();
    const limit = options.limit || 20;
    const offset = options.offset || 0;
    const status = options.status || 'published';

    // Get posts with author info
    const postsStmt = db.prepare(`
      SELECT p.*, u.username as author_name, u.avatar as author_avatar
      FROM posts p
      LEFT JOIN users u ON p.user_id = u.id
      WHERE p.status = ? AND p.deleted_at IS NULL
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `);
    const posts = postsStmt.all(status, limit, offset);

    // Get total count
    const countStmt = db.prepare(`
      SELECT COUNT(*) as total FROM posts
      WHERE status = ? AND deleted_at IS NULL
    `);
    const countResult = countStmt.get(status);

    return {
      posts,
      total: countResult.total,
      hasMore: offset + posts.length < countResult.total
    };
  }
}

module.exports = PostModel;

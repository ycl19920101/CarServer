const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * PostMedia Model
 * Handles all database operations for post media (images/videos)
 */
class PostMediaModel {
  /**
   * Create a new media record
   * @param {Object} mediaData - Media data
   * @returns {Object} Created media
   */
  static create(mediaData) {
    const db = getDatabase();

    const media = {
      id: uuidv4(),
      post_id: mediaData.post_id,
      type: mediaData.type, // 'image' or 'video'
      url: mediaData.url,
      thumbnail_url: mediaData.thumbnail_url || null,
      width: mediaData.width || null,
      height: mediaData.height || null,
      size: mediaData.size || null,
      duration: mediaData.duration || null,
      sort_order: mediaData.sort_order || 0,
      created_at: new Date().toISOString()
    };

    const stmt = db.prepare(`
      INSERT INTO post_media (id, post_id, type, url, thumbnail_url, width, height, size, duration, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      media.id,
      media.post_id,
      media.type,
      media.url,
      media.thumbnail_url,
      media.width,
      media.height,
      media.size,
      media.duration,
      media.sort_order,
      media.created_at
    );

    return media;
  }

  /**
   * Find media by ID
   * @param {string} id - Media ID
   * @returns {Object|null} Media or null
   */
  static findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM post_media WHERE id = ?');
    return stmt.get(id) || null;
  }

  /**
   * Find all media for a post
   * @param {string} postId - Post ID
   * @returns {Array} Media list
   */
  static findByPostId(postId) {
    const db = getDatabase();
    const stmt = db.prepare(`
      SELECT * FROM post_media
      WHERE post_id = ?
      ORDER BY sort_order ASC
    `);
    return stmt.all(postId);
  }

  /**
   * Delete media by ID
   * @param {string} id - Media ID
   * @returns {boolean} Success status
   */
  static delete(id) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM post_media WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Delete all media for a post
   * @param {string} postId - Post ID
   * @returns {boolean} Success status
   */
  static deleteByPostId(postId) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM post_media WHERE post_id = ?');
    const result = stmt.run(postId);
    return result.changes > 0;
  }

  /**
   * Update media
   * @param {string} id - Media ID
   * @param {Object} updates - Fields to update
   * @returns {Object|null} Updated media or null
   */
  static update(id, updates) {
    const db = getDatabase();

    const allowedFields = ['thumbnail_url', 'width', 'height', 'size', 'duration', 'sort_order'];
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
      UPDATE post_media SET ${fields.join(', ')} WHERE id = ?
    `);

    stmt.run(...values);

    return this.findById(id);
  }

  /**
   * Batch create media records
   * @param {Array} mediaList - Array of media data
   * @returns {Array} Created media list
   */
  static batchCreate(mediaList) {
    const db = getDatabase();
    const results = [];

    const stmt = db.prepare(`
      INSERT INTO post_media (id, post_id, type, url, thumbnail_url, width, height, size, duration, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertMany = db.transaction((items) => {
      for (const mediaData of items) {
        const media = {
          id: uuidv4(),
          post_id: mediaData.post_id,
          type: mediaData.type,
          url: mediaData.url,
          thumbnail_url: mediaData.thumbnail_url || null,
          width: mediaData.width || null,
          height: mediaData.height || null,
          size: mediaData.size || null,
          duration: mediaData.duration || null,
          sort_order: mediaData.sort_order || 0,
          created_at: new Date().toISOString()
        };

        stmt.run(
          media.id,
          media.post_id,
          media.type,
          media.url,
          media.thumbnail_url,
          media.width,
          media.height,
          media.size,
          media.duration,
          media.sort_order,
          media.created_at
        );

        results.push(media);
      }
    });

    insertMany(mediaList);

    return results;
  }
}

module.exports = PostMediaModel;

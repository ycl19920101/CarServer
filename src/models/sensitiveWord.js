const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database');

/**
 * SensitiveWord Model
 * Handles all database operations for sensitive words
 */
class SensitiveWordModel {
  /**
   * Create a new sensitive word
   * @param {Object} wordData - Word data
   * @returns {Object} Created word
   */
  static create(wordData) {
    const db = getDatabase();

    const word = {
      id: uuidv4(),
      word: wordData.word,
      category: wordData.category || 'general',
      severity: wordData.severity || 1,
      replacement: wordData.replacement || '***',
      created_at: new Date().toISOString()
    };

    const stmt = db.prepare(`
      INSERT INTO sensitive_words (id, word, category, severity, replacement, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    try {
      stmt.run(
        word.id,
        word.word,
        word.category,
        word.severity,
        word.replacement,
        word.created_at
      );
      return word;
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        throw new Error('Word already exists');
      }
      throw error;
    }
  }

  /**
   * Find all sensitive words
   * @param {Object} options - Query options
   * @returns {Array} Words
   */
  static findAll(options = {}) {
    const db = getDatabase();
    const category = options.category;

    let sql = 'SELECT * FROM sensitive_words';
    const params = [];

    if (category) {
      sql += ' WHERE category = ?';
      params.push(category);
    }

    sql += ' ORDER BY severity DESC, word ASC';

    const stmt = db.prepare(sql);
    return stmt.all(...params);
  }

  /**
   * Find word by ID
   * @param {string} id - Word ID
   * @returns {Object|null} Word or null
   */
  static findById(id) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM sensitive_words WHERE id = ?');
    return stmt.get(id) || null;
  }

  /**
   * Find word by text
   * @param {string} word - Word text
   * @returns {Object|null} Word or null
   */
  static findByWord(word) {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM sensitive_words WHERE word = ?');
    return stmt.get(word) || null;
  }

  /**
   * Update word
   * @param {string} id - Word ID
   * @param {Object} updates - Fields to update
   * @returns {Object|null} Updated word or null
   */
  static update(id, updates) {
    const db = getDatabase();

    const allowedFields = ['word', 'category', 'severity', 'replacement'];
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
      UPDATE sensitive_words SET ${fields.join(', ')} WHERE id = ?
    `);

    stmt.run(...values);

    return this.findById(id);
  }

  /**
   * Delete word by ID
   * @param {string} id - Word ID
   * @returns {boolean} Success status
   */
  static delete(id) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM sensitive_words WHERE id = ?');
    const result = stmt.run(id);
    return result.changes > 0;
  }

  /**
   * Delete word by text
   * @param {string} word - Word text
   * @returns {boolean} Success status
   */
  static deleteByWord(word) {
    const db = getDatabase();
    const stmt = db.prepare('DELETE FROM sensitive_words WHERE word = ?');
    const result = stmt.run(word);
    return result.changes > 0;
  }

  /**
   * Get all words as array (for filtering)
   * @returns {Array} Array of word objects
   */
  static getAllWords() {
    const db = getDatabase();
    const stmt = db.prepare('SELECT word, replacement, severity FROM sensitive_words ORDER BY LENGTH(word) DESC');
    return stmt.all();
  }
}

module.exports = SensitiveWordModel;

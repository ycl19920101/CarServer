const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Database path from environment variable or default
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../database/carToolBox.db');

// Ensure database directory exists
const dbDir = path.dirname(DB_PATH);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// Create database connection
let db;

/**
 * Initialize database connection
 */
function initializeDatabase() {
  db = new Database(DB_PATH, {
    verbose: process.env.NODE_ENV === 'development' ? console.log : null
  });

  // Enable foreign keys
  db.pragma('foreign_keys = ON');

  // Create tables if they don't exist
  createTables();

  console.log(`Database initialized at: ${DB_PATH}`);

  return db;
}

/**
 * Get database instance
 */
function getDatabase() {
  if (!db) {
    return initializeDatabase();
  }
  return db;
}

/**
 * Create all required tables
 */
function createTables() {
  // Users table
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      avatar TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login_at DATETIME
    )
  `);

  // Verification codes table
  db.exec(`
    CREATE TABLE IF NOT EXISTS verification_codes (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL,
      code TEXT NOT NULL,
      type TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      used BOOLEAN DEFAULT 0
    )
  `);

  // Create index for verification_codes
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_verification_codes_phone
    ON verification_codes(phone)
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_verification_codes_expires
    ON verification_codes(expires_at)
  `);

  // Password reset tokens table
  db.exec(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      used BOOLEAN DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Refresh tokens table
  db.exec(`
    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      device_name TEXT,
      device_id TEXT,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_used_at DATETIME,
      is_revoked BOOLEAN DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Create index for refresh_tokens
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id
    ON refresh_tokens(user_id)
  `);

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token
    ON refresh_tokens(token)
  `);

  // Create trigger to update updated_at timestamp
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS update_users_timestamp
    AFTER UPDATE ON users
    BEGIN
      UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END
  `);

  // ========== Community Module Tables ==========

  // Posts table
  db.exec(`
    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      status TEXT DEFAULT 'published',
      view_count INTEGER DEFAULT 0,
      like_count INTEGER DEFAULT 0,
      comment_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      deleted_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `);

  // Post media table
  db.exec(`
    CREATE TABLE IF NOT EXISTS post_media (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      type TEXT NOT NULL,
      url TEXT NOT NULL,
      thumbnail_url TEXT,
      width INTEGER,
      height INTEGER,
      size INTEGER,
      duration REAL,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
    )
  `);

  // Comments table (supports nested)
  db.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id TEXT PRIMARY KEY,
      post_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      parent_id TEXT,
      reply_to_user_id TEXT,
      content TEXT NOT NULL,
      like_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'published',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      deleted_at DATETIME,
      FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE,
      FOREIGN KEY (reply_to_user_id) REFERENCES users(id) ON DELETE SET NULL
    )
  `);

  // Likes table
  db.exec(`
    CREATE TABLE IF NOT EXISTS likes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(user_id, target_type, target_id)
    )
  `);

  // Sensitive words table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sensitive_words (
      id TEXT PRIMARY KEY,
      word TEXT NOT NULL UNIQUE,
      category TEXT DEFAULT 'general',
      severity INTEGER DEFAULT 1,
      replacement TEXT DEFAULT '***',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create indexes for community tables
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_posts_user_id ON posts(user_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_posts_created_at ON posts(created_at DESC)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_post_media_post_id ON post_media(post_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_comments_post_id ON comments(post_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_comments_user_id ON comments(user_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_comments_parent_id ON comments(parent_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_likes_user_id ON likes(user_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_likes_target ON likes(target_type, target_id)
  `);
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_sensitive_words_word ON sensitive_words(word)
  `);

  // Create trigger to update posts updated_at timestamp
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS update_posts_timestamp
    AFTER UPDATE ON posts
    BEGIN
      UPDATE posts SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
    END
  `);

  // Insert default sensitive words if table is empty
  insertDefaultSensitiveWords();
}

/**
 * Close database connection
 */
function closeDatabase() {
  if (db) {
    db.close();
    db = null;
    console.log('Database connection closed');
  }
}

/**
 * Insert default sensitive words
 */
function insertDefaultSensitiveWords() {
  const db = getDatabase();

  // Check if table is empty
  const countStmt = db.prepare('SELECT COUNT(*) as count FROM sensitive_words');
  const result = countStmt.get();

  if (result.count === 0) {
    const defaultWords = [
      { word: '傻逼', category: 'profanity', severity: 2, replacement: '***' },
      { word: '操你', category: 'profanity', severity: 2, replacement: '***' },
      { word: '妈的', category: 'profanity', severity: 1, replacement: '**' },
      { word: '他妈', category: 'profanity', severity: 1, replacement: '**' },
      { word: '草泥马', category: 'profanity', severity: 2, replacement: '***' },
      { word: '王八蛋', category: 'profanity', severity: 1, replacement: '***' },
      { word: '滚蛋', category: 'profanity', severity: 1, replacement: '**' },
      { word: '废物', category: 'profanity', severity: 1, replacement: '**' },
      { word: '垃圾', category: 'profanity', severity: 1, replacement: '**' },
      { word: '白痴', category: 'profanity', severity: 1, replacement: '**' },
      { word: '弱智', category: 'profanity', severity: 1, replacement: '**' },
      { word: '脑残', category: 'profanity', severity: 1, replacement: '**' },
      { word: '智障', category: 'profanity', severity: 1, replacement: '**' },
      { word: '赌博', category: 'illegal', severity: 3, replacement: '***' },
      { word: '吸毒', category: 'illegal', severity: 3, replacement: '***' },
      { word: '毒品', category: 'illegal', severity: 3, replacement: '***' }
    ];

    const stmt = db.prepare(`
      INSERT INTO sensitive_words (id, word, category, severity, replacement, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const { v4: uuidv4 } = require('uuid');
    const now = new Date().toISOString();

    for (const item of defaultWords) {
      stmt.run(uuidv4(), item.word, item.category, item.severity, item.replacement, now);
    }

    console.log('Default sensitive words inserted');
  }
}

/**
 * Run migrations (future migrations can be added here)
 */
function runMigrations() {
  // Add future migrations here
  console.log('Migrations completed');
}

module.exports = {
  initializeDatabase,
  getDatabase,
  closeDatabase,
  createTables,
  runMigrations
};

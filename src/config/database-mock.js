const { v4: uuidv4 } = require('uuid');

// In-memory mock database for testing
const db = {
  users: [],
  verificationCodes: [],
  passwordResetTokens: [],
  refreshTokens: []
};

function initializeDatabase() {
  console.log('Using mock in-memory database');
  return db;
}

function getDatabase() {
  return db;
}

function createTables() {
  console.log('Mock tables created');
}

// Mock UserModel methods
const UserModel = {
  create: function(userData) {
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

    // Check for duplicates
    const existingByUsername = db.users.find(u => u.username === user.username);
    if (existingByUsername) {
      const error = new Error('Username already exists');
      error.message = 'Username already exists';
      throw error;
    }

    const existingByEmail = db.users.find(u => u.email === user.email);
    if (existingByEmail) {
      const error = new Error('Email already exists');
      error.message = 'Email already exists';
      throw error;
    }

    const existingByPhone = db.users.find(u => u.phone === user.phone);
    if (existingByPhone) {
      const error = new Error('Phone already exists');
      error.message = 'Phone already exists';
      throw error;
    }

    db.users.push(user);
    return user;
  },

  findById: function(id) {
    return db.users.find(u => u.id === id) || null;
  },

  findByUsername: function(username) {
    return db.users.find(u => u.username === username) || null;
  },

  findByEmail: function(email) {
    return db.users.find(u => u.email === email) || null;
  },

  findByPhone: function(phone) {
    return db.users.find(u => u.phone === phone) || null;
  },

  findByUsernameOrEmail: function(identifier) {
    return db.users.find(u => u.username === identifier || u.email === identifier) || null;
  },

  update: function(id, updates) {
    const userIndex = db.users.findIndex(u => u.id === id);
    if (userIndex === -1) return null;

    db.users[userIndex] = { ...db.users[userIndex], ...updates, updated_at: new Date().toISOString() };
    return db.users[userIndex];
  },

  updateLastLogin: function(id) {
    const user = this.findById(id);
    if (user) {
      user.last_login_at = new Date().toISOString();
    }
  },

  delete: function(id) {
    const userIndex = db.users.findIndex(u => u.id === id);
    if (userIndex === -1) return false;

    db.users.splice(userIndex, 1);
    return true;
  },

  toPublic: function(user) {
    if (!user) return null;
    const { password_hash, ...publicUser } = user;
    return publicUser;
  }
};

// Mock RefreshTokenModel methods
const RefreshTokenModel = {
  create: function(tokenData, expires_at) {
    const token = {
      id: uuidv4(),
      user_id: tokenData.user_id,
      token: tokenData.token,
      device_name: tokenData.device_name || null,
      device_id: tokenData.device_id || null,
      expires_at: expires_at,
      created_at: new Date().toISOString(),
      last_used_at: new Date().toISOString(),
      is_revoked: false
    };

    db.refreshTokens.push(token);
    return token;
  },

  findByToken: function(token) {
    return db.refreshTokens.find(t => t.token === token) || null;
  },

  findByUserId: function(user_id) {
    return db.refreshTokens.filter(t => t.user_id === user_id);
  },

  updateLastUsed: function(token) {
    const refreshToken = this.findByToken(token);
    if (refreshToken) {
      refreshToken.last_used_at = new Date().toISOString();
    }
  },

  revoke: function(token) {
    const refreshToken = this.findByToken(token);
    if (refreshToken) {
      refreshToken.is_revoked = true;
      return true;
    }
    return false;
  },

  revokeAllByUserId: function(user_id) {
    let count = 0;
    db.refreshTokens.forEach(t => {
      if (t.user_id === user_id) {
        t.is_revoked = true;
        count++;
      }
    });
    return count;
  },

  deleteExpired: function() {
    const now = new Date();
    const initialLength = db.refreshTokens.length;
    db.refreshTokens = db.refreshTokens.filter(t => new Date(t.expires_at) >= now);
    return initialLength - db.refreshTokens.length;
  },

  isValid: function(token) {
    if (!token) return false;
    if (token.is_revoked) return false;
    if (new Date(token.expires_at) < new Date()) return false;
    return true;
  }
};

// Mock VerificationCodeModel methods
const VerificationCodeModel = {
  create: function(codeData, expires_in_minutes) {
    // Mark existing codes as used
    db.verificationCodes.forEach(c => {
      if (c.phone === codeData.phone && !c.used) {
        c.used = true;
      }
    });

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

    db.verificationCodes.push(verificationCode);
    return verificationCode;
  },

  findByPhoneAndCode: function(phone, code) {
    return db.verificationCodes.find(c => c.phone === phone && c.code === code && !c.used) || null;
  },

  markAsUsed: function(id) {
    const verificationCode = db.verificationCodes.find(c => c.id === id);
    if (verificationCode) {
      verificationCode.used = true;
      return true;
    }
    return false;
  },

  deleteExpired: function() {
    const now = new Date();
    const initialLength = db.verificationCodes.length;
    db.verificationCodes = db.verificationCodes.filter(c => new Date(c.expires_at) >= now);
    return initialLength - db.verificationCodes.length;
  },

  isValid: function(code) {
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
};

// Mock PasswordResetTokenModel methods
const PasswordResetTokenModel = {
  create: function(user_id, expires_in_minutes) {
    // Mark existing tokens as used
    db.passwordResetTokens.forEach(t => {
      if (t.user_id === user_id && !t.used) {
        t.used = true;
      }
    });

    const expiresAt = new Date(Date.now() + expires_in_minutes * 60 * 1000).toISOString();
    const token = uuidv4() + '-' + Date.now().toString(36);

    const resetToken = {
      token: token,
      user_id: user_id,
      expires_at: expiresAt,
      created_at: new Date().toISOString(),
      used: false
    };

    db.passwordResetTokens.push(resetToken);
    return resetToken;
  },

  findByToken: function(token) {
    return db.passwordResetTokens.find(t => t.token === token) || null;
  },

  markAsUsed: function(token) {
    const resetToken = this.findByToken(token);
    if (resetToken) {
      resetToken.used = true;
      return true;
    }
    return false;
  },

  deleteExpired: function() {
    const now = new Date();
    const initialLength = db.passwordResetTokens.length;
    db.passwordResetTokens = db.passwordResetTokens.filter(t => new Date(t.expires_at) >= now);
    return initialLength - db.passwordResetTokens.length;
  },

  isValid: function(token) {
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
};

module.exports = {
  initializeDatabase,
  getDatabase,
  createTables,
  runMigrations: () => {},
  closeDatabase: () => {},
  UserModel,
  RefreshTokenModel,
  VerificationCodeModel,
  PasswordResetTokenModel
};

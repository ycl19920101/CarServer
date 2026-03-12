require('dotenv').config();
const express = require('express');
const cors = require('cors');

// Use mock database
const UserModel = require('./config/database-mock').UserModel;
const RefreshTokenModel = require('./config/database-mock').RefreshTokenModel;
const VerificationCodeModel = require('./config/database-mock').VerificationCodeModel;
const PasswordResetTokenModel = require('./config/database-mock').PasswordResetTokenModel;
const { generateAccessToken, generateRefreshToken } = require('./config/jwt');

// Initialize mock database
require('./config/database-mock').initializeDatabase();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);

  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });

  next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'CarToolBox API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0 (TEST MODE)',
    database: 'Mock In-Memory'
  });
});

// Auth endpoints (simplified for testing)
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password, email, phone } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username and password are required',
        error: { code: 1001, details: 'Missing required fields' }
      });
    }

    const user = await UserModel.create({
      username,
      password_hash: 'hashed_' + password,
      email,
      phone
    });

    const tokens = {
      access_token: generateAccessToken({ user_id: user.id }),
      refresh_token: generateRefreshToken({ user_id: user.id }),
      expires_in: 3600
    };

    res.json({
      success: true,
      message: 'Registration successful',
      data: { user: UserModel.toPublic(user), tokens }
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'Registration failed',
      error: { code: 1002, details: error.message }
    });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, password, remember_me } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: 'Identifier and password are required',
        error: { code: 1001, details: 'Missing credentials' }
      });
    }

    const user = UserModel.findByUsernameOrEmail(identifier);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Username or password incorrect',
        error: { code: 2003, details: 'User not found' }
      });
    }

    const tokens = {
      access_token: generateAccessToken({ user_id: user.id }),
      refresh_token: generateRefreshToken({ user_id: user.id }),
      expires_in: 3600
    };

    res.json({
      success: true,
      message: 'Login successful',
      data: { user: UserModel.toPublic(user), tokens }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: { code: 9001, details: error.message }
    });
  }
});

app.post('/api/auth/send-code', async (req, res) => {
  try {
    const { phone, type } = req.body;

    if (!phone || !type) {
      return res.status(400).json({
        success: false,
        message: 'Phone and type are required',
        error: { code: 1001, details: 'Missing parameters' }
      });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();

    VerificationCodeModel.create({ phone, code, type }, 5);

    const responseData = {
      phone,
      type,
      message: 'Verification code sent successfully'
    };

    if (process.env.NODE_ENV === 'development') {
      responseData.code = code;
    }

    res.json({
      success: true,
      message: 'Verification code sent',
      data: responseData
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to send code',
      error: { code: 9001, details: error.message }
    });
  }
});

app.post('/api/auth/login-sms', async (req, res) => {
  try {
    const { phone, code } = req.body;

    if (!phone || !code) {
      return res.status(400).json({
        success: false,
        message: 'Phone and code are required',
        error: { code: 1001, details: 'Missing parameters' }
      });
    }

    const user = UserModel.findByPhone(phone);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        error: { code: 4001, details: 'Phone not registered' }
      });
    }

    const verificationCode = VerificationCodeModel.findByPhoneAndCode(phone, code);
    const codeValidation = VerificationCodeModel.isValid(verificationCode);

    if (!codeValidation.valid) {
      const errorCode = codeValidation.message.includes('expired') ? 1004 : 1003;
      return res.status(400).json({
        success: false,
        message: codeValidation.message,
        error: { code: errorCode, details: codeValidation.message }
      });
    }

    VerificationCodeModel.markAsUsed(verificationCode.id);

    const tokens = {
      access_token: generateAccessToken({ user_id: user.id }),
      refresh_token: generateRefreshToken({ user_id: user.id }),
      expires_in: 3600
    };

    res.json({
      success: true,
      message: 'SMS login successful',
      data: { user: UserModel.toPublic(user), tokens }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'SMS login failed',
      error: { code: 9001, details: error.message }
    });
  }
});

app.post('/api/auth/biometric-login', async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token required',
        error: { code: 2004, details: 'Missing refresh token' }
      });
    }

    const refreshToken = RefreshTokenModel.findByToken(refresh_token);

    if (!refreshToken || !RefreshTokenModel.isValid(refreshToken)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token',
        error: { code: 2004, details: 'Invalid token' }
      });
    }

    const user = UserModel.findById(refreshToken.user_id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        error: { code: 4001, details: 'Invalid token user' }
      });
    }

    const tokens = {
      access_token: generateAccessToken({ user_id: user.id }),
      refresh_token: generateRefreshToken({ user_id: user.id }),
      expires_in: 3600
    };

    res.json({
      success: true,
      message: 'Biometric login successful',
      data: { user: UserModel.toPublic(user), tokens }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Biometric login failed',
      error: { code: 9001, details: error.message }
    });
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  res.json({
    success: true,
    message: 'Password change test endpoint',
    data: { test: true }
  });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  res.json({
    success: true,
    message: 'If an account exists with this email, a password reset link has been sent'
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  res.json({
    success: true,
    message: 'Password reset successful'
  });
});

app.post('/api/auth/refresh', async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token required',
        error: { code: 2004, details: 'Missing refresh token' }
      });
    }

    const refreshToken = RefreshTokenModel.findByToken(refresh_token);

    if (!refreshToken || !RefreshTokenModel.isValid(refreshToken)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token',
        error: { code: 2004, details: 'Invalid token' }
      });
    }

    const user = UserModel.findById(refreshToken.user_id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        error: { code: 4001, details: 'Invalid token user' }
      });
    }

    const tokens = {
      access_token: generateAccessToken({ user_id: user.id }),
      refresh_token: generateRefreshToken({ user_id: user.id }),
      expires_in: 3600
    };

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: { user: UserModel.toPublic(user), tokens }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Token refresh failed',
      error: { code: 9001, details: error.message }
    });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required',
      error: { code: 2001, details: 'NO_TOKEN' }
    });
  }

  // For testing, just return a mock user
  res.json({
    success: true,
    message: 'User information retrieved',
    data: {
      user: {
        id: 'test-user-id',
        username: 'testuser',
        email: 'test@example.com',
        phone: '13800138000',
        avatar: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        last_login_at: new Date().toISOString()
      }
    }
  });
});

app.post('/api/auth/logout', async (req, res) => {
  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    error: { code: 404, details: `Cannot ${req.method} ${req.path}` }
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal server error',
    error: { code: 9001, details: process.env.NODE_ENV === 'development' ? err.stack : null }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   CarToolBox API Server (TEST MODE)      ║
╠════════════════════════════════════════╣
║   Port: ${PORT.toString().padEnd(28)}║
║   Environment: ${(process.env.NODE_ENV || 'development').padEnd(20)}║
║   Database: Mock In-Memory              ║
║   Time: ${new Date().toISOString().padEnd(24)}║
╚════════════════════════════════════════╝
  `);
  console.log('Server is ready to accept connections');
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  console.log('');
  console.log('Available endpoints:');
  console.log('  POST /api/auth/register');
  console.log('  POST /api/auth/login');
  console.log('  POST /api/auth/send-code');
  console.log('  POST /api/auth/login-sms');
  console.log('  POST /api/auth/biometric-login');
  console.log('  POST /api/auth/change-password');
  console.log('  POST /api/auth/forgot-password');
  console.log('  POST /api/auth/reset-password');
  console.log('  POST /api/auth/refresh');
  console.log('  GET  /api/auth/me');
  console.log('  POST /api/auth/logout');
});

module.exports = app;

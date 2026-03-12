// Standalone API Test without database dependency
// This demonstrates the API endpoints with mock data

const http = require('http');

// Mock database
const mockDB = {
  users: [],
  refreshTokens: [],
  verificationCodes: []
};

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

function generateToken(userId) {
  return Buffer.from(`${userId}:${Date.now()}:${Math.random()}`).toString('base64');
}

function sendJSON(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(data));
}

function sendError(res, message, code, status = 400) {
  sendJSON(res, {
    success: false,
    message,
    error: { code, details: message }
  }, status);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;

  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  console.log(`[${new Date().toISOString()}] ${req.method} ${path}`);
  // 记请求数据
  if (req.method === 'POST' || req.method === 'PUT') {
    console.log(`Request body: ${JSON.stringify(data, null, 2)}`);
  }

  // Routes
  if (path === '/api/health' && req.method === 'GET') {
    return sendJSON(res, {
      success: true,
      message: 'CarToolBox API is running',
      timestamp: new Date().toISOString(),
      version: '1.0.0 (STANDALONE TEST MODE)',
      database: 'Mock In-Memory'
    });
  }

  if (path === '/api/auth/register' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { username, password, email, phone } = data;

        if (!username || !password) {
          return sendError(res, 'Username and password are required', 1001);
        }

        const existingUser = mockDB.users.find(u => u.username === username);
        if (existingUser) {
          return sendError(res, 'Username already exists', 1002);
        }

        const user = {
          id: generateId(),
          username,
          email: email || null,
          phone: phone || null,
          created_at: new Date().toISOString()
        };
        mockDB.users.push(user);

        const tokens = {
          access_token: generateToken(user.id),
          refresh_token: generateToken(user.id + ':refresh'),
          expires_in: 3600
        };

        sendJSON(res, {
          success: true,
          message: 'Registration successful',
          data: { user, tokens }
        });
      } catch (e) {
        sendError(res, 'Invalid request body', 1001);
      }
    });
    return;
  }

  if (path === '/api/auth/login' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { identifier, password, remember_me } = data;

        if (!identifier || !password) {
          return sendError(res, 'Identifier and password are required', 1001);
        }

        const user = mockDB.users.find(u => u.username === identifier || u.email === identifier);
        if (!user) {
          return sendError(res, 'Username or password incorrect', 2003, 401);
        }

        const tokens = {
          access_token: generateToken(user.id),
          refresh_token: generateToken(user.id + ':refresh'),
          expires_in: 3600
        };

        user.last_login_at = new Date().toISOString();

        sendJSON(res, {
          success: true,
          message: 'Login successful',
          data: { user, tokens }
        });
      } catch (e) {
        sendError(res, 'Invalid request body', 1001);
      }
    });
    return;
  }

  if (path === '/api/auth/send-code' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { phone, type } = data;

        if (!phone || !type) {
          return sendError(res, 'Phone and type are required', 1001);
        }

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        mockDB.verificationCodes.push({
          id: generateId(),
          phone,
          code,
          type,
          created_at: new Date().toISOString(),
          used: false
        });

        const responseData = { phone, type, message: 'Verification code sent successfully' };
        if (process.env.NODE_ENV === 'development') {
          responseData.code = code;
        }

        sendJSON(res, {
          success: true,
          message: 'Verification code sent',
          data: responseData
        });
      } catch (e) {
        sendError(res, 'Invalid request body', 1001);
      }
    });
    return;
  }

  if (path === '/api/auth/login-sms' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { phone, code } = data;

        if (!phone || !code) {
          return sendError(res, 'Phone and code are required', 1001);
        }

        const user = mockDB.users.find(u => u.phone === phone);
        if (!user) {
          return sendError(res, 'User not found', 4001, 404);
        }

        const verificationCode = mockDB.verificationCodes.find(c => c.phone === phone && c.code === code && !c.used);
        if (!verificationCode) {
          return sendError(res, 'Invalid verification code', 1003);
        }

        verificationCode.used = true;

        const tokens = {
          access_token: generateToken(user.id),
          refresh_token: generateToken(user.id + ':refresh'),
          expires_in: 3600
        };

        sendJSON(res, {
          success: true,
          message: 'SMS login successful',
          data: { user, tokens }
        });
      } catch (e) {
        sendError(res, 'Invalid request body', 1001);
      }
    });
    return;
  }

  if (path === '/api/auth/biometric-login' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { refresh_token } = data;

        if (!refresh_token) {
          return sendError(res, 'Refresh token required', 2004);
        }

        const refreshToken = mockDB.refreshTokens.find(t => t.token === refresh_token);
        if (!refreshToken || refreshToken.is_revoked) {
          return sendError(res, 'Invalid or expired refresh token', 2004, 401);
        }

        const user = mockDB.users.find(u => u.id === refreshToken.user_id);
        if (!user) {
          return sendError(res, 'User not found', 4001);
        }

        const tokens = {
          access_token: generateToken(user.id),
          refresh_token: generateToken(user.id + ':refresh'),
          expires_in: 3600
        };

        sendJSON(res, {
          success: true,
          message: 'Biometric login successful',
          data: { user, tokens }
        });
      } catch (e) {
        sendError(res, 'Invalid request body', 1001);
      }
    });
    return;
  }

  if (path === '/api/auth/change-password' && req.method === 'POST') {
    sendJSON(res, {
      success: true,
      message: 'Password change test endpoint',
      data: { test: true }
    });
    return;
  }

  if (path === '/api/auth/forgot-password' && req.method === 'POST') {
    sendJSON(res, {
      success: true,
      message: 'If an account exists with this email, a password reset link has been sent'
    });
    return;
  }

  if (path === '/api/auth/reset-password' && req.method === 'POST') {
    sendJSON(res, {
      success: true,
      message: 'Password reset successful'
    });
    return;
  }

  if (path === '/api/auth/refresh' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { refresh_token } = data;

        if (!refresh_token) {
          return sendError(res, 'Refresh token required', 2004);
        }

        const refreshToken = mockDB.refreshTokens.find(t => t.token === refresh_token);
        if (!refreshToken || refreshToken.is_revoked) {
          return sendError(res, 'Invalid or expired refresh token', 2004, 401);
        }

        const user = mockDB.users.find(u => u.id === refreshToken.user_id);
        if (!user) {
          return sendError(res, 'User not found', 4001);
        }

        const tokens = {
          access_token: generateToken(user.id),
          refresh_token: generateToken(user.id + ':refresh'),
          expires_in: 3600
        };

        sendJSON(res, {
          success: true,
          message: 'Token refreshed successfully',
          data: { user, tokens }
        });
      } catch (e) {
        sendError(res, 'Invalid request body', 1001);
      }
    });
    return;
  }

  if (path === '/api/auth/me' && req.method === 'GET') {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return sendError(res, 'Access token required', 2001, 401);
    }

    sendJSON(res, {
      success: true,
      message: 'User information retrieved',
      data: {
        user: {
          id: 'test-user-id',
          username: 'testuser',
          email: 'test@example.com',
          phone: '13800138000',
          created_at: new Date().toISOString(),
          last_login_at: new Date().toISOString()
        }
      }
    });
    return;
  }

  if (path === '/api/auth/logout' && req.method === 'POST') {
    sendJSON(res, {
      success: true,
      message: 'Logged out successfully'
    });
    return;
  }

  // 404
  sendJSON(res, {
    success: false,
    message: 'Endpoint not found',
    error: { code: 404, details: `Cannot ${req.method} ${path}` }
  }, 404);
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════╗
║   CarToolBox API Server (STANDALONE)    ║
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
  console.log('  GET  /api/health');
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

module.exports = server;

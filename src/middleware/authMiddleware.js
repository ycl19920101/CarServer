const { verifyAccessToken, verifyRefreshToken } = require('../config/jwt');
const RefreshTokenModel = require('../models/refreshToken');

/**
 * Authentication error codes
 */
const AuthErrors = {
  NO_TOKEN: 'NO_TOKEN',
  INVALID_TOKEN: 'INVALID_TOKEN',
  EXPIRED_TOKEN: 'EXPIRED_TOKEN',
  REFRESH_TOKEN_INVALID: 'REFRESH_TOKEN_INVALID'
};

/**
 * Authenticate request using access token
 * Adds user object to request if authenticated
 */
function authenticateToken(req, res, next) {
  // Get token from Authorization header
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  // Debug logging
  console.log('[Auth Debug] Authorization header:', authHeader ? `${authHeader.substring(0, 20)}...` : 'undefined');
  console.log('[Auth Debug] Token present:', !!token);

  if (!token) {
    console.log('[Auth Debug] No token provided');
    return res.status(401).json({
      success: false,
      message: 'Access token required',
      error: {
        code: 2001,
        details: AuthErrors.NO_TOKEN
      }
    });
  }

  try {
    const decoded = verifyAccessToken(token);
    console.log('[Auth Debug] Token decoded successfully, user_id:', decoded.user_id);
    req.user = decoded;
    next();
  } catch (error) {
    console.log('[Auth Debug] Token verification failed:', error.name, error.message);
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Access token expired',
        error: {
          code: 2002,
          details: AuthErrors.EXPIRED_TOKEN
        }
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid access token',
      error: {
        code: 2001,
        details: AuthErrors.INVALID_TOKEN
      }
    });
  }
}

/**
 * Authenticate request using refresh token
 * Validates refresh token against database
 */
function authenticateRefreshToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Refresh token required',
      error: {
        code: 2004,
        details: AuthErrors.NO_TOKEN
      }
    });
  }

  try {
    // Verify JWT signature
    const decoded = verifyRefreshToken(token);

    // Check if token exists in database and is valid
    const refreshToken = RefreshTokenModel.findByToken(token);

    if (!refreshToken || !RefreshTokenModel.isValid(refreshToken)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token',
        error: {
          code: 2004,
          details: AuthErrors.REFRESH_TOKEN_INVALID
        }
      });
    }

    // Update last used timestamp
    RefreshTokenModel.updateLastUsed(token);

    req.user = decoded;
    req.refreshToken = refreshToken;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Refresh token expired',
        error: {
          code: 2002,
          details: AuthErrors.EXPIRED_TOKEN
        }
      });
    }

    return res.status(401).json({
      success: false,
      message: 'Invalid refresh token',
      error: {
        code: 2004,
        details: AuthErrors.INVALID_TOKEN
      }
    });
  }
}

/**
 * Optional authentication - doesn't fail if no token
 * Still adds user object to request if token is valid
 */
function optionalAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = verifyAccessToken(token);
    req.user = decoded;
  } catch (error) {
    req.user = null;
  }

  next();
}

/**
 * Require specific role or permission
 * @param {string|Array} roles - Required role(s)
 */
function requireRole(roles) {
  const rolesArray = Array.isArray(roles) ? roles : [roles];

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        error: {
          code: 2001,
          details: 'NOT_AUTHENTICATED'
        }
      });
    }

    if (!rolesArray.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        error: {
          code: 3001,
          details: 'INSUFFICIENT_PERMISSIONS'
        }
      });
    }

    next();
  };
}

/**
 * Rate limiting middleware (simple in-memory implementation)
 */
const rateLimiter = new Map();

function rateLimit(maxRequests = 100, windowMs = 15 * 60 * 1000) {
  return (req, res, next) => {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();

    if (!rateLimiter.has(ip)) {
      rateLimiter.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    const data = rateLimiter.get(ip);

    if (now > data.resetTime) {
      data.count = 1;
      data.resetTime = now + windowMs;
      return next();
    }

    if (data.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests',
        error: {
          code: 5001,
          details: `Rate limit exceeded. Try again later.`
        }
      });
    }

    data.count++;
    next();
  };
}

module.exports = {
  authenticateToken,
  authenticateRefreshToken,
  optionalAuth,
  requireRole,
  rateLimit,
  AuthErrors
};

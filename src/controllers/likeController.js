const LikeService = require('../services/likeService');

/**
 * Like Controller
 * Handles HTTP requests for like endpoints
 */

/**
 * Standard success response
 */
function successResponse(res, data, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data
  });
}

/**
 * Standard error response
 */
function errorResponse(res, error, statusCode = 400) {
  if (error.code) {
    const statusMap = {
      1001: 400,
      1002: 400,
      2001: 401,
      2002: 401,
      3001: 403,
      4001: 404,
      5001: 429,
      9001: 500
    };

    return res.status(statusMap[error.code] || statusCode).json({
      success: false,
      message: error.message,
      error: {
        code: error.code,
        details: error.details || null
      }
    });
  }

  console.error('LikeController error:', error);
  return res.status(statusCode).json({
    success: false,
    message: error.message || 'An error occurred',
    error: {
      code: 9001,
      details: process.env.NODE_ENV === 'development' ? error.stack : null
    }
  });
}

/**
 * @route   POST /api/community/like
 * @desc    Toggle like status for a post or comment
 * @access  Private
 */
exports.toggleLike = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const { target_type, target_id } = req.body;

    if (!target_type || !target_id) {
      throw { code: 1001, message: 'target_type and target_id are required' };
    }

    const result = LikeService.toggleLike(userId, target_type, target_id);

    successResponse(res, result, result.liked ? 'Liked successfully' : 'Unliked successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/community/like/status
 * @desc    Get like status for multiple targets
 * @access  Public (optional auth)
 */
exports.getLikeStatus = async (req, res) => {
  try {
    const userId = req.user?.user_id;
    const { target_type, target_ids } = req.body;

    if (!target_type || !target_ids || !Array.isArray(target_ids)) {
      throw { code: 1001, message: 'target_type and target_ids (array) are required' };
    }

    const result = LikeService.getLikeStatus(userId, target_type, target_ids);

    successResponse(res, { like_status: result }, 'Like status retrieved successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

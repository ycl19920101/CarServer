const CommentService = require('../services/commentService');

/**
 * Comment Controller
 * Handles HTTP requests for comment endpoints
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

  console.error('CommentController error:', error);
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
 * @route   GET /api/community/posts/:postId/comments
 * @desc    Get comments for a post
 * @access  Public (optional auth)
 */
exports.getComments = async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.user?.user_id;

    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.page_size) || 20;
    const offset = (page - 1) * pageSize;

    const options = {
      limit: pageSize,
      offset
    };

    const result = CommentService.getComments(postId, options, userId);

    successResponse(res, result, 'Comments retrieved successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   GET /api/community/comments/:commentId/replies
 * @desc    Get replies for a comment
 * @access  Public (optional auth)
 */
exports.getReplies = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.user?.user_id;

    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.page_size) || 50;
    const offset = (page - 1) * pageSize;

    const options = {
      limit: pageSize,
      offset
    };

    const result = CommentService.getReplies(commentId, options, userId);

    successResponse(res, result, 'Replies retrieved successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/community/posts/:postId/comments
 * @desc    Create a comment on a post
 * @access  Private
 */
exports.createComment = async (req, res) => {
  try {
    const { postId } = req.params;
    const userId = req.user.user_id;

    const result = CommentService.createComment(userId, postId, req.body);

    successResponse(res, result, 'Comment created successfully', 201);
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   DELETE /api/community/comments/:id
 * @desc    Delete a comment
 * @access  Private
 */
exports.deleteComment = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;

    const result = CommentService.deleteComment(id, userId);

    successResponse(res, result, 'Comment deleted successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

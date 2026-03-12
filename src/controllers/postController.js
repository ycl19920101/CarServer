const PostService = require('../services/postService');

/**
 * Post Controller
 * Handles HTTP requests for post endpoints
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

  console.error('PostController error:', error);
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
 * @route   GET /api/community/posts
 * @desc    Get posts list with pagination
 * @access  Public (optional auth)
 */
exports.getPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.page_size) || 20;
    const offset = (page - 1) * pageSize;

    const options = {
      limit: pageSize,
      offset,
      status: 'published'
    };

    const userId = req.user?.user_id;
    const result = PostService.getPosts(options, userId);

    successResponse(res, result, 'Posts retrieved successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   GET /api/community/posts/:id
 * @desc    Get post by ID with details
 * @access  Public (optional auth)
 */
exports.getPostById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user?.user_id;

    const result = PostService.getPostById(id, userId);

    successResponse(res, result, 'Post retrieved successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/community/posts
 * @desc    Create a new post
 * @access  Private
 */
exports.createPost = async (req, res) => {
  try {
    const userId = req.user.user_id;
    const result = PostService.createPost(userId, req.body);

    successResponse(res, result, 'Post created successfully', 201);
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   PUT /api/community/posts/:id
 * @desc    Update a post
 * @access  Private
 */
exports.updatePost = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const result = PostService.updatePost(id, userId, req.body);

    successResponse(res, result, 'Post updated successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   DELETE /api/community/posts/:id
 * @desc    Delete a post
 * @access  Private
 */
exports.deletePost = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.user_id;
    const result = PostService.deletePost(id, userId);

    successResponse(res, result, 'Post deleted successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   GET /api/community/users/:userId/posts
 * @desc    Get posts by user ID
 * @access  Public (optional auth)
 */
exports.getPostsByUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user?.user_id;

    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.page_size) || 20;
    const offset = (page - 1) * pageSize;

    const options = {
      limit: pageSize,
      offset
    };

    const result = PostService.getPostsByUser(userId, options, currentUserId);

    successResponse(res, result, 'User posts retrieved successfully');
  } catch (error) {
    errorResponse(res, error);
  }
};

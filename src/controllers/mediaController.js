const MediaService = require('../services/mediaService');

/**
 * Media Controller
 * Handles HTTP requests for media upload endpoints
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
      1005: 400,
      1006: 400,
      1007: 400,
      1008: 400,
      2001: 401,
      4001: 404,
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

  console.error('MediaController error:', error);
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
 * @route   POST /api/community/upload/image
 * @desc    Upload a single image
 * @access  Private
 */
exports.uploadImage = async (req, res) => {
  try {
    if (!req.file) {
      throw { code: 1001, message: 'No image file provided' };
    }

    const result = await MediaService.processImage(req.file);

    successResponse(res, result, 'Image uploaded successfully', 201);
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/community/upload/images
 * @desc    Upload multiple images
 * @access  Private
 */
exports.uploadImages = async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      throw { code: 1001, message: 'No image files provided' };
    }

    const results = [];
    for (const file of req.files) {
      const result = await MediaService.processImage(file);
      results.push(result);
    }

    successResponse(res, { images: results }, 'Images uploaded successfully', 201);
  } catch (error) {
    errorResponse(res, error);
  }
};

/**
 * @route   POST /api/community/upload/video
 * @desc    Upload a video
 * @access  Private
 */
exports.uploadVideo = async (req, res) => {
  try {
    if (!req.file) {
      throw { code: 1001, message: 'No video file provided' };
    }

    const result = await MediaService.processVideo(req.file);

    successResponse(res, result, 'Video uploaded successfully', 201);
  } catch (error) {
    errorResponse(res, error);
  }
};

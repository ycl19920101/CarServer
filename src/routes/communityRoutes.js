const express = require('express');
const router = express.Router();
const postController = require('../controllers/postController');
const commentController = require('../controllers/commentController');
const likeController = require('../controllers/likeController');
const mediaController = require('../controllers/mediaController');
const { authenticateToken, optionalAuth, rateLimit } = require('../middleware/authMiddleware');
const { uploadSingleImage, uploadMultipleImages, uploadVideo } = require('../middleware/uploadMiddleware');

// Apply rate limiting to all community routes
router.use(rateLimit(200, 15 * 60 * 1000)); // 200 requests per 15 minutes

// ========== Post Routes ==========

// GET /api/community/posts - Get posts list
router.get('/posts', optionalAuth, postController.getPosts);

// GET /api/community/posts/:id - Get post by ID
router.get('/posts/:id', optionalAuth, postController.getPostById);

// POST /api/community/posts - Create a new post
router.post('/posts', authenticateToken, postController.createPost);

// PUT /api/community/posts/:id - Update a post
router.put('/posts/:id', authenticateToken, postController.updatePost);

// DELETE /api/community/posts/:id - Delete a post
router.delete('/posts/:id', authenticateToken, postController.deletePost);

// GET /api/community/users/:userId/posts - Get posts by user
router.get('/users/:userId/posts', optionalAuth, postController.getPostsByUser);

// ========== Comment Routes ==========

// GET /api/community/posts/:postId/comments - Get comments for a post
router.get('/posts/:postId/comments', optionalAuth, commentController.getComments);

// POST /api/community/posts/:postId/comments - Create a comment
router.post('/posts/:postId/comments', authenticateToken, commentController.createComment);

// GET /api/community/comments/:commentId/replies - Get replies for a comment
router.get('/comments/:commentId/replies', optionalAuth, commentController.getReplies);

// DELETE /api/community/comments/:id - Delete a comment
router.delete('/comments/:id', authenticateToken, commentController.deleteComment);

// ========== Like Routes ==========

// POST /api/community/like - Toggle like
router.post('/like', authenticateToken, likeController.toggleLike);

// POST /api/community/like/status - Get like status for multiple targets
router.post('/like/status', optionalAuth, likeController.getLikeStatus);

// ========== Media Upload Routes ==========

// POST /api/community/upload/image - Upload image
router.post('/upload/image', authenticateToken, uploadSingleImage, mediaController.uploadImage);

// POST /api/community/upload/video - Upload video
router.post('/upload/video', authenticateToken, uploadVideo, mediaController.uploadVideo);

module.exports = router;

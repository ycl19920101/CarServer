const LikeModel = require('../models/like');
const PostModel = require('../models/post');
const CommentModel = require('../models/comment');

/**
 * Like Service
 * Handles all like/unlike business logic
 */
class LikeService {
  /**
   * Toggle like status for a target
   * @param {string} userId - User ID
   * @param {string} targetType - Target type ('post' or 'comment')
   * @param {string} targetId - Target ID
   * @returns {Object} Result with like status
   */
  static toggleLike(userId, targetType, targetId) {
    // Validate target type
    if (!Object.values(LikeModel.TARGET_TYPES).includes(targetType)) {
      throw { code: 1001, message: 'Invalid target type. Must be "post" or "comment"' };
    }

    // Verify target exists
    if (targetType === LikeModel.TARGET_TYPES.POST) {
      const post = PostModel.findById(targetId);
      if (!post) {
        throw { code: 4001, message: 'Post not found' };
      }
    } else if (targetType === LikeModel.TARGET_TYPES.COMMENT) {
      const comment = CommentModel.findById(targetId);
      if (!comment) {
        throw { code: 4001, message: 'Comment not found' };
      }
    }

    // Toggle like
    const result = LikeModel.toggle({
      user_id: userId,
      target_type: targetType,
      target_id: targetId
    });

    // Update like count on target
    if (targetType === LikeModel.TARGET_TYPES.POST) {
      if (result.liked) {
        PostModel.incrementLikeCount(targetId);
      } else {
        PostModel.decrementLikeCount(targetId);
      }
    } else if (targetType === LikeModel.TARGET_TYPES.COMMENT) {
      if (result.liked) {
        CommentModel.incrementLikeCount(targetId);
      } else {
        CommentModel.decrementLikeCount(targetId);
      }
    }

    // Get updated like count
    const likeCount = LikeModel.getLikeCount(targetType, targetId);

    return {
      liked: result.liked,
      like_count: likeCount
    };
  }

  /**
   * Get like status for multiple targets
   * @param {string} userId - User ID
   * @param {string} targetType - Target type
   * @param {Array} targetIds - Array of target IDs
   * @returns {Object} Map of target_id to liked status
   */
  static getLikeStatus(userId, targetType, targetIds) {
    if (!userId) {
      // Return all false if not logged in
      const likeMap = {};
      targetIds.forEach(id => {
        likeMap[id] = false;
      });
      return likeMap;
    }

    return LikeModel.getLikeStatusForTargets(userId, targetType, targetIds);
  }

  /**
   * Check if user has liked a target
   * @param {string} userId - User ID
   * @param {string} targetType - Target type
   * @param {string} targetId - Target ID
   * @returns {boolean} Whether user has liked
   */
  static hasLiked(userId, targetType, targetId) {
    if (!userId) {
      return false;
    }
    return LikeModel.hasLiked(userId, targetType, targetId);
  }
}

module.exports = LikeService;

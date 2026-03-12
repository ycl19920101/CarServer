const CommentModel = require('../models/comment');
const PostModel = require('../models/post');
const UserModel = require('../models/user');
const sensitiveWordFilter = require('../utils/sensitiveWordFilter');

/**
 * Comment Service
 * Handles all comment business logic
 */
class CommentService {
  /**
   * Create a new comment
   * @param {string} userId - User ID
   * @param {string} postId - Post ID
   * @param {Object} commentData - Comment data
   * @returns {Object} Created comment
   */
  static createComment(userId, postId, commentData) {
    // Verify post exists
    const post = PostModel.findById(postId);
    if (!post) {
      throw { code: 4001, message: 'Post not found' };
    }

    // Validate content
    if (!commentData.content || !commentData.content.trim()) {
      throw { code: 1001, message: 'Comment content is required' };
    }

    // Filter sensitive words
    const filteredContent = sensitiveWordFilter.filterLenient(commentData.content);

    // Check parent comment if replying
    let replyToUserId = null;
    if (commentData.parent_id) {
      const parentComment = CommentModel.findById(commentData.parent_id);
      if (!parentComment) {
        throw { code: 4001, message: 'Parent comment not found' };
      }
      if (parentComment.post_id !== postId) {
        throw { code: 1001, message: 'Parent comment does not belong to this post' };
      }
      replyToUserId = parentComment.user_id;
    }

    // Create comment
    const comment = CommentModel.create({
      post_id: postId,
      user_id: userId,
      parent_id: commentData.parent_id || null,
      reply_to_user_id: commentData.reply_to_user_id || replyToUserId,
      content: filteredContent,
      status: 'published'
    });

    // Increment post comment count
    PostModel.incrementCommentCount(postId);

    // Get author info
    const user = UserModel.findById(userId);

    return {
      ...comment,
      author_name: user?.username || null,
      author_avatar: user?.avatar || null
    };
  }

  /**
   * Get comments for a post
   * @param {string} postId - Post ID
   * @param {Object} options - Query options
   * @param {string} [userId] - Current user ID (for like status)
   * @returns {Object} Comments with pagination info
   */
  static getComments(postId, options, userId) {
    // Verify post exists
    const post = PostModel.findById(postId);
    if (!post) {
      throw { code: 4001, message: 'Post not found' };
    }

    const { comments, total, hasMore } = CommentModel.findByPostIdWithAuthor(postId, options);

    const LikeModel = require('../models/like');

    // Get like status and replies for each comment
    const commentsWithDetails = comments.map(comment => {
      let isLiked = false;
      if (userId) {
        isLiked = LikeModel.hasLiked(userId, LikeModel.TARGET_TYPES.COMMENT, comment.id);
      }

      // Get first few replies
      const replies = CommentModel.findRepliesWithAuthor(comment.id, { limit: 3 });

      return {
        ...comment,
        is_liked: isLiked,
        replies: replies.map(reply => ({
          ...reply,
          is_liked: userId ? LikeModel.hasLiked(userId, LikeModel.TARGET_TYPES.COMMENT, reply.id) : false
        })),
        reply_count: this.getReplyCount(comment.id)
      };
    });

    return {
      comments: commentsWithDetails,
      total,
      has_more: hasMore,
      page: Math.floor((options.offset || 0) / (options.limit || 20)) + 1,
      page_size: options.limit || 20
    };
  }

  /**
   * Get replies for a comment
   * @param {string} commentId - Comment ID
   * @param {Object} options - Query options
   * @param {string} [userId] - Current user ID (for like status)
   * @returns {Object} Replies with pagination info
   */
  static getReplies(commentId, options, userId) {
    const comment = CommentModel.findById(commentId);
    if (!comment) {
      throw { code: 4001, message: 'Comment not found' };
    }

    const replies = CommentModel.findRepliesWithAuthor(commentId, options);

    const LikeModel = require('../models/like');
    const repliesWithLikeStatus = replies.map(reply => ({
      ...reply,
      is_liked: userId ? LikeModel.hasLiked(userId, LikeModel.TARGET_TYPES.COMMENT, reply.id) : false
    }));

    return {
      replies: repliesWithLikeStatus,
      page: Math.floor((options.offset || 0) / (options.limit || 50)) + 1,
      page_size: options.limit || 50
    };
  }

  /**
   * Delete a comment
   * @param {string} commentId - Comment ID
   * @param {string} userId - User ID
   * @returns {Object} Result
   */
  static deleteComment(commentId, userId) {
    const comment = CommentModel.findById(commentId);

    if (!comment) {
      throw { code: 4001, message: 'Comment not found' };
    }

    // Check ownership
    if (comment.user_id !== userId) {
      throw { code: 3001, message: 'You can only delete your own comments' };
    }

    // Soft delete comment
    CommentModel.delete(commentId);

    // Decrement post comment count
    PostModel.decrementCommentCount(comment.post_id);

    return { message: 'Comment deleted successfully' };
  }

  /**
   * Get reply count for a comment
   * @param {string} commentId - Comment ID
   * @returns {number} Reply count
   */
  static getReplyCount(commentId) {
    const replies = CommentModel.findReplies(commentId, { limit: 1000 });
    return replies.length;
  }
}

module.exports = CommentService;

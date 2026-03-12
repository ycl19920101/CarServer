const PostModel = require('../models/post');
const PostMediaModel = require('../models/postMedia');
const UserModel = require('../models/user');
const sensitiveWordFilter = require('../utils/sensitiveWordFilter');

/**
 * Post Service
 * Handles all post business logic
 */
class PostService {
  /**
   * Create a new post with media
   * @param {string} userId - User ID
   * @param {Object} postData - Post data
   * @returns {Object} Created post with media
   */
  static createPost(userId, postData) {
    // Validate input
    if (!postData.title || !postData.title.trim()) {
      throw { code: 1001, message: 'Title is required' };
    }
    if (!postData.content || !postData.content.trim()) {
      throw { code: 1001, message: 'Content is required' };
    }

    // Filter sensitive words
    const filteredTitle = sensitiveWordFilter.filterLenient(postData.title);
    const filteredContent = sensitiveWordFilter.filterLenient(postData.content);

    // Create post
    const post = PostModel.create({
      user_id: userId,
      title: filteredTitle,
      content: filteredContent,
      status: postData.status || 'published'
    });

    // Create media records if provided
    let media = [];
    if (postData.media && Array.isArray(postData.media) && postData.media.length > 0) {
      const mediaData = postData.media.map((m, index) => ({
        post_id: post.id,
        type: m.type,
        url: m.url,
        thumbnail_url: m.thumbnail_url,
        width: m.width,
        height: m.height,
        size: m.size,
        duration: m.duration,
        sort_order: index
      }));
      media = PostMediaModel.batchCreate(mediaData);
    }

    return {
      ...post,
      media
    };
  }

  /**
   * Get post by ID with media and author info
   * @param {string} postId - Post ID
   * @param {string} [userId] - Current user ID (for like status)
   * @returns {Object} Post with details
   */
  static getPostById(postId, userId) {
    const post = PostModel.findByIdWithAuthor(postId);

    if (!post) {
      throw { code: 4001, message: 'Post not found' };
    }

    // Get media
    const media = PostMediaModel.findByPostId(postId);

    // Increment view count
    PostModel.incrementViewCount(postId);

    // Get like status if user is logged in
    let isLiked = false;
    if (userId) {
      const LikeModel = require('../models/like');
      isLiked = LikeModel.hasLiked(userId, LikeModel.TARGET_TYPES.POST, postId);
    }

    return {
      ...post,
      media,
      is_liked: isLiked
    };
  }

  /**
   * Get posts list with pagination
   * @param {Object} options - Query options
   * @param {string} [userId] - Current user ID (for like status)
   * @returns {Object} Posts with pagination info
   */
  static getPosts(options, userId) {
    const { posts, total, hasMore } = PostModel.findAllWithAuthor(options);

    // Get media for all posts
    const LikeModel = require('../models/like');
    const postsWithMedia = posts.map(post => {
      const media = PostMediaModel.findByPostId(post.id);

      // Get like status if user is logged in
      let isLiked = false;
      if (userId) {
        isLiked = LikeModel.hasLiked(userId, LikeModel.TARGET_TYPES.POST, post.id);
      }

      return {
        ...post,
        media,
        is_liked: isLiked
      };
    });

    return {
      posts: postsWithMedia,
      total,
      has_more: hasMore,
      page: Math.floor((options.offset || 0) / (options.limit || 20)) + 1,
      page_size: options.limit || 20
    };
  }

  /**
   * Update post
   * @param {string} postId - Post ID
   * @param {string} userId - User ID
   * @param {Object} updates - Update data
   * @returns {Object} Updated post
   */
  static updatePost(postId, userId, updates) {
    const post = PostModel.findById(postId);

    if (!post) {
      throw { code: 4001, message: 'Post not found' };
    }

    // Check ownership
    if (post.user_id !== userId) {
      throw { code: 3001, message: 'You can only edit your own posts' };
    }

    // Filter sensitive words if content is being updated
    const filteredUpdates = {};
    if (updates.title) {
      filteredUpdates.title = sensitiveWordFilter.filterLenient(updates.title);
    }
    if (updates.content) {
      filteredUpdates.content = sensitiveWordFilter.filterLenient(updates.content);
    }

    const updatedPost = PostModel.update(postId, filteredUpdates);

    // Get media
    const media = PostMediaModel.findByPostId(postId);

    return {
      ...updatedPost,
      media
    };
  }

  /**
   * Delete post (soft delete)
   * @param {string} postId - Post ID
   * @param {string} userId - User ID
   * @returns {Object} Result
   */
  static deletePost(postId, userId) {
    const post = PostModel.findById(postId);

    if (!post) {
      throw { code: 4001, message: 'Post not found' };
    }

    // Check ownership
    if (post.user_id !== userId) {
      throw { code: 3001, message: 'You can only delete your own posts' };
    }

    // Soft delete post
    PostModel.delete(postId);

    // Delete associated likes
    const LikeModel = require('../models/like');
    LikeModel.deleteByTarget(LikeModel.TARGET_TYPES.POST, postId);

    return { message: 'Post deleted successfully' };
  }

  /**
   * Get posts by user
   * @param {string} targetUserId - Target user ID
   * @param {Object} options - Query options
   * @param {string} [currentUserId] - Current user ID (for like status)
   * @returns {Object} Posts with pagination info
   */
  static getPostsByUser(targetUserId, options, currentUserId) {
    // Verify user exists
    const user = UserModel.findById(targetUserId);
    if (!user) {
      throw { code: 4001, message: 'User not found' };
    }

    const posts = PostModel.findByUserId(targetUserId, options);

    const LikeModel = require('../models/like');
    const postsWithMedia = posts.map(post => {
      const media = PostMediaModel.findByPostId(post.id);

      let isLiked = false;
      if (currentUserId) {
        isLiked = LikeModel.hasLiked(currentUserId, LikeModel.TARGET_TYPES.POST, post.id);
      }

      return {
        ...post,
        media,
        is_liked: isLiked,
        author_name: user.username,
        author_avatar: user.avatar
      };
    });

    return {
      posts: postsWithMedia,
      page: Math.floor((options.offset || 0) / (options.limit || 20)) + 1,
      page_size: options.limit || 20
    };
  }
}

module.exports = PostService;

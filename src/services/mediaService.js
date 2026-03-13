const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

/**
 * Media Service
 * Handles media file processing
 */
class MediaService {
  /**
   * Process an image file - resize and generate thumbnail
   * @param {Object} file - Multer file object
   * @returns {Object} Processed image info
   */
  static async processImage(file) {
    const filename = path.basename(file.path);
    const ext = path.extname(filename);
    const baseName = path.basename(filename, ext);

    // Create thumbnail directory if it doesn't exist
    const thumbnailDir = path.join(path.dirname(file.path), 'thumbnails');
    if (!fs.existsSync(thumbnailDir)) {
      fs.mkdirSync(thumbnailDir, { recursive: true });
    }

    // Generate thumbnail
    const thumbnailPath = path.join(thumbnailDir, `${baseName}_thumb${ext}`);

    try {
      // Get image metadata
      const image = sharp(file.path);
      const metadata = await image.metadata();

      // Generate thumbnail (max 300px width)
      await image
        .resize(300, 300, {
          fit: 'inside',
          withoutEnlargement: true
        })
        .toFile(thumbnailPath);

      // Get thumbnail stats
      const thumbnailStats = fs.statSync(thumbnailPath);

      return {
        url: this.getPathUrl(file.path),
        thumbnail_url: this.getPathUrl(thumbnailPath),
        width: metadata.width,
        height: metadata.height,
        size: file.size,
        thumbnail_size: thumbnailStats.size,
        type: 'image',
        filename: filename
      };
    } catch (error) {
      console.error('Error processing image:', error);
      throw { code: 1005, message: 'Failed to process image', details: error.message };
    }
  }

  /**
   * Process a video file - generate thumbnail
   * @param {Object} file - Multer file object
   * @returns {Object} Processed video info
   */
  static async processVideo(file) {
    const filename = path.basename(file.path);
    const ext = path.extname(filename);
    const baseName = path.basename(filename, ext);

    // Create thumbnail directory if it doesn't exist
    const thumbnailDir = path.join(path.dirname(file.path), 'thumbnails');
    if (!fs.existsSync(thumbnailDir)) {
      fs.mkdirSync(thumbnailDir, { recursive: true });
    }

    const thumbnailPath = path.join(thumbnailDir, `${baseName}_thumb.jpg`);

    try {
      // Get video metadata using ffprobe (optional - requires ffprobe installed)
      // For now, return basic info without duration
      const videoInfo = {
        url: this.getPathUrl(file.path),
        thumbnail_url: null,
        width: null,
        height: null,
        size: file.size,
        duration: null,
        type: 'video',
        filename: filename
      };

      // Try to get video metadata if ffprobe is available
      try {
        const { execSync } = require('child_process');
        const ffprobePath = execSync('which ffprobe 2>/dev/null || echo ""').toString().trim();

        if (ffprobePath) {
          const cmd = `ffprobe -v quiet -print_format json -show_format -show_streams "${file.path}"`;
          const result = JSON.parse(execSync(cmd).toString());

          if (result.streams && result.streams.length > 0) {
            const videoStream = result.streams.find(s => s.codec_type === 'video');
            if (videoStream) {
              videoInfo.width = videoStream.width;
              videoInfo.height = videoStream.height;
            }
          }

          if (result.format && result.format.duration) {
            videoInfo.duration = parseFloat(result.format.duration);
          }
        }
      } catch (e) {
        // ffprobe not available, use defaults
        console.log('ffprobe not available, skipping video metadata extraction');
      }

      return videoInfo;
    } catch (error) {
      console.error('Error processing video:', error);
      throw { code: 1006, message: 'Failed to process video', details: error.message };
    }
  }

  /**
   * Convert file path to URL path
   * @param {string} filePath - Full file path
   * @returns {string} URL path
   */
  static getPathUrl(filePath) {
    // Get relative path from uploads directory
    const uploadsDir = path.join(__dirname, '../../uploads');
    const relativePath = path.relative(uploadsDir, filePath);
    return `/uploads/${relativePath.split(path.sep).join('/')}`;
  }

  /**
   * Delete file
   * @param {string} filePath - Path to the file
   * @returns {boolean} Success status
   */
  static deleteFile(filePath) {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }
}

module.exports = MediaService;

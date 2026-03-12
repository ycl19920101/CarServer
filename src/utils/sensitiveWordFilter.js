const SensitiveWordModel = require('../models/sensitiveWord');

/**
 * Sensitive Word Filter Utility
 * Provides caching and filtering functionality for sensitive words
 */
class SensitiveWordFilter {
  constructor() {
    this.wordsCache = null;
    this.cacheExpiry = null;
    this.cacheTTL = 5 * 60 * 1000; // 5 minutes cache
  }

  /**
   * Get cached words or load from database
   * @returns {Array} Array of sensitive word objects
   */
  getWords() {
    const now = Date.now();

    if (this.wordsCache && this.cacheExpiry && now < this.cacheExpiry) {
      return this.wordsCache;
    }

    // Load from database
    this.wordsCache = SensitiveWordModel.getAllWords();
    this.cacheExpiry = now + this.cacheTTL;

    return this.wordsCache;
  }

  /**
   * Clear the cache (call after adding/removing words)
   */
  clearCache() {
    this.wordsCache = null;
    this.cacheExpiry = null;
  }

  /**
   * Filter sensitive words in text
   * @param {string} text - Text to filter
   * @param {Object} options - Filter options
   * @returns {Object} Filtered text and info about replacements
   */
  filter(text, options = {}) {
    if (!text || typeof text !== 'string') {
      return { filteredText: text, hasSensitiveContent: false, replacements: [] };
    }

    const words = this.getWords();
    let filteredText = text;
    const replacements = [];
    let hasSensitiveContent = false;

    for (const wordObj of words) {
      const { word, replacement } = wordObj;

      // Case-insensitive matching for the word
      const regex = new RegExp(this.escapeRegex(word), 'gi');
      const matches = text.match(regex);

      if (matches) {
        hasSensitiveContent = true;
        filteredText = filteredText.replace(regex, replacement);
        replacements.push({
          original: word,
          replacement: replacement,
          count: matches.length
        });
      }
    }

    return {
      filteredText,
      hasSensitiveContent,
      replacements
    };
  }

  /**
   * Check if text contains sensitive words
   * @param {string} text - Text to check
   * @returns {boolean} Whether text contains sensitive words
   */
  containsSensitiveWords(text) {
    if (!text || typeof text !== 'string') {
      return false;
    }

    const words = this.getWords();

    for (const wordObj of words) {
      const regex = new RegExp(this.escapeRegex(wordObj.word), 'gi');
      if (regex.test(text)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get list of sensitive words found in text
   * @param {string} text - Text to check
   * @returns {Array} Array of found sensitive words
   */
  getFoundWords(text) {
    if (!text || typeof text !== 'string') {
      return [];
    }

    const words = this.getWords();
    const foundWords = [];

    for (const wordObj of words) {
      const regex = new RegExp(this.escapeRegex(wordObj.word), 'gi');
      const matches = text.match(regex);
      if (matches) {
        foundWords.push({
          word: wordObj.word,
          category: wordObj.category,
          severity: wordObj.severity,
          count: matches.length
        });
      }
    }

    return foundWords;
  }

  /**
   * Escape special regex characters
   * @param {string} string - String to escape
   * @returns {string} Escaped string
   */
  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Filter text and throw error if sensitive content found (for strict mode)
   * @param {string} text - Text to filter
   * @param {string} fieldName - Field name for error message
   * @returns {string} Filtered text
   * @throws {Error} If sensitive content found
   */
  filterStrict(text, fieldName = 'content') {
    const result = this.filter(text);

    if (result.hasSensitiveContent) {
      const foundWords = result.replacements.map(r => r.original).join(', ');
      throw {
        code: 3001,
        message: `${fieldName} contains sensitive words`,
        details: { foundWords, replacements: result.replacements }
      };
    }

    return result.filteredText;
  }

  /**
   * Filter text with automatic replacement (lenient mode)
   * @param {string} text - Text to filter
   * @returns {string} Filtered text
   */
  filterLenient(text) {
    const result = this.filter(text);
    return result.filteredText;
  }
}

// Export singleton instance
const sensitiveWordFilter = new SensitiveWordFilter();

module.exports = sensitiveWordFilter;

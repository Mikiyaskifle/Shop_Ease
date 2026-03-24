const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateUser } = require('../middleware/auth');
const router = express.Router();

// Get reviews for a product
router.get('/product/:productId', async (req, res) => {
  try {
    const productId = req.params.productId;
    const { page = 1, limit = 10, sort = 'created_at', order = 'desc' } = req.query;
    const offset = (page - 1) * limit;

    // Check if product exists
    const [products] = await pool.execute(
      'SELECT id, name FROM products WHERE id = ? AND is_active = 1',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Get total count
    const [countResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM reviews WHERE product_id = ?',
      [productId]
    );
    const total = countResult[0].total;

    // Get reviews
    const [reviews] = await pool.execute(
      `SELECT 
        r.id, r.rating, r.comment, r.created_at, r.updated_at,
        u.name as user_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.product_id = ?
      ORDER BY r.${sort} ${order}
      LIMIT ? OFFSET ?`,
      [productId, limit, offset]
    );

    res.json({
      success: true,
      message: 'Reviews retrieved successfully',
      data: {
        product: products[0],
        reviews,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: total,
          total_pages: Math.ceil(total / limit),
          has_next: page * limit < total,
          has_prev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add review for a product
router.post('/', authenticateUser, [
  body('product_id').isInt({ min: 1 }).withMessage('Product ID must be a positive integer'),
  body('order_id').optional().isInt({ min: 1 }).withMessage('Order ID must be a positive integer'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim().isLength({ min: 1, max: 1000 }).withMessage('Comment must be between 1 and 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { product_id, order_id, rating, comment } = req.body;
    const userId = req.user.id;

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Check if product exists
      const [products] = await connection.execute(
        'SELECT id, name FROM products WHERE id = ? AND is_active = 1',
        [product_id]
      );

      if (products.length === 0) {
        throw new Error('Product not found');
      }

      // If order_id is provided, verify user purchased the product
      if (order_id) {
        const [orderItems] = await connection.execute(
          `SELECT oi.id 
          FROM order_items oi
          JOIN orders o ON oi.order_id = o.id
          WHERE oi.order_id = ? AND oi.product_id = ? AND o.user_id = ? 
            AND o.status = 'delivered'`,
          [order_id, product_id, userId]
        );

        if (orderItems.length === 0) {
          throw new Error('You can only review products from delivered orders');
        }
      }

      // Check if user already reviewed this product
      const [existingReviews] = await connection.execute(
        'SELECT id FROM reviews WHERE user_id = ? AND product_id = ?',
        [userId, product_id]
      );

      if (existingReviews.length > 0) {
        throw new Error('You have already reviewed this product');
      }

      // Add review
      const [result] = await connection.execute(
        'INSERT INTO reviews (user_id, product_id, order_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
        [userId, product_id, order_id || null, rating, comment || null]
      );

      // Update product rating and review count
      await connection.execute(
        `UPDATE products SET 
          rating = (
            SELECT AVG(rating) FROM reviews WHERE product_id = ?
          ),
          review_count = review_count + 1
        WHERE id = ?`,
        [product_id, product_id]
      );

      await connection.commit();

      res.status(201).json({
        success: true,
        message: 'Review added successfully',
        data: {
          review: {
            id: result.insertId,
            user_id: userId,
            product_id,
            order_id: order_id || null,
            rating,
            comment: comment || null
          }
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Add review error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Internal server error'
    });
  }
});

// Update review
router.put('/:id', authenticateUser, [
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment').optional().trim().isLength({ min: 1, max: 1000 }).withMessage('Comment must be between 1 and 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const reviewId = req.params.id;
    const userId = req.user.id;
    const { rating, comment } = req.body;

    // Check if review exists and belongs to user
    const [reviews] = await pool.execute(
      'SELECT id, product_id, rating, comment FROM reviews WHERE id = ? AND user_id = ?',
      [reviewId, userId]
    );

    if (reviews.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    const review = reviews[0];

    // Build update query
    const updateFields = [];
    const updateValues = [];

    if (rating !== undefined) {
      updateFields.push('rating = ?');
      updateValues.push(rating);
    }
    if (comment !== undefined) {
      updateFields.push('comment = ?');
      updateValues.push(comment);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updateFields.push('updated_at = NOW()');
    updateValues.push(reviewId);

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Update review
      await connection.execute(
        `UPDATE reviews SET ${updateFields.join(', ')} WHERE id = ?`,
        updateValues
      );

      // Update product rating
      await connection.execute(
        `UPDATE products SET 
          rating = (
            SELECT AVG(rating) FROM reviews WHERE product_id = ?
          )
        WHERE id = ?`,
        [review.product_id, review.product_id]
      );

      await connection.commit();

      res.json({
        success: true,
        message: 'Review updated successfully'
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete review
router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const reviewId = req.params.id;
    const userId = req.user.id;

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Get review details before deletion
      const [reviews] = await connection.execute(
        'SELECT id, product_id FROM reviews WHERE id = ? AND user_id = ?',
        [reviewId, userId]
      );

      if (reviews.length === 0) {
        throw new Error('Review not found');
      }

      const review = reviews[0];

      // Delete review
      await connection.execute('DELETE FROM reviews WHERE id = ?', [reviewId]);

      // Update product rating and review count
      await connection.execute(
        `UPDATE products SET 
          rating = (
            SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE product_id = ?
          ),
          review_count = review_count - 1
        WHERE id = ?`,
        [review.product_id, review.product_id]
      );

      await connection.commit();

      res.json({
        success: true,
        message: 'Review deleted successfully'
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Internal server error'
    });
  }
});

// Get user's reviews
router.get('/my-reviews', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    // Get total count
    const [countResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM reviews WHERE user_id = ?',
      [userId]
    );
    const total = countResult[0].total;

    // Get user's reviews
    const [reviews] = await pool.execute(
      `SELECT 
        r.id, r.rating, r.comment, r.created_at, r.updated_at,
        p.id as product_id, p.name as product_name, p.images
      FROM reviews r
      JOIN products p ON r.product_id = p.id
      WHERE r.user_id = ?
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?`,
      [userId, limit, offset]
    );

    // Parse images
    const formattedReviews = reviews.map(review => ({
      ...review,
      images: review.images ? JSON.parse(review.images) : []
    }));

    res.json({
      success: true,
      message: 'User reviews retrieved successfully',
      data: {
        reviews: formattedReviews,
        pagination: {
          current_page: parseInt(page),
          per_page: parseInt(limit),
          total: total,
          total_pages: Math.ceil(total / limit),
          has_next: page * limit < total,
          has_prev: page > 1
        }
      }
    });
  } catch (error) {
    console.error('Get user reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

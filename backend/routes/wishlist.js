const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateUser } = require('../middleware/auth');
const router = express.Router();

// Get user's wishlist
router.get('/', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;

    const [wishlistItems] = await pool.execute(
      `SELECT 
        w.id, w.created_at,
        p.id as product_id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.is_active, p.created_at as product_created_at
      FROM wishlist w
      JOIN products p ON w.product_id = p.id
      WHERE w.user_id = ?
      ORDER BY w.created_at DESC`,
      [userId]
    );

    // Parse images and check availability
    const formattedItems = wishlistItems.map(item => ({
      ...item,
      images: item.images ? JSON.parse(item.images) : [],
      available: item.is_active && item.stock_quantity > 0
    }));

    res.json({
      success: true,
      message: 'Wishlist retrieved successfully',
      data: { items: formattedItems }
    });
  } catch (error) {
    console.error('Get wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add item to wishlist
router.post('/add', authenticateUser, [
  body('product_id').isInt({ min: 1 }).withMessage('Product ID must be a positive integer')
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

    const { product_id } = req.body;
    const userId = req.user.id;

    // Check if product exists and is active
    const [products] = await pool.execute(
      'SELECT id, name, is_active FROM products WHERE id = ?',
      [product_id]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const product = products[0];

    if (!product.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Product is not available'
      });
    }

    // Check if item already in wishlist
    const [existingItems] = await pool.execute(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [userId, product_id]
    );

    if (existingItems.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Product already in wishlist'
      });
    }

    // Add to wishlist
    const [result] = await pool.execute(
      'INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)',
      [userId, product_id]
    );

    res.status(201).json({
      success: true,
      message: 'Product added to wishlist successfully',
      data: {
        wishlist_item_id: result.insertId,
        product_id
      }
    });
  } catch (error) {
    console.error('Add to wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Remove item from wishlist
router.delete('/remove/:itemId', authenticateUser, async (req, res) => {
  try {
    const itemId = req.params.itemId;
    const userId = req.user.id;

    // Check if wishlist item exists and belongs to user
    const [wishlistItems] = await pool.execute(
      'SELECT id FROM wishlist WHERE id = ? AND user_id = ?',
      [itemId, userId]
    );

    if (wishlistItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Wishlist item not found'
      });
    }

    // Remove wishlist item
    await pool.execute('DELETE FROM wishlist WHERE id = ?', [itemId]);

    res.json({
      success: true,
      message: 'Product removed from wishlist successfully'
    });
  } catch (error) {
    console.error('Remove wishlist item error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Remove item from wishlist by product ID
router.delete('/product/:productId', authenticateUser, async (req, res) => {
  try {
    const productId = req.params.productId;
    const userId = req.user.id;

    // Check if wishlist item exists and belongs to user
    const [wishlistItems] = await pool.execute(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [userId, productId]
    );

    if (wishlistItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found in wishlist'
      });
    }

    // Remove wishlist item
    await pool.execute(
      'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?',
      [userId, productId]
    );

    res.json({
      success: true,
      message: 'Product removed from wishlist successfully'
    });
  } catch (error) {
    console.error('Remove product from wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Clear entire wishlist
router.delete('/clear', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;

    await pool.execute('DELETE FROM wishlist WHERE user_id = ?', [userId]);

    res.json({
      success: true,
      message: 'Wishlist cleared successfully'
    });
  } catch (error) {
    console.error('Clear wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Check if product is in user's wishlist
router.get('/check/:productId', authenticateUser, async (req, res) => {
  try {
    const productId = req.params.productId;
    const userId = req.user.id;

    const [wishlistItems] = await pool.execute(
      'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
      [userId, productId]
    );

    res.json({
      success: true,
      message: 'Wishlist check completed',
      data: {
        in_wishlist: wishlistItems.length > 0
      }
    });
  } catch (error) {
    console.error('Check wishlist error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Move item from wishlist to cart
router.post('/move-to-cart/:productId', authenticateUser, async (req, res) => {
  try {
    const productId = req.params.productId;
    const userId = req.user.id;
    const { quantity = 1 } = req.body;

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Check if product exists and is active
      const [products] = await connection.execute(
        'SELECT id, name, stock_quantity, is_active FROM products WHERE id = ?',
        [productId]
      );

      if (products.length === 0) {
        throw new Error('Product not found');
      }

      const product = products[0];

      if (!product.is_active) {
        throw new Error('Product is not available');
      }

      if (product.stock_quantity < quantity) {
        throw new Error(`Only ${product.stock_quantity} items available in stock`);
      }

      // Check if product is in wishlist
      const [wishlistItems] = await connection.execute(
        'SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?',
        [userId, productId]
      );

      if (wishlistItems.length === 0) {
        throw new Error('Product not found in wishlist');
      }

      // Check if item already in cart
      const [cartItems] = await connection.execute(
        'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
        [userId, productId]
      );

      if (cartItems.length > 0) {
        // Update quantity
        const newQuantity = cartItems[0].quantity + quantity;
        
        if (product.stock_quantity < newQuantity) {
          throw new Error(`Cannot add more items. Only ${product.stock_quantity} available in stock`);
        }

        await connection.execute(
          'UPDATE cart SET quantity = ?, updated_at = NOW() WHERE id = ?',
          [newQuantity, cartItems[0].id]
        );
      } else {
        // Add new item to cart
        await connection.execute(
          'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
          [userId, productId, quantity]
        );
      }

      // Remove from wishlist
      await connection.execute(
        'DELETE FROM wishlist WHERE user_id = ? AND product_id = ?',
        [userId, productId]
      );

      await connection.commit();

      res.json({
        success: true,
        message: 'Product moved to cart successfully',
        data: {
          product_id: productId,
          quantity: cartItems.length > 0 ? cartItems[0].quantity + quantity : quantity
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Move to cart error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Internal server error'
    });
  }
});

module.exports = router;

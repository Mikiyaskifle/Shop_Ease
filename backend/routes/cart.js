const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateUser } = require('../middleware/auth');
const router = express.Router();

// Get user's cart
router.get('/', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;

    const [cartItems] = await pool.execute(
      `SELECT 
        c.id, c.quantity,
        p.id as product_id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.is_active
      FROM cart c
      JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ?
      ORDER BY c.created_at DESC`,
      [userId]
    );

    // Parse images and check availability
    const formattedItems = cartItems.map(item => ({
      ...item,
      images: item.images ? JSON.parse(item.images) : [],
      available: item.is_active && item.stock_quantity > 0,
      total_price: item.price * item.quantity
    }));

    // Calculate cart totals
    const subtotal = formattedItems.reduce((sum, item) => sum + (item.available ? item.total_price : 0), 0);
    const totalItems = formattedItems.reduce((sum, item) => sum + item.quantity, 0);
    const availableItems = formattedItems.filter(item => item.available).length;

    res.json({
      success: true,
      message: 'Cart retrieved successfully',
      data: {
        items: formattedItems,
        summary: {
          total_items: totalItems,
          available_items: availableItems,
          subtotal: subtotal
        }
      }
    });
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Add item to cart
router.post('/add', authenticateUser, [
  body('product_id').isInt({ min: 1 }).withMessage('Product ID must be a positive integer'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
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

    const { product_id, quantity } = req.body;
    const userId = req.user.id;

    // Check if product exists and is active
    const [products] = await pool.execute(
      'SELECT id, name, stock_quantity, is_active FROM products WHERE id = ?',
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

    if (product.stock_quantity < quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock_quantity} items available in stock`
      });
    }

    // Check if item already in cart
    const [existingItems] = await pool.execute(
      'SELECT id, quantity FROM cart WHERE user_id = ? AND product_id = ?',
      [userId, product_id]
    );

    if (existingItems.length > 0) {
      // Update quantity
      const newQuantity = existingItems[0].quantity + quantity;
      
      if (product.stock_quantity < newQuantity) {
        return res.status(400).json({
          success: false,
          message: `Cannot add more items. Only ${product.stock_quantity} available in stock`
        });
      }

      await pool.execute(
        'UPDATE cart SET quantity = ?, updated_at = NOW() WHERE id = ?',
        [newQuantity, existingItems[0].id]
      );

      res.json({
        success: true,
        message: 'Cart updated successfully',
        data: {
          cart_item_id: existingItems[0].id,
          product_id,
          quantity: newQuantity
        }
      });
    } else {
      // Add new item
      const [result] = await pool.execute(
        'INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)',
        [userId, product_id, quantity]
      );

      res.status(201).json({
        success: true,
        message: 'Item added to cart successfully',
        data: {
          cart_item_id: result.insertId,
          product_id,
          quantity
        }
      });
    }
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update cart item quantity
router.patch('/update/:itemId', authenticateUser, [
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1')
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

    const itemId = req.params.itemId;
    const { quantity } = req.body;
    const userId = req.user.id;

    // Check if cart item exists and belongs to user
    const [cartItems] = await pool.execute(
      `SELECT c.id, c.product_id, c.quantity
      FROM cart c
      WHERE c.id = ? AND c.user_id = ?`,
      [itemId, userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cart item not found'
      });
    }

    const cartItem = cartItems[0];

    // Check product stock
    const [products] = await pool.execute(
      'SELECT stock_quantity, is_active FROM products WHERE id = ?',
      [cartItem.product_id]
    );

    const product = products[0];

    if (!product.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Product is no longer available'
      });
    }

    if (product.stock_quantity < quantity) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock_quantity} items available in stock`
      });
    }

    // Update cart item
    await pool.execute(
      'UPDATE cart SET quantity = ?, updated_at = NOW() WHERE id = ?',
      [quantity, itemId]
    );

    res.json({
      success: true,
      message: 'Cart item updated successfully',
      data: {
        cart_item_id: itemId,
        quantity
      }
    });
  } catch (error) {
    console.error('Update cart item error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Remove item from cart
router.delete('/remove/:itemId', authenticateUser, async (req, res) => {
  try {
    const itemId = req.params.itemId;
    const userId = req.user.id;

    // Check if cart item exists and belongs to user
    const [cartItems] = await pool.execute(
      'SELECT id FROM cart WHERE id = ? AND user_id = ?',
      [itemId, userId]
    );

    if (cartItems.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Cart item not found'
      });
    }

    // Remove cart item
    await pool.execute('DELETE FROM cart WHERE id = ?', [itemId]);

    res.json({
      success: true,
      message: 'Item removed from cart successfully'
    });
  } catch (error) {
    console.error('Remove cart item error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Clear entire cart
router.delete('/clear', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;

    await pool.execute('DELETE FROM cart WHERE user_id = ?', [userId]);

    res.json({
      success: true,
      message: 'Cart cleared successfully'
    });
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get cart summary (for checkout page)
router.get('/summary', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;

    const [cartItems] = await pool.execute(
      `SELECT 
        c.id, c.quantity,
        p.id as product_id, p.name, p.price, p.stock_quantity, 
        p.images, p.is_active
      FROM cart c
      JOIN products p ON c.product_id = p.id
      WHERE c.user_id = ? AND p.is_active = 1 AND p.stock_quantity > 0`
      [userId]
    );

    // Parse images and calculate totals
    const availableItems = cartItems.map(item => ({
      ...item,
      images: item.images ? JSON.parse(item.images) : [],
      total_price: item.price * item.quantity
    }));

    const subtotal = availableItems.reduce((sum, item) => sum + item.total_price, 0);
    const totalItems = availableItems.reduce((sum, item) => sum + item.quantity, 0);

    res.json({
      success: true,
      message: 'Cart summary retrieved successfully',
      data: {
        items: availableItems,
        summary: {
          total_items: totalItems,
          subtotal: subtotal,
          item_count: availableItems.length
        }
      }
    });
  } catch (error) {
    console.error('Get cart summary error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

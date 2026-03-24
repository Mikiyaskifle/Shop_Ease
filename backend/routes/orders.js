const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateUser } = require('../middleware/auth');
const router = express.Router();

// Generate unique order number
const generateOrderNumber = () => {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 1000);
  return `ORD${timestamp}${random}`;
};

// Create new order
router.post('/', authenticateUser, [
  body('items').isArray({ min: 1 }).withMessage('Order must contain at least one item'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('Product ID must be a positive integer'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('payment_method').isIn(['cod', 'mobile_banking']).withMessage('Invalid payment method'),
  body('shipping_address').notEmpty().withMessage('Shipping address is required')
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

    const { items, payment_method, shipping_address } = req.body;
    const userId = req.user.id;

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Validate products and calculate total
      let totalAmount = 0;
      const orderItems = [];

      for (const item of items) {
        // Check product availability
        const [products] = await connection.execute(
          'SELECT id, name, price, stock_quantity, is_active FROM products WHERE id = ?',
          [item.product_id]
        );

        if (products.length === 0 || !products[0].is_active) {
          throw new Error(`Product with ID ${item.product_id} not found or inactive`);
        }

        const product = products[0];

        if (product.stock_quantity < item.quantity) {
          throw new Error(`Insufficient stock for product: ${product.name}`);
        }

        const itemTotal = product.price * item.quantity;
        totalAmount += itemTotal;

        orderItems.push({
          product_id: product.id,
          product_name: product.name,
          quantity: item.quantity,
          price_per_unit: product.price,
          total_price: itemTotal
        });

        // Update stock
        await connection.execute(
          'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
          [item.quantity, product.id]
        );
      }

      // Create order
      const orderNumber = generateOrderNumber();
      const [orderResult] = await connection.execute(
        `INSERT INTO orders 
        (user_id, order_number, total_amount, payment_method, shipping_address, status, payment_status) 
        VALUES (?, ?, ?, ?, ?, 'pending', ?)`,
        [userId, orderNumber, totalAmount, payment_method, shipping_address, 
         payment_method === 'cod' ? 'paid' : 'pending']
      );

      const orderId = orderResult.insertId;

      // Insert order items
      for (const item of orderItems) {
        await connection.execute(
          'INSERT INTO order_items (order_id, product_id, quantity, price_per_unit, total_price) VALUES (?, ?, ?, ?, ?)',
          [orderId, item.product_id, item.quantity, item.price_per_unit, item.total_price]
        );
      }

      // Clear user cart
      await connection.execute('DELETE FROM cart WHERE user_id = ?', [userId]);

      await connection.commit();

      // Get complete order details
      const [orderDetails] = await connection.execute(
        `SELECT 
          o.id, o.order_number, o.total_amount, o.status, o.payment_method, 
          o.payment_status, o.shipping_address, o.created_at,
          u.name as user_name, u.email as user_email
        FROM orders o
        JOIN users u ON o.user_id = u.id
        WHERE o.id = ?`,
        [orderId]
      );

      const [orderItemsResult] = await connection.execute(
        `SELECT 
          oi.id, oi.quantity, oi.price_per_unit, oi.total_price,
          p.name as product_name, p.images
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?`,
        [orderId]
      );

      // Parse images
      const formattedItems = orderItemsResult.map(item => ({
        ...item,
        images: item.images ? JSON.parse(item.images) : []
      }));

      res.status(201).json({
        success: true,
        message: 'Order created successfully',
        data: {
          order: {
            ...orderDetails[0],
            items: formattedItems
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
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Internal server error'
    });
  }
});

// Get user's orders
router.get('/my-orders', authenticateUser, async (req, res) => {
  try {
    const userId = req.user.id;
    const { page = 1, limit = 10, status } = req.query;
    const offset = (page - 1) * limit;

    // Build WHERE conditions
    let whereConditions = ['o.user_id = ?'];
    let params = [userId];

    if (status) {
      whereConditions.push('o.status = ?');
      params.push(status);
    }

    const whereClause = whereConditions.join(' AND ');

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM orders o WHERE ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // Get orders
    const [orders] = await pool.execute(
      `SELECT 
        o.id, o.order_number, o.total_amount, o.status, o.payment_method,
        o.payment_status, o.shipping_address, o.created_at, o.updated_at
      FROM orders o
      WHERE ${whereClause}
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    // Get order items for each order
    const ordersWithItems = await Promise.all(
      orders.map(async (order) => {
        const [items] = await pool.execute(
          `SELECT 
            oi.id, oi.quantity, oi.price_per_unit, oi.total_price,
            p.name as product_name, p.images
          FROM order_items oi
          JOIN products p ON oi.product_id = p.id
          WHERE oi.order_id = ?`,
          [order.id]
        );

        const formattedItems = items.map(item => ({
          ...item,
          images: item.images ? JSON.parse(item.images) : []
        }));

        return {
          ...order,
          items: formattedItems
        };
      })
    );

    res.json({
      success: true,
      message: 'Orders retrieved successfully',
      data: {
        orders: ordersWithItems,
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
    console.error('Get user orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single order details
router.get('/:id', authenticateUser, async (req, res) => {
  try {
    const orderId = req.params.id;
    const userId = req.user.id;

    // Get order details
    const [orders] = await pool.execute(
      `SELECT 
        o.id, o.order_number, o.total_amount, o.status, o.payment_method,
        o.payment_status, o.shipping_address, o.screenshot_path, o.admin_notes,
        o.created_at, o.updated_at, o.user_id
      FROM orders o
      WHERE o.id = ?`,
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orders[0];

    // Check if order belongs to user
    if (order.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Get order items
    const [items] = await pool.execute(
      `SELECT 
        oi.id, oi.quantity, oi.price_per_unit, oi.total_price,
        p.name as product_name, p.description, p.images
      FROM order_items oi
      JOIN products p ON oi.product_id = p.id
      WHERE oi.order_id = ?`,
      [orderId]
    );

    // Get payment verification status if mobile banking
    let paymentVerification = null;
    if (order.payment_method === 'mobile_banking') {
      const [verification] = await pool.execute(
        `SELECT 
          pv.id, pv.verification_status, pv.rejection_reason, pv.verified_at,
          a.name as admin_name
        FROM payment_verifications pv
        LEFT JOIN admins a ON pv.admin_id = a.id
        WHERE pv.order_id = ?`,
        [orderId]
      );
      paymentVerification = verification[0] || null;
    }

    const formattedItems = items.map(item => ({
      ...item,
      images: item.images ? JSON.parse(item.images) : []
    }));

    res.json({
      success: true,
      message: 'Order details retrieved successfully',
      data: {
        order: {
          ...order,
          items: formattedItems,
          payment_verification: paymentVerification
        }
      }
    });
  } catch (error) {
    console.error('Get order details error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Cancel order
router.patch('/:id/cancel', authenticateUser, async (req, res) => {
  try {
    const orderId = req.params.id;
    const userId = req.user.id;

    // Get order details
    const [orders] = await pool.execute(
      'SELECT id, user_id, status, payment_method FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orders[0];

    // Check if order belongs to user
    if (order.user_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if order can be cancelled
    if (order.status === 'shipped' || order.status === 'delivered' || order.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled at this stage'
      });
    }

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Update order status
      await connection.execute(
        'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?',
        ['cancelled', orderId]
      );

      // Restore stock for cancelled order
      const [orderItems] = await connection.execute(
        'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
        [orderId]
      );

      for (const item of orderItems) {
        await connection.execute(
          'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }

      await connection.commit();

      res.json({
        success: true,
        message: 'Order cancelled successfully'
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

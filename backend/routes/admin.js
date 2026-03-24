const express = require('express');
const { body, query, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const { authenticateAdmin } = require('../middleware/auth');
const router = express.Router();

// Get admin dashboard statistics
router.get('/dashboard', authenticateAdmin, async (req, res) => {
  try {
    // Get overall statistics
    const [stats] = await pool.execute(`
      SELECT 
        (SELECT COUNT(*) FROM users WHERE is_active = 1) as total_users,
        (SELECT COUNT(*) FROM products WHERE is_active = 1) as total_products,
        (SELECT COUNT(*) FROM orders) as total_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'pending') as pending_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'processing') as processing_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'shipped') as shipped_orders,
        (SELECT COUNT(*) FROM orders WHERE status = 'delivered') as delivered_orders,
        (SELECT COUNT(*) FROM orders WHERE payment_method = 'mobile_banking' AND payment_status = 'pending') as pending_payments,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE payment_status = 'paid') as total_revenue,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE payment_status = 'paid' AND DATE(created_at) = CURDATE()) as today_revenue,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE payment_status = 'paid' AND MONTH(created_at) = MONTH(CURDATE()) AND YEAR(created_at) = YEAR(CURDATE())) as month_revenue
    `);

    // Get recent orders
    const [recentOrders] = await pool.execute(`
      SELECT 
        o.id, o.order_number, o.total_amount, o.status, o.payment_method,
        o.payment_status, o.created_at,
        u.name as user_name, u.email as user_email
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 10
    `);

    // Get top products
    const [topProducts] = await pool.execute(`
      SELECT 
        p.id, p.name, p.price, p.rating, p.review_count,
        COUNT(oi.id) as order_count,
        COALESCE(SUM(oi.total_price), 0) as total_sales
      FROM products p
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.payment_status = 'paid'
      WHERE p.is_active = 1
      GROUP BY p.id, p.name, p.price, p.rating, p.review_count
      ORDER BY order_count DESC, total_sales DESC
      LIMIT 5
    `);

    // Parse images for top products
    const formattedTopProducts = topProducts.map(product => ({
      ...product,
      images: product.images ? JSON.parse(product.images) : []
    }));

    res.json({
      success: true,
      message: 'Dashboard statistics retrieved successfully',
      data: {
        statistics: stats[0],
        recent_orders: recentOrders,
        top_products: formattedTopProducts
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get all orders (admin)
router.get('/orders', authenticateAdmin, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled']).withMessage('Invalid status'),
  query('payment_status').optional().isIn(['pending', 'paid', 'failed', 'refunded']).withMessage('Invalid payment status'),
  query('search').optional().isLength({ min: 1 }).withMessage('Search query cannot be empty')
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

    const {
      page = 1,
      limit = 20,
      status,
      payment_status,
      search
    } = req.query;
    const offset = (page - 1) * limit;

    // Build WHERE conditions
    let whereConditions = [];
    let params = [];

    if (status) {
      whereConditions.push('o.status = ?');
      params.push(status);
    }

    if (payment_status) {
      whereConditions.push('o.payment_status = ?');
      params.push(payment_status);
    }

    if (search) {
      whereConditions.push('(o.order_number LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total 
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // Get orders
    const [orders] = await pool.execute(
      `SELECT 
        o.id, o.order_number, o.total_amount, o.status, o.payment_method,
        o.payment_status, o.shipping_address, o.screenshot_path, o.admin_notes,
        o.created_at, o.updated_at,
        u.id as user_id, u.name as user_name, u.email as user_email, u.phone as user_phone
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ${whereClause}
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
    console.error('Get admin orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update order status
router.put('/orders/:id/status', authenticateAdmin, [
  body('status').isIn(['pending', 'processing', 'shipped', 'delivered', 'cancelled']).withMessage('Invalid status'),
  body('admin_notes').optional().isLength({ min: 1 }).withMessage('Admin notes cannot be empty if provided')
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

    const orderId = req.params.id;
    const { status, admin_notes } = req.body;

    // Get current order status
    const [orders] = await pool.execute(
      'SELECT id, status, payment_method FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const currentOrder = orders[0];

    // Validate status transitions
    if (currentOrder.status === 'cancelled' && status !== 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot change status of cancelled order'
      });
    }

    if (currentOrder.status === 'delivered' && status !== 'delivered') {
      return res.status(400).json({
        success: false,
        message: 'Cannot change status of delivered order'
      });
    }

    // Update order status
    await pool.execute(
      'UPDATE orders SET status = ?, admin_notes = ?, updated_at = NOW() WHERE id = ?',
      [status, admin_notes || null, orderId]
    );

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: {
        order_id: orderId,
        status
      }
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get all users (admin)
router.get('/users', authenticateAdmin, [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('search').optional().isLength({ min: 1 }).withMessage('Search query cannot be empty')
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

    const { page = 1, limit = 20, search } = req.query;
    const offset = (page - 1) * limit;

    // Build WHERE conditions
    let whereConditions = [];
    let params = [];

    if (search) {
      whereConditions.push('(name LIKE ? OR email LIKE ? OR phone LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = whereConditions.length > 0 ? 'WHERE ' + whereConditions.join(' AND ') : '';

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM users ${whereClause}`,
      params
    );
    const total = countResult[0].total;

    // Get users
    const [users] = await pool.execute(
      `SELECT 
        id, name, email, phone, address, is_active, created_at
      FROM users
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    // Get user statistics
    const usersWithStats = await Promise.all(
      users.map(async (user) => {
        const [stats] = await pool.execute(
          `SELECT 
            COUNT(*) as total_orders,
            COALESCE(SUM(total_amount), 0) as total_spent
          FROM orders 
          WHERE user_id = ? AND payment_status = 'paid'`,
          [user.id]
        );

        return {
          ...user,
          total_orders: stats[0].total_orders,
          total_spent: stats[0].total_spent
        };
      })
    );

    res.json({
      success: true,
      message: 'Users retrieved successfully',
      data: {
        users: usersWithStats,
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
    console.error('Get admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Toggle user status (activate/deactivate)
router.put('/users/:id/status', authenticateAdmin, async (req, res) => {
  try {
    const userId = req.params.id;

    // Get current user status
    const [users] = await pool.execute(
      'SELECT id, is_active FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    const user = users[0];
    const newStatus = !user.is_active;

    // Update user status
    await pool.execute(
      'UPDATE users SET is_active = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, userId]
    );

    res.json({
      success: true,
      message: `User ${newStatus ? 'activated' : 'deactivated'} successfully`,
      data: {
        user_id: userId,
        is_active: newStatus
      }
    });
  } catch (error) {
    console.error('Toggle user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get all products (admin)
router.get('/products', authenticateAdmin, async (req, res) => {
  try {
    console.log('Admin products endpoint called');
    
    // Simple query without complex joins
    const [products] = await pool.execute(`
      SELECT 
        p.id, p.name, p.description, p.price, p.category_id, p.stock_quantity,
        p.images, p.rating, p.review_count, p.is_active, p.created_at
      FROM products p
      ORDER BY p.created_at DESC
    `);

    console.log('Products query successful, found:', products.length);

    // Format products
    const formattedProducts = products.map(product => ({
      ...product,
      images: product.images ? (typeof product.images === 'string' ? JSON.parse(product.images) : product.images) : [],
      category_name: 'Unknown Category' // Simplified for now
    }));

    res.json({
      success: true,
      message: 'Products retrieved successfully',
      data: {
        items: formattedProducts,
        pagination: {
          current_page: 1,
          per_page: 10,
          total: products.length,
          total_pages: 1,
          has_next: false,
          has_prev: false
        }
      }
    });
  } catch (error) {
    console.error('Get admin products error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error: ' + error.message
    });
  }
});

// Create product (admin)
router.post('/products', authenticateAdmin, [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description').trim().isLength({ min: 1 }).withMessage('Description is required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be non-negative'),
  body('category_id').isInt({ min: 1 }).withMessage('Category ID must be a positive integer'),
  body('stock_quantity').isInt({ min: 0 }).withMessage('Stock quantity must be non-negative'),
  body('images').optional().isArray().withMessage('Images must be an array')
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

    const { name, description, price, category_id, stock_quantity, images } = req.body;

    // Check if category exists
    const [categories] = await pool.execute(
      'SELECT id FROM categories WHERE id = ? AND is_active = 1',
      [category_id]
    );

    if (categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category'
      });
    }

    // Create product
    const [result] = await pool.execute(
      'INSERT INTO products (name, description, price, category_id, stock_quantity, images) VALUES (?, ?, ?, ?, ?, ?)',
      [name, description, price, category_id, stock_quantity, JSON.stringify(images || [])]
    );

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: {
        product: {
          id: result.insertId,
          name,
          description,
          price,
          category_id,
          stock_quantity,
          images: images || []
        }
      }
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Update product (admin)
router.put('/products/:id', authenticateAdmin, [
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description').optional().trim().isLength({ min: 1 }).withMessage('Description cannot be empty if provided'),
  body('price').optional().isFloat({ min: 0 }).withMessage('Price must be non-negative'),
  body('category_id').optional().isInt({ min: 1 }).withMessage('Category ID must be a positive integer'),
  body('stock_quantity').optional().isInt({ min: 0 }).withMessage('Stock quantity must be non-negative'),
  body('images').optional().isArray().withMessage('Images must be an array')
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

    const productId = req.params.id;
    const { name, description, price, category_id, stock_quantity, images } = req.body;

    // Check if product exists
    const [products] = await pool.execute(
      'SELECT id FROM products WHERE id = ?',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Build update query
    const updateFields = [];
    const updateValues = [];

    if (name !== undefined) {
      updateFields.push('name = ?');
      updateValues.push(name);
    }
    if (description !== undefined) {
      updateFields.push('description = ?');
      updateValues.push(description);
    }
    if (price !== undefined) {
      updateFields.push('price = ?');
      updateValues.push(price);
    }
    if (category_id !== undefined) {
      updateFields.push('category_id = ?');
      updateValues.push(category_id);
    }
    if (stock_quantity !== undefined) {
      updateFields.push('stock_quantity = ?');
      updateValues.push(stock_quantity);
    }
    if (images !== undefined) {
      updateFields.push('images = ?');
      updateValues.push(JSON.stringify(images));
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updateFields.push('updated_at = NOW()');
    updateValues.push(productId);

    // Update product
    await pool.execute(
      `UPDATE products SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    res.json({
      success: true,
      message: 'Product updated successfully'
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Delete product (admin - soft delete)
router.delete('/products/:id', authenticateAdmin, async (req, res) => {
  try {
    const productId = req.params.id;

    // Check if product exists
    const [products] = await pool.execute(
      'SELECT id FROM products WHERE id = ?',
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Soft delete product
    await pool.execute(
      'UPDATE products SET is_active = 0, updated_at = NOW() WHERE id = ?',
      [productId]
    );

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get sales analytics
router.get('/analytics/sales', authenticateAdmin, [
  query('period').optional().isIn(['day', 'week', 'month', 'year']).withMessage('Invalid period'),
  query('start_date').optional().isDate().withMessage('Invalid start date'),
  query('end_date').optional().isDate().withMessage('Invalid end date')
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

    const { period = 'month', start_date, end_date } = req.query;

    let dateFormat, groupBy;
    switch (period) {
      case 'day':
        dateFormat = '%Y-%m-%d';
        groupBy = 'DATE(created_at)';
        break;
      case 'week':
        dateFormat = '%Y-%u';
        groupBy = 'YEARWEEK(created_at)';
        break;
      case 'month':
        dateFormat = '%Y-%m';
        groupBy = 'DATE_FORMAT(created_at, "%Y-%m")';
        break;
      case 'year':
        dateFormat = '%Y';
        groupBy = 'YEAR(created_at)';
        break;
    }

    let dateCondition = '';
    let params = [];
    
    if (start_date && end_date) {
      dateCondition = 'AND DATE(created_at) BETWEEN ? AND ?';
      params = [start_date, end_date];
    }

    const [salesData] = await pool.execute(
      `SELECT 
        ${groupBy} as period,
        COUNT(*) as order_count,
        COALESCE(SUM(total_amount), 0) as revenue,
        COALESCE(AVG(total_amount), 0) as avg_order_value
      FROM orders 
      WHERE payment_status = 'paid' ${dateCondition}
      GROUP BY ${groupBy}
      ORDER BY period DESC
      LIMIT 12`,
      params
    );

    res.json({
      success: true,
      message: 'Sales analytics retrieved successfully',
      data: {
        period,
        sales_data: salesData
      }
    });
  } catch (error) {
    console.error('Get sales analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

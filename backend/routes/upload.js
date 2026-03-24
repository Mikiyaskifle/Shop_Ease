const express = require('express');
const multer = require('multer');
const { body, validationResult } = require('express-validator');
const path = require('path');
const fs = require('fs');
const { authenticateUser, authenticateAdmin } = require('../middleware/auth');
const pool = require('../config/database');
const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});

// File filter for images only
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024 // 5MB default
  }
});

// Upload payment screenshot for mobile banking
router.post('/payment-screenshot/:orderId', authenticateUser, upload.single('screenshot'), async (req, res) => {
  try {
    const orderId = req.params.orderId;
    const userId = req.user.id;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    // Get order details
    const [orders] = await pool.execute(
      'SELECT id, user_id, payment_method, payment_status FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      // Remove uploaded file if order not found
      fs.unlinkSync(req.file.path);
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orders[0];

    // Check if order belongs to user
    if (order.user_id !== userId) {
      fs.unlinkSync(req.file.path);
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if order is mobile banking and payment is pending
    if (order.payment_method !== 'mobile_banking') {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Payment screenshot can only be uploaded for mobile banking orders'
      });
    }

    if (order.payment_status !== 'pending') {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Payment has already been processed'
      });
    }

    // Update order with screenshot path
    const screenshotPath = req.file.filename;
    await pool.execute(
      'UPDATE orders SET screenshot_path = ? WHERE id = ?',
      [screenshotPath, orderId]
    );

    // Create payment verification record
    await pool.execute(
      'INSERT INTO payment_verifications (order_id, verification_status) VALUES (?, ?)',
      [orderId, 'pending']
    );

    res.json({
      success: true,
      message: 'Payment screenshot uploaded successfully',
      data: {
        screenshot_path: screenshotPath,
        order_id: orderId
      }
    });
  } catch (error) {
    // Remove uploaded file if error occurs
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    console.error('Upload payment screenshot error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get payment screenshot
router.get('/payment-screenshot/:orderId', authenticateUser, async (req, res) => {
  try {
    const orderId = req.params.orderId;
    const userId = req.user.id;

    // Get order details
    const [orders] = await pool.execute(
      'SELECT id, user_id, screenshot_path FROM orders WHERE id = ?',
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

    if (!order.screenshot_path) {
      return res.status(404).json({
        success: false,
        message: 'No payment screenshot found'
      });
    }

    const imagePath = path.join(__dirname, '../uploads', order.screenshot_path);
    
    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({
        success: false,
        message: 'Screenshot file not found'
      });
    }

    res.sendFile(imagePath);
  } catch (error) {
    console.error('Get payment screenshot error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Get all pending payment verifications
router.get('/admin/pending-payments', authenticateAdmin, async (req, res) => {
  try {
    const [pendingPayments] = await pool.execute(
      `SELECT 
        o.id, o.order_number, o.total_amount, o.screenshot_path, o.created_at,
        u.name as user_name, u.email as user_email, u.phone as user_phone,
        pv.id as verification_id, pv.verification_status
      FROM orders o
      JOIN users u ON o.user_id = u.id
      LEFT JOIN payment_verifications pv ON o.id = pv.order_id
      WHERE o.payment_method = 'mobile_banking' 
        AND o.payment_status = 'pending' 
        AND o.screenshot_path IS NOT NULL
      ORDER BY o.created_at ASC`
    );

    res.json({
      success: true,
      message: 'Pending payments retrieved successfully',
      data: { payments: pendingPayments }
    });
  } catch (error) {
    console.error('Get pending payments error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Verify payment
router.post('/admin/verify-payment/:orderId', authenticateAdmin, [
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected'),
  body('rejection_reason').optional().isLength({ min: 1 }).withMessage('Rejection reason is required when rejecting')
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

    const orderId = req.params.orderId;
    const { status, rejection_reason } = req.body;
    const adminId = req.admin.id;

    // Get order details
    const [orders] = await pool.execute(
      'SELECT id, payment_method, payment_status FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orders[0];

    if (order.payment_method !== 'mobile_banking' || order.payment_status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'This order cannot be verified'
      });
    }

    // Start transaction
    const connection = await pool.getConnection();
    await connection.beginTransaction();

    try {
      // Update payment status
      const newPaymentStatus = status === 'approved' ? 'paid' : 'failed';
      const newOrderStatus = status === 'approved' ? 'processing' : 'cancelled';

      await connection.execute(
        'UPDATE orders SET payment_status = ?, status = ?, admin_notes = ? WHERE id = ?',
        [newPaymentStatus, newOrderStatus, rejection_reason || null, orderId]
      );

      // Update payment verification
      await connection.execute(
        'UPDATE payment_verifications SET verification_status = ?, rejection_reason = ?, admin_id = ?, verified_at = NOW() WHERE order_id = ?',
        [status, rejection_reason || null, adminId, orderId]
      );

      // If rejected, restore stock
      if (status === 'rejected') {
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
      }

      await connection.commit();

      res.json({
        success: true,
        message: `Payment ${status} successfully`,
        data: {
          order_id: orderId,
          payment_status: newPaymentStatus,
          order_status: newOrderStatus
        }
      });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Get payment screenshot
router.get('/admin/payment-screenshot/:orderId', authenticateAdmin, async (req, res) => {
  try {
    const orderId = req.params.orderId;

    // Get order details
    const [orders] = await pool.execute(
      'SELECT id, screenshot_path FROM orders WHERE id = ?',
      [orderId]
    );

    if (orders.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const order = orders[0];

    if (!order.screenshot_path) {
      return res.status(404).json({
        success: false,
        message: 'No payment screenshot found'
      });
    }

    const imagePath = path.join(__dirname, '../uploads', order.screenshot_path);
    
    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({
        success: false,
        message: 'Screenshot file not found'
      });
    }

    res.sendFile(imagePath);
  } catch (error) {
    console.error('Get admin payment screenshot error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Error handling middleware for multer
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File size too large'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        message: 'Too many files'
      });
    }
  }
  
  if (error.message === 'Only image files are allowed') {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  next(error);
});

module.exports = router;

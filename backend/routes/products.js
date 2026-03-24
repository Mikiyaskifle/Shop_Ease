const express = require('express');
const { body, query, validationResult } = require('express-validator');
const pool = require('../config/database');
const { optionalAuth } = require('../middleware/auth');
const router = express.Router();

// Get all products with pagination, search, and filters
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('search').optional().isLength({ min: 1 }).withMessage('Search query cannot be empty'),
  query('category').optional().isInt({ min: 1 }).withMessage('Category ID must be a positive integer'),
  query('min_price').optional().isFloat({ min: 0 }).withMessage('Minimum price must be non-negative'),
  query('max_price').optional().isFloat({ min: 0 }).withMessage('Maximum price must be non-negative'),
  query('sort').optional().isIn(['name', 'price', 'rating', 'created_at']).withMessage('Invalid sort field'),
  query('order').optional().isIn(['asc', 'desc']).withMessage('Order must be asc or desc')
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
      search,
      category,
      min_price,
      max_price,
      sort = 'created_at',
      order = 'desc'
    } = req.query;

    const offset = (page - 1) * limit;

    // Build WHERE conditions
    let whereConditions = ['p.is_active = 1'];
    let params = [];

    if (search) {
      whereConditions.push('(p.name LIKE ? OR p.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }

    if (category) {
      whereConditions.push('p.category_id = ?');
      params.push(category);
    }

    if (min_price) {
      whereConditions.push('p.price >= ?');
      params.push(min_price);
    }

    if (max_price) {
      whereConditions.push('p.price <= ?');
      params.push(max_price);
    }

    const whereClause = whereConditions.join(' AND ');

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total FROM products p WHERE ${whereClause}`,
      params.length > 0 ? params : []
    );
    const total = countResult[0].total;

    // Get products
    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.created_at,
        c.name as category_name, c.description as category_description
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${whereClause}
      ORDER BY p.${sort} ${order}
      LIMIT ? OFFSET ?`,
      params.length > 0 ? [...params, limit, offset] : [limit, offset]
    );

    // Parse images JSON for each product
    const formattedProducts = products.map(product => ({
      ...product,
      images: product.images ? JSON.parse(product.images) : []
    }));

    res.json({
      success: true,
      message: 'Products retrieved successfully',
      data: {
        products: formattedProducts,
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
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get single product by ID
router.get('/:id', async (req, res) => {
  try {
    const productId = req.params.id;

    // Get product details
    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.created_at,
        c.name as category_name, c.description as category_description
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ? AND p.is_active = 1`,
      [productId]
    );

    if (products.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const product = products[0];
    product.images = product.images ? JSON.parse(product.images) : [];

    // Get product reviews
    const [reviews] = await pool.execute(
      `SELECT 
        r.id, r.rating, r.comment, r.created_at,
        u.name as user_name
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.product_id = ?
      ORDER BY r.created_at DESC
      LIMIT 10`,
      [productId]
    );

    res.json({
      success: true,
      message: 'Product retrieved successfully',
      data: {
        product,
        reviews
      }
    });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get product categories
router.get('/categories/list', async (req, res) => {
  try {
    const [categories] = await pool.execute(
      'SELECT id, name, description, image_url FROM categories WHERE is_active = 1 ORDER BY name'
    );

    res.json({
      success: true,
      message: 'Categories retrieved successfully',
      data: { categories }
    });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get related products (same category)
router.get('/:id/related', async (req, res) => {
  try {
    const productId = req.params.id;

    // Get product's category
    const [product] = await pool.execute(
      'SELECT category_id FROM products WHERE id = ? AND is_active = 1',
      [productId]
    );

    if (product.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const categoryId = product[0].category_id;

    // Get related products (same category, excluding current product)
    const [relatedProducts] = await pool.execute(
      `SELECT 
        id, name, price, images, rating, review_count
      FROM products 
      WHERE category_id = ? AND id != ? AND is_active = 1
      ORDER BY rating DESC, created_at DESC
      LIMIT 8`,
      [categoryId, productId]
    );

    // Parse images JSON
    const formattedProducts = relatedProducts.map(product => ({
      ...product,
      images: product.images ? JSON.parse(product.images) : []
    }));

    res.json({
      success: true,
      message: 'Related products retrieved successfully',
      data: { products: formattedProducts }
    });
  } catch (error) {
    console.error('Get related products error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Get popular products (high rating and review count)
router.get('/popular/list', async (req, res) => {
  try {
    const [products] = await pool.execute(
      `SELECT 
        id, name, price, images, rating, review_count, created_at
      FROM products 
      WHERE is_active = 1 AND rating > 0 AND review_count > 0
      ORDER BY rating DESC, review_count DESC
      LIMIT 10`
    );

    // Parse images JSON
    const formattedProducts = products.map(product => ({
      ...product,
      images: product.images ? JSON.parse(product.images) : []
    }));

    res.json({
      success: true,
      message: 'Popular products retrieved successfully',
      data: { products: formattedProducts }
    });
  } catch (error) {
    console.error('Get popular products error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Search products (dedicated search endpoint)
router.get('/search/query', [
  query('q').isLength({ min: 1 }).withMessage('Search query is required'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50')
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

    const { q, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    const searchQuery = `%${q}%`;

    // Get total count
    const [countResult] = await pool.execute(
      `SELECT COUNT(*) as total 
      FROM products 
      WHERE is_active = 1 AND (name LIKE ? OR description LIKE ?)`,
      [searchQuery, searchQuery]
    );
    const total = countResult[0].total;

    // Get search results
    const [products] = await pool.execute(
      `SELECT 
        id, name, description, price, images, rating, review_count, created_at
      FROM products 
      WHERE is_active = 1 AND (name LIKE ? OR description LIKE ?)
      ORDER BY 
        CASE WHEN name LIKE ? THEN 1 ELSE 2 END,
        rating DESC, review_count DESC
      LIMIT ? OFFSET ?`,
      [searchQuery, searchQuery, searchQuery, limit, offset]
    );

    // Parse images JSON
    const formattedProducts = products.map(product => ({
      ...product,
      images: product.images ? JSON.parse(product.images) : []
    }));

    res.json({
      success: true,
      message: 'Search results retrieved successfully',
      data: {
        products: formattedProducts,
        query: q,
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
    console.error('Search products error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

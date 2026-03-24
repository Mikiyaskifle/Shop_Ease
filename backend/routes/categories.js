const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateAdmin } = require('../middleware/auth');
const router = express.Router();

// Get all categories (public)
router.get('/', async (req, res) => {
  try {
    const [categories] = await pool.execute(
      `SELECT 
        c.id, c.name, c.description, c.image_url, c.created_at,
        COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.is_active = 1
      WHERE c.is_active = 1
      GROUP BY c.id, c.name, c.description, c.image_url, c.created_at
      ORDER BY c.name`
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

// Get single category with products
router.get('/:id', async (req, res) => {
  try {
    const categoryId = req.params.id;
    const { page = 1, limit = 20, sort = 'created_at', order = 'desc' } = req.query;
    const offset = (page - 1) * limit;

    // Get category details
    const [categories] = await pool.execute(
      'SELECT id, name, description, image_url FROM categories WHERE id = ? AND is_active = 1',
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    const category = categories[0];

    // Get category products
    const [products] = await pool.execute(
      `SELECT 
        p.id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.created_at
      FROM products p
      WHERE p.category_id = ? AND p.is_active = 1
      ORDER BY p.${sort} ${order}
      LIMIT ? OFFSET ?`,
      [categoryId, limit, offset]
    );

    // Get total product count
    const [countResult] = await pool.execute(
      'SELECT COUNT(*) as total FROM products WHERE category_id = ? AND is_active = 1',
      [categoryId]
    );
    const total = countResult[0].total;

    // Parse images JSON
    const formattedProducts = products.map(product => ({
      ...product,
      images: product.images ? JSON.parse(product.images) : []
    }));

    res.json({
      success: true,
      message: 'Category retrieved successfully',
      data: {
        category,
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
    console.error('Get category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Create new category
router.post('/', authenticateAdmin, [
  body('name').trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description').optional().trim().isLength({ min: 1 }).withMessage('Description cannot be empty if provided'),
  body('image_url').optional().isURL().withMessage('Image URL must be a valid URL')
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

    const { name, description, image_url } = req.body;

    // Check if category already exists
    const [existingCategories] = await pool.execute(
      'SELECT id FROM categories WHERE name = ?',
      [name]
    );

    if (existingCategories.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Category with this name already exists'
      });
    }

    // Create new category
    const [result] = await pool.execute(
      'INSERT INTO categories (name, description, image_url) VALUES (?, ?, ?)',
      [name, description || null, image_url || null]
    );

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: {
        category: {
          id: result.insertId,
          name,
          description: description || null,
          image_url: image_url || null
        }
      }
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Update category
router.put('/:id', authenticateAdmin, [
  body('name').optional().trim().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
  body('description').optional().trim().isLength({ min: 1 }).withMessage('Description cannot be empty if provided'),
  body('image_url').optional().isURL().withMessage('Image URL must be a valid URL')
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

    const categoryId = req.params.id;
    const { name, description, image_url } = req.body;

    // Check if category exists
    const [categories] = await pool.execute(
      'SELECT id FROM categories WHERE id = ?',
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    // Check if name is being changed and if new name already exists
    if (name) {
      const [existingCategories] = await pool.execute(
        'SELECT id FROM categories WHERE name = ? AND id != ?',
        [name, categoryId]
      );

      if (existingCategories.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Category with this name already exists'
        });
      }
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
    if (image_url !== undefined) {
      updateFields.push('image_url = ?');
      updateValues.push(image_url);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updateFields.push('updated_at = NOW()');
    updateValues.push(categoryId);

    // Update category
    await pool.execute(
      `UPDATE categories SET ${updateFields.join(', ')} WHERE id = ?`,
      updateValues
    );

    // Get updated category
    const [updatedCategory] = await pool.execute(
      'SELECT id, name, description, image_url FROM categories WHERE id = ?',
      [categoryId]
    );

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: { category: updatedCategory[0] }
    });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Delete category (soft delete)
router.delete('/:id', authenticateAdmin, async (req, res) => {
  try {
    const categoryId = req.params.id;

    // Check if category exists
    const [categories] = await pool.execute(
      'SELECT id FROM categories WHERE id = ?',
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    // Check if category has products
    const [products] = await pool.execute(
      'SELECT COUNT(*) as count FROM products WHERE category_id = ? AND is_active = 1',
      [categoryId]
    );

    if (products[0].count > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete category with active products'
      });
    }

    // Soft delete category
    await pool.execute(
      'UPDATE categories SET is_active = 0, updated_at = NOW() WHERE id = ?',
      [categoryId]
    );

    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

// Admin: Get all categories (including inactive)
router.get('/admin/all', authenticateAdmin, async (req, res) => {
  try {
    const [categories] = await pool.execute(
      `SELECT 
        c.id, c.name, c.description, c.image_url, c.is_active, c.created_at,
        COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.is_active = 1
      GROUP BY c.id, c.name, c.description, c.image_url, c.is_active, c.created_at
      ORDER BY c.created_at DESC`
    );

    res.json({
      success: true,
      message: 'All categories retrieved successfully',
      data: { categories }
    });
  } catch (error) {
    console.error('Get all categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
});

module.exports = router;

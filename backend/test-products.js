const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();

// CORS configuration
app.use(cors({
  origin: ['http://localhost:*', 'http://192.168.*:*'],
  credentials: true
}));

app.use(express.json());

// Simple products endpoint
app.get('/api/products', async (req, res) => {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'shopease'
    });

    console.log('🔍 Connected to database');
    
    const [products] = await connection.execute(`
      SELECT 
        p.id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.created_at,
        c.name as category_name, c.description as category_description
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
      ORDER BY p.created_at DESC
      LIMIT 10
    `);
    
    await connection.end();
    
    console.log(`🔍 Found ${products.length} products`);
    
    // Parse images JSON for each product
    const formattedProducts = products.map(product => {
      let images = [];
      try {
        images = product.images ? JSON.parse(product.images) : [];
      } catch (e) {
        console.log('Error parsing images for product', product.id, e);
        images = [];
      }
      return {
        ...product,
        images: images
      };
    });

    res.json({
      success: true,
      data: {
        products: formattedProducts,
        total: products.length
      }
    });
  } catch (error) {
    console.error('❌ Error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Categories endpoint
app.get('/api/products/categories', async (req, res) => {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'shopease'
    });

    const [categories] = await connection.execute('SELECT * FROM categories WHERE is_active = 1');
    await connection.end();

    res.json({
      success: true,
      data: {
        categories: categories
      }
    });
  } catch (error) {
    console.error('❌ Categories error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// Popular products endpoint
app.get('/api/products/popular', async (req, res) => {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'shopease'
    });

    const [products] = await connection.execute(`
      SELECT 
        p.id, p.name, p.description, p.price, p.stock_quantity, 
        p.images, p.rating, p.review_count, p.created_at,
        c.name as category_name, c.description as category_description
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1 AND p.rating >= 4
      ORDER BY p.rating DESC, p.review_count DESC
      LIMIT 5
    `);
    
    await connection.end();
    
    const formattedProducts = products.map(product => {
      let images = [];
      try {
        images = product.images ? JSON.parse(product.images) : [];
      } catch (e) {
        console.log('Error parsing images for popular product', product.id, e);
        images = [];
      }
      return {
        ...product,
        images: images
      };
    });

    res.json({
      success: true,
      data: {
        products: formattedProducts
      }
    });
  } catch (error) {
    console.error('❌ Popular products error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

const PORT = 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Test server running on port ${PORT}`);
  console.log(`📱 Test at: http://localhost:${PORT}/api/products`);
  console.log(`🌐 CORS enabled for localhost:*`);
});

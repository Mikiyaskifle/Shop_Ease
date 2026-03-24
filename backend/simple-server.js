const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Test products endpoint
app.get('/api/products', async (req, res) => {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'shopease'
    });

    const [products] = await connection.execute('SELECT * FROM products LIMIT 5');
    await connection.end();

    res.json({
      success: true,
      data: {
        products: products
      }
    });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

const PORT = 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Simple server running on port ${PORT}`);
  console.log(`📱 Test at: http://localhost:${PORT}/api/products`);
});

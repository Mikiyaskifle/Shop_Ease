const mysql = require('mysql2/promise');
require('dotenv').config();

async function testProductsQuery() {
  try {
    // Create connection
    const connection = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'shopease',
      port: process.env.DB_PORT || 3306
    });

    console.log('Connected to database');

    // Test the exact query from the admin route
    const whereClause = '1=1';
    const params = [];
    const limit = 10;
    const offset = 0;

    console.log('Testing query with params:', [...params, limit, offset]);

    const [products] = await connection.execute(`
      SELECT 
        p.id, p.name, p.description, p.price, p.category_id, p.stock_quantity,
        p.images, p.rating, p.review_count, p.is_active, p.created_at,
        c.name as category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset]);

    console.log('Query successful! Products found:', products.length);
    
    products.forEach(product => {
      console.log(`- ${product.name} (Category: ${product.category_name || 'N/A'})`);
    });

    await connection.end();
    console.log('Test completed successfully');
  } catch (error) {
    console.error('Test error:', error);
  }
}

testProductsQuery();

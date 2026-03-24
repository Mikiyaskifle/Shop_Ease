const mysql = require('mysql2/promise');
require('dotenv').config();

async function testCategories() {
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

    // Test simple query
    const [categories] = await connection.execute('SELECT * FROM categories ORDER BY name');
    console.log('Categories found:', categories.length);
    
    categories.forEach(cat => {
      console.log(`- ${cat.name} (ID: ${cat.id}, Active: ${cat.is_active})`);
    });

    await connection.end();
    console.log('Test completed successfully');
  } catch (error) {
    console.error('Test error:', error);
  }
}

testCategories();

const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkProductsTable() {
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

    // Check if products table exists
    const [tables] = await connection.execute('SHOW TABLES LIKE "products"');
    console.log('Products table exists:', tables.length > 0);

    if (tables.length > 0) {
      // Check table structure
      const [structure] = await connection.execute('DESCRIBE products');
      console.log('Products table structure:');
      structure.forEach(col => {
        console.log(`- ${col.Field}: ${col.Type} (${col.Null === 'YES' ? 'NULL' : 'NOT NULL'})`);
      });

      // Check if there are any products
      const [products] = await connection.execute('SELECT COUNT(*) as count FROM products');
      console.log('Products count:', products[0].count);

      // Show sample products
      const [sampleProducts] = await connection.execute('SELECT * FROM products LIMIT 5');
      if (sampleProducts.length > 0) {
        console.log('Sample products:');
        sampleProducts.forEach(p => {
          console.log(`- ID: ${p.id}, Name: ${p.name}, Category: ${p.category_id}`);
        });
      }
    } else {
      console.log('Products table does not exist. Creating it...');
      
      // Create products table
      await connection.execute(`
        CREATE TABLE products (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          price DECIMAL(10,2) NOT NULL,
          category_id INT,
          stock_quantity INT DEFAULT 0,
          images JSON,
          rating DECIMAL(3,2) DEFAULT 0.00,
          review_count INT DEFAULT 0,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          FOREIGN KEY (category_id) REFERENCES categories(id)
        )
      `);
      
      console.log('Products table created successfully');
    }

    await connection.end();
    console.log('Check completed successfully');
  } catch (error) {
    console.error('Check error:', error);
  }
}

checkProductsTable();

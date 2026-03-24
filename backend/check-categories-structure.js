const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkCategoriesStructure() {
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

    // Check table structure
    const [structure] = await connection.execute('DESCRIBE categories');
    console.log('Categories table structure:');
    structure.forEach(col => {
      console.log(`- ${col.Field}: ${col.Type} (${col.Null === 'YES' ? 'NULL' : 'NOT NULL'})`);
    });

    // Add image column if it doesn't exist
    try {
      await connection.execute(`
        ALTER TABLE categories ADD COLUMN image VARCHAR(255) DEFAULT NULL
      `);
      console.log('image column added');
    } catch (error) {
      if (error.code === 'ER_DUP_FIELDNAME') {
        console.log('image column already exists');
      } else {
        throw error;
      }
    }

    // Update categories with sample images if they don't have images
    await connection.execute(`
      UPDATE categories SET image = 'https://picsum.photos/seed/electronics/200/200.jpg' 
      WHERE name = 'Electronics' AND (image IS NULL OR image = '')
    `);
    
    await connection.execute(`
      UPDATE categories SET image = 'https://picsum.photos/seed/clothing/200/200.jpg' 
      WHERE name = 'Clothing' AND (image IS NULL OR image = '')
    `);
    
    await connection.execute(`
      UPDATE categories SET image = 'https://picsum.photos/seed/books/200/200.jpg' 
      WHERE name = 'Books' AND (image IS NULL OR image = '')
    `);

    console.log('Categories updated with sample images');

    await connection.end();
    console.log('Check completed successfully');
  } catch (error) {
    console.error('Check error:', error);
    process.exit(1);
  }
}

checkCategoriesStructure();

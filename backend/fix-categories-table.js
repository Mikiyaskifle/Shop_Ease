const mysql = require('mysql2/promise');
require('dotenv').config();

async function fixCategoriesTable() {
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

    // Add is_active column if it doesn't exist
    try {
      await connection.execute(`
        ALTER TABLE categories ADD COLUMN is_active BOOLEAN DEFAULT TRUE
      `);
      console.log('is_active column added');
    } catch (error) {
      if (error.code === 'ER_DUP_FIELDNAME') {
        console.log('is_active column already exists');
      } else {
        throw error;
      }
    }

    console.log('Categories table updated with is_active column');

    // Update all existing categories to be active
    await connection.execute(`
      UPDATE categories SET is_active = TRUE WHERE is_active IS NULL
    `);

    console.log('All categories set to active');

    await connection.end();
    console.log('Fix completed successfully');
  } catch (error) {
    console.error('Fix error:', error);
    process.exit(1);
  }
}

fixCategoriesTable();

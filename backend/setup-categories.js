const mysql = require('mysql2/promise');
require('dotenv').config();

async function setupCategories() {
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

    // Create categories table if it doesn't exist
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS categories (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        image VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    console.log('Categories table created/verified');

    // Check if categories already exist
    const [existingCategories] = await connection.execute('SELECT COUNT(*) as count FROM categories');
    const categoryCount = existingCategories[0].count;

    if (categoryCount === 0) {
      // Insert sample categories
      const sampleCategories = [
        { name: 'Electronics', description: 'Electronic devices and gadgets', image: 'https://picsum.photos/seed/electronics/200/200.jpg' },
        { name: 'Clothing', description: 'Fashion and apparel', image: 'https://picsum.photos/seed/clothing/200/200.jpg' },
        { name: 'Books', description: 'Books and educational materials', image: 'https://picsum.photos/seed/books/200/200.jpg' },
        { name: 'Home & Garden', description: 'Home improvement and garden supplies', image: 'https://picsum.photos/seed/home/200/200.jpg' },
        { name: 'Sports', description: 'Sports equipment and accessories', image: 'https://picsum.photos/seed/sports/200/200.jpg' },
        { name: 'Toys', description: 'Toys and games for all ages', image: 'https://picsum.photos/seed/toys/200/200.jpg' },
        { name: 'Beauty', description: 'Cosmetics and personal care', image: 'https://picsum.photos/seed/beauty/200/200.jpg' },
        { name: 'Food', description: 'Food and beverages', image: 'https://picsum.photos/seed/food/200/200.jpg' }
      ];

      for (const category of sampleCategories) {
        await connection.execute(
          'INSERT INTO categories (name, description, image) VALUES (?, ?, ?)',
          [category.name, category.description, category.image]
        );
      }

      console.log('Sample categories created successfully');
    } else {
      console.log(`Found ${categoryCount} existing categories`);
    }

    // Display all categories
    const [allCategories] = await connection.execute('SELECT * FROM categories ORDER BY name');
    console.log('\nAll categories:');
    allCategories.forEach(cat => {
      console.log(`- ${cat.name} (ID: ${cat.id})`);
    });

    await connection.end();
    console.log('\nSetup completed successfully');
  } catch (error) {
    console.error('Setup error:', error);
    process.exit(1);
  }
}

setupCategories();

const mysql = require('mysql2/promise');

async function checkProducts() {
  try {
    const connection = await mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: 'shopease'
    });

    console.log('✅ Connected to database');

    // Check if products table exists
    const [tables] = await connection.execute("SHOW TABLES LIKE 'products'");
    if (tables.length === 0) {
      console.log('❌ Products table does not exist');
      return;
    }

    console.log('✅ Products table exists');

    // Check products in table
    const [products] = await connection.execute('SELECT COUNT(*) as count FROM products');
    console.log(`📦 Found ${products[0].count} products in database`);

    if (products[0].count > 0) {
      const [productList] = await connection.execute('SELECT id, name, price, category_id FROM products LIMIT 5');
      console.log('📋 Sample products:');
      productList.forEach(product => {
        console.log(`  - ${product.name} (${product.price})`);
      });
    }

    await connection.end();
  } catch (error) {
    console.error('❌ Database error:', error.message);
  }
}

checkProducts();

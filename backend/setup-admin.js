const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function setupAdmin() {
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

    // Create admins table if it doesn't exist
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    console.log('Admins table created/verified');

    // Check if admin already exists
    const [existingAdmins] = await connection.execute(
      'SELECT id FROM admins WHERE email = ?',
      ['admin@shopease.com']
    );

    if (existingAdmins.length === 0) {
      // Hash the password
      const hashedPassword = await bcrypt.hash('admin123', 10);

      // Insert default admin
      await connection.execute(
        'INSERT INTO admins (name, email, password) VALUES (?, ?, ?)',
        ['Admin User', 'admin@shopease.com', hashedPassword]
      );

      console.log('Default admin user created:');
      console.log('Email: admin@shopease.com');
      console.log('Password: admin123');
    } else {
      console.log('Admin user already exists');
    }

    await connection.end();
    console.log('Setup completed successfully');
  } catch (error) {
    console.error('Setup error:', error);
    process.exit(1);
  }
}

setupAdmin();

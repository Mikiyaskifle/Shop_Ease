const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function updateAdminPassword() {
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

    // Hash the password
    const hashedPassword = await bcrypt.hash('admin123', 10);

    // Update admin password
    await connection.execute(
      'UPDATE admins SET password = ? WHERE email = ?',
      [hashedPassword, 'admin@shopease.com']
    );

    console.log('Admin password updated successfully');
    console.log('Email: admin@shopease.com');
    console.log('Password: admin123');

    await connection.end();
  } catch (error) {
    console.error('Update error:', error);
    process.exit(1);
  }
}

updateAdminPassword();

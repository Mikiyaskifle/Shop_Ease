const axios = require('axios');

async function testAdminProducts() {
  try {
    console.log('Testing admin products endpoint...');
    
    // First, let's try to login as admin to get a token
    const loginResponse = await axios.post('http://localhost:3001/api/auth/admin/login', {
      email: 'admin@shopease.com',
      password: 'admin123'
    });
    
    if (loginResponse.data.success) {
      console.log('Login successful, got token');
      const token = loginResponse.data.data.token;
      
      // Now test the products endpoint with the token
      const productsResponse = await axios.get('http://localhost:3001/api/admin/products', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      console.log('Products response status:', productsResponse.status);
      console.log('Products response data:', productsResponse.data);
      
    } else {
      console.error('Login failed:', loginResponse.data);
    }
  } catch (error) {
    console.error('Test error:', error.message);
  }
}

testAdminProducts();

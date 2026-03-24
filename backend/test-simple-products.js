const http = require('http');

async function testSimpleProducts() {
  try {
    console.log('Testing simple products endpoint...');
    
    const options = {
      hostname: 'localhost',
      port: 3001,
      path: '/api/admin/products',
      method: 'GET',
      headers: {
        'Authorization': 'Bearer fake-token-for-testing',
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      console.log('Status code:', res.statusCode);
      console.log('Headers:', res.headers);
      
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          console.log('Response data:', jsonData);
        } catch (e) {
          console.log('Raw response:', data);
        }
      });
    });

    req.on('error', (error) => {
      console.error('Request error:', error.message);
    });

    req.end();
  } catch (error) {
    console.error('Test error:', error);
  }
}

testSimpleProducts();

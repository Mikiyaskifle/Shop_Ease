const http = require('http');

async function testMobileAccess() {
  try {
    console.log('Testing mobile access to backend...');
    
    // Test health endpoint
    const options = {
      hostname: '192.168.0.83',
      port: 3001,
      path: '/api/health',
      method: 'GET',
      headers: {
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
          console.log('Health check response:', jsonData);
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

testMobileAccess();

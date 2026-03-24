const http = require('http');

// Test if server can be accessed from IP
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
  console.log(`Status: ${res.statusCode}`);
  console.log(`Headers:`, res.headers);
  
  let data = '';
  res.on('data', (chunk) => {
    data += chunk;
  });
  
  res.on('end', () => {
    console.log(`Response: ${data}`);
    if (res.statusCode === 200) {
      console.log('✅ Server is accessible from IP address!');
    } else {
      console.log('❌ Server responded with error');
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Connection failed:', error.message);
  console.log('💡 This means the server is not accessible from network');
});

req.end();

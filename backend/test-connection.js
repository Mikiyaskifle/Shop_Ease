const http = require('http');

console.log('Testing server accessibility...');

// Test 1: Localhost (should work)
http.get('http://localhost:3001/api/health', (res) => {
  console.log('✅ Localhost works - Status:', res.statusCode);
  res.on('data', (chunk) => console.log('Response:', chunk.toString()));
}).on('error', (err) => {
  console.log('❌ Localhost failed:', err.message);
});

// Test 2: IP address (this is the problem)
http.get('http://192.168.0.83:3001/api/health', (res) => {
  console.log('✅ IP address works - Status:', res.statusCode);
  res.on('data', (chunk) => console.log('Response:', chunk.toString()));
}).on('error', (err) => {
  console.log('❌ IP address failed:', err.message);
  console.log('💡 This is why your phone shows "No products available"');
});

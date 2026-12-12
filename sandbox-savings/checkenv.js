require('dotenv').config({ path: '.env.local' });
const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
console.log('exists:', !!raw);
console.log('length:', raw ? raw.length : 0);
console.log('first 20 chars:', raw ? raw.slice(0, 20) : null);
console.log('last 20 chars:', raw ? raw.slice(-20) : null);
try {
  JSON.parse(raw);
  console.log('JSON.parse: OK');
} catch (e) {
  console.log('JSON.parse FAILED:', e.message);
}

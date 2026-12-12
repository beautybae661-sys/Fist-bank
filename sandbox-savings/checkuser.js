const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
require('dotenv').config({ path: '.env.local' });
const app = initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = getFirestore(app);
db.doc('users/sadekunle215@gmail.com').get().then(doc => {
  if (!doc.exists) { console.log('NO USER FOUND'); return; }
  const d = doc.data();
  console.log('verified:', d.verified, '| acct:', d.acct, '| name:', d.name);
});

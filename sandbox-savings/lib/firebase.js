import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

let _db;
const getDb = () => {
  if (!_db) {
    const app = getApps()[0] || initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
    _db = getFirestore(app);
  }
  return _db;
};
export const db = new Proxy({}, {
  get: (_, k) => { const d = getDb(); const v = d[k]; return typeof v === 'function' ? v.bind(d) : v; },
});

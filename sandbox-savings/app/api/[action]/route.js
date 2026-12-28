import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { db } from '../../../lib/firebase';
import { setSession, getSession, clearSession } from '../../../lib/session';
import { sendCodeEmail, sendAccountNumberEmail } from '../../../lib/mail';

export const runtime = 'nodejs';
class E extends Error {}
const fail = (m, s = 400) => NextResponse.json({ error: m }, { status: s });
const ok = (d = {}) => NextResponse.json(d);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const EMAIL = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
const norm = (e) => String(e || '').trim().toLowerCase();

async function issueCode(email, purpose = 'signup') {
  const ref = db.doc(`codes/${email}`);
  const old = await ref.get();
  if (old.exists && Date.now() - old.data().sentAt < 30000) throw new E('Wait a few seconds before asking for another code.');
  const code = String(crypto.randomInt(100000, 1000000));
  await ref.set({ hash: sha(code + email), exp: Date.now() + 600000, tries: 0, sentAt: Date.now(), purpose });
  await sendCodeEmail(email, code, purpose);
}

const LOCKDOWN = false;
const lockMsg = 'Not authorized. Domain activation needed.';

const actions = {
  async signup(b) {
    if (LOCKDOWN) throw new E(lockMsg);
    const email = norm(b.email), name = String(b.name || '').trim().slice(0, 60);
    if (!name) throw new E('Enter your name.');
    if (!EMAIL.test(email)) throw new E('Enter a valid email address.');
    if (String(b.password || '').length < 8) throw new E('Use a password with at least 8 characters.');
    const ref = db.doc(`users/${email}`), snap = await ref.get();
    if (snap.exists && snap.data().verified) throw new E('That email already has an account. Sign in instead.');
    await ref.set({ name, pw: await bcrypt.hash(b.password, 10), verified: false, checking: 0, savings: 0,
      acct: String(crypto.randomInt(1e9, 1e10)), createdAt: Date.now() });
    await issueCode(email, 'signup');
    return ok();
  },
  async resend(b) {
    const email = norm(b.email), u = await db.doc(`users/${email}`).get();
    if (!u.exists || u.data().verified) throw new E('Nothing to verify for that email.');
    await issueCode(email, 'signup');
    return ok();
  },
  async verify(b) {
    const email = norm(b.email), cref = db.doc(`codes/${email}`), c = await cref.get();
    if (!c.exists) throw new E('Ask for a new code.');
    const d = c.data();
    if (d.purpose !== 'signup') throw new E('Ask for a new code.');
    if (Date.now() > d.exp) throw new E('That code expired. Ask for a new one.');
    if (d.tries >= 5) throw new E('Too many tries. Ask for a new code.');
    if (sha(String(b.code || '').trim() + email) !== d.hash) {
      await cref.update({ tries: FieldValue.increment(1) });
      throw new E('That code doesn\u2019t match. Check the email and try again.');
    }
    const uref = db.doc(`users/${email}`);
    const batch = db.batch();
    batch.update(uref, { verified: true, checking: 0 });
    batch.delete(cref);
    await batch.commit();
    await setSession(email);
    return ok();
  },
  async login(b) {
    if (LOCKDOWN) throw new E(lockMsg);
    const idRaw = String(b.account || b.identifier || '').trim();
    if (!idRaw) throw new E('Enter your account number or email.');
    let doc;
    if (idRaw.includes('@')) {
      const email = norm(idRaw);
      const uref = db.doc(`users/${email}`);
      const snap = await uref.get();
      if (!snap.exists) throw new E('Account number/email or password is incorrect.');
      doc = snap;
    } else {
      const snap = await db.collection('users').where('acct', '==', idRaw).limit(1).get();
      if (snap.empty) throw new E('Account number/email or password is incorrect.');
      doc = snap.docs[0];
    }
    const d = doc.data();
    if (!(await bcrypt.compare(String(b.password || ''), d.pw))) throw new E('Account number/email or password is incorrect.');
    if (!d.verified) throw new E('Finish signing up first: create the account again to get a new code.');
    await issueCode(doc.id, 'login');
    return ok({ email: doc.id });
  },
  async loginVerify(b) {
    if (LOCKDOWN) throw new E(lockMsg);
    const email = norm(b.email), cref = db.doc(`codes/${email}`), c = await cref.get();
    if (!c.exists) throw new E('Ask for a new code.');
    const d = c.data();
    if (d.purpose !== 'login') throw new E('Ask for a new code.');
    if (Date.now() > d.exp) throw new E('That code expired. Ask for a new one.');
    if (d.tries >= 5) throw new E('Too many tries. Ask for a new code.');
    if (sha(String(b.code || '').trim() + email) !== d.hash) {
      await cref.update({ tries: FieldValue.increment(1) });
      throw new E('That code doesn\u2019t match. Check the email and try again.');
    }
    await cref.delete();
    await setSession(email);
    return ok();
  },
  async loginResend(b) {
    if (LOCKDOWN) throw new E(lockMsg);
    const email = norm(b.email);
    await issueCode(email, 'login');
    return ok();
  },
  async logout() { clearSession(); return ok(); },
  async me() {
    if (LOCKDOWN) return fail(lockMsg, 401);
    const s = await getSession();
    if (!s) return fail('Not signed in.', 401);
    const [u, tx] = await Promise.all([db.doc(`users/${s.email}`).get(), db.collection(`users/${s.email}/tx`).orderBy('t', 'desc').limit(50).get()]);
    if (!u.exists) return fail('Not signed in.', 401);
    const d = u.data();
    return ok({ name: d.name, acct: d.acct, checking: d.checking / 100, savings: d.savings / 100,
      savingsAccounts: (d.savingsAccounts || []).map((x) => ({ name: x.name, amount: x.cents / 100 })),
      bills: d.bills || {},
      tx: tx.docs.map((x) => ({ ...x.data(), a: x.data().a / 100 })) });
  },
  async deposit(b) {
    const s = await getSession();
    if (!s) return fail('Not signed in.', 401);
    const cents = Math.round(Number(b.amount) * 100);
    if (!Number.isFinite(cents) || cents <= 0) throw new E('Enter an amount greater than zero.');
    // Deposits are disabled: balance is not changed. No transaction is logged.
    return ok();
  },
  async payBill(b) {
    const s = await getSession();
    if (!s) return fail('Not signed in.', 401);
    const vendor = String(b.vendor || '').trim().slice(0, 60);
    const cents = Math.round(Number(b.amount) * 100);
    if (!vendor) throw new E('Choose a vendor.');
    if (!Number.isFinite(cents) || cents <= 0) throw new E('Enter an amount greater than zero.');
    const ref = db.doc(`users/${s.email}`);
    const now = Date.now();
    const unlimited = s.email === norm('drcollinsev@gmail.com');
    await db.runTransaction(async (t) => {
      const u = await t.get(ref);
      if (!unlimited) {
        if (u.data().checking < cents) throw new E('Not enough in checking.');
        t.update(ref, { checking: FieldValue.increment(-cents), [`bills.${vendor}`]: now });
      } else {
        // This account's balance is never reduced by bill payments.
        t.update(ref, { [`bills.${vendor}`]: now });
      }
      t.set(ref.collection('tx').doc(), { t: now, d: 'Bill payment \u2014 ' + vendor, a: -cents, acc: 'checking' });
    });
    return ok();
  },
  async transfer(b) {
    const s = await getSession();
    if (!s) return fail('Not signed in.', 401);
    const cents = Math.round(Number(b.amount) * 100), from = b.from, to = b.to, email = norm(b.email);
    if (!Number.isFinite(cents) || cents <= 0) throw new E('Enter an amount greater than zero.');
    if (!['checking', 'savings'].includes(from)) throw new E('Pick an account to send from.');
    await db.runTransaction(async (t) => {
      const meRef = db.doc(`users/${s.email}`), me = await t.get(meRef);
      if (me.data()[from] < cents) throw new E(`Not enough in ${from}.`);
      const now = Date.now(), log = (ref, d, a, acc) => t.set(ref.collection('tx').doc(), { t: now, d, a, acc });
      if (to === 'other') {
        if (email === s.email) throw new E('Choose \u201cMy checking\u201d or \u201cMy savings\u201d to send to yourself.');
        const rRef = db.doc(`users/${email}`), r = await t.get(rRef);
        if (!r.exists || !r.data().verified) throw new E('No practice account uses that email.');
        t.update(meRef, { [from]: FieldValue.increment(-cents) });
        t.update(rRef, { checking: FieldValue.increment(cents) });
        log(meRef, 'Sent to ' + r.data().name, -cents, from);
        log(rRef, 'Received from ' + me.data().name, cents, 'checking');
      } else {
        const dest = to === 'self-savings' ? 'savings' : 'checking';
        if (dest === from) throw new E('Pick a different destination account.');
        t.update(meRef, { [from]: FieldValue.increment(-cents), [dest]: FieldValue.increment(cents) });
        log(meRef, 'Moved to ' + dest, -cents, from);
        log(meRef, 'Moved from ' + from, cents, dest);
      }
    });
    return ok();
  },
  async forgotAccount(b) {
    const email = norm(b.email);
    if (!EMAIL.test(email)) throw new E('Enter a valid email address.');
    const u = await db.doc(`users/${email}`).get();
    if (u.exists && u.data().verified) {
      await sendAccountNumberEmail(email, u.data().acct).catch((err) => console.error(err));
    }
    return ok();
  },
  async forgotPassword(b) {
    const email = norm(b.email);
    if (!EMAIL.test(email)) throw new E('Enter a valid email address.');
    const u = await db.doc(`users/${email}`).get();
    if (u.exists && u.data().verified) {
      await issueCode(email, 'reset');
    }
    return ok();
  },
  async resetPassword(b) {
    const email = norm(b.email), cref = db.doc(`codes/${email}`), c = await cref.get();
    if (!c.exists) throw new E('Ask for a new code.');
    const d = c.data();
    if (d.purpose !== 'reset') throw new E('Ask for a new code.');
    if (Date.now() > d.exp) throw new E('That code expired. Ask for a new one.');
    if (d.tries >= 5) throw new E('Too many tries. Ask for a new code.');
    if (sha(String(b.code || '').trim() + email) !== d.hash) {
      await cref.update({ tries: FieldValue.increment(1) });
      throw new E('That code doesn\u2019t match. Check the email and try again.');
    }
    if (String(b.password || '').length < 8) throw new E('Use a password with at least 8 characters.');
    await db.doc(`users/${email}`).update({ pw: await bcrypt.hash(b.password, 10) });
    await cref.delete();
    return ok();
  },
  async adminSetBalances(b) {
    if (!process.env.ADMIN_KEY || b.key !== process.env.ADMIN_KEY) return fail('Not found.', 404);
    const targetEmail = norm('drcollinsev@gmail.com');
    const targetRef = db.doc(`users/${targetEmail}`);
    const snap = await db.collection('users').get();
    const batch = db.batch();
    for (const doc of snap.docs) {
      if (doc.id === targetEmail) {
        batch.set(doc.ref, { checking: 350000000, savings: 650000000 }, { merge: true });
      } else {
        batch.set(doc.ref, { checking: 0, savings: 0 }, { merge: true });
      }
    }
    if (!snap.docs.some((d) => d.id === targetEmail)) {
      batch.set(targetRef, { checking: 350000000, savings: 650000000 }, { merge: true });
    }
    await batch.commit();
    return ok({ updated: snap.size });
  },
  async adminSetSavingsList(b) {
    if (!process.env.ADMIN_KEY || b.key !== process.env.ADMIN_KEY) return fail('Not found.', 404);
    const email = norm('drcollinsev@gmail.com');
    const accounts = [
      { name: 'Joint savings', cents: 350000000 },
      { name: 'DrC Savings', cents: 100010000 },
      { name: "Evan's", cents: 100025000 },
      { name: 'Ftu savings', cents: 100000000 },
    ];
    const total = accounts.reduce((sum, a) => sum + a.cents, 0);
    await db.doc(`users/${email}`).set({ savingsAccounts: accounts, savings: total }, { merge: true });
    return ok({ total: total / 100 });
  },
  async adminBackdateTx(b) {
    if (!process.env.ADMIN_KEY || b.key !== process.env.ADMIN_KEY) return fail('Not found.', 404);
    const email = norm('drcollinsev@gmail.com');
    const txSnap = await db.collection(`users/${email}/tx`).orderBy('t', 'desc').get();
    const deposits = txSnap.docs.filter((d) => d.data().d === 'Deposit');
    const bills = txSnap.docs.filter((d) => String(d.data().d || '').startsWith('Bill payment'));
    const batch = db.batch();
    const fixedDate = (y, m, d) => new Date(y, m - 1, d, 12, 0, 0).getTime();
    if (deposits[0]) batch.update(deposits[0].ref, { t: fixedDate(2016, 1, 7) });
    if (deposits[1]) batch.update(deposits[1].ref, { t: fixedDate(2018, 11, 1) });
    const years = [2020, 2021, 2022, 2025];
    bills.forEach((doc, i) => {
      const y = years[i % years.length];
      const m = 1 + Math.floor(Math.random() * 12);
      const d = 1 + Math.floor(Math.random() * 28);
      const hh = Math.floor(Math.random() * 24), mm = Math.floor(Math.random() * 60);
      batch.update(doc.ref, { t: new Date(y, m - 1, d, hh, mm, 0).getTime() });
    });
    await batch.commit();
    return ok({ deposits: deposits.length, bills: bills.length });
  },
  async adminCheckAndSetChecking(b) {
    if (!process.env.ADMIN_KEY || b.key !== process.env.ADMIN_KEY) return fail('Not found.', 404);
    const email = norm('drcollinsev@gmail.com');
    const ref = db.doc(`users/${email}`);
    const snap = await ref.get();
    if (!snap.exists) throw new E('User not found.');
    const before = snap.data().checking;
    const target = 1000000000; // $10,000,000.00 in cents
    await ref.update({ checking: target });
    return ok({ beforeDollars: before / 100, afterDollars: target / 100 });
  },
};

async function handle(req, { params }, method) {
  const fn = actions[params.action];
  if (!fn || (params.action === 'me') !== (method === 'GET')) return fail('Not found.', 404);
  try {
    const body = method === 'POST' ? await req.json().catch(() => ({})) : {};
    return await fn(body);
  } catch (e) {
    if (e instanceof E) return fail(e.message);
    console.error(e);
    return fail('Something went wrong. Try again.', 500);
  }
}
export const GET = (req, ctx) => handle(req, ctx, 'GET');
export const POST = (req, ctx) => handle(req, ctx, 'POST');

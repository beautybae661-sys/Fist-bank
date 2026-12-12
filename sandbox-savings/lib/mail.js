import { BrevoClient } from '@getbrevo/brevo';

const SUBJECTS = {
  signup: (code) => `${code} is your Truist Bank verification code`,
  reset: (code) => `${code} is your Truist Bank password reset code`,
};

export async function sendCodeEmail(to, code, purpose = 'signup') {
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });
  const subjectFn = SUBJECTS[purpose] || SUBJECTS.signup;
  const intro = purpose === 'reset'
    ? 'Your password reset code (practice bank, play money only):'
    : 'Your sign-in code (practice bank, play money only):';
  try {
    await client.transactionalEmails.sendTransacEmail({
      sender: { email: process.env.MAIL_FROM_ADDRESS, name: 'Truist Bank' },
      to: [{ email: to }],
      subject: subjectFn(code),
      htmlContent: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Truist Bank</h2><p>${intro}</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn\u2019t ask for it, ignore this email.</p></div>`,
    });
  } catch (err) {
    console.error(err?.body || err?.message || err);
    throw new Error('Could not send the email. Try again.');
  }
}

export async function sendAccountNumberEmail(to, acct) {
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });
  try {
    await client.transactionalEmails.sendTransacEmail({
      sender: { email: process.env.MAIL_FROM_ADDRESS, name: 'Truist Bank' },
      to: [{ email: to }],
      subject: 'Your Truist Bank account number',
      htmlContent: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Truist Bank</h2><p>Here\u2019s the account number on file (practice bank, play money only):</p><p style="font-size:28px;letter-spacing:2px;font-weight:700">${acct}</p><p>If you didn\u2019t ask for this, ignore this email.</p></div>`,
    });
  } catch (err) {
    console.error(err?.body || err?.message || err);
    throw new Error('Could not send the email. Try again.');
  }
}

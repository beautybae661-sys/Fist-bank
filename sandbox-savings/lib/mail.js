import { BrevoClient } from '@getbrevo/brevo';

export async function sendCodeEmail(to, code, purpose = 'signup') {
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });
  const subject = `${code} is your Sandbox Savings verification code`;
  const intro = purpose === 'reset'
    ? 'Use this code to continue resetting your password:'
    : 'Use this code to finish setting up your account:';
  try {
    await client.transactionalEmails.sendTransacEmail({
      sender: { email: process.env.MAIL_FROM_ADDRESS, name: 'Sandbox Savings' },
      to: [{ email: to }],
      subject,
      htmlContent: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Sandbox Savings</h2><p>${intro}</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>This is a practice app (play money only). It expires in 10 minutes. If you didn\u2019t request this, you can ignore this email.</p></div>`,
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
      sender: { email: process.env.MAIL_FROM_ADDRESS, name: 'Sandbox Savings' },
      to: [{ email: to }],
      subject: 'Your Sandbox Savings account details',
      htmlContent: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Sandbox Savings</h2><p>Here\u2019s the reference number on file for your practice account:</p><p style="font-size:28px;letter-spacing:2px;font-weight:700">${acct}</p><p>This is a practice app (play money only). If you didn\u2019t request this, you can ignore this email.</p></div>`,
    });
  } catch (err) {
    console.error(err?.body || err?.message || err);
    throw new Error('Could not send the email. Try again.');
  }
}

import { BrevoClient } from '@getbrevo/brevo';

export async function sendCodeEmail(to, code) {
  const client = new BrevoClient({ apiKey: process.env.BREVO_API_KEY });

  try {
    await client.transactionalEmails.sendTransacEmail({
      sender: { email: process.env.MAIL_FROM_ADDRESS, name: 'Truist ' },
      to: [{ email: to }],
      subject: `${code} is your truist  code`,
      htmlContent: `<div style="font-family:sans-serif;max-width:420px;margin:auto"><h2>Kekepe Bank</h2><p>Your sign-in code (practice bank, play money only):</p><p style="font-size:32px;letter-spacing:6px;font-weight:700">${code}</p><p>It expires in 10 minutes. If you didn\u2019t ask for it, ignore this email.</p></div>`,
    });
  } catch (err) {
    console.error(err?.body || err?.message || err);
    throw new Error('Could not send the email. Try again.');
  }
}
